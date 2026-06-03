import type { FastifyReply, FastifyRequest } from 'fastify';
import { verifyAccessToken } from '../config/jwt.js';

/**
 * preHandler que valida o Bearer Token no header Authorization.
 * Em caso de ausência/invalidez/expiração, responde 401.
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Token de acesso ausente' });
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = verifyAccessToken(token);
    request.authUser = { id: payload.sub };
  } catch {
    return reply.status(401).send({ error: 'Token inválido ou expirado' });
  }
}
