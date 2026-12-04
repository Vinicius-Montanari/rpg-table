import { buildApp } from './app.js';
import { attachRealtime } from './realtime/socket.js';
import { env } from './config/env.js';
import { checkJwtSecrets } from './config/secrets.js';
import { connectMongo } from './config/mongo.js';
import { redis } from './config/redis.js';
import { startBoardPersistenceWorker } from './models/board.model.js';

async function bootstrap() {
  // Em produção, sem segredos do JWT o servidor não sobe (ver config/secrets.ts).
  const avisos = checkJwtSecrets(env);

  const app = await buildApp();
  for (const aviso of avisos) app.log.warn(aviso);

  // Anexa o Socket.IO ao servidor HTTP do Fastify (antes do listen).
  const io = attachRealtime(app.server);

  // Worker que persiste periodicamente o estado dos tabuleiros (Redis -> Mongo).
  startBoardPersistenceWorker();

  // Pré-conecta ao Mongo (idempotente). Não derruba o servidor se falhar;
  // o estado real é refletido em /health.
  try {
    await connectMongo();
    app.log.info('MongoDB conectado.');
  } catch (error) {
    app.log.warn(error, 'Não foi possível conectar ao MongoDB no boot.');
  }

  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
    app.log.info(`Servidor VTT rodando em http://localhost:${env.port} (HTTP + WebSocket)`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }

  // Encerramento gracioso
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, async () => {
      app.log.info(`Recebido ${signal}, encerrando...`);
      io.close();
      await app.close();
      await redis.quit();
      process.exit(0);
    });
  }
}

bootstrap().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
