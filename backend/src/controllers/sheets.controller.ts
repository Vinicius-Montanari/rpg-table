import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { createSheetSchema, updateSheetSchema } from '../schemas/sheet.schema.js';
import { getMemberRole } from '../models/campaign.model.js';
import {
  createSheet,
  getSheetById,
  listSheetsByCampaign,
  updateSheet,
} from '../models/sheet.model.js';

/** POST /api/sheets */
export async function create(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = createSheetSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  const userId = request.authUser!.id;

  // Só membros da campanha podem criar fichas nela (validação no PostgreSQL).
  const role = await getMemberRole(data.campaignId, userId);
  if (!role) {
    return reply.status(403).send({ error: 'Você não participa desta campanha' });
  }

  // Por padrão a ficha é do próprio usuário; criar para outro exige ser GM.
  const ownerId = data.ownerId ?? userId;
  if (ownerId !== userId && role !== 'GM') {
    return reply.status(403).send({ error: 'Apenas o GM cria fichas para outros jogadores' });
  }

  const sheet = await createSheet({
    campaignId: data.campaignId,
    ownerId,
    name: data.name,
    system: data.system,
  });
  return reply.status(201).send({ sheet });
}

/** GET /api/campaigns/:id/sheets — fichas visíveis ao usuário na campanha. */
export async function listForCampaign(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const userId = request.authUser!.id;
  const campaignId = request.params.id;
  const role = await getMemberRole(campaignId, userId);
  if (!role) return reply.status(403).send({ error: 'Você não participa desta campanha' });

  const all = await listSheetsByCampaign(campaignId);
  const visible = role === 'GM' ? all : all.filter((s) => s.ownerId === userId || s.isPublic);
  return reply.status(200).send({ sheets: visible });
}

/** GET /api/sheets/:id */
export async function get(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const userId = request.authUser!.id;
  const sheet = await getSheetById(request.params.id);
  if (!sheet) return reply.status(404).send({ error: 'Ficha não encontrada' });

  const role = await getMemberRole(sheet.campaignId, userId);
  const canView = sheet.ownerId === userId || role === 'GM' || sheet.isPublic;
  if (!canView) {
    return reply.status(403).send({ error: 'Sem permissão para ver esta ficha' });
  }
  return reply.status(200).send({ sheet });
}

/** PUT /api/sheets/:id */
export async function update(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  let data;
  try {
    data = updateSheetSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  const userId = request.authUser!.id;
  const sheet = await getSheetById(request.params.id);
  if (!sheet) return reply.status(404).send({ error: 'Ficha não encontrada' });

  const role = await getMemberRole(sheet.campaignId, userId);
  const canEdit = sheet.ownerId === userId || role === 'GM';
  if (!canEdit) {
    return reply.status(403).send({ error: 'Sem permissão para editar esta ficha' });
  }

  const updated = await updateSheet(request.params.id, data);
  return reply.status(200).send({ sheet: updated });
}
