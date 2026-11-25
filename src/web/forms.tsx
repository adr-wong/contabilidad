import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import type { AdminIn, EmpresaIn, LoginIn } from '../shared/auth-contracts';
import { validarAdmin, validarEmpresa, type Errores } from './validation';

type Props<T> = { pending: boolean; errores: Errores; onSubmit: (input: T) => void };
type CampoProps = InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; error?: string | undefined; id: string };
function Campo({ etiqueta, error, id, ...props }: CampoProps) {
  return <div className="campo"><label htmlFor={id}>{etiqueta}</label><input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />{error && <p className="error-campo" id={`${id}-error`}>{error}</p>}</div>;
}

export function EmpresaForm({ pending, errores, onSubmit }: Props<EmpresaIn>) {
  const [nombre, setNombre] = useState('');
  const [ejercicio, setEjercicio] = useState('');
  const [locales, setLocales] = useState<Errores>({});
  function submit(e: FormEvent) {
    e.preventDefault(); if (pending) return;
    const campos = validarEmpresa(nombre, ejercicio); setLocales(campos);
    if (!Object.keys(campos).length) onSubmit({ nombre: nombre.trim(), moneda: 'USD', ejercicioInicial: Number(ejercicio) });
  }
  return <><h2>Configurar empresa</h2><p>Completa los datos iniciales para comenzar.</p><form onSubmit={submit} noValidate>
    <Campo id="nombre" etiqueta="Nombre de la empresa" value={nombre} onChange={e => setNombre(e.target.value)} maxLength={150} required error={locales.nombre || errores.nombre} />
    <p>Moneda: <strong>USD</strong></p>
    <Campo id="ejercicioInicial" etiqueta="Ejercicio inicial" type="number" inputMode="numeric" min={1900} max={9999} required value={ejercicio} onChange={e => setEjercicio(e.target.value)} error={locales.ejercicioInicial || errores.ejercicioInicial} />
    <button disabled={pending}>{pending ? 'Guardando…' : 'Continuar'}</button>
  </form></>;
}

export function AdminForm({ pending, errores, onSubmit }: Props<AdminIn>) {
  const [usuario, setUsuario] = useState(''); const [clave, setClave] = useState(''); const [confirmacion, setConfirmacion] = useState('');
  const [locales, setLocales] = useState<Errores>({});
  function submit(e: FormEvent) {
    e.preventDefault(); if (pending) return;
    const campos = validarAdmin(usuario, clave, confirmacion); setLocales(campos);
    if (!Object.keys(campos).length) { onSubmit({ usuario, clave, roles: [] }); setClave(''); setConfirmacion(''); }
  }
  return <><h2>Crear administrador</h2><p>Configura el usuario inicial de la empresa.</p><form onSubmit={submit} noValidate>
    <Campo id="admin-usuario" etiqueta="Usuario" autoComplete="username" value={usuario} onChange={e => setUsuario(e.target.value)} maxLength={50} required error={locales.usuario || errores.usuario} />
    <Campo id="admin-clave" etiqueta="Contraseña" type="password" autoComplete="new-password" value={clave} onChange={e => setClave(e.target.value)} maxLength={128} required error={locales.clave || errores.clave} />
    <Campo id="confirmacion" etiqueta="Confirmar contraseña" type="password" autoComplete="new-password" value={confirmacion} onChange={e => setConfirmacion(e.target.value)} maxLength={128} required error={locales.confirmacion || errores.confirmacion} />
    <button disabled={pending}>{pending ? 'Creando…' : 'Crear administrador'}</button>
  </form></>;
}

export function LoginForm({ pending, errores, onSubmit }: Props<LoginIn>) {
  const [usuario, setUsuario] = useState(''); const [clave, setClave] = useState('');
  function submit(e: FormEvent) { e.preventDefault(); if (pending || !usuario || !clave) return; onSubmit({ usuario, clave }); setClave(''); }
  return <><h2>Iniciar sesión</h2><p>Ingresa con tu usuario y contraseña.</p><form onSubmit={submit}>
    <Campo id="login-usuario" etiqueta="Usuario" autoComplete="username" value={usuario} onChange={e => setUsuario(e.target.value)} required error={errores.usuario} />
    <Campo id="login-clave" etiqueta="Contraseña" type="password" autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} required error={errores.clave} />
    <button disabled={pending}>{pending ? 'Ingresando…' : 'Iniciar sesión'}</button>
  </form></>;
}
