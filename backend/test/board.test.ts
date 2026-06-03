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
import {
  addToken,
  deleteCampaignBoard,
  flushDirtyBoards,
  getBoard,
  getPersistedBoard,
  saveBoard,
  defaultBoard,
} from '../src/models/board.model.js';

let app: FastifyInstance;
let ioServer: IOServer;
let url: string;
let gm: User, pA: User;
let camp: Campaign;
let tGm: string, tA: string;

const PLAYER_TOKEN = 'tok-player';
const ORC_TOKEN = 'tok-orc';

function connect(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
const emitAck = (s: ClientSocket, ev: string, p: unknown): Promise<any> =>
  new Promise((res) => s.emit(ev, p, (r: any) => res(r)));
const join = (s: ClientSocket, id: string) => emitAck(s, 'join_campaign', { campaignId: id });

function waitForEvent(s: ClientSocket, ev: string, timeout = 4000): Promise<any> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${ev}`)), timeout);
    s.once(ev, (d) => {
      clearTimeout(t);
      resolve(d);
    });
  });
}
function expectNoEvent(s: ClientSocket, ev: string, ms = 600): Promise<boolean> {
  return new Promise((resolve) => {
    const h = () => {
      clearTimeout(t);
      resolve(false);
    };
    const t = setTimeout(() => {
      s.off(ev, h);
      resolve(true);
    }, ms);
    s.once(ev, h);
  });
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `bgm${r}`, name: 'GM', email: `bgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `bpa${r}`, name: 'A', email: `bpa${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Board', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
  tGm = signAccessToken(gm.id);
  tA = signAccessToken(pA.id);

  // Estado inicial do tabuleiro: token do jogador A e token do Orc (do GM).
  const board = defaultBoard();
  board.tokens = [
    { id: PLAYER_TOKEN, name: 'Guerreiro', imageUrl: '', x: 1, y: 1, ownerId: pA.id, size: 1 },
    { id: ORC_TOKEN, name: 'Orc', imageUrl: '', x: 5, y: 5, ownerId: gm.id, size: 1 },
  ];
  await saveBoard(camp.id, board);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignBoard(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('Permissão de movimento de tokens', () => {
  it('jogador NÃO pode mover token de monstro (do GM): evento ignorado + erro', async () => {
    const sA = await connect(tA);
    await join(sA, camp.id);

    const errP = waitForEvent(sA, 'board_error');
    const ack = await emitAck(sA, 'move_token', { campaignId: camp.id, tokenId: ORC_TOKEN, x: 9, y: 9 });

    expect(ack.ok).toBe(false);
    expect((await errP).error).toMatch(/não pode mover/i);

    // Redis NÃO foi atualizado: o Orc continua em (5,5).
    const board = await getBoard(camp.id);
    const orc = board.tokens.find((t) => t.id === ORC_TOKEN)!;
    expect(orc.x).toBe(5);
    expect(orc.y).toBe(5);

    sA.disconnect();
  });

  it('GM pode mover QUALQUER token: atualiza Redis e propaga para a sala', async () => {
    const [sGm, sA] = await Promise.all([connect(tGm), connect(tA)]);
    await Promise.all([join(sGm, camp.id), join(sA, camp.id)]);

    const movedP = waitForEvent(sA, 'token_moved');
    const ack = await emitAck(sGm, 'move_token', {
      campaignId: camp.id,
      tokenId: PLAYER_TOKEN,
      x: 7,
      y: 8,
    });
    expect(ack.ok).toBe(true);

    const moved = await movedP;
    expect(moved.tokenId).toBe(PLAYER_TOKEN);
    expect(moved.x).toBe(7);
    expect(moved.y).toBe(8);

    const board = await getBoard(camp.id);
    const tk = board.tokens.find((t) => t.id === PLAYER_TOKEN)!;
    expect(tk.x).toBe(7);
    expect(tk.y).toBe(8);

    [sGm, sA].forEach((s) => s.disconnect());
  });

  it('jogador pode mover o PRÓPRIO token', async () => {
    const sA = await connect(tA);
    await join(sA, camp.id);
    const ack = await emitAck(sA, 'move_token', { campaignId: camp.id, tokenId: PLAYER_TOKEN, x: 2, y: 3 });
    expect(ack.ok).toBe(true);
    const board = await getBoard(camp.id);
    const tk = board.tokens.find((t) => t.id === PLAYER_TOKEN)!;
    expect(tk).toMatchObject({ x: 2, y: 3 });
    sA.disconnect();
  });
});

describe('add/remove token e névoa (somente GM)', () => {
  it('GM adiciona token (broadcast); jogador é barrado', async () => {
    const [sGm, sA] = await Promise.all([connect(tGm), connect(tA)]);
    await Promise.all([join(sGm, camp.id), join(sA, camp.id)]);

    // Jogador tentando adicionar -> negado.
    const aErr = waitForEvent(sA, 'board_error');
    const aAck = await emitAck(sA, 'add_token', {
      campaignId: camp.id,
      token: { name: 'Hack', imageUrl: '', x: 0, y: 0, ownerId: pA.id },
    });
    expect(aAck.ok).toBe(false);
    expect((await aErr).error).toMatch(/GM/);

    // GM adiciona -> jogador recebe token_added.
    const addedP = waitForEvent(sA, 'token_added');
    const gAck = await emitAck(sGm, 'add_token', {
      campaignId: camp.id,
      token: { id: 'tok-goblin', name: 'Goblin', imageUrl: '', x: 3, y: 3, ownerId: gm.id },
    });
    expect(gAck.ok).toBe(true);
    expect((await addedP).token.id).toBe('tok-goblin');

    [sGm, sA].forEach((s) => s.disconnect());
  });

  it('jogador NÃO pode alterar a névoa; GM pode', async () => {
    const [sGm, sA] = await Promise.all([connect(tGm), connect(tA)]);
    await Promise.all([join(sGm, camp.id), join(sA, camp.id)]);

    const aAck = await emitAck(sA, 'update_fog', { campaignId: camp.id, revealed: [{ x: 1, y: 1 }] });
    expect(aAck.ok).toBe(false);

    const fogP = waitForEvent(sA, 'fog_updated');
    const gAck = await emitAck(sGm, 'update_fog', {
      campaignId: camp.id,
      revealed: [{ x: 2, y: 2 }],
    });
    expect(gAck.ok).toBe(true);
    expect(await fogP).toBeTruthy();

    const board = await getBoard(camp.id);
    expect(board.fogOfWarRevealed).toHaveLength(1);

    [sGm, sA].forEach((s) => s.disconnect());
  });
});

describe('Persistência do tabuleiro (Redis -> MongoDB)', () => {
  it('flushDirtyBoards grava o estado atual no Mongo', async () => {
    await addToken(camp.id, { name: 'Dragão', imageUrl: '', x: 10, y: 10, ownerId: gm.id });
    const flushed = await flushDirtyBoards();
    expect(flushed).toBeGreaterThanOrEqual(1);

    const persisted = await getPersistedBoard(camp.id);
    expect(persisted).not.toBeNull();
    const live = await getBoard(camp.id);
    expect(persisted!.tokens.length).toBe(live.tokens.length);
    expect(persisted!.tokens.some((t) => t.name === 'Dragão')).toBe(true);
  });
});
