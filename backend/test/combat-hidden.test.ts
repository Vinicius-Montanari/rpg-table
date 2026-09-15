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
import { defaultBoard, deleteCampaignBoard, saveBoard } from '../src/models/board.model.js';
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
function expectNone(s: ClientSocket, event: string, ms = 700): Promise<boolean> {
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
/** Espera o primeiro evento que satisfaz a condição (ignora eventos anteriores ainda em trânsito). */
function waitMatch(s: ClientSocket, event: string, pred: (d: any) => boolean, ms = 4000): Promise<any> {
  return new Promise((resolve, reject) => {
    const handler = (d: any) => {
      if (!pred(d)) return;
      clearTimeout(t);
      s.off(event, handler);
      resolve(d);
    };
    const t = setTimeout(() => {
      s.off(event, handler);
      reject(new Error(`timeout esperando ${event} com a condição`));
    }, ms);
    s.on(event, handler);
  });
}
async function joinWithBoard(s: ClientSocket) {
  const state = waitFor(s, 'board_state');
  await emitAck(s, 'join_campaign', { campaignId: camp.id });
  return (await state).board;
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  ioServer = attachRealtime(app.server);
  await app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `chgm${r}`, name: 'GM', email: `chgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `chpa${r}`, name: 'A', email: `chpa${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Combate', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);

  const board = defaultBoard();
  board.tokens = [
    { id: 'pc', name: 'Lyra', imageUrl: '', x: 1, y: 1, ownerId: pA.id, size: 1 },
    { id: 'orc', name: 'Orc', imageUrl: '', x: 4, y: 4, ownerId: gm.id, size: 1 },
    { id: 'boss', name: 'Bugbear', imageUrl: '', x: 8, y: 8, ownerId: gm.id, size: 1, hidden: true },
  ];
  await saveBoard(camp.id, board);
});

afterAll(async () => {
  ioServer.close();
  await app.close();
  await deleteCampaignBoard(camp.id);
  await deleteCampaignMessages(camp.id);
  await redis.del(onlineUsersKey(camp.id));
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id]]);
  await pgPool.end();
  await redis.quit();
});

describe('tokens ocultos', () => {
  it('board_state do jogador não traz o token oculto; o do mestre traz', async () => {
    const [sGm, sA] = await Promise.all([connect(gm.id), connect(pA.id)]);
    expect((await joinWithBoard(sA)).tokens.map((t: { id: string }) => t.id).sort()).toEqual(['orc', 'pc']);
    expect((await joinWithBoard(sGm)).tokens).toHaveLength(3);
    [sGm, sA].forEach((s) => s.disconnect());
  });

  it('token oculto novo e movimento de oculto só chegam ao mestre; revelar e ocultar avisam o jogador', async () => {
    const [sGm, sA] = await Promise.all([connect(gm.id), connect(pA.id)]);
    await Promise.all([joinWithBoard(sGm), joinWithBoard(sA)]);

    const aNoAdd = expectNone(sA, 'token_added');
    await emitAck(sGm, 'add_token', { campaignId: camp.id, token: { id: 'spy', name: 'Espião', imageUrl: '', x: 2, y: 2, ownerId: gm.id, hidden: true } });
    expect(await aNoAdd).toBe(true);

    const aNoMove = expectNone(sA, 'token_moved');
    await emitAck(sGm, 'move_token', { campaignId: camp.id, tokenId: 'spy', x: 3, y: 3 });
    expect(await aNoMove).toBe(true);

    const aAdded = waitFor(sA, 'token_added');
    const gmUpdated = waitFor(sGm, 'token_updated');
    expect(await emitAck(sGm, 'set_token_hidden', { campaignId: camp.id, tokenId: 'spy', hidden: false })).toMatchObject({ ok: true });
    expect((await aAdded).token.id).toBe('spy');
    expect((await gmUpdated).token.hidden).toBe(false);

    const aRemoved = waitFor(sA, 'token_removed');
    await emitAck(sGm, 'set_token_hidden', { campaignId: camp.id, tokenId: 'spy', hidden: true });
    expect((await aRemoved).tokenId).toBe('spy');

    expect(await emitAck(sA, 'set_token_hidden', { campaignId: camp.id, tokenId: 'orc', hidden: true })).toMatchObject({ ok: false });
    [sGm, sA].forEach((s) => s.disconnect());
  });
});

describe('combate', () => {
  it('só o mestre inicia; jogador passa só o próprio turno; oculto não aparece para o jogador', async () => {
    const [sGm, sA] = await Promise.all([connect(gm.id), connect(pA.id)]);
    await Promise.all([joinWithBoard(sGm), joinWithBoard(sA)]);

    expect(await emitAck(sA, 'combat_start', { campaignId: camp.id })).toMatchObject({ ok: false });

    const started = waitFor(sA, 'combat_updated');
    expect(await emitAck(sGm, 'combat_start', { campaignId: camp.id, tokenIds: ['pc', 'orc', 'boss'] })).toMatchObject({ ok: true });
    expect((await started).combat.active).toBe(true);

    // Ordem determinística: pc 30, boss 20, orc 10.
    const scoresOf = (d: any) => d.combat.order.map((e: { tokenId: string; score: number }) => `${e.tokenId}:${e.score}`).join(',');
    const ordered = waitMatch(sA, 'combat_updated', (d) => scoresOf(d) === 'pc:30,orc:10');
    await emitAck(sGm, 'combat_set_score', { campaignId: camp.id, tokenId: 'orc', score: 10 });
    await emitAck(sGm, 'combat_set_score', { campaignId: camp.id, tokenId: 'boss', score: 20 });
    await emitAck(sGm, 'combat_set_score', { campaignId: camp.id, tokenId: 'pc', score: 30 });
    const view = (await ordered).combat;
    expect(view.order.map((e: { tokenId: string }) => e.tokenId)).toEqual(['pc', 'orc']);

    // Vez de pc; se estava em outro token, o mestre avança até pc.
    for (let i = 0; i < 3 && view.activeTokenId !== 'pc'; i++) {
      const next = waitFor(sA, 'combat_updated');
      await emitAck(sGm, 'combat_next', { campaignId: camp.id });
      view.activeTokenId = (await next).combat.activeTokenId;
    }
    expect(view.activeTokenId).toBe('pc');

    const afterA = waitFor(sA, 'combat_updated');
    expect(await emitAck(sA, 'combat_next', { campaignId: camp.id })).toMatchObject({ ok: true });
    expect((await afterA).combat).toMatchObject({ activeTokenId: null, turn: -1 }); // vez do boss, oculto

    expect(await emitAck(sA, 'combat_next', { campaignId: camp.id })).toMatchObject({ ok: false });

    const ended = waitFor(sA, 'combat_updated');
    await emitAck(sGm, 'combat_end', { campaignId: camp.id });
    expect((await ended).combat.active).toBe(false);
    [sGm, sA].forEach((s) => s.disconnect());
  });
});
