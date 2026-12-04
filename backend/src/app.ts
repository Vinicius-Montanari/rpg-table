import 'reflect-metadata';
import { mkdir } from 'node:fs/promises';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { env } from './config/env.js';
import { UPLOADS_DIR } from './storage/storage.js';
import { healthRoutes } from './routes/health.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { userRoutes } from './routes/users.routes.js';
import { campaignRoutes } from './routes/campaigns.routes.js';
import { sheetRoutes, sheetTemplateRoutes } from './routes/sheets.routes.js';

/**
 * Constrói a instância Fastify com CORS e todas as rotas registradas.
 * Não inicia o listen — isso fica a cargo de quem chama (server ou testes).
 */
export interface BuildAppOptions {
  logger?: boolean;
  /** Sobrescreve env.rateLimit (usado nos testes). */
  rateLimit?: Partial<typeof env.rateLimit>;
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: env.trustProxy,
    logger:
      opts.logger === false
        ? false
        : {
            transport: {
              target: 'pino-pretty',
              options: { colorize: true, translateTime: 'HH:MM:ss' },
            },
          },
  });

  // CORS: em produção restringe às origens do FRONTEND_ORIGIN; em dev libera tudo.
  await app.register(cors, {
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Upload multipart (limite de tamanho aplicado pelo plugin e revalidado no handler).
  await app.register(multipart, { limits: { fileSize: env.storage.maxUploadBytes, files: 1 } });

  // Serve os arquivos do driver de storage local em /uploads.
  if (env.storage.driver === 'local') {
    await mkdir(UPLOADS_DIR, { recursive: true });
    await app.register(fastifyStatic, { root: UPLOADS_DIR, prefix: '/uploads/' });
  }

  // Limite por IP só nas rotas que recebem senha ou token (ver authRoutes).
  const limits = { ...env.rateLimit, ...opts.rateLimit };
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: (_req, ctx) => ({
      statusCode: 429,
      error: `Muitas tentativas. Tente de novo em ${Math.ceil(ctx.ttl / 1000)} s.`,
    }),
  });

  await app.register(healthRoutes);
  await app.register(authRoutes, { prefix: '/api/auth', limits });
  await app.register(userRoutes, { prefix: '/api/users' });
  await app.register(campaignRoutes, { prefix: '/api/campaigns' });
  await app.register(sheetRoutes, { prefix: '/api/sheets' });
  await app.register(sheetTemplateRoutes, { prefix: '/api/sheet-templates' });

  return app;
}
