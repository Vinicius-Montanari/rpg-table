import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { getMemberRole } from '../models/campaign.model.js';
import { setMap } from '../models/board.model.js';
import { roomName } from '../realtime/socket.js';
import { getIO } from '../realtime/io.js';
import { storeMapImage } from '../storage/storage.js';

/**
 * POST /api/campaigns/:id/map — upload do mapa de fundo (somente GM).
 * Valida tamanho, comprime para WebP, armazena (local/S3) e propaga a nova URL
 * para o tabuleiro de todos os jogadores da sala.
 */
export async function uploadMap(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const campaignId = request.params.id;
  const userId = request.authUser!.id;

  const role = await getMemberRole(campaignId, userId);
  if (role !== 'GM') {
    return reply.status(403).send({ error: 'Apenas o GM pode enviar o mapa' });
  }

  const file = await request.file();
  if (!file) {
    return reply.status(400).send({ error: 'Nenhum arquivo enviado' });
  }
  if (!file.mimetype.startsWith('image/')) {
    return reply.status(400).send({ error: 'O arquivo deve ser uma imagem' });
  }

  // Lê o buffer respeitando o limite (o multipart também corta no limite).
  const buffer = await file.toBuffer();
  if (buffer.length > env.storage.maxUploadBytes) {
    return reply
      .status(413)
      .send({ error: `Arquivo excede o limite de ${Math.round(env.storage.maxUploadBytes / 1024 / 1024)}MB` });
  }

  const stored = await storeMapImage(buffer);

  // Atualiza o estado do tabuleiro e propaga em tempo real.
  await setMap(campaignId, stored.url);
  getIO()?.to(roomName(campaignId)).emit('board_updated', { mapUrl: stored.url });

  return reply.status(201).send({ mapUrl: stored.url, bytes: stored.bytes });
}
