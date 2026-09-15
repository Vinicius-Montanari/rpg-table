import { z } from 'zod';

export const saveNotesSchema = z.object({ text: z.string().max(20000) });

export const saveGmHotbarSchema = z.object({ hotbar: z.record(z.string(), z.unknown()) });
