import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CLASIFICACIONES, RUBROS, cuentaInSchema, type CuentaIn, type CuentaOut, type Rubro, type TipoCuenta } from '../shared/catalog-contracts';
import { api, ApiError } from './api';
import { cambiosCuenta, proponerRubro } from './catalogo-helpers';

const tipos: Record<TipoCuenta, string> = { A: 'Activo', P: 'Pasivo', C: 'Capital', I: 'Ingreso', K: 'Costo', G: 'Gasto' };
const inicial: CuentaIn = { codigo: '', nombre: '', tipo: 'A', naturaleza: 'D', padreId: null, circulante: 'corriente', rubro: null, contra: false };
type Props = { cuenta: CuentaOut | null; alCerrar: () => void; alGuardar: () => void; actividad: (signal: AbortSignal) => Promise<void>; fallo: (error: unknown, signal: AbortSignal) => Promise<void> };

export function CuentaForm({ cuenta, alCerrar, alGuardar, actividad, fallo }: Props) {
  const [datos, setDatos] = useState<CuentaIn>(() => cuenta ? { codigo: cuenta.codigo, nombre: cuenta.nombre, tipo: cuenta.tipo, naturaleza: cuenta.naturaleza, padreId: cuenta.padreId, circulante: cuenta.circulante, rubro: cuenta.rubro, contra: cuenta.contra } : inicial);
  const [padres, setPadres] = useState<CuentaOut[]>([]); const [cargando, setCargando] = useState(true);
  const [errorPadres, setErrorPadres] = useState(''); const [reintento, setReintento] = useState(0);
  const [errores, setErrores] = useState<Record<string, string>>({}); const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false); const ocupado = useRef(false); const envio = useRef<AbortController | null>(null);
  useEffect(() => () => envio.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      setCargando(true); setErrorPadres('');
      try {
        const todos: CuentaOut[] = []; let offset = 0;
        while (true) {
          const pagina = await api.cuentas({ tipo: datos.tipo, limite: 200, offset }, controller.signal);
          todos.push(...pagina); if (pagina.length < 200) break; offset += 200;
        }
        await actividad(controller.signal);
        if (!controller.signal.aborted) setPadres(todos.filter(c => c.rubro === null && c.id !== cuenta?.id));
      } catch (error) { if (!controller.signal.aborted) { await fallo(error, controller.signal); setErrorPadres('No se pudieron cargar las cuentas padre.'); } }
      finally { if (!controller.signal.aborted) setCargando(false); }
    }
    void cargar(); return () => controller.abort();
  }, [datos.tipo, cuenta?.id, actividad, fallo, reintento]);
  const campo = (nombre: string) => ({ 'aria-invalid': !!errores[nombre], 'aria-describedby': errores[nombre] ? `error-${nombre}` : undefined });
  const errorCampo = (nombre: string) => errores[nombre] && <p className="error-campo" id={`error-${nombre}`}>{errores[nombre]}</p>;
  function actualizar<K extends keyof CuentaIn>(clave: K, valor: CuentaIn[K]) { setDatos(d => ({ ...d, [clave]: valor })); }
  function tipo(valor: TipoCuenta) { setDatos(d => ({ ...d, tipo: valor, rubro: null, padreId: cuenta ? d.padreId : null, naturaleza: valor === 'A' || valor === 'K' || valor === 'G' ? 'D' : 'A', circulante: valor === 'A' || valor === 'P' ? 'corriente' : null, contra: false })); }
  function rubro(valor: string) { const r = (valor || null) as Rubro | null; setDatos(d => r ? { ...d, rubro: r, ...proponerRubro(r, 0) } : { ...d, rubro: null }); }
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (ocupado.current) return;
    const validado = cuentaInSchema.safeParse(datos);
    if (!validado.success) { const campos: Record<string, string> = {}; for (const issue of validado.error.issues) { const campo = String(issue.path[0] ?? 'formulario'); campos[campo] = campo === 'codigo' ? 'Usa exactamente 7 caracteres hexadecimales en mayúscula, con prefijo del 1 al 6.' : campo === 'nombre' ? 'Indica un nombre de 1 a 150 caracteres.' : issue.message; } setErrores(campos); setMensaje('Revisa los campos indicados.'); return; }
    ocupado.current = true; setGuardando(true); setErrores({}); setMensaje(''); const controller = new AbortController(); envio.current = controller;
    try {
      if (cuenta) await api.editarCuenta(cuenta.id, cambiosCuenta(validado.data), controller.signal); else await api.crearCuenta(validado.data, controller.signal);
      try { await actividad(controller.signal); } catch { /* La escritura ya fue confirmada por el servidor. */ }
      if (!controller.signal.aborted) alGuardar();
    } catch (error) {
      if (!controller.signal.aborted) {
        await fallo(error, controller.signal);
        if (error instanceof ApiError) { const campoError = error.detalle.codigo === 'DUPLICADO' ? 'codigo' : error.detalle.campo; if (campoError) setErrores({ [campoError]: error.detalle.mensaje }); setMensaje(error.detalle.mensaje); }
        else setMensaje('No se pudo guardar. Conservamos los datos para reintentar.');
      }
    } finally { ocupado.current = false; if (!controller.signal.aborted) setGuardando(false); }
  }
  const patrones = datos.rubro ? CLASIFICACIONES[datos.rubro].patrones : [];
  return <section aria-labelledby="titulo-cuenta"><h3 id="titulo-cuenta">{cuenta ? 'Editar cuenta' : 'Nueva cuenta'}</h3>
    <form onSubmit={guardar} noValidate>
      {mensaje && <p role="alert" className="alerta">{mensaje}</p>}
      <div className="campo"><label htmlFor="codigo">Código (7 caracteres hexadecimales en mayúscula)</label><input id="codigo" value={datos.codigo} disabled={!!cuenta} maxLength={7} onChange={e => actualizar('codigo', e.target.value)} {...campo('codigo')} />{errorCampo('codigo')}</div>
      <div className="campo"><label htmlFor="nombre">Nombre</label><input id="nombre" value={datos.nombre} maxLength={150} onChange={e => actualizar('nombre', e.target.value)} {...campo('nombre')} />{errorCampo('nombre')}</div>
      <div className="campo"><label htmlFor="tipo-cuenta">Tipo</label><select id="tipo-cuenta" value={datos.tipo} onChange={e => tipo(e.target.value as TipoCuenta)} {...campo('tipo')}>{Object.entries(tipos).map(([k,v]) => <option key={k} value={k}>{v} ({k})</option>)}</select>{errorCampo('tipo')}</div>
      <div className="campo"><label htmlFor="padre">Cuenta padre</label><select id="padre" value={datos.padreId ?? ''} disabled={!!cuenta || cargando || !!errorPadres} onChange={e => actualizar('padreId', e.target.value ? Number(e.target.value) : null)} {...campo('padreId')}><option value="">Sin padre</option>{padres.map(p => <option key={p.id} value={p.id}>{p.codigo} — {p.nombre}</option>)}{cuenta?.padreId && !padres.some(p => p.id === cuenta.padreId) && <option value={cuenta.padreId}>Cuenta #{cuenta.padreId}</option>}</select>{errorCampo('padreId')}{cargando && <p role="status">Cargando padres…</p>}{errorPadres && <><p role="alert">{errorPadres}</p><button type="button" onClick={() => setReintento(n => n + 1)}>Reintentar padres</button></>}</div>
      <p>Solo las agrupadoras pueden ser padre. Para usar una hoja como padre, primero edita su rubro a «Agrupadora».</p>
      <div className="campo"><label htmlFor="rubro">Rubro</label><select id="rubro" value={datos.rubro ?? ''} onChange={e => rubro(e.target.value)} {...campo('rubro')}><option value="">Agrupadora (sin rubro)</option>{RUBROS.filter(r => CLASIFICACIONES[r].patrones.some(p => p.tipo === datos.tipo)).map(r => <option key={r} value={r}>{CLASIFICACIONES[r].etiqueta}</option>)}</select>{errorCampo('rubro')}{errorCampo('clasificacion')}{datos.rubro && <p>{CLASIFICACIONES[datos.rubro].efecto}</p>}</div>
      {patrones.length > 1 && <div className="campo"><label htmlFor="patron">Tratamiento</label><select id="patron" value={String(Math.max(0, patrones.findIndex(p => p.contra === datos.contra && p.naturaleza === datos.naturaleza)))} onChange={e => setDatos(d => ({ ...d, ...proponerRubro(d.rubro!, Number(e.target.value)) }))}>{patrones.map((p, i) => <option key={i} value={i}>{p.contra ? 'Devolución (contra)' : 'Ingreso'}</option>)}</select></div>}
      <div className="campo"><label htmlFor="naturaleza">Naturaleza</label><select id="naturaleza" value={datos.naturaleza} onChange={e => actualizar('naturaleza', e.target.value as 'D' | 'A')} {...campo('naturaleza')}><option value="D">Deudora</option><option value="A">Acreedora</option></select>{errorCampo('naturaleza')}</div>
      <div className="campo"><label htmlFor="circulante">Corriente</label><select id="circulante" value={datos.circulante ?? ''} onChange={e => actualizar('circulante', (e.target.value || null) as CuentaIn['circulante'])} {...campo('circulante')}><option value="">No aplica</option><option value="corriente">Corriente</option><option value="no_corriente">No corriente</option></select>{errorCampo('circulante')}</div>
      <div className="campo"><label><input type="checkbox" checked={datos.contra} onChange={e => actualizar('contra', e.target.checked)} /> Contra</label>{errorCampo('contra')}</div>
      <div className="acciones"><button type="submit" disabled={guardando || cargando || !!errorPadres}>{guardando ? 'Guardando…' : 'Guardar'}</button><button type="button" onClick={alCerrar}>Cancelar</button></div>
    </form></section>;
}
