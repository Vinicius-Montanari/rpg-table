import { pgPool } from '../config/postgres.js';

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

/** Dados públicos do usuário (sem o hash da senha). */
export type PublicUser = Omit<User, 'password_hash'>;

export function toPublicUser(user: User): PublicUser {
  const { password_hash, ...rest } = user;
  return rest;
}

export async function findByEmail(email: string): Promise<User | null> {
  const { rows } = await pgPool.query<User>(
    'SELECT * FROM users WHERE email = $1',
    [email.toLowerCase()],
  );
  return rows[0] ?? null;
}

export async function findByUsername(username: string): Promise<User | null> {
  const { rows } = await pgPool.query<User>(
    'SELECT * FROM users WHERE username = $1',
    [username],
  );
  return rows[0] ?? null;
}

export async function findById(id: string): Promise<User | null> {
  const { rows } = await pgPool.query<User>(
    'SELECT * FROM users WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

export async function createUser(input: {
  username: string;
  name: string;
  email: string;
  passwordHash: string;
}): Promise<User> {
  const { rows } = await pgPool.query<User>(
    `INSERT INTO users (username, name, email, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [input.username, input.name, input.email.toLowerCase(), input.passwordHash],
  );
  return rows[0];
}
