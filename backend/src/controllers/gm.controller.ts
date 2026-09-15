import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError, type ZodType } from 'zod';
import { getMemberRole } from '../models/campaign.model.js';
import { getGmHotbar, getGmNotes, saveGmHotbar, saveGmNotes } from '../models/gm.model.js';
import { saveGmHotbarSchema, saveNotesSchema } from '../schemas/gm.schema.js';

type Req = FastifyRequest<{ Params: { id: string } }>;

async function requireGm(request: Req, reply: FastifyReply): Promise<boolean> {
  const role = await getMemberRole(request.params.id, request.authUser!.id);
  if (role === 'GM') return true;
  reply.status(403).send({ error: role ? 'Apenas o mestre acessa este recurso' : 'Você não participa desta campanha' });
  return false;
}

function parse<T>(schema: ZodType<T>, body: unknown, reply: FastifyReply): T | null {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
      return null;
    }
    throw err;
  }
}

/** GET /api/campaigns/:id/notes */
export async function getNotes(request: Req, reply: FastifyReply) {
  if (!(await requireGm(request, reply))) return;
  return reply.status(200).send({ text: await getGmNotes(request.params.id) });
}

/** PUT /api/campaigns/:id/notes */
export async function putNotes(request: Req, reply: FastifyReply) {
  if (!(await requireGm(request, reply))) return;
  const data = parse(saveNotesSchema, request.body, reply);
  if (!data) return;
  await saveGmNotes(request.params.id, data.text);
  return reply.status(200).send({ ok: true });
}

/** GET /api/campaigns/:id/gm-hotbar */
export async function getHotbar(request: Req, reply: FastifyReply) {
  if (!(await requireGm(request, reply))) return;
  return reply.status(200).send({ hotbar: await getGmHotbar(request.params.id, request.authUser!.id) });
}

/** PUT /api/campaigns/:id/gm-hotbar */
export async function putHotbar(request: Req, reply: FastifyReply) {
  if (!(await requireGm(request, reply))) return;
  const data = parse(saveGmHotbarSchema, request.body, reply);
  if (!data) return;
  await saveGmHotbar(request.params.id, request.authUser!.id, data.hotbar);
  return reply.status(200).send({ ok: true });
}
