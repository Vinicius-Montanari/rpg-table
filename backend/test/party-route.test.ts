import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';
import { addPlayer, createCampaign, type Campaign } from '../src/models/campaign.model.js';
import { createSheet } from '../src/models/sheet.model.js';

let app: FastifyInstance;
let gm: User, pA: User, pB: User, outsider: User;
let camp: Campaign;

const auth = (userId: string) => ({ authorization: `Bearer ${signAccessToken(userId)}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `ptgm${r}`, name: 'GM', email: `ptgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `ptpa${r}`, name: 'A', email: `ptpa${r}@vtt.dev`, passwordHash: hash });
  pB = await createUser({ username: `ptpb${r}`, name: 'B', email: `ptpb${r}@vtt.dev`, passwordHash: hash });
  outsider = await createUser({ username: `ptou${r}`, name: 'O', email: `ptou${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Grupo', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
  await addPlayer(camp.id, pB.id);
  await createSheet({ campaignId: camp.id, ownerId: pA.id, name: 'Lyra', templateKey: 'dnd5e' });
  await createSheet({ campaignId: camp.id, ownerId: pB.id, name: 'Borin', templateKey: 'dnd5e' });
});

afterAll(async () => {
  await app.close();
  const db = await connectMongo();
  await db.collection('character_sheets').deleteMany({ campaignId: camp.id });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id, pB.id, outsider.id]]);
  await pgPool.end();
  await mongoClient.close();
});

describe('GET /api/campaigns/:id/party', () => {
  it('jogador vê o resumo de todos os personagens da campanha', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/party`, headers: auth(pA.id) });
    expect(res.statusCode).toBe(200);
    const names = res.json().party.map((p: { name: string }) => p.name).sort();
    expect(names).toEqual(['Borin', 'Lyra']);
  });

  it('quem não é membro recebe 403', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/party`, headers: auth(outsider.id) });
    expect(res.statusCode).toBe(403);
  });
});
