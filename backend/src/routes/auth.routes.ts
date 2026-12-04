import type { FastifyInstance } from 'fastify';
import { login, refresh, register } from '../controllers/auth.controller.js';
import type { env } from '../config/env.js';

/** Configuração de limite de uma rota: N tentativas por minuto e por IP. */
function porMinuto(enabled: boolean, max: number) {
  return enabled ? { rateLimit: { max, timeWindow: '1 minute' } } : {};
}

/**
 * Rotas de autenticação, registradas sob o prefixo /api/auth.
 * Login, cadastro e refresh têm limite por IP contra tentativa de senha em massa.
 */
export async function authRoutes(app: FastifyInstance, opts: { limits: typeof env.rateLimit }) {
  const { enabled, login: maxLogin, register: maxRegister, refresh: maxRefresh } = opts.limits;
  app.post('/register', { config: porMinuto(enabled, maxRegister) }, register);
  app.post('/login', { config: porMinuto(enabled, maxLogin) }, login);
  app.post('/refresh', { config: porMinuto(enabled, maxRefresh) }, refresh);
}
