import { randomBytes } from 'node:crypto';

const IDLE = 30 * 60 * 1000;
const ABSOLUTE = 8 * 60 * 60 * 1000;
type Entry = { usuarioId: number; ultima: number; absoluta: number };
export function createSessions(now: () => number) {
  const entries = new Map<string, Entry>();
  function create(usuarioId: number) {
    const time = now();
    const token = randomBytes(32).toString('hex');
    entries.set(token, { usuarioId, ultima: time, absoluta: time + ABSOLUTE });
    return token;
  }
  function get(token: string | undefined) {
    if (!token) return undefined;
    const entry = entries.get(token);
    if (!entry) return undefined;
    const time = now();
    if (time >= entry.absoluta || time >= entry.ultima + IDLE) { entries.delete(token); return undefined; }
    entry.ultima = time;
    return { usuarioId: entry.usuarioId, expiraEn: new Date(Math.min(entry.absoluta, time + IDLE)).toISOString() };
  }
  function remove(token: string | undefined) { if (token) entries.delete(token); }
  return { create, get, remove };
}
