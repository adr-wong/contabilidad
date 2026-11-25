import { z } from 'zod';
export const sistemaSchema = z.object({ ok: z.literal(true), valor: z.object({ version: z.string(), schemaVersion: z.number().int(), estado: z.string() }) });
export type Sistema = z.infer<typeof sistemaSchema>;
