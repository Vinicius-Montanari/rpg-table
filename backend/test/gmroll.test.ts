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
let gm: User, pA: User, pB: User;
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
function expectNone(s: ClientSocket, event: string, ms = 800): Promise<boolean> {
  return new Promise((resolve) => {
    const handler = () => {
      clearTimeout(t);
      resolve(false);
    };
    const t = setTimeout(() => {
      s.off(event, handler);
      resolve(true);
    }, ms);
    s.once(event, handler);
  });
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `grgm${r}`, name: 'GM', email: `grgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `grpa${r}`, name: 'A', email: `grpa${r}@vtt.dev`, passwordHash: hash });
  pB = await createUser({ username: `grpb${r}`, name: 'B', email: `grpb${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Secreta', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
  await addPlayer(camp.id, pB.id);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignMessages(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id, pB.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('/gmroll e label', () => {
  it('rolagem secreta chega a quem rolou e ao mestre, não aos outros jogadores', async () => {
    const [sGm, sA, sB] = await Promise.all([connect(gm.id), connect(pA.id), connect(pB.id)]);
    await Promise.all([sGm, sA, sB].map((s) => emitAck(s, 'join_campaign', { campaignId: camp.id })));

    const gmGot = waitFor(sGm, 'dice_result');
    const aGot = waitFor(sA, 'dice_result');
    const bNone = expectNone(sB, 'dice_result');
    const ack = await emitAck(sA, 'send_message', { campaignId: camp.id, content: '/gmroll 1d20+3', label: 'Furtividade' });

    expect(ack).toEqual({ ok: true });
    const [g, a] = await Promise.all([gmGot, aGot]);
    for (const m of [g, a]) {
      expect(m.secret).toBe(true);
      expect(m.label).toBe('Furtividade');
      expect(m.roll.formula).toBe('1d20+3');
    }
    expect(await bNone).toBe(true);
    [sGm, sA, sB].forEach((s) => s.disconnect());
  });

  it('o histórico não mostra a rolagem secreta para outro jogador', async () => {
    const sB = await connect(pB.id);
    const history = waitFor(sB, 'chat_history');
    await emitAck(sB, 'join_campaign', { campaignId: camp.id });
    const { messages } = await history;
    expect(messages.some((m: { secret?: boolean }) => m.secret)).toBe(false);
    sB.disconnect();

    const sGm = await connect(gm.id);
    const gmHistory = waitFor(sGm, 'chat_history');
    await emitAck(sGm, 'join_campaign', { campaignId: camp.id });
    expect((await gmHistory).messages.some((m: { secret?: boolean }) => m.secret)).toBe(true);
    sGm.disconnect();
  });

  it('rolagem pública repassa o label e aceita vantagem', async () => {
    const [sGm, sA] = await Promise.all([connect(gm.id), connect(pA.id)]);
    await Promise.all([sGm, sA].map((s) => emitAck(s, 'join_campaign', { campaignId: camp.id })));
    const got = waitFor(sGm, 'dice_result');
    await emitAck(sA, 'send_message', { campaignId: camp.id, content: '/r 2d20kh1+5', label: 'Adaga — acerto' });
    const m = await got;
    expect(m.label).toBe('Adaga — acerto');
    expect(m.secret).toBeUndefined();
    expect(m.roll.kept).toHaveLength(1);
    [sGm, sA].forEach((s) => s.disconnect());
  });
});
