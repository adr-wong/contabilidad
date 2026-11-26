import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminIn, EmpresaIn, EmpresaOut, LoginIn, Sesion } from '../shared/auth-contracts';
import { api, ApiError } from './api';
import { AdminForm, EmpresaForm, LoginForm } from './forms';
import type { Errores } from './validation';
import { Catalogo } from './Catalogo';
import { reconciliarBloqueoCatalogo } from './catalogo-helpers';
import { Libros } from './Libros';

type Pantalla = 'cargando' | 'empresa' | 'admin' | 'login' | 'panel' | 'error';
type Privado = { sesion: Sesion; empresa: EmpresaOut };

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>('cargando');
  const [privado, setPrivado] = useState<Privado | null>(null);
  const [mensaje, setMensaje] = useState(''); const [errores, setErrores] = useState<Errores>({});
  const [pending, setPending] = useState(false);
  const [seccion, setSeccion] = useState<'inicio' | 'catalogo' | 'periodos' | 'diario' | 'mayor' | 'balanza'>('inicio');
  const [escrituraBloqueada, setEscrituraBloqueada] = useState(false);
  const controller = useRef<AbortController | null>(null); const ocupado = useRef(false);

  const ejecutar = useCallback(async (accion: (signal: AbortSignal) => Promise<void>) => {
    if (ocupado.current) return;
    ocupado.current = true; const actual = new AbortController(); controller.current = actual;
    setPending(true); setMensaje(''); setErrores({});
    try { await accion(actual.signal); }
    catch (error) {
      if (actual.signal.aborted) return;
      if (error instanceof ApiError && error.status === 400 && error.detalle.campo) {
        setErrores({ [error.detalle.campo]: error.detalle.mensaje });
      } else if (error instanceof ApiError && error.status === 429) setMensaje('Demasiados intentos. Espera antes de volver a intentarlo.');
      else setMensaje('No se pudo completar la solicitud. Inténtalo de nuevo.');
    } finally { if (controller.current === actual) { controller.current = null; ocupado.current = false; if (!actual.signal.aborted) setPending(false); } }
  }, []);

  const cargarPrivado = useCallback(async (signal: AbortSignal) => {
    const sesion = await api.sesion(signal); const empresa = await api.empresa(signal);
    if (!signal.aborted) { setEscrituraBloqueada(false); setPrivado({ sesion, empresa }); setPantalla('panel'); }
  }, []);
  const actividad = useCallback(async (signal: AbortSignal) => {
    try { const sesion = await api.sesion(signal); if (!signal.aborted) { setPrivado(p => p ? { ...p, sesion } : null); setEscrituraBloqueada(actual => reconciliarBloqueoCatalogo(actual, sesion.permisos)); } }
    catch (error) { if (!signal.aborted && error instanceof ApiError && error.status === 401) { setPrivado(null); setSeccion('inicio'); setPantalla('login'); setMensaje('Tu sesión ha expirado. Inicia sesión de nuevo.'); } else if (!signal.aborted) throw error; }
  }, []);
  const falloPrivado = useCallback(async (error: unknown, signal: AbortSignal) => {
    if (error instanceof ApiError && error.status === 401) { setPrivado(null); setSeccion('inicio'); setPantalla('login'); setMensaje('Tu sesión ha expirado. Inicia sesión de nuevo.'); }
    else if (error instanceof ApiError && error.status === 403) { setEscrituraBloqueada(true); setMensaje('No tienes permiso para esta operación. Se actualizarán tus permisos.'); try { await actividad(signal); } catch { if (!signal.aborted) { setPrivado(null); setPantalla('login'); setMensaje('No se pudieron verificar tus permisos. Inicia sesión de nuevo.'); } } }
    else { try { await actividad(signal); } catch { /* Se conserva el error original. */ } }
  }, [actividad]);
  const consultar = useCallback(async (signal: AbortSignal) => {
    setPrivado(null); setPantalla('cargando');
    try {
      const estado = await api.arranque(signal);
      if (estado.necesitaEmpresa) { setPantalla('empresa'); return; }
      if (estado.necesitaAdmin) { setPantalla('admin'); return; }
      try { await cargarPrivado(signal); }
      catch (error) { if (error instanceof ApiError && error.status === 401) setPantalla('login'); else throw error; }
    } catch (error) { if (!signal.aborted) setPantalla('error'); throw error; }
  }, [cargarPrivado]);

  useEffect(() => { void ejecutar(consultar); return () => { controller.current?.abort(); controller.current = null; ocupado.current = false; }; }, [ejecutar, consultar]);
  useEffect(() => {
    if (!privado) return;
    const expira = Date.parse(privado.sesion.expiraEn);
    const caducar = () => { setPrivado(null); setSeccion('inicio'); setPantalla('login'); setMensaje('Tu sesión ha expirado. Inicia sesión de nuevo.'); };
    if (!Number.isFinite(expira) || expira <= Date.now()) { caducar(); return; }
    const timer = window.setTimeout(caducar, Math.min(expira - Date.now(), 2147483647));
    return () => window.clearTimeout(timer);
  }, [privado]);

  function crearEmpresa(input: EmpresaIn) { void ejecutar(async signal => { await api.crearEmpresa(input, signal); await consultar(signal); }); }
  function crearAdmin(input: AdminIn) { void ejecutar(async signal => { try { await api.crearAdmin(input, signal); } catch (error) { if (!(error instanceof ApiError && error.status === 409)) throw error; } await consultar(signal); }); }
  function entrar(input: LoginIn) { void ejecutar(async signal => {
    try { await api.entrar(input, signal); await cargarPrivado(signal); }
    catch (error) { if (error instanceof ApiError && error.status === 401) { setPrivado(null); setMensaje('Usuario o contraseña incorrectos, o sesión expirada.'); } else throw error; }
  }); }
  function salir() { void ejecutar(async signal => {
    try { await api.salir(signal); setMensaje('Sesión cerrada.'); }
    catch (error) { if (signal.aborted) return; setMensaje(error instanceof ApiError && error.status === 401 ? 'Tu sesión ha expirado.' : 'No se pudo confirmar el cierre de sesión. Vuelve a iniciar sesión.'); }
    finally { if (!signal.aborted) { setPrivado(null); setSeccion('inicio'); setPantalla('login'); } }
  }); }

  return <main><header><h1>Altamira</h1><p>Contabilidad</p></header>
    {mensaje && <p className="alerta" role="alert">{mensaje}</p>}
    {pantalla === 'cargando' && <p role="status">Consultando el estado…</p>}
    {pantalla === 'error' && <><h2>No se pudo conectar</h2><p>Comprueba la conexión con el servidor local.</p><button disabled={pending} onClick={() => void ejecutar(consultar)}>Reintentar</button></>}
    {pantalla === 'empresa' && <EmpresaForm pending={pending} errores={errores} onSubmit={crearEmpresa} />}
    {pantalla === 'admin' && <AdminForm pending={pending} errores={errores} onSubmit={crearAdmin} />}
    {pantalla === 'login' && <LoginForm pending={pending} errores={errores} onSubmit={entrar} />}
    {pantalla === 'panel' && privado && <><nav aria-label="Navegación principal" className="acciones"><button onClick={() => setSeccion('inicio')}>Inicio</button>{privado.sesion.permisos.includes('catalogo.ver') && <button onClick={() => setSeccion('catalogo')}>Catálogo</button>}{privado.sesion.permisos.includes('periodo.ver') && <button onClick={() => setSeccion('periodos')}>Periodos</button>}{privado.sesion.permisos.includes('asiento.ver') && <button onClick={() => setSeccion('diario')}>Diario</button>}{privado.sesion.permisos.includes('reporte.ver') && <><button onClick={() => setSeccion('mayor')}>Mayor</button><button onClick={() => setSeccion('balanza')}>Balanza</button></>}<button disabled={pending} onClick={salir}>{pending ? 'Cerrando…' : 'Cerrar sesión'}</button></nav>{seccion === 'catalogo' && privado.sesion.permisos.includes('catalogo.ver') ? <Catalogo puedeEditar={!escrituraBloqueada && privado.sesion.permisos.includes('catalogo.editar')} actividad={actividad} fallo={falloPrivado} /> : seccion === 'inicio' ? <section><h2>{privado.empresa.nombre}</h2><dl><div><dt>Moneda</dt><dd>{privado.empresa.moneda}</dd></div><div><dt>Ejercicio inicial</dt><dd>{privado.empresa.ejercicioInicial}</dd></div><div><dt>Usuario</dt><dd>{privado.sesion.usuario}</dd></div></dl><p className="estado">Libro contable</p></section> : seccion === 'catalogo' ? null : <Libros seccion={seccion} permisos={privado.sesion.permisos} actividad={actividad} fallo={falloPrivado} />}</>}
  </main>;
}
