/** Mensagem legível de um erro desconhecido, com texto de reserva. */
export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}
