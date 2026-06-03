import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import os from 'node:os';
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
import { deleteCampaignBoard, defaultBoard, getBoard, saveBoard } from '../src/models/board.model.js';

const N_PLAYERS = 5;
const RATE_HZ = 30; // 30 atualizações por segundo por jogador
const DURATION_MS = 2000;

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let players: User[] = [];
let camp: Campaign;
let tokens: string[] = [];

function connect(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
const emitAck = (s: ClientSocket, ev: string, p: unknown): Promise<any> =>
  new Promise((res) => s.emit(ev, p, (r: any) => res(r)));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  const gm = await createUser({ username: `sgm${r}`, name: 'GM', email: `sgm${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Stress', creatorId: gm.id });

  const board = defaultBoard();
  for (let i = 0; i < N_PLAYERS; i++) {
    const u = await createUser({
      username: `sp${i}_${r}`,
      name: `P${i}`,
      email: `sp${i}_${r}@vtt.dev`,
      passwordHash: hash,
    });
    players.push(u);
    await addPlayer(camp.id, u.id);
    const tokenId = `stk-${i}`;
    tokens.push(tokenId);
    board.tokens.push({ id: tokenId, name: `P${i}`, imageUrl: '', x: 0, y: 0, ownerId: u.id, size: 1 });
  }
  players.push(gm); // para cleanup
  await saveBoard(camp.id, board);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignBoard(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[...players.map((p) => p.id)]]);
  await pgPool.end();
  await redis.quit();
});

describe('Stress de movimentação (5 jogadores × 30 msg/s)', () => {
  it('processa a carga sem perder tokens e com CPU do processo < 15%', async () => {
    const sockets = await Promise.all(players.slice(0, N_PLAYERS).map((p) => connect(signAccessToken(p.id))));
    await Promise.all(sockets.map((s) => emitAck(s, 'join_campaign', { campaignId: camp.id })));

    let movedReceived = 0;
    sockets[0].on('token_moved', () => movedReceived++);

    const cpuStart = process.cpuUsage();
    const tStart = process.hrtime.bigint();

    // Cada jogador dispara move_token do PRÓPRIO token a RATE_HZ.
    let sent = 0;
    const timers = sockets.map((s, i) => {
      let step = 0;
      return setInterval(() => {
        step++;
        s.emit('move_token', { campaignId: camp.id, tokenId: tokens[i], x: step % 20, y: (step * 2) % 20 });
        sent++;
      }, 1000 / RATE_HZ);
    });

    await wait(DURATION_MS);
    timers.forEach((t) => clearInterval(t));

    // Deixa a fila drenar.
    await wait(400);

    const elapsedMicros = Number(process.hrtime.bigint() - tStart) / 1000;
    const cpu = process.cpuUsage(cpuStart);
    const cpuMicros = cpu.user + cpu.system;
    const cores = os.cpus().length;
    const cpuPercent = (cpuMicros / (elapsedMicros * cores)) * 100;

    // eslint-disable-next-line no-console
    console.log(
      `[stress] enviados=${sent} token_moved(recebidos no s0)=${movedReceived} ` +
        `CPU=${cpuPercent.toFixed(2)}% (cores=${cores})`,
    );

    // Carga real aconteceu.
    expect(sent).toBeGreaterThan(N_PLAYERS * RATE_HZ); // > ~1s de tráfego
    // Nenhum token foi perdido (lock serializa os read-modify-write).
    const finalBoard = await getBoard(camp.id);
    expect(finalBoard.tokens).toHaveLength(N_PLAYERS);
    // Critério de performance.
    expect(cpuPercent).toBeLessThan(15);

    sockets.forEach((s) => s.disconnect());
  }, 20000);
});
