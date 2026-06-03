import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import type { Server as IOServer } from 'socket.io';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { attachRealtime, onlineUsersKey } from '../src/realtime/socket.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { redis } from '../src/config/redis.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';
import { defaultBoard, deleteCampaignBoard, saveBoard } from '../src/models/board.model.js';
import { createSheet } from '../src/models/sheet.model.js';

const RATE_HZ = 20;
const DURATION_MS = 2000;
const TOKEN_ID = 'stress-token';

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let gm: User, mover: User;
let camp: Campaign;
let sheetIds: string[] = [];

function connect(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
const join = (s: ClientSocket, id: string) =>
  new Promise((res) => s.emit('join_campaign', { campaignId: id }, res));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `sg${r}`, name: 'GM', email: `ssg${r}@vtt.dev`, passwordHash: hash });
  mover = await createUser({ username: `smv${r}`, name: 'Mov', email: `smv${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa StressFicha', creatorId: gm.id });
  await addPlayer(camp.id, mover.id);

  // 5 fichas (do GM) para o storm de HP.
  for (let i = 0; i < 5; i++) {
    const s = await createSheet({ campaignId: camp.id, ownerId: gm.id, name: `Mob ${i}` });
    sheetIds.push(s._id);
  }

  // Board com um token do mover.
  const board = defaultBoard();
  board.tokens.push({ id: TOKEN_ID, name: 'Herói', imageUrl: '', x: 0, y: 0, ownerId: mover.id, size: 1 });
  await saveBoard(camp.id, board);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignBoard(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  const db = await connectMongo();
  await db.collection('character_sheets').deleteMany({ campaignId: camp.id });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, mover.id]]);
  await pgPool.end();
  await redis.quit();
  await mongoClient.close();
});

describe('Performance: storm de HP não pode travar a movimentação de tokens', () => {
  it('20 updates de HP/s + moves concorrentes: acks de move rápidos, sem stutter', async () => {
    const sGm = await connect(signAccessToken(gm.id));
    const sMover = await connect(signAccessToken(mover.id));
    await Promise.all([join(sGm, camp.id), join(sMover, camp.id)]);

    let hpUpdatesReceived = 0;
    sMover.on('sheet_stat_updated', () => hpUpdatesReceived++);

    const moveLatencies: number[] = [];
    let hpSent = 0;
    let movesSent = 0;

    // Storm de HP (GM) em fichas diferentes.
    const hpTimer = setInterval(() => {
      const sheetId = sheetIds[hpSent % sheetIds.length];
      const hp = 10 + (hpSent % 30);
      sGm.emit('update_sheet_stat', { campaignId: camp.id, sheetId, current: hp, max: 40 });
      hpSent++;
    }, 1000 / RATE_HZ);

    // Movimentação do token (mover) medindo latência do ack.
    const moveTimer = setInterval(() => {
      const t0 = Date.now();
      const step = movesSent;
      sMover.emit('move_token', { campaignId: camp.id, tokenId: TOKEN_ID, x: step % 20, y: (step * 3) % 20 }, () => {
        moveLatencies.push(Date.now() - t0);
      });
      movesSent++;
    }, 1000 / RATE_HZ);

    await wait(DURATION_MS);
    clearInterval(hpTimer);
    clearInterval(moveTimer);
    await wait(300);

    const avg = moveLatencies.reduce((a, b) => a + b, 0) / Math.max(1, moveLatencies.length);
    const max = Math.max(...moveLatencies);

    // eslint-disable-next-line no-console
    console.log(
      `[sheet-stress] hpSent=${hpSent} hpRecv=${hpUpdatesReceived} moves=${moveLatencies.length}/${movesSent} ` +
        `latência move avg=${avg.toFixed(1)}ms max=${max}ms`,
    );

    // Houve carga real.
    expect(hpSent).toBeGreaterThan(RATE_HZ); // > ~1s de HP
    // Todos os moves foram confirmados (nada ficou preso na fila).
    expect(moveLatencies.length).toBe(movesSent);
    // Sem stuttering: latência de ack do move permanece baixa apesar do storm de HP.
    expect(avg).toBeLessThan(50);
    expect(max).toBeLessThan(400);
    // Broadcast de HP chegou em tempo real.
    expect(hpUpdatesReceived).toBeGreaterThan(RATE_HZ);

    sGm.disconnect();
    sMover.disconnect();
  }, 20000);
});
