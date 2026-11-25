import { z } from 'zod';
export const centavos = z.number().int().safe();
export const id = z.number().int().positive().safe();
export const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
export const rango = z.object({ desde: fecha, hasta: fecha }).strict().refine(value => value.desde <= value.hasta, {
  path: ['hasta'],
});

export type Id = z.infer<typeof id>;
export type Fecha = z.infer<typeof fecha>;
export type Centavos = z.infer<typeof centavos>;
export type Rango = z.infer<typeof rango>;
