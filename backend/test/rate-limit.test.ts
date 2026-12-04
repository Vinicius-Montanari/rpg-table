import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { pgPool } from '../src/config/postgres.js';
import { redis } from '../src/config/redis.js';

// Corpo inválido: o controller responde 400 sem tocar no banco, então o teste
// mede só o limite, que roda antes do handler.
const tentar = (app: FastifyInstance, url: string) =>
  app.inject({ method: 'POST', url, payload: {}, remoteAddress: '203.0.113.7' });

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({ logger: false, rateLimit: { enabled: true, login: 3, register: 2, refresh: 3 } });
});

afterAll(async () => {
  await app.close();
  redis.disconnect();
  await pgPool.end();
});

describe('limite de tentativas na autenticação', () => {
  it('bloqueia o login depois do limite por minuto', async () => {
    for (let i = 0; i < 3; i++) expect((await tentar(app, '/api/auth/login')).statusCode).toBe(400);
    const bloqueada = await tentar(app, '/api/auth/login');
    expect(bloqueada.statusCode).toBe(429);
    expect(bloqueada.json().error).toMatch(/Muitas tentativas/);
  });

  it('conta cada rota separadamente', async () => {
    expect((await tentar(app, '/api/auth/register')).statusCode).toBe(400);
    expect((await tentar(app, '/api/auth/register')).statusCode).toBe(400);
    expect((await tentar(app, '/api/auth/register')).statusCode).toBe(429);
  });

  it('não limita as outras rotas', async () => {
    for (let i = 0; i < 5; i++) expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).not.toBe(429);
  });
});
