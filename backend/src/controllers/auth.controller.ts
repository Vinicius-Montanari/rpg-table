import type { FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import { ZodError } from 'zod';
import { loginSchema, refreshSchema, registerSchema } from '../schemas/auth.schema.js';
import {
  createUser,
  findByEmail,
  findById,
  findByUsername,
  toPublicUser,
} from '../models/user.model.js';
import { verifyRefreshToken } from '../config/jwt.js';
import { issueTokenPair, isRefreshTokenValid } from '../services/token.service.js';

const SALT_ROUNDS = 10;

/** POST /api/auth/register */
export async function register(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = registerSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  // E-mail e username devem ser únicos.
  if (await findByEmail(data.email)) {
    return reply.status(400).send({ error: 'E-mail já cadastrado' });
  }
  if (await findByUsername(data.username)) {
    return reply.status(400).send({ error: 'Username já cadastrado' });
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  try {
    const user = await createUser({
      username: data.username,
      name: data.name,
      email: data.email,
      passwordHash,
    });
    return reply.status(201).send({ user: toPublicUser(user) });
  } catch (err: any) {
    // 23505 = unique_violation (corrida entre o check e o insert)
    if (err?.code === '23505') {
      return reply.status(400).send({ error: 'E-mail ou username já cadastrado' });
    }
    throw err;
  }
}

/** POST /api/auth/login */
export async function login(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = loginSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  const user = await findByEmail(data.email);
  if (!user) {
    return reply.status(401).send({ error: 'Credenciais inválidas' });
  }

  const ok = await bcrypt.compare(data.password, user.password_hash);
  if (!ok) {
    return reply.status(401).send({ error: 'Credenciais inválidas' });
  }

  const tokens = await issueTokenPair(user.id);
  return reply.status(200).send({ user: toPublicUser(user), ...tokens });
}

/** POST /api/auth/refresh */
export async function refresh(request: FastifyRequest, reply: FastifyReply) {
  let data;
  try {
    data = refreshSchema.parse(request.body);
  } catch (err) {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'Dados inválidos', details: err.issues });
    }
    throw err;
  }

  let payload;
  try {
    payload = verifyRefreshToken(data.refreshToken);
  } catch {
    return reply.status(401).send({ error: 'Refresh token inválido ou expirado' });
  }

  // Confere contra o Redis (token rotacionado/revogado não é mais aceito).
  if (!(await isRefreshTokenValid(payload.sub, data.refreshToken))) {
    return reply.status(401).send({ error: 'Refresh token inválido ou expirado' });
  }

  const user = await findById(payload.sub);
  if (!user) {
    return reply.status(401).send({ error: 'Usuário não encontrado' });
  }

  const tokens = await issueTokenPair(user.id);
  return reply.status(200).send({ ...tokens });
}
