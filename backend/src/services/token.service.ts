import { redis } from '../config/redis.js';
import { env } from '../config/env.js';
import { signAccessToken, signRefreshToken } from '../config/jwt.js';

const refreshKey = (userId: string) => `refresh:${userId}`;
const refreshTtlSeconds = () => env.jwt.refreshExpiresDays * 24 * 60 * 60;

/**
 * Gera um novo par de tokens e persiste o refresh token no Redis,
 * associado ao ID do usuário (sessão única ativa por usuário).
 */
export async function issueTokenPair(userId: string) {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);
  await redis.set(refreshKey(userId), refreshToken, 'EX', refreshTtlSeconds());
  return { accessToken, refreshToken };
}

/** Confere se o refresh token informado é o atualmente válido no Redis. */
export async function isRefreshTokenValid(userId: string, token: string): Promise<boolean> {
  const stored = await redis.get(refreshKey(userId));
  return stored !== null && stored === token;
}

/** Revoga o refresh token do usuário (logout). */
export async function revokeRefreshToken(userId: string): Promise<void> {
  await redis.del(refreshKey(userId));
}
