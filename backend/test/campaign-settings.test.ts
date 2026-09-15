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
import { createSheet } from '../src/models/sheet.model.js';
import { deleteCampaignMessages } from '../src/models/chat.model.js';

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let gm: User, pA: User, pB: User;
let camp: Campaign;
let sheetA: string;

const auth = (userId: string) => ({ authorization: `Bearer ${signAccessToken(userId)}` });
function connect(userId: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(url, { auth: { token: signAccessToken(userId) }, transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
const emitAck = (s: ClientSocket, event: string, payload: unknown) => new Promise<any>((resolve) => s.emit(event, payload, resolve));
function waitFor(s: ClientSocket, event: string, ms = 4000): Promise<any> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout esperando ${event}`)), ms);
    s.once(event, (d) => {
      clearTimeout(t);
      resolve(d);
    });
  });
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `csgm${r}`, name: 'GM', email: `csgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `cspa${r}`, name: 'A', email: `cspa${r}@vtt.dev`, passwordHash: hash });
  pB = await createUser({ username: `cspb${r}`, name: 'B', email: `cspb${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa PV', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
  await addPlayer(camp.id, pB.id);
  sheetA = (await createSheet({ campaignId: camp.id, ownerId: pA.id, name: 'Lyra', templateKey: 'dnd5e' }))._id;
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  const db = await connectMongo();
  await db.collection('character_sheets').deleteMany({ campaignId: camp.id });
  await deleteCampaignMessages(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id, pB.id]]);
  await pgPool.end();
  await redis.quit();
  await mongoClient.close();
});

describe('visibilidade de PV', () => {
  it('campanha nova usa "bar": B vê percentual de A, sem número', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/party`, headers: auth(pB.id) });
    const lyra = res.json().party.find((p: { sheetId: string }) => p.sheetId === sheetA);
    expect(lyra.hp).toBeNull();
    const own = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/party`, headers: auth(pA.id) });
    expect(own.json().party.find((p: { sheetId: string }) => p.sheetId === sheetA).hp).not.toBeNull();
  });

  it('só o mestre muda a configuração', async () => {
    const denied = await app.inject({ method: 'PATCH', url: `/api/campaigns/${camp.id}/settings`, headers: auth(pA.id), payload: { hpVisibility: 'numbers' } });
    expect(denied.statusCode).toBe(403);
    const ok = await app.inject({ method: 'PATCH', url: `/api/campaigns/${camp.id}/settings`, headers: auth(gm.id), payload: { hpVisibility: 'hidden' } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().campaign.settings.hpVisibility).toBe('hidden');
    const invalid = await app.inject({ method: 'PATCH', url: `/api/campaigns/${camp.id}/settings`, headers: auth(gm.id), payload: { hpVisibility: 'tudo' } });
    expect(invalid.statusCode).toBe(400);
  });

  it('sheet_stat_updated chega redigido para outro jogador e completo para o mestre', async () => {
    const [sGm, sA, sB] = await Promise.all([connect(gm.id), connect(pA.id), connect(pB.id)]);
    await Promise.all([sGm, sA, sB].map((s) => emitAck(s, 'join_campaign', { campaignId: camp.id })));

    const gmGot = waitFor(sGm, 'sheet_stat_updated');
    const bGot = waitFor(sB, 'sheet_stat_updated');
    await emitAck(sA, 'update_sheet_stat', { campaignId: camp.id, sheetId: sheetA, current: 5, max: 20 });

    expect(await gmGot).toEqual({ sheetId: sheetA, hp: { current: 5, max: 20 }, hpPercent: 25 });
    expect(await bGot).toEqual({ sheetId: sheetA, hp: null, hpPercent: null });
    [sGm, sA, sB].forEach((s) => s.disconnect());
  });
});
