import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { createSheetSchema, saveTemplateSchema, updateSheetSchema } from '../schemas/sheet.schema.js';
import { findCampaignById, getMemberRole, hpVisibilityOf } from '../models/campaign.model.js';
import {
  createSheet,
  deleteSheet,
  getSheetById,
  listSheetsByCampaign,
  listSheetsByOwner,
  updateSheet,
} from '../models/sheet.model.js';
import { createTemplate, getTemplateById, listTemplatesByOwner } from '../models/sheet-template.model.js';
import type { SheetSection } from '../sheets/templates.js';
import { redactPartyMember, toPartyMember } from '../sheets/party.js';

/** POST /api/sheets — cria ficha (pessoal se sem campaignId). */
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
  let ownerId = userId;

  if (data.campaignId) {
    const role = await getMemberRole(data.campaignId, userId);
    if (!role) return reply.status(403).send({ error: 'Você não participa desta campanha' });
    ownerId = data.ownerId ?? userId;
    if (ownerId !== userId && role !== 'GM') {
      return reply.status(403).send({ error: 'Apenas o GM cria fichas para outros jogadores' });
    }
  }

  // Template de usuário (tpl-...): usa as seções salvas; senão built-in (dnd5e/custom).
  let sections;
  if (data.templateKey && data.templateKey.startsWith('tpl-')) {
    const tpl = await getTemplateById(data.templateKey);
    if (tpl && tpl.ownerId === userId) sections = tpl.sections;
  }

  const sheet = await createSheet({
    campaignId: data.campaignId ?? null,
    ownerId,
    name: data.name,
    system: data.system,
    templateKey: data.templateKey,
    sections,
  });
  return reply.status(201).send({ sheet });
}

/** GET /api/sheets — biblioteca pessoal (todas as fichas do usuário). */
export async function listMine(request: FastifyRequest, reply: FastifyReply) {
  const sheets = await listSheetsByOwner(request.authUser!.id);
  return reply.status(200).send({ sheets });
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

/** GET /api/campaigns/:id/party — resumo de todos os personagens, para o painel do grupo. */
export async function listParty(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const campaignId = request.params.id;
  const role = await getMemberRole(campaignId, request.authUser!.id);
  if (!role) return reply.status(403).send({ error: 'Você não participa desta campanha' });

  const sheets = await listSheetsByCampaign(campaignId);
  const campaign = await findCampaignById(campaignId);
  const viewer = { userId: request.authUser!.id, isGm: role === 'GM' };
  const visibility = hpVisibilityOf(campaign?.settings);
  return reply.status(200).send({ party: sheets.map((s) => redactPartyMember(toPartyMember(s), viewer, visibility)) });
}

/** GET /api/sheets/:id */
export async function get(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const userId = request.authUser!.id;
  const sheet = await getSheetById(request.params.id);
  if (!sheet) return reply.status(404).send({ error: 'Ficha não encontrada' });

  const role = sheet.campaignId ? await getMemberRole(sheet.campaignId, userId) : null;
  const canView = sheet.ownerId === userId || role === 'GM' || sheet.isPublic;
  if (!canView) return reply.status(403).send({ error: 'Sem permissão para ver esta ficha' });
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

  const role = sheet.campaignId ? await getMemberRole(sheet.campaignId, userId) : null;
  const canEdit = sheet.ownerId === userId || role === 'GM';
  if (!canEdit) return reply.status(403).send({ error: 'Sem permissão para editar esta ficha' });

  const updated = await updateSheet(request.params.id, data);
  return reply.status(200).send({ sheet: updated });
}

/** DELETE /api/sheets/:id */
export async function remove(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const userId = request.authUser!.id;
  const sheet = await getSheetById(request.params.id);
  if (!sheet) return reply.status(404).send({ error: 'Ficha não encontrada' });

  const role = sheet.campaignId ? await getMemberRole(sheet.campaignId, userId) : null;
  const canEdit = sheet.ownerId === userId || role === 'GM';
  if (!canEdit) return reply.status(403).send({ error: 'Sem permissão para excluir esta ficha' });

  await deleteSheet(request.params.id);
  return reply.status(200).send({ ok: true });
}

/** GET /api/sheet-templates — built-in + modelos do usuário. */
export async function listTemplates(request: FastifyRequest, reply: FastifyReply) {
  const mine = await listTemplatesByOwner(request.authUser!.id);
  const templates = [
    { key: 'dnd5e', name: 'D&D 5e', builtin: true },
    { key: 'custom', name: 'Personalizada', builtin: true },
    ...mine.map((t) => ({ key: t._id, name: t.name, builtin: false })),
  ];
  return reply.status(200).send({ templates });
}

/** POST /api/sheet-templates — salva uma estrutura de seções como modelo reutilizável. */
export async function saveTemplate(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = saveTemplateSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }
  const template = await createTemplate({
    ownerId: request.authUser!.id,
    name: data.name,
    sections: data.sections as unknown as SheetSection[],
  });
  return reply.status(201).send({ template });
}
