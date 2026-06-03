import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter ao menos 2 caracteres').max(100),
  username: z
    .string()
    .trim()
    .min(3, 'Username deve ter ao menos 3 caracteres')
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username aceita apenas letras, números e underscore'),
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
  password: z
    .string()
    .min(8, 'Senha deve ter ao menos 8 caracteres')
    .max(72, 'Senha muito longa') // limite do bcrypt
    .regex(/[A-Za-z]/, 'Senha deve conter ao menos uma letra')
    .regex(/[0-9]/, 'Senha deve conter ao menos um número'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken obrigatório'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
