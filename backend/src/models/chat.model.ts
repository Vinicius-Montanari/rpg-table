import { connectMongo } from '../config/mongo.js';
import type { RollResult } from '../dice/parser.js';

export type ChatMessageType = 'chat' | 'dice' | 'whisper';

export interface ChatMessage {
  campaignId: string;
  type: ChatMessageType;
  userId: string;
  username: string;
  content: string;
  /** Detalhes da rolagem (apenas type='dice'). */
  roll?: RollResult;
  /** Destinatários autorizados a ver (apenas type='whisper'). */
  recipients?: string[];
  /** Nome da ação que gerou a rolagem ("Adaga — acerto"). */
  label?: string;
  /** Rolagem feita com /gmroll: só quem rolou e o mestre veem. */
  secret?: boolean;
  createdAt: Date;
}

const COLLECTION = 'chat_logs';
const HISTORY_LIMIT = 50;

let indexesReady = false;

async function collection() {
  const db = await connectMongo();
  const col = db.collection<ChatMessage>(COLLECTION);
  if (!indexesReady) {
    // Indexada por campanha + tempo (RF11/RF13).
    await col.createIndex({ campaignId: 1, createdAt: -1 });
    indexesReady = true;
  }
  return col;
}

/** Persiste uma mensagem e devolve o documento com o createdAt aplicado. */
export async function saveMessage(message: ChatMessage): Promise<ChatMessage> {
  const col = await collection();
  await col.insertOne({ ...message });
  return message;
}

/**
 * Retorna as últimas mensagens (até 50) de uma campanha, em ordem cronológica,
 * respeitando a privacidade: mensagem com recipients (sussurro, /gmroll) só aparece para quem está na lista.
 */
export async function getRecentMessages(
  campaignId: string,
  userId: string,
  limit = HISTORY_LIMIT,
): Promise<ChatMessage[]> {
  const col = await collection();
  const docs = await col
    .find({
      campaignId,
      $or: [{ recipients: { $exists: false } }, { recipients: userId }],
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  // Remove o _id do Mongo e devolve em ordem cronológica (mais antigo -> recente).
  return docs.map(({ _id, ...rest }) => rest as ChatMessage).reverse();
}

/** Remove todo o histórico de chat de uma campanha (usado no cleanup). */
export async function deleteCampaignMessages(campaignId: string): Promise<void> {
  const col = await collection();
  await col.deleteMany({ campaignId });
}
