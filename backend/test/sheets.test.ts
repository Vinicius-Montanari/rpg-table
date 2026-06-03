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
let gm: User, pA: User, pB: User, outsider: User;
let camp: Campaign;
let tGm: string, tA: string, tB: string, tOut: string;
let sheetId: string;

const auth = (t: string) => ({ authorization: `Bearer ${t}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();

  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  gm = await createUser({ username: `hgm${r}`, name: 'GM', email: `hgm${r}@vtt.dev`, passwordHash: hash });
  pA = await createUser({ username: `hpa${r}`, name: 'A', email: `hpa${r}@vtt.dev`, passwordHash: hash });
  pB = await createUser({ username: `hpb${r}`, name: 'B', email: `hpb${r}@vtt.dev`, passwordHash: hash });
  outsider = await createUser({ username: `hpo${r}`, name: 'O', email: `hpo${r}@vtt.dev`, passwordHash: hash });
  camp = await createCampaign({ name: 'Mesa Fichas', creatorId: gm.id });
  await addPlayer(camp.id, pA.id);
  await addPlayer(camp.id, pB.id);
  tGm = signAccessToken(gm.id);
  tA = signAccessToken(pA.id);
  tB = signAccessToken(pB.id);
  tOut = signAccessToken(outsider.id);
});

afterAll(async () => {
  await app.close();
  const db = await connectMongo();
  await db.collection('character_sheets').deleteMany({ campaignId: camp.id });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[gm.id, pA.id, pB.id, outsider.id]]);
  await pgPool.end();
  await mongoClient.close();
});

describe('Fichas — criação e validação', () => {
  it('membro cria a própria ficha (201)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sheets',
      headers: auth(tA),
      payload: { campaignId: camp.id, name: 'Aragorn', system: 'DND_5E' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.sheet.ownerId).toBe(pA.id);
    sheetId = body.sheet._id;
  });

  it('não-membro NÃO pode criar ficha na campanha (403)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sheets',
      headers: auth(tOut),
      payload: { campaignId: camp.id, name: 'Intruso' },
    });
    expect(res.statusCode).toBe(403);
  });

  it('rejeita criação sem name (400)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sheets',
      headers: auth(tA),
      payload: { campaignId: camp.id },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('Fichas — segurança de acesso (PUT/GET)', () => {
  it('Jogador B NÃO pode editar a ficha do Jogador A (403 Forbidden)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/sheets/${sheetId}`,
      headers: auth(tB),
      payload: { derivedStats: { hp: { current: 1, max: 45 } } },
    });
    expect(res.statusCode).toBe(403);
  });

  it('o dono (A) pode editar a própria ficha (200)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/sheets/${sheetId}`,
      headers: auth(tA),
      payload: { attributes: { destreza: { value: 14, modifier: 2 } } },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().sheet.attributes.destreza.modifier).toBe(2);
  });

  it('o GM tem controle total: edita o HP da ficha do A (200)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/sheets/${sheetId}`,
      headers: auth(tGm),
      payload: { derivedStats: { hp: { current: 30, max: 45 } } },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().sheet.derivedStats.hp.current).toBe(30);
  });

  it('GET: B (membro, não-dono) não vê ficha privada (403); A e GM veem (200)', async () => {
    const asB = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tB) });
    expect(asB.statusCode).toBe(403);
    const asA = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tA) });
    expect(asA.statusCode).toBe(200);
    const asGm = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tGm) });
    expect(asGm.statusCode).toBe(200);
  });

  it('exige autenticação (401 sem token)', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}` });
    expect(res.statusCode).toBe(401);
  });
});
