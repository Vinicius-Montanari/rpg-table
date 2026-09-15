import { z } from 'zod';

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter ao menos 2 caracteres').max(150),
  description: z.string().trim().max(5000).optional(),
  system: z.enum(['dnd5e', 'custom']).optional(),
  settings: z.object({ hpVisibility: z.enum(['numbers', 'bar', 'hidden']).optional() }).optional(),
});

export const joinCampaignSchema = z.object({
  invite_code: z.string().trim().min(1, 'invite_code obrigatório').max(10),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type JoinCampaignInput = z.infer<typeof joinCampaignSchema>;

export const updateCampaignSettingsSchema = z.object({
  hpVisibility: z.enum(['numbers', 'bar', 'hidden']),
});
