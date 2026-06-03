import type { FastifyReply, FastifyRequest } from 'fastify';
import { checkPostgres } from '../config/postgres.js';
import { checkMongo } from '../config/mongo.js';

/**
 * Handler do healthcheck. Verifica a conexão com Postgres e Mongo.
 * Retorna { status: "ok", database: "connected" } quando ambos respondem.
 */
export async function healthCheck(_request: FastifyRequest, reply: FastifyReply) {
  try {
    await Promise.all([checkPostgres(), checkMongo()]);
    return reply.status(200).send({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    _request.log.error(error, 'Healthcheck falhou');
    return reply.status(503).send({
      status: 'error',
      database: 'disconnected',
    });
  }
}
