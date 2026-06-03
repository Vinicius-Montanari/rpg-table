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
let gm: User, pA: User, pB: User, pD: User;
let camp: Campaign;
let tGm: string, tA: string, tB: string, tD: string;

function connect(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function emitAck(socket: ClientSocket, event: string, payload: unknown): Promise<any> {
  return new Promise((resolve) => socket.emit(event, payload, (res: any) => resolve(res)));
}

const joinCampaign = (s: ClientSocket, campaignId: string) =>
  emitAck(s, 'join_campaign', { campaignId });

function waitForEvent(socket: ClientSocket, event: string, timeout = 4000): Promise<any> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout esperando ${event}`)), timeout);
    socket.once(event, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

/** Resolve true se o evento NÃO chegar dentro do tempo. */
function expectNoEvent(socket: ClientSocket, event: string, ms = 700): Promise<boolean> {
  return new Promise((resolve) => {
    const handler = () => {
      clearTimeout(t);
      resolve(false);
    };
    const t = setTimeout(() => {
      socket.off(event, handler);
      resolve(true);
    }, ms);
    socket.once(event, handler);
  });
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `gm${r}`, name: 'Mestre', email: `gm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `pa${r}`, name: 'Jog A', email: `pa${r}@vtt.dev`, passwordHash: hash });
  pB = await createUser({ username: `pb${r}`, name: 'Jog B', email: `pb${r}@vtt.dev`, passwordHash: hash });
  pD = await createUser({ username: `pd${r}`, name: 'Jog D', email: `pd${r}@vtt.dev`, passwordHash: hash });

  camp = await createCampaign({ name: 'Mesa Chat', creatorId: gm.id }); // gm vira GM
  await addPlayer(camp.id, pA.id);
  await addPlayer(camp.id, pB.id);
  await addPlayer(camp.id, pD.id);

  tGm = signAccessToken(gm.id);
  tA = signAccessToken(pA.id);
  tB = signAccessToken(pB.id);
  tD = signAccessToken(pD.id);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignMessages(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id, pB.id, pD.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('Chat — broadcast de mensagem normal', () => {
  it('todos os clientes da sala recebem o mesmo payload', async () => {
    const [sGm, sA, sB, sD] = await Promise.all([connect(tGm), connect(tA), connect(tB), connect(tD)]);
    await Promise.all([
      joinCampaign(sGm, camp.id),
      joinCampaign(sA, camp.id),
      joinCampaign(sB, camp.id),
      joinCampaign(sD, camp.id),
    ]);

    const all = Promise.all([
      waitForEvent(sGm, 'chat_message'),
      waitForEvent(sA, 'chat_message'),
      waitForEvent(sB, 'chat_message'),
      waitForEvent(sD, 'chat_message'),
    ]);

    await emitAck(sA, 'send_message', { campaignId: camp.id, content: 'ola pessoal' });
    const payloads = await all;

    for (const p of payloads) {
      expect(p.content).toBe('ola pessoal');
      expect(p.type).toBe('chat');
      expect(p.userId).toBe(pA.id);
    }

    [sGm, sA, sB, sD].forEach((s) => s.disconnect());
  });
});

describe('Chat — privacidade do sussurro (/w)', () => {
  it('sussurro chega ao alvo e ao GM, mas não a outro jogador', async () => {
    const [sGm, sA, sB, sD] = await Promise.all([connect(tGm), connect(tA), connect(tB), connect(tD)]);
    await Promise.all([
      joinCampaign(sGm, camp.id),
      joinCampaign(sA, camp.id),
      joinCampaign(sB, camp.id),
      joinCampaign(sD, camp.id),
    ]);

    const bGot = waitForEvent(sB, 'whisper_message');
    const cGot = waitForEvent(sGm, 'whisper_message');
    const dNot = expectNoEvent(sD, 'whisper_message', 800);

    // A (jogador) sussurra para B (jogador).
    await emitAck(sA, 'send_message', { campaignId: camp.id, content: `/w ${pB.username} segredo-ABC` });

    expect((await bGot).content).toBe('segredo-ABC'); // B recebeu
    expect((await cGot).content).toBe('segredo-ABC'); // GM recebeu
    expect(await dNot).toBe(true); // D NÃO recebeu

    [sGm, sA, sB, sD].forEach((s) => s.disconnect());
  });
});

describe('Chat — rolagem de dados (/r)', () => {
  it('emite dice_result para a sala com payload detalhado', async () => {
    const sA = await connect(tA);
    await joinCampaign(sA, camp.id);
    const got = waitForEvent(sA, 'dice_result');
    await emitAck(sA, 'send_message', { campaignId: camp.id, content: '/r 2d6+3' });
    const res = await got;
    expect(res.type).toBe('dice');
    expect(res.roll.rolls).toHaveLength(2);
    expect(res.roll.modifier).toBe(3);
    expect(res.roll.formula).toBe('2d6+3');
    sA.disconnect();
  });
});

describe('Chat — persistência de histórico (MongoDB)', () => {
  it('reconectar e dar join entrega as últimas mensagens', async () => {
    const sA = await connect(tA);
    await joinCampaign(sA, camp.id);

    const tag = `hist-${Math.floor(Math.random() * 1e9)}`;
    for (let i = 0; i < 5; i++) {
      await emitAck(sA, 'send_message', { campaignId: camp.id, content: `${tag}-${i}` });
    }
    sA.disconnect();

    // Reconecta o cliente D e entra na sala — deve receber o histórico.
    const sD = await connect(tD);
    const histP = waitForEvent(sD, 'chat_history');
    await joinCampaign(sD, camp.id);
    const hist = await histP;

    const contents: string[] = hist.messages.map((m: any) => m.content);
    for (let i = 0; i < 5; i++) {
      expect(contents).toContain(`${tag}-${i}`);
    }
    // Privacidade: o sussurro anterior NÃO deve aparecer para D.
    expect(contents).not.toContain('segredo-ABC');

    sD.disconnect();
  });
});
