import { z } from 'zod';

const labelValue = z.object({ label: z.string(), value: z.union([z.string(), z.number()]) });

export const createMonsterSchema = z.object({
  name: z.string().trim().min(1, 'name obrigatório').max(120),
  kind: z.enum(['monster', 'boss']).optional(),
});

export const updateMonsterSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    kind: z.enum(['monster', 'boss']).optional(),
    imageUrl: z.string().nullable().optional(),
    stats: z.array(labelValue).optional(),
    spells: z.array(z.object({ name: z.string(), description: z.string().optional() })).optional(),
    attacks: z
      .array(
        z.object({
          name: z.string(),
          bonus: z.string().optional(),
          damage: z.string().optional(),
          notes: z.string().optional(),
        }),
      )
      .optional(),
    customFields: z.array(labelValue).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nada para atualizar' });
