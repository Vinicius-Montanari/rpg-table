import type { FastifyReply, FastifyRequest } from 'fastify';
import { findById, toPublicUser } from '../models/user.model.js';

/** GET /api/users/me (protegida) */
export async function me(request: FastifyRequest, reply: FastifyReply) {
  // authUser é garantido pelo middleware authenticate.
  const userId = request.authUser!.id;

  const user = await findById(userId);
  if (!user) {
    return reply.status(401).send({ error: 'Usuário não encontrado' });
  }

  return reply.status(200).send({ user: toPublicUser(user) });
}
