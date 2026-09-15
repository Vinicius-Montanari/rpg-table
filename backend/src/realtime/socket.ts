import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { verifyAccessToken } from '../config/jwt.js';
import { getMemberRole, type CampaignRole } from '../models/campaign.model.js';
import { findById } from '../models/user.model.js';
import { redis } from '../config/redis.js';
import { registerChatHandlers, sendChatHistory } from './chat.js';
import { registerBoardHandlers } from './board.js';
import { registerSheetHandlers } from './sheets.js';
import { getBoard } from '../models/board.model.js';
import { boardForViewer } from '../board/visibility.js';
import { setIO } from './io.js';

/** Key do Set de presença (usuários online) de uma campanha. */
export const onlineUsersKey = (campaignId: string) => `campaign:${campaignId}:online_users`;

/** Nome da sala (room do Socket.IO) de uma campanha. */
export const roomName = (campaignId: string) => `campaign:${campaignId}`;

export interface SocketData {
  userId: string;
  /** Carregado de forma lazy (ver ensureUsername em chat.ts). */
  username?: string;
  campaigns: Set<string>;
  /** Papel em cada campanha em que entrou. */
  roles: Map<string, CampaignRole>;
}

/** Presença em memória: campanha -> (userId -> username) dos usuários online. */
const presence = new Map<string, Map<string, string>>();

function broadcastPresence(io: Server, campaignId: string) {
  const m = presence.get(campaignId);
  const online = m ? [...m.entries()].map(([userId, username]) => ({ userId, username })) : [];
  io.to(roomName(campaignId)).emit('presence', { campaignId, online });
}

/**
 * Anexa o servidor Socket.IO ao servidor HTTP do Fastify.
 *
 * - Autentica o handshake via JWT; conexões sem token válido são rejeitadas.
 * - `join_campaign`: valida membership, entra na sala, registra presença no
 *   Redis e envia o histórico recente do chat.
 * - `send_message`: roteado para rolagem/sussurro/mensagem normal (ver chat.ts).
 * - Eventos são isolados por sala; no disconnect remove a presença.
 */
export function attachRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, { cors: { origin: true } });
  setIO(io);

  // --- Autenticação do handshake ---
  io.use((socket, next) => {
    const raw = socket.handshake.auth?.token ?? socket.handshake.query?.token;
    const token = Array.isArray(raw) ? raw[0] : raw;
    if (!token || typeof token !== 'string') {
      return next(new Error('Unauthorized'));
    }
    try {
      const payload = verifyAccessToken(token);
      const data = socket.data as SocketData;
      data.userId = payload.sub;
      data.campaigns = new Set<string>();
      data.roles = new Map();
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const data = socket.data as SocketData;

    // Listeners são registrados de forma SÍNCRONA (sem await antes) para não
    // perder eventos emitidos pelo cliente logo após o connect.
    registerChatHandlers(io, socket);
    registerBoardHandlers(io, socket);
    registerSheetHandlers(io, socket);

    // Entrar numa campanha (sala + presença + histórico).
    socket.on('join_campaign', async (payload, ack?: (res: unknown) => void) => {
      const campaignId = typeof payload === 'string' ? payload : payload?.campaignId;
      if (!campaignId) {
        ack?.({ ok: false, error: 'campaignId obrigatório' });
        return;
      }

      const role = await getMemberRole(campaignId, data.userId);
      if (!role) {
        ack?.({ ok: false, error: 'Você não participa desta campanha' });
        return;
      }

      await socket.join(roomName(campaignId));
      data.campaigns.add(campaignId);
      data.roles.set(campaignId, role);
      await redis.sadd(onlineUsersKey(campaignId), data.userId);

      // Presença com nome (carrega o username se ainda não estiver em cache).
      if (!data.username) {
        const u = await findById(data.userId);
        data.username = u?.username ?? 'desconhecido';
      }
      if (!presence.has(campaignId)) presence.set(campaignId, new Map());
      presence.get(campaignId)!.set(data.userId, data.username);

      ack?.({ ok: true, role });
      socket.to(roomName(campaignId)).emit('user_joined', { userId: data.userId });
      broadcastPresence(io, campaignId);

      // RF13: ao entrar, recebe as últimas 50 mensagens.
      await sendChatHistory(socket, campaignId, data.userId);

      // Estado atual do tabuleiro (mapa, grid, tokens, fog) para renderização.
      socket.emit('board_state', { campaignId, board: boardForViewer(await getBoard(campaignId), role === 'GM') });
    });

    // Evento genérico de campanha — re-broadcast restrito à sala (isolamento).
    socket.on('campaign_event', (payload) => {
      const campaignId = payload?.campaignId;
      if (!campaignId || !data.campaigns.has(campaignId)) return;
      io.to(roomName(campaignId)).emit('campaign_event', { userId: data.userId, ...payload });
    });

    socket.on('disconnect', async () => {
      for (const campaignId of data.campaigns) {
        try {
          await redis.srem(onlineUsersKey(campaignId), data.userId);
          presence.get(campaignId)?.delete(data.userId);
          socket.to(roomName(campaignId)).emit('user_left', { userId: data.userId });
          broadcastPresence(io, campaignId);
        } catch {
          /* tolerante a falhas durante o shutdown */
        }
      }
    });
  });

  return io;
}
