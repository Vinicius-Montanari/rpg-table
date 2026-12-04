import 'dotenv/config';

/**
 * Centraliza a leitura das variáveis de ambiente.
 * Lê o .env via dotenv (importado acima) e expõe valores tipados.
 */
/** Lista de origens permitidas no CORS (produção). Vazio = libera tudo (dev). */
function parseOrigins(): string[] {
  const raw = process.env.FRONTEND_ORIGIN ?? process.env.CORS_ORIGIN ?? '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const env = {
  port: Number(process.env.PORT ?? 3333),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: (process.env.NODE_ENV ?? 'development') === 'production',

  /** Origens permitidas no CORS; vazio em dev (libera todas). */
  corsOrigins: parseOrigins(),

  postgres: {
    // Em produção, prefira DATABASE_URL (connection string única).
    url: process.env.DATABASE_URL,
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    user: process.env.POSTGRES_USER ?? 'vtt',
    password: process.env.POSTGRES_PASSWORD ?? 'vtt_password',
    database: process.env.POSTGRES_DB ?? 'vtt_core',
  },

  mongo: {
    uri: process.env.MONGO_URL ?? process.env.MONGO_URI ?? 'mongodb://localhost:27017',
    database: process.env.MONGO_DB ?? 'vtt_sheets',
  },

  redis: {
    // Em produção, prefira REDIS_URL.
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
    accessExpires: process.env.JWT_ACCESS_EXPIRES ?? '15m',
    refreshExpiresDays: Number(process.env.JWT_REFRESH_EXPIRES_DAYS ?? 7),
  },

  /** Atrás do proxy do Render/EasyPanel o IP real vem no X-Forwarded-For. */
  trustProxy: (process.env.TRUST_PROXY ?? ((process.env.NODE_ENV ?? 'development') === 'production' ? 'true' : 'false')) === 'true',

  /** Tentativas por minuto e por IP nas rotas de autenticação. Desligado nos testes. */
  rateLimit: {
    enabled: (process.env.RATE_LIMIT ?? (process.env.NODE_ENV === 'test' ? 'off' : 'on')) !== 'off',
    login: Number(process.env.RATE_LIMIT_LOGIN ?? 10),
    register: Number(process.env.RATE_LIMIT_REGISTER ?? 5),
    refresh: Number(process.env.RATE_LIMIT_REFRESH ?? 30),
  },

  storage: {
    driver: (process.env.STORAGE_DRIVER ?? 'local') as 'local' | 's3',
    maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 20 * 1024 * 1024), // 20MB
    /** Base pública para servir os arquivos do driver local. */
    publicBaseUrl: process.env.PUBLIC_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3333}`,
    s3: {
      bucket: process.env.S3_BUCKET ?? '',
      region: process.env.S3_REGION ?? 'auto',
      endpoint: process.env.S3_ENDPOINT, // ex.: Cloudflare R2
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? '',
    },
  },
} as const;
