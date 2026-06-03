import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';

let app: FastifyInstance;
let me: User, other: User;
let tMe: string, tOther: string;
let sheetId: string;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const hash = await bcrypt.hash('senha123', 4);
  const r = Math.floor(Math.random() * 1e9);
  me = await createUser({ username: `me${r}`, name: 'Eu', email: `me${r}@vtt.dev`, passwordHash: hash });
  other = await createUser({ username: `ot${r}`, name: 'Outro', email: `ot${r}@vtt.dev`, passwordHash: hash });
  tMe = signAccessToken(me.id);
  tOther = signAccessToken(other.id);
});

afterAll(async () => {
  await app.close();
  const db = await connectMongo();
  await db.collection('character_sheets').deleteMany({ ownerId: { $in: [me.id, other.id] } });
  await db.collection('sheet_templates').deleteMany({ ownerId: { $in: [me.id, other.id] } });
  await pgPool.query('DELETE FROM users WHERE id = ANY($1)', [[me.id, other.id]]);
  await pgPool.end();
  await mongoClient.close();
});

describe('Fichas pessoais (biblioteca) + template D&D', () => {
  it('cria ficha pessoal D&D 5e (sem campanha) com seções completas', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sheets',
      headers: auth(tMe),
      payload: { name: 'Aragorn', templateKey: 'dnd5e' },
    });
    expect(res.statusCode).toBe(201);
    const s = res.json().sheet;
    expect(s.campaignId).toBeNull();
    expect(s.templateKey).toBe('dnd5e');
    const atributos = s.sections.find((x: any) => x.id === 'atributos');
    expect(atributos.fields).toHaveLength(6);
    const pericias = s.sections.find((x: any) => x.id === 'pericias');
    expect(pericias.fields).toHaveLength(18);
    sheetId = s._id;
  });

  it('lista as fichas do usuário (GET /api/sheets)', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/sheets', headers: auth(tMe) });
    expect(res.statusCode).toBe(200);
    expect(res.json().sheets.some((s: any) => s._id === sheetId)).toBe(true);
  });

  it('adiciona um campo novo via PUT (sections)', async () => {
    const get = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tMe) });
    const sections = get.json().sheet.sections;
    sections.push({ id: 'extra', title: 'Extra', fields: [{ id: 'sorte', label: 'Sorte', type: 'number', value: 3 }] });
    const res = await app.inject({
      method: 'PUT',
      url: `/api/sheets/${sheetId}`,
      headers: auth(tMe),
      payload: { sections },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().sheet.sections.some((s: any) => s.id === 'extra')).toBe(true);
  });

  it('outro usuário NÃO vê/edita ficha pessoal alheia (403)', async () => {
    const g = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tOther) });
    expect(g.statusCode).toBe(403);
    const p = await app.inject({
      method: 'PUT',
      url: `/api/sheets/${sheetId}`,
      headers: auth(tOther),
      payload: { name: 'Hack' },
    });
    expect(p.statusCode).toBe(403);
  });

  it('templates: built-in + salvar/recuperar modelo do usuário', async () => {
    const list1 = await app.inject({ method: 'GET', url: '/api/sheet-templates', headers: auth(tMe) });
    const keys1 = list1.json().templates.map((t: any) => t.key);
    expect(keys1).toContain('dnd5e');
    expect(keys1).toContain('custom');

    const save = await app.inject({
      method: 'POST',
      url: '/api/sheet-templates',
      headers: auth(tMe),
      payload: { name: 'Meu Modelo', sections: [{ id: 'g', title: 'Geral', fields: [{ id: 'x', label: 'X', type: 'number', value: 1 }] }] },
    });
    expect(save.statusCode).toBe(201);
    const tplKey = save.json().template._id;

    const list2 = await app.inject({ method: 'GET', url: '/api/sheet-templates', headers: auth(tMe) });
    expect(list2.json().templates.some((t: any) => t.key === tplKey && t.name === 'Meu Modelo')).toBe(true);

    // criar ficha a partir do modelo do usuário
    const fromTpl = await app.inject({
      method: 'POST',
      url: '/api/sheets',
      headers: auth(tMe),
      payload: { name: 'Do Modelo', templateKey: tplKey },
    });
    expect(fromTpl.statusCode).toBe(201);
    expect(fromTpl.json().sheet.sections[0].id).toBe('g');
  });

  it('exclui a ficha (DELETE) → 404 depois', async () => {
    const del = await app.inject({ method: 'DELETE', url: `/api/sheets/${sheetId}`, headers: auth(tMe) });
    expect(del.statusCode).toBe(200);
    const g = await app.inject({ method: 'GET', url: `/api/sheets/${sheetId}`, headers: auth(tMe) });
    expect(g.statusCode).toBe(404);
  });
});
