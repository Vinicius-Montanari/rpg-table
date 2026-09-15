import type { Server } from 'socket.io';
import { roomName, type SocketData } from './socket.js';

export interface Viewer {
  userId: string;
  isGm: boolean;
}

/**
 * Envia a cada socket da sala a versão do evento que ele pode ver.
 * `build` devolve null para não enviar nada àquele socket.
 */
export async function emitToViewers(
  io: Server,
  campaignId: string,
  event: string,
  build: (viewer: Viewer) => unknown | null,
  opts: { exceptSocketId?: string } = {},
): Promise<void> {
  const sockets = await io.in(roomName(campaignId)).fetchSockets();
  for (const s of sockets) {
    if (opts.exceptSocketId && s.id === opts.exceptSocketId) continue;
    const data = s.data as SocketData;
    const payload = build({ userId: data.userId, isGm: data.roles?.get(campaignId) === 'GM' });
    if (payload !== null && payload !== undefined) s.emit(event, payload);
  }
}
