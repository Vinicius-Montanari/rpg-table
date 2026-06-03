import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    /** Usuário autenticado, populado pelo middleware authenticate. */
    authUser?: { id: string };
  }
}
