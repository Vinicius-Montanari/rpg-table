import { z } from 'zod';

export const createSheetSchema = z.object({
  campaignId: z.string().min(1, 'campaignId obrigatório'),
  name: z.string().trim().min(1, 'name obrigatório').max(120),
  system: z.string().trim().max(40).optional(),
  ownerId: z.string().optional(), // se != usuário logado, exige ser GM
});

// PUT: qualquer subconjunto dos campos editáveis do JSON.
export const updateSheetSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    system: z.string().trim().max(40).optional(),
    isPublic: z.boolean().optional(),
    attributes: z.record(z.string(), z.object({ value: z.number(), modifier: z.number() })).optional(),
    derivedStats: z.record(z.string(), z.unknown()).optional(),
    inventory: z.array(z.unknown()).optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nada para atualizar' });

export type CreateSheetInput = z.infer<typeof createSheetSchema>;
export type UpdateSheetInput = z.infer<typeof updateSheetSchema>;
