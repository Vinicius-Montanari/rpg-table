import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { createCampaignSchema, joinCampaignSchema } from '../schemas/campaign.schema.js';
import {
  addPlayer,
  createCampaign,
  deleteCampaign,
  findByInviteCode,
  findCampaignById,
  getMemberRole,
  listCampaignsForUser,
} from '../models/campaign.model.js';
import { cleanupCampaignData } from '../services/campaign-cleanup.service.js';

/** POST /api/campaigns */
export async function create(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = createCampaignSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  const campaign = await createCampaign({
    name: data.name,
    description: data.description ?? null,
    creatorId: request.authUser!.id,
    system: data.system,
  });

  return reply.status(201).send({ campaign: { ...campaign, role: 'GM' as const } });
}

/** GET /api/campaigns */
export async function list(request: FastifyRequest, reply: FastifyReply) {
  const campaigns = await listCampaignsForUser(request.authUser!.id);
  return reply.status(200).send({ campaigns });
}

/** POST /api/campaigns/join */
export async function join(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = joinCampaignSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  const campaign = await findByInviteCode(data.invite_code);
  if (!campaign) {
    return reply.status(404).send({ error: 'Código de convite inválido' });
  }

  const added = await addPlayer(campaign.id, request.authUser!.id);
  if (!added) {
    return reply.status(409).send({ error: 'Você já participa desta campanha' });
  }

  return reply.status(200).send({ campaign: { ...campaign, role: 'PLAYER' as const } });
}

/** DELETE /api/campaigns/:id */
export async function remove(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const { id } = request.params;

  const campaign = await findCampaignById(id);
  if (!campaign) {
    return reply.status(404).send({ error: 'Campanha não encontrada' });
  }

  const role = await getMemberRole(id, request.authUser!.id);
  if (role !== 'GM') {
    return reply.status(403).send({ error: 'Apenas o Mestre (GM) pode deletar a campanha' });
  }

  // Remove dados satélite (Mongo/Redis) antes de apagar do Postgres.
  await cleanupCampaignData(id);
  await deleteCampaign(id); // cascade remove os membros

  return reply.status(200).send({ message: 'Campanha deletada com sucesso' });
}
