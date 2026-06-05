import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { createMonsterSchema, updateMonsterSchema } from '../schemas/monster.schema.js';
import { getMemberRole } from '../models/campaign.model.js';
import {
  createMonster,
  deleteMonster,
  getMonster,
  listMonsters,
  updateMonster,
} from '../models/monster.model.js';

/** Garante que o usuário é membro (e opcionalmente GM) da campanha. */
async function ensureRole(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
  requireGm: boolean,
) {
  const role = await getMemberRole(request.params.id, request.authUser!.id);
  if (!role) {
    reply.status(403).send({ error: 'Você não participa desta campanha' });
    return null;
  }
  if (requireGm && role !== 'GM') {
    reply.status(403).send({ error: 'Apenas o GM gerencia o bestiário' });
    return null;
  }
  return role;
}

/** GET /api/campaigns/:id/monsters — membros da campanha podem listar. */
export async function list(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  if (!(await ensureRole(request, reply, false))) return;
  const monsters = await listMonsters(request.params.id);
  return reply.status(200).send({ monsters });
}

/** POST /api/campaigns/:id/monsters — GM cria. */
export async function create(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  if (!(await ensureRole(request, reply, true))) return;
  let data;
  try {
    data = createMonsterSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    throw err;
  }
  const monster = await createMonster({
    campaignId: request.params.id,
    ownerId: request.authUser!.id,
    name: data.name,
    kind: data.kind,
  });
  return reply.status(201).send({ monster });
}

/** PUT /api/campaigns/:id/monsters/:mid — GM edita. */
export async function update(
  request: FastifyRequest<{ Params: { id: string; mid: string } }>,
  reply: FastifyReply,
) {
  if (!(await ensureRole(request, reply, true))) return;
  let data;
  try {
    data = updateMonsterSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    throw err;
  }
  const existing = await getMonster(request.params.mid);
  if (!existing || existing.campaignId !== request.params.id) {
    return reply.status(404).send({ error: 'Monstro não encontrado' });
  }
  const monster = await updateMonster(request.params.mid, data);
  return reply.status(200).send({ monster });
}

/** DELETE /api/campaigns/:id/monsters/:mid — GM remove. */
export async function remove(
  request: FastifyRequest<{ Params: { id: string; mid: string } }>,
  reply: FastifyReply,
) {
  if (!(await ensureRole(request, reply, true))) return;
  const existing = await getMonster(request.params.mid);
  if (!existing || existing.campaignId !== request.params.id) {
    return reply.status(404).send({ error: 'Monstro não encontrado' });
  }
  await deleteMonster(request.params.mid);
  return reply.status(200).send({ ok: true });
}
