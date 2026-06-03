import { Pool } from 'pg';
import { env } from './env.js';

/**
 * SSL só é ativado quando explicitamente pedido (PGSSL=true) ou quando a própria
 * connection string pede (sslmode=require). Em redes internas (EasyPanel/Docker)
 * o Postgres normalmente NÃO usa SSL — forçá-lo quebraria a conexão.
 */
const useSsl =
  process.env.PGSSL === 'true' || /sslmode=require/i.test(env.postgres.url ?? '');

/**
 * Pool de conexões com o PostgreSQL (banco relacional vtt_core).
 */
export const pgPool = new Pool(
  env.postgres.url
    ? { connectionString: env.postgres.url, ssl: useSsl ? { rejectUnauthorized: false } : undefined }
    : {
        host: env.postgres.host,
        port: env.postgres.port,
        user: env.postgres.user,
        password: env.postgres.password,
        database: env.postgres.database,
      },
);

/**
 * Executa um SELECT 1 para validar a conexão com o Postgres.
 * Usado no healthcheck.
 */
export async function checkPostgres(): Promise<boolean> {
  const client = await pgPool.connect();
  try {
    await client.query('SELECT 1');
    return true;
  } finally {
    client.release();
  }
}
