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
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';
import { deleteCampaignMessages } from '../src/models/chat.model.js';

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let gm: User, pA: User;
let camp: Campaign;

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
  gm = await createUser({ username: `mpgm${r}`, name: 'GM', email: `mpgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `mppa${r}`, name: 'A', email: `mppa${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Ping', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignMessages(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('map_ping', () => {
  it('repassa o ponto para os outros da sala, com quem apontou', async () => {
    const [sGm, sA] = await Promise.all([connect(gm.id), connect(pA.id)]);
    await Promise.all([emitAck(sGm, 'join_campaign', { campaignId: camp.id }), emitAck(sA, 'join_campaign', { campaignId: camp.id })]);

    const got = waitFor(sGm, 'map_ping');
    const ack = await emitAck(sA, 'map_ping', { campaignId: camp.id, x: 120.5, y: 300 });
    expect(ack).toEqual({ ok: true });
    expect(await got).toEqual({ x: 120.5, y: 300, userId: pA.id });

    sGm.disconnect();
    sA.disconnect();
  });

  it('recusa coordenada que não é número', async () => {
    const sA = await connect(pA.id);
    await emitAck(sA, 'join_campaign', { campaignId: camp.id });
    expect(await emitAck(sA, 'map_ping', { campaignId: camp.id, x: 'a', y: 1 })).toEqual({ ok: false });
    sA.disconnect();
  });
});
