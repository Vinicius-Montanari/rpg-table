import jwt from 'jsonwebtoken';
import { env } from './env.js';

export interface TokenPayload {
  sub: string; // id do usuário
}

/** Gera o Access Token (curta duração, 15min). */
export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpires as jwt.SignOptions['expiresIn'],
  });
}

/** Gera o Refresh Token (longa duração, 7 dias). */
export function signRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.jwt.refreshSecret, {
    expiresIn: `${env.jwt.refreshExpiresDays}d`,
  });
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwt.accessSecret) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwt.refreshSecret) as TokenPayload;
}
