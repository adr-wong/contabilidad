import { useEffect, useState } from 'react';
import { CLASIFICACIONES, type CuentaOut, type TipoCuenta } from '../shared/catalog-contracts';
import { api, ApiError } from './api';
import { CuentaForm } from './CuentaForm';

type Props = { puedeEditar: boolean; actividad: (signal: AbortSignal) => Promise<void>; fallo: (error: unknown, signal: AbortSignal) => Promise<void> };
export function Catalogo({ puedeEditar, actividad, fallo }: Props) {
  const [texto, setTexto] = useState(''); const [tipo, setTipo] = useState<TipoCuenta | ''>(''); const [offset, setOffset] = useState(0);
  const [cuentas, setCuentas] = useState<CuentaOut[]>([]); const [cargando, setCargando] = useState(true); const [error, setError] = useState('');
  const [version, setVersion] = useState(0); const [form, setForm] = useState<CuentaOut | 'nueva' | null>(null);
  useEffect(() => { if (!puedeEditar) setForm(null); }, [puedeEditar]);
  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      setCargando(true); setError('');
      try { const lista = await api.cuentas({ texto, tipo, limite: 50, offset }, controller.signal); await actividad(controller.signal); if (!controller.signal.aborted) setCuentas(lista); }
      catch (err) { if (!controller.signal.aborted) { await fallo(err, controller.signal); setError(err instanceof ApiError ? err.detalle.mensaje : 'No se pudo cargar el catálogo.'); } }
      finally { if (!controller.signal.aborted) setCargando(false); }
    }
    void cargar(); return () => controller.abort();
  }, [texto, tipo, offset, version, actividad, fallo]);
  return <section><h2>Catálogo de cuentas</h2>
    {puedeEditar && !form && <button onClick={() => setForm('nueva')}>Nueva cuenta</button>}
    {form && puedeEditar && <CuentaForm key={form === 'nueva' ? 'nueva' : form.id} cuenta={form === 'nueva' ? null : form} alCerrar={() => setForm(null)} alGuardar={() => { setForm(null); setVersion(n => n + 1); }} actividad={actividad} fallo={fallo} />}
    <div className="filtros"><div className="campo"><label htmlFor="buscar-cuenta">Buscar literalmente</label><input id="buscar-cuenta" value={texto} onChange={e => { setTexto(e.target.value); setOffset(0); }} /></div>
    <div className="campo"><label htmlFor="filtro-tipo">Tipo</label><select id="filtro-tipo" value={tipo} onChange={e => { setTipo(e.target.value as TipoCuenta | ''); setOffset(0); }}><option value="">Todos</option><option value="A">Activo</option><option value="P">Pasivo</option><option value="C">Capital</option><option value="I">Ingreso</option><option value="K">Costo</option><option value="G">Gasto</option></select></div></div>
    {cargando ? <p role="status">Cargando catálogo…</p> : error ? <><p className="alerta" role="alert">{error}</p><button onClick={() => setVersion(n => n + 1)}>Reintentar</button></> : cuentas.length === 0 ? <p>No hay cuentas en esta página. Crea agrupadoras sin rubro y después hojas clasificadas, o cambia los filtros.</p> : <div className="tabla-scroll"><table><thead><tr><th>Código</th><th>Nombre</th><th>Tipo</th><th>Naturaleza</th><th>Rubro</th><th>Corriente</th><th>Clase</th><th>Padre</th>{puedeEditar && <th>Acciones</th>}</tr></thead><tbody>{cuentas.map(c => { const padre = cuentas.find(p => p.id === c.padreId); return <tr key={c.id}><td>{c.codigo}</td><td>{c.nombre}</td><td>{c.tipo}</td><td>{c.naturaleza === 'D' ? 'Deudora' : 'Acreedora'}</td><td>{c.rubro ? CLASIFICACIONES[c.rubro].etiqueta : '—'}</td><td>{c.circulante === 'no_corriente' ? 'No corriente' : c.circulante === 'corriente' ? 'Corriente' : '—'}</td><td><span className="badge">{c.imputable ? 'Imputable' : 'Agrupadora'}</span></td><td>{padre ? `${padre.codigo} — ${padre.nombre}` : c.padreId ? `#${c.padreId}` : '—'}</td>{puedeEditar && <td><button onClick={() => setForm(c)}>Editar <span className="sr-only">{c.codigo}</span></button></td>}</tr>; })}</tbody></table></div>}
    <div className="acciones"><button disabled={offset === 0 || cargando} onClick={() => setOffset(n => Math.max(0, n - 50))}>Anterior</button><span>Página {offset / 50 + 1}</span><button disabled={cargando || cuentas.length < 50 || !!error} onClick={() => setOffset(n => n + 50)}>Siguiente</button></div>
  </section>;
}
