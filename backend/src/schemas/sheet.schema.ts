import { z } from 'zod';

export const createSheetSchema = z.object({
  name: z.string().trim().min(1, 'name obrigatório').max(120),
  templateKey: z.string().trim().max(80).optional(),
  system: z.string().trim().max(40).optional(),
  campaignId: z.string().optional(), // ausente = ficha pessoal
  ownerId: z.string().optional(), // se != usuário logado, exige ser GM
});

const fieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  modifier: z.number().optional(),
  ability: z.string().optional(),
  proficient: z.boolean().optional(),
  attackBonus: z.number().optional(),
  damage: z.string().max(40).optional(),
  damageType: z.string().max(40).optional(),
  spellLevel: z.number().int().min(0).max(9).optional(),
  saveAbility: z.string().max(12).optional(),
  saveDc: z.number().int().optional(),
  heal: z.string().max(40).optional(),
  quantity: z.number().int().min(0).optional(),
  max: z.number().optional(),
  spellSlotLevel: z.number().int().min(1).max(9).optional(),
});
const sectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  fields: z.array(fieldSchema),
});

// PUT: qualquer subconjunto dos campos editáveis.
export const updateSheetSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    system: z.string().trim().max(40).optional(),
    templateKey: z.string().trim().max(80).optional(),
    isPublic: z.boolean().optional(),
    sections: z.array(sectionSchema).optional(),
    attributes: z.record(z.string(), z.object({ value: z.number(), modifier: z.number() })).optional(),
    derivedStats: z.record(z.string(), z.unknown()).optional(),
    inventory: z.array(z.unknown()).optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nada para atualizar' });

export const saveTemplateSchema = z.object({
  name: z.string().trim().min(1, 'name obrigatório').max(120),
  sections: z.array(sectionSchema).min(1, 'sections obrigatório'),
});

export type CreateSheetInput = z.infer<typeof createSheetSchema>;
export type UpdateSheetInput = z.infer<typeof updateSheetSchema>;
