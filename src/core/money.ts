import type { Resultado } from '../shared/auth-contracts';

const importeInvalido = (): Resultado<number> => ({
  ok: false,
  error: { codigo: 'VALIDACION', mensaje: 'Importe inválido' },
});

const desbordamiento = (): Resultado<number> => ({
  ok: false,
  error: { codigo: 'DESBORDAMIENTO', mensaje: 'Importe fuera de rango' },
});

function operarCentavos(a: number, b: number, operacion: (a: number, b: number) => number): Resultado<number> {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) {
    return importeInvalido();
  }

  const valor = operacion(a, b);
  if (!Number.isSafeInteger(valor)) {
    return desbordamiento();
  }

  return { ok: true, valor };
}

export function sumarCentavos(a: number, b: number): Resultado<number> {
  return operarCentavos(a, b, (izquierda, derecha) => izquierda + derecha);
}

export function restarCentavos(a: number, b: number): Resultado<number> {
  return operarCentavos(a, b, (izquierda, derecha) => izquierda - derecha);
}
