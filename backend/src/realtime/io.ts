import type { Server } from 'socket.io';

/** Referência global ao servidor Socket.IO, para uso fora dos handlers (ex.: rotas REST). */
let ioRef: Server | null = null;

export function setIO(io: Server) {
  ioRef = io;
}

export function getIO(): Server | null {
  return ioRef;
}
