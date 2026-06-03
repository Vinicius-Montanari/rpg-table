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
import { createCampaign, type Campaign } from '../src/models/campaign.model.js';

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let userA: User, userB: User;
let camp1: Campaign, camp2: Campaign;
let tokenA: string, tokenB: string;

/** Conecta um cliente Socket.IO; resolve no connect, rejeita no connect_error. */
function connect(token?: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      timeout: 4000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => reject(err));
  });
}

/** Emite join_campaign e aguarda o ack do servidor. */
function joinCampaign(socket: ClientSocket, campaignId: string): Promise<any> {
  return new Promise((resolve) => {
    socket.emit('join_campaign', { campaignId }, (res: any) => resolve(res));
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const addr = app.server.address() as AddressInfo;
  url = `http://127.0.0.1:${addr.port}`;

  const hash = await bcrypt.hash('senha123', 4);
  const rnd = Math.floor(Math.random() * 1e9);
  userA = await createUser({ username: `wsa${rnd}`, name: 'WS A', email: `wsa${rnd}@vtt.dev`, passwordHash: hash });
  userB = await createUser({ username: `wsb${rnd}`, name: 'WS B', email: `wsb${rnd}@vtt.dev`, passwordHash: hash });
  camp1 = await createCampaign({ name: 'Campanha 1', creatorId: userA.id });
  camp2 = await createCampaign({ name: 'Campanha 2', creatorId: userB.id });
  tokenA = signAccessToken(userA.id);
  tokenB = signAccessToken(userB.id);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await redis.del(onlineUsersKey(camp1.id), onlineUsersKey(camp2.id));
  // Apaga os usuários (cascade remove campanhas e membros).
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[userA.id, userB.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('Conexão e autenticação do WebSocket', () => {
  it('rejeita conexão sem token (Unauthorized)', async () => {
    await expect(connect(undefined)).rejects.toThrow(/Unauthorized/);
  });

  it('rejeita conexão com token inválido/malformado', async () => {
    await expect(connect('token.invalido.aqui')).rejects.toThrow(/Unauthorized/);
  });

  it('aceita conexão com JWT válido e mantém o socket aberto', async () => {
    const socket = await connect(tokenA);
    expect(socket.connected).toBe(true);
    socket.disconnect();
  });
});

describe('Isolamento de salas (rooms) e presença no Redis', () => {
  it('insere o usuário no Set do Redis ao dar join e remove ao desconectar', async () => {
    const socket = await connect(tokenA);
    const ack = await joinCampaign(socket, camp1.id);
    expect(ack.ok).toBe(true);

    const membersAfterJoin = await redis.smembers(onlineUsersKey(camp1.id));
    expect(membersAfterJoin).toContain(userA.id);

    socket.disconnect();

    // Aguarda o handler de disconnect processar o SREM.
    let removed = false;
    for (let i = 0; i < 20; i++) {
      const members = await redis.smembers(onlineUsersKey(camp1.id));
      if (!members.includes(userA.id)) {
        removed = true;
        break;
      }
      await wait(100);
    }
    expect(removed).toBe(true);
  });

  it('não replica evento de uma campanha para cliente de outra campanha', async () => {
    const sockA = await connect(tokenA);
    const sockB = await connect(tokenB);
    const ackA = await joinCampaign(sockA, camp1.id);
    const ackB = await joinCampaign(sockB, camp2.id);
    expect(ackA.ok).toBe(true);
    expect(ackB.ok).toBe(true);

    let bRecebeu = false;
    sockB.on('campaign_event', () => {
      bRecebeu = true;
    });

    // A dispara um evento na campanha 1.
    sockA.emit('campaign_event', { campaignId: camp1.id, message: 'apenas-camp1' });

    // Dá tempo para uma eventual (e indevida) propagação.
    await wait(600);
    expect(bRecebeu).toBe(false);

    sockA.disconnect();
    sockB.disconnect();
  });
});
