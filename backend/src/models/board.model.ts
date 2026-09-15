import { randomUUID } from 'node:crypto';
import { redis } from '../config/redis.js';
import { connectMongo } from '../config/mongo.js';
import { noCombat, removeFromCombat, type CombatState } from '../combat/combat.js';

export interface GridConfig {
  enabled: boolean;
  size: number;
  color: string;
}

export interface Token {
  id: string;
  name: string;
  imageUrl: string;
  x: number;
  y: number;
  ownerId: string;
  /** Tamanho em células (1 = 1x1). */
  size?: number;
  /** Vínculo opcional com uma ficha de personagem (Fase 4). */
  characterSheetId?: string;
  /** Criatura do bestiário que originou o token. */
  monsterId?: string;
  /** Oculto dos jogadores (modo oculto do mestre). */
  hidden?: boolean;
}

export interface BoardState {
  mapUrl: string | null;
  grid: GridConfig;
  fogOfWarRevealed: unknown[];
  tokens: Token[];
  combat?: CombatState;
}

const boardKey = (campaignId: string) => `campaign_board:${campaignId}`;
const MONGO_COLLECTION = 'campaign_boards';

/** Campanhas com estado alterado e ainda não persistido no Mongo. */
const dirty = new Set<string>();

/**
 * Lock por campanha: serializa os ciclos read-modify-write do estado do
 * tabuleiro, evitando lost updates quando vários jogadores movem tokens
 * simultaneamente (servidor single-process).
 */
const locks = new Map<string, Promise<unknown>>();

function withBoardLock<T>(campaignId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(campaignId) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  // Mantém a cadeia viva mesmo se uma operação falhar.
  locks.set(
    campaignId,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}

export type MoveResult =
  | { ok: true; token: Token }
  | { ok: false; reason: 'not_found' | 'forbidden' };

export function defaultBoard(): BoardState {
  return {
    mapUrl: null,
    grid: { enabled: true, size: 50, color: '#cccccc' },
    fogOfWarRevealed: [],
    tokens: [],
  };
}

/** Lê o estado do tabuleiro do Redis (ou retorna o estado padrão). */
export async function getBoard(campaignId: string): Promise<BoardState> {
  const raw = await redis.get(boardKey(campaignId));
  if (!raw) return defaultBoard();
  try {
    return JSON.parse(raw) as BoardState;
  } catch {
    return defaultBoard();
  }
}

/** Grava o estado no Redis e marca a campanha como "suja" para persistência. */
export async function saveBoard(campaignId: string, state: BoardState): Promise<void> {
  await redis.set(boardKey(campaignId), JSON.stringify(state));
  dirty.add(campaignId);
}

// --- Mutações de alto nível (usadas pelos handlers, sob lock por campanha) ---

/**
 * Move um token validando permissão: jogador só move o próprio token;
 * o GM move qualquer um.
 */
export function moveToken(
  campaignId: string,
  tokenId: string,
  x: number,
  y: number,
  requesterId: string,
  isGm: boolean,
): Promise<MoveResult> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    const token = board.tokens.find((t) => t.id === tokenId);
    if (!token) return { ok: false, reason: 'not_found' } as const;
    if (!isGm && token.ownerId !== requesterId) {
      return { ok: false, reason: 'forbidden' } as const;
    }
    token.x = x;
    token.y = y;
    await saveBoard(campaignId, board);
    return { ok: true, token } as const;
  });
}

export function addToken(
  campaignId: string,
  token: Omit<Token, 'id'> & { id?: string },
): Promise<Token> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    const full: Token = { id: token.id ?? `token-${randomUUID()}`, size: 1, ...token } as Token;
    board.tokens.push(full);
    await saveBoard(campaignId, board);
    return full;
  });
}

export function removeToken(campaignId: string, tokenId: string): Promise<boolean> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    const before = board.tokens.length;
    board.tokens = board.tokens.filter((t) => t.id !== tokenId);
    const removed = board.tokens.length < before;
    if (removed) {
      if (board.combat) board.combat = removeFromCombat(board.combat, tokenId);
      await saveBoard(campaignId, board);
    }
    return removed;
  });
}

export function updateFog(campaignId: string, revealed: unknown[]): Promise<void> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    board.fogOfWarRevealed = revealed;
    await saveBoard(campaignId, board);
  });
}

export function setMap(campaignId: string, mapUrl: string): Promise<BoardState> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    board.mapUrl = mapUrl;
    await saveBoard(campaignId, board);
    return board;
  });
}

export function updateGrid(campaignId: string, grid: Partial<GridConfig>): Promise<BoardState> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    board.grid = { ...board.grid, ...grid };
    await saveBoard(campaignId, board);
    return board;
  });
}

export function setTokenHidden(campaignId: string, tokenId: string, hidden: boolean): Promise<Token | null> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    const token = board.tokens.find((t) => t.id === tokenId);
    if (!token) return null;
    token.hidden = hidden;
    await saveBoard(campaignId, board);
    return token;
  });
}

/** Altera o combate sob o lock da campanha e devolve o tabuleiro atualizado. */
export function mutateCombat(campaignId: string, fn: (combat: CombatState, board: BoardState) => CombatState): Promise<BoardState> {
  return withBoardLock(campaignId, async () => {
    const board = await getBoard(campaignId);
    board.combat = fn(board.combat ?? noCombat(), board);
    await saveBoard(campaignId, board);
    return board;
  });
}

// --- Persistência no MongoDB (durabilidade caso o Redis reinicie) ---

export async function persistBoard(campaignId: string): Promise<void> {
  const state = await getBoard(campaignId);
  const db = await connectMongo();
  await db
    .collection(MONGO_COLLECTION)
    .updateOne(
      { campaignId },
      { $set: { campaignId, state, updatedAt: new Date() } },
      { upsert: true },
    );
}

/** Persiste no Mongo todas as campanhas marcadas como sujas. Retorna a contagem. */
export async function flushDirtyBoards(): Promise<number> {
  const ids = [...dirty];
  dirty.clear();
  for (const id of ids) {
    try {
      await persistBoard(id);
    } catch {
      dirty.add(id); // recoloca para tentar de novo no próximo ciclo
    }
  }
  return ids.length;
}

export async function getPersistedBoard(campaignId: string): Promise<BoardState | null> {
  const db = await connectMongo();
  const doc = await db.collection(MONGO_COLLECTION).findOne({ campaignId });
  return (doc?.state as BoardState) ?? null;
}

export async function deleteCampaignBoard(campaignId: string): Promise<void> {
  await redis.del(boardKey(campaignId));
  const db = await connectMongo();
  await db.collection(MONGO_COLLECTION).deleteMany({ campaignId });
}

/**
 * Worker que persiste periodicamente os tabuleiros sujos no Mongo.
 * O timer usa unref() para não impedir o encerramento do processo.
 */
export function startBoardPersistenceWorker(intervalMs = 10_000): NodeJS.Timeout {
  const handle = setInterval(() => {
    void flushDirtyBoards();
  }, intervalMs);
  handle.unref?.();
  return handle;
}
