import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import FormData from 'form-data';
import sharp from 'sharp';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';

let app: FastifyInstance;
let gm: User, player: User;
let camp: Campaign;
let tGm: string, tPlayer: string;
let monsterId: string;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `mgm${r}`, name: 'GM', email: `mgm${r}@vtt.dev`, passwordHash: hash });
  player = await createUser({ username: `mpl${r}`, name: 'P', email: `mpl${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Bestiario', creatorId: gm.id, system: 'dnd5e' });
  await addPlayer(camp.id, player.id);
  tGm = signAccessToken(gm.id);
  tPlayer = signAccessToken(player.id);
});

afterAll(async () => {
  await app.close();
  const db = await connectMongo();
  await db.collection('campaign_monsters').deleteMany({ campaignId: camp.id });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, player.id]]);
  await pgPool.end();
  await mongoClient.close();
});

describe('Bestiário (monstros/boss)', () => {
  it('GM cria um boss', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/monsters`,
      headers: auth(tGm),
      payload: { name: 'Dragão Vermelho', kind: 'boss' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().monster.kind).toBe('boss');
    monsterId = res.json().monster._id;
  });

  it('jogador comum NÃO pode criar (403); mas pode listar', async () => {
    const create = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/monsters`,
      headers: auth(tPlayer),
      payload: { name: 'Goblin' },
    });
    expect(create.statusCode).toBe(403);
    const list = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/monsters`, headers: auth(tPlayer) });
    expect(list.statusCode).toBe(200);
    expect(list.json().monsters.length).toBeGreaterThanOrEqual(1);
  });

  it('GM edita status, magias e ataques', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/campaigns/${camp.id}/monsters/${monsterId}`,
      headers: auth(tGm),
      payload: {
        stats: [{ label: 'CA', value: 19 }, { label: 'PV', value: 256 }],
        spells: [{ name: 'Sopro de Fogo', description: '18d6 de dano' }],
        attacks: [{ name: 'Mordida', bonus: '+14', damage: '2d10+8' }],
        customFields: [{ label: 'Tipo', value: 'Dragão' }],
      },
    });
    expect(res.statusCode).toBe(200);
    const m = res.json().monster;
    expect(m.stats).toHaveLength(2);
    expect(m.spells[0].name).toBe('Sopro de Fogo');
    expect(m.attacks[0].damage).toBe('2d10+8');
  });

  it('GM faz upload da imagem do monstro (WebP)', async () => {
    const img = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#900' } })
      .png()
      .toBuffer();
    const fd = new FormData();
    fd.append('file', img, { filename: 'dragao.png', contentType: 'image/png' });
    const res = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${camp.id}/image`,
      headers: { ...fd.getHeaders(), authorization: `Bearer ${tGm}` },
      payload: fd.getBuffer(),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().url).toMatch(/\/monsters\/.*\.webp$/);
  });

  it('GM exclui o monstro → some da lista', async () => {
    const del = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${camp.id}/monsters/${monsterId}`,
      headers: auth(tGm),
    });
    expect(del.statusCode).toBe(200);
    const list = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/monsters`, headers: auth(tGm) });
    expect(list.json().monsters.some((m: any) => m._id === monsterId)).toBe(false);
  });
});
