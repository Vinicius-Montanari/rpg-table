import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import FormData from 'form-data';
import sharp from 'sharp';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { redis } from '../src/config/redis.js';
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';
import { deleteCampaignBoard, getBoard } from '../src/models/board.model.js';

let app: FastifyInstance;
let gm: User, player: User;
let camp: Campaign;
let tGm: string, tPlayer: string;
let bigImage: Buffer;

/** Gera uma imagem JPEG "pesada" (ruído aleatório) de ~N MB. */
async function makeNoisyImage(targetMb: number): Promise<Buffer> {
  // dimensiona para gerar bastante entropia (ruído não comprime bem).
  const side = 2600;
  const raw = Buffer.allocUnsafe(side * side * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761) & 0xff;
  // embaralha um pouco para virar ruído
  for (let i = 0; i < raw.length; i += 7) raw[i] = (raw[i] * 31 + i) & 0xff;
  let buf = await sharp(raw, { raw: { width: side, height: side, channels: 3 } })
    .jpeg({ quality: 100 })
    .toBuffer();
  void targetMb;
  return buf;
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `ugm${r}`, name: 'GM', email: `ugm${r}@vtt.dev`, passwordHash: hash });
  player = await createUser({ username: `upl${r}`, name: 'P', email: `upl${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Upload', creatorId: gm.id });
  await addPlayer(camp.id, player.id);
  tGm = signAccessToken(gm.id);
  tPlayer = signAccessToken(player.id);

  bigImage = await makeNoisyImage(15);
}, 30000);

afterAll(async () => {
  await app.close();
  await deleteCampaignBoard(camp.id);
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, player.id]]);
  await pgPool.end();
  await redis.quit();
});

function form(buffer: Buffer, filename = 'mapa.jpg', contentType = 'image/jpeg') {
  const fd = new FormData();
  fd.append('file', buffer, { filename, contentType });
  return fd;
}

describe('Upload de mapa (Multer/multipart + WebP + storage)', () => {
  it('GM envia mapa grande: comprime para WebP e atualiza o tabuleiro (<3s)', async () => {
    const fd = form(bigImage);
    const started = Date.now();
    const res = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/map`,
      headers: { ...fd.getHeaders(), authorization: `Bearer ${tGm}` },
      payload: fd.getBuffer(),
    });
    const elapsed = Date.now() - started;

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.mapUrl).toMatch(/\.webp$/);
    // WebP deve ser bem menor que o JPEG original ruidoso.
    expect(body.bytes).toBeLessThan(bigImage.length);
    expect(elapsed).toBeLessThan(3000);

    // O tabuleiro recebeu a nova URL.
    const board = await getBoard(camp.id);
    expect(board.mapUrl).toBe(body.mapUrl);

    // eslint-disable-next-line no-console
    console.log(
      `[upload] original=${(bigImage.length / 1024 / 1024).toFixed(1)}MB -> webp=${(body.bytes / 1024 / 1024).toFixed(2)}MB em ${elapsed}ms`,
    );
  });

  it('jogador comum NÃO pode enviar mapa (403)', async () => {
    const fd = form(bigImage);
    const res = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/map`,
      headers: { ...fd.getHeaders(), authorization: `Bearer ${tPlayer}` },
      payload: fd.getBuffer(),
    });
    expect(res.statusCode).toBe(403);
  });

  it('rejeita arquivo acima do limite de 20MB (413)', async () => {
    const tooBig = Buffer.alloc(21 * 1024 * 1024, 7);
    const fd = form(tooBig, 'gigante.png', 'image/png');
    const res = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/map`,
      headers: { ...fd.getHeaders(), authorization: `Bearer ${tGm}` },
      payload: fd.getBuffer(),
    });
    expect(res.statusCode).toBe(413);
  });
});
