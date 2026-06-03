import { Redis } from 'ioredis';
import { env } from './env.js';

/**
 * Cliente Redis usado para armazenar refresh tokens (sessão).
 */
export const redis = env.redis.url
  ? new Redis(env.redis.url, { maxRetriesPerRequest: 2 })
  : new Redis({
      host: env.redis.host,
      port: env.redis.port,
      lazyConnect: false,
      maxRetriesPerRequest: 2,
    });

redis.on('error', (err) => {
  // Evita crash do processo por erros transitórios de conexão.
  console.error('[redis] erro de conexão:', err.message);
});
