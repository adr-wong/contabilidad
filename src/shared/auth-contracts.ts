import { z } from 'zod';

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: { codigo: string; mensaje: string; campo?: string } };
const usuario = z.string().regex(/^[A-Za-z0-9._-]{3,50}$/).transform((value) => value.toLowerCase());
const clave = z.string().min(12).max(128);
export const empresaInSchema = z.object({ nombre: z.string().trim().min(1).max(150), moneda: z.literal('USD'), ejercicioInicial: z.number().int().min(1900).max(9999) }).strict();
export const adminInSchema = z.object({ usuario, clave, roles: z.array(z.never()).length(0) }).strict();
export const loginInSchema = z.object({ usuario, clave }).strict();
export type EmpresaIn = z.infer<typeof empresaInSchema>;
export type AdminIn = z.infer<typeof adminInSchema>;
export type LoginIn = z.infer<typeof loginInSchema>;
export type Sesion = { usuarioId: number; usuario: string; roles: number[]; permisos: string[]; expiraEn: string };
export type EmpresaOut = { id: number; nombre: string; moneda: string; ejercicioInicial: number; revisionLibro: number };
