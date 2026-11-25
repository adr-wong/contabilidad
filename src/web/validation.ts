export type Errores = Record<string, string>;

export function validarEmpresa(nombre: string, ejercicio: string): Errores {
  const errores: Errores = {};
  if (!nombre.trim()) errores.nombre = 'Indica el nombre de la empresa.';
  else if (nombre.trim().length > 150) errores.nombre = 'El nombre no puede superar 150 caracteres.';
  if (!/^\d{4}$/.test(ejercicio) || Number(ejercicio) < 1900) errores.ejercicioInicial = 'Indica un año entre 1900 y 9999.';
  return errores;
}

export function validarAdmin(usuario: string, clave: string, confirmacion: string): Errores {
  const errores: Errores = {};
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(usuario)) errores.usuario = 'Usa entre 3 y 50 letras ASCII, números, puntos, guiones o guiones bajos.';
  if (clave.length < 12 || clave.length > 128) errores.clave = 'La contraseña debe tener entre 12 y 128 caracteres.';
  if (clave !== confirmacion) errores.confirmacion = 'Las contraseñas no coinciden.';
  return errores;
}
