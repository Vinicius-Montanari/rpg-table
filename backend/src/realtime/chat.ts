import type { Server, Socket } from 'socket.io';
import { DiceError, isDiceCommand, rollDice } from '../dice/parser.js';
import { getGmId } from '../models/campaign.model.js';
import { findById, findByUsername } from '../models/user.model.js';
import { getRecentMessages, saveMessage, type ChatMessage } from '../models/chat.model.js';
import { roomName, type SocketData } from './socket.js';

const WHISPER_REGEX = /^\/w\s+(\S+)\s+([\s\S]+)$/;
const GM_ROLL_REGEX = /^\/(gmroll|gr)\b/;

/** Garante que o username do socket está carregado (lazy, uma vez). */
async function ensureUsername(data: SocketData): Promise<string> {
  if (!data.username) {
    const user = await findById(data.userId);
    data.username = user?.username ?? 'desconhecido';
  }
  return data.username;
}

/** Envia o histórico recente (até 50 msgs) ao socket que acabou de entrar. */
export async function sendChatHistory(socket: Socket, campaignId: string, userId: string) {
  try {
    const messages = await getRecentMessages(campaignId, userId);
    socket.emit('chat_history', { campaignId, messages });
  } catch (err) {
    socket.emit('chat_error', { error: 'Falha ao carregar histórico' });
  }
}

/**
 * Registra o handler `send_message`, que roteia entre rolagem (/r),
 * sussurro (/w) e mensagem normal.
 */
export function registerChatHandlers(io: Server, socket: Socket) {
  const data = socket.data as SocketData;

  socket.on('send_message', async (payload, ack?: (res: unknown) => void) => {
    const campaignId: string | undefined = payload?.campaignId;
    const content: string = typeof payload?.content === 'string' ? payload.content : '';
    const label = typeof payload?.label === 'string' && payload.label.trim() ? payload.label.trim().slice(0, 80) : undefined;

    if (!campaignId || !data.campaigns.has(campaignId)) {
      ack?.({ ok: false, error: 'Você não está nesta sala' });
      return;
    }
    if (!content.trim()) {
      ack?.({ ok: false, error: 'Mensagem vazia' });
      return;
    }

    const room = roomName(campaignId);
    const username = await ensureUsername(data);
    const base = {
      campaignId,
      userId: data.userId,
      username,
      createdAt: new Date(),
    };

    // --- Rolagem secreta (/gmroll ou /gr): só quem rolou e o mestre ---
    if (GM_ROLL_REGEX.test(content.trim())) {
      try {
        const roll = rollDice(content.trim().replace(GM_ROLL_REGEX, '/r'));
        const gmId = await getGmId(campaignId);
        const recipients = [...new Set([data.userId, ...(gmId ? [gmId] : [])])];
        const message: ChatMessage = { ...base, type: 'dice', content, roll, recipients, secret: true, ...(label ? { label } : {}) };
        await saveMessage(message);
        const allowed = new Set(recipients);
        for (const s of await io.in(room).fetchSockets()) {
          if (allowed.has((s.data as SocketData).userId)) s.emit('dice_result', message);
        }
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof DiceError ? err.message : 'Rolagem inválida' });
      }
      return;
    }

    // --- Rolagem de dados (/r ou /roll) ---
    if (isDiceCommand(content)) {
      try {
        const roll = rollDice(content);
        const message: ChatMessage = { ...base, type: 'dice', content, roll, ...(label ? { label } : {}) };
        await saveMessage(message);
        io.to(room).emit('dice_result', message);
        ack?.({ ok: true });
      } catch (err) {
        const error = err instanceof DiceError ? err.message : 'Rolagem inválida';
        ack?.({ ok: false, error });
      }
      return;
    }

    // --- Sussurro (/w username mensagem) ---
    if (content.trim().startsWith('/w')) {
      const m = WHISPER_REGEX.exec(content.trim());
      if (!m) {
        ack?.({ ok: false, error: 'Uso: /w <username> <mensagem>' });
        return;
      }
      const targetUsername = m[1];
      const text = m[2];

      const target = await findByUsername(targetUsername);
      if (!target) {
        ack?.({ ok: false, error: 'Usuário do sussurro não encontrado' });
        return;
      }

      const gmId = await getGmId(campaignId);
      // Destinatários: remetente, alvo e o GM da mesa.
      const recipients = [...new Set([data.userId, target.id, ...(gmId ? [gmId] : [])])];

      const message: ChatMessage = {
        ...base,
        type: 'whisper',
        content: text,
        recipients,
      };
      await saveMessage(message);

      // Entrega apenas aos sockets (na sala) cujos usuários são destinatários.
      const recipientSet = new Set(recipients);
      const sockets = await io.in(room).fetchSockets();
      const enriched = { ...message, to: targetUsername };
      for (const s of sockets) {
        if (recipientSet.has((s.data as SocketData).userId)) {
          s.emit('whisper_message', enriched);
        }
      }
      ack?.({ ok: true });
      return;
    }

    // --- Mensagem normal ---
    const message: ChatMessage = { ...base, type: 'chat', content };
    await saveMessage(message);
    io.to(room).emit('chat_message', message);
    ack?.({ ok: true });
  });
}
