import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';

let app: FastifyInstance;
let gm: User, pA: User;
let camp: Campaign;
const auth = (userId: string) => ({ authorization: `Bearer ${signAccessToken(userId)}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `gdgm${r}`, name: 'GM', email: `gdgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `gdpa${r}`, name: 'A', email: `gdpa${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Notas', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
});

afterAll(async () => {
  await app.close();
  const db = await connectMongo();
  await db.collection('campaign_notes').deleteMany({ campaignId: camp.id });
  await db.collection('gm_hotbars').deleteMany({ campaignId: camp.id });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id]]);
  await pgPool.end();
  await mongoClient.close();
});

describe('notas da sessão', () => {
  it('mestre grava e lê; campanha sem notas devolve texto vazio', async () => {
    const empty = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/notes`, headers: auth(gm.id) });
    expect(empty.json()).toEqual({ text: '' });
    const put = await app.inject({ method: 'PUT', url: `/api/campaigns/${camp.id}/notes`, headers: auth(gm.id), payload: { text: 'O bugbear guarda a chave.' } });
    expect(put.statusCode).toBe(200);
    const get = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/notes`, headers: auth(gm.id) });
    expect(get.json()).toEqual({ text: 'O bugbear guarda a chave.' });
  });

  it('jogador não lê nem grava; texto grande demais é recusado', async () => {
    expect((await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/notes`, headers: auth(pA.id) })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: `/api/campaigns/${camp.id}/notes`, headers: auth(pA.id), payload: { text: 'x' } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: `/api/campaigns/${camp.id}/notes`, headers: auth(gm.id), payload: { text: 'x'.repeat(20001) } })).statusCode).toBe(400);
  });
});

describe('barra do mestre', () => {
  it('mestre grava e lê a própria barra; jogador recebe 403', async () => {
    const hotbar = { version: 1, activePage: 0, pages: [{ id: 'p1', name: 'Emboscadas', slots: [{ type: 'macro', label: 'Furtividade goblin', formula: '1d20+6' }] }] };
    expect((await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/gm-hotbar`, headers: auth(gm.id) })).json()).toEqual({ hotbar: null });
    expect((await app.inject({ method: 'PUT', url: `/api/campaigns/${camp.id}/gm-hotbar`, headers: auth(gm.id), payload: { hotbar } })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/gm-hotbar`, headers: auth(gm.id) })).json()).toEqual({ hotbar });
    expect((await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/gm-hotbar`, headers: auth(pA.id) })).statusCode).toBe(403);
  });
});
