import type { Resultado } from '../shared/auth-contracts';

const importeInvalido = (): Resultado<number> => ({
  ok: false,
  error: { codigo: 'VALIDACION', mensaje: 'Importe inválido' },
});

const desbordamiento = (): Resultado<number> => ({
  ok: false,
  error: { codigo: 'DESBORDAMIENTO', mensaje: 'Importe fuera de rango' },
});

export function formatearCentavosUSD(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) throw new RangeError('Los centavos deben ser un entero seguro');
  const valor = BigInt(centavos);
  const negativo = valor < 0n;
  const absoluto = negativo ? -valor : valor;
  const dolares = absoluto / 100n;
  const fraccion = String(absoluto % 100n).padStart(2, '0');
  return `${negativo ? '-' : ''}US$${dolares}.${fraccion}`;
}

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

/** Suma un conjunto de importes sin perder precisión durante la acumulación. */
export function sumarCentavosMuchos(importes: readonly number[]): Resultado<number> {
  let total = 0n;
  for (const importe of importes) {
    if (!Number.isSafeInteger(importe)) return importeInvalido();
    total += BigInt(importe);
    if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) return desbordamiento();
  }
  return { ok: true, valor: Number(total) };
}

export function restarCentavos(a: number, b: number): Resultado<number> {
  return operarCentavos(a, b, (izquierda, derecha) => izquierda - derecha);
}

export function multiplicarCentavosPorTasa(centavos: number, tasa: number | string): Resultado<number> {
  if (!Number.isSafeInteger(centavos)) return importeInvalido();
  if (typeof tasa === 'number' && !Number.isFinite(tasa)) return importeInvalido();
  const texto = typeof tasa === 'number' ? String(tasa) : tasa;
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(texto);
  if (!match) return importeInvalido();
  const signo = match[1] === '-' ? -1n : 1n;
  const entero = match[2] ?? '';
  const decimal = match[3] ?? match[4] ?? '';
  const exponente = Number(match[5] ?? '0');
  // Bound decimal shifts to avoid constructing enormous BigInts from untrusted input.
  if (!Number.isSafeInteger(exponente) || Math.abs(exponente) > 10000 || entero.length + decimal.length > 10000) return importeInvalido();
  const digitos = `${entero}${decimal}`;
  let numerador = BigInt(centavos) * BigInt(digitos || '0') * signo;
  const escala = decimal.length - exponente;
  let redondeado: bigint;
  if (escala <= 0) {
    redondeado = numerador * (10n ** BigInt(-escala));
  } else {
    const divisor = 10n ** BigInt(escala);
    const magnitud = numerador < 0n ? -numerador : numerador;
    const cociente = magnitud / divisor;
    const resto = magnitud % divisor;
    const absoluto = cociente + (resto * 2n >= divisor ? 1n : 0n);
    redondeado = numerador < 0n ? -absoluto : absoluto;
  }

  if (redondeado > BigInt(Number.MAX_SAFE_INTEGER) || redondeado < BigInt(Number.MIN_SAFE_INTEGER)) return desbordamiento();
  const valor = Number(redondeado);
  return { ok: true, valor };
}
