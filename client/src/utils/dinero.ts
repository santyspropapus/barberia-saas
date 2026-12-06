/** Utilidades de dinero. Todo se guarda en centavos (enteros) para evitar errores de redondeo. */

export const MONTO_MAXIMO_CENTAVOS = 100_000_000; // $1,000,000.00

const formateador = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formateadorCorto = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 150050 -> "$1,500.50" */
export function formatearMoneda(centavos: number): string {
  return formateador.format(centavos / 100);
}

/** 15000 -> "$150", 15050 -> "$150.5" (para botones). */
export function formatearMonedaCorta(centavos: number): string {
  return formateadorCorto.format(centavos / 100);
}

/**
 * Convierte texto capturado a centavos. La coma se toma como separador de miles
 * ("1,500.50" -> 150050). Devuelve null si no es un monto válido.
 */
export function parsearMonto(texto: string): number | null {
  const limpio = texto.replace(/[\s$,]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(limpio) && !/^\.\d{1,2}$/.test(limpio)) return null;
  const [enteros = '0', decimales = ''] = limpio.split('.');
  const centavos = Number(enteros || '0') * 100 + Number((decimales + '00').slice(0, 2));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Centavos a texto editable: 150050 -> "1500.5", 15000 -> "150". */
export function centavosATexto(centavos: number): string {
  const enteros = Math.trunc(centavos / 100);
  const resto = centavos % 100;
  if (resto === 0) return String(enteros);
  return `${enteros}.${String(resto).padStart(2, '0').replace(/0$/, '')}`;
}

export type TeclaMonto = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'borrar';

/**
 * Aplica una tecla del teclado numérico al texto del monto.
 * Máximo 7 dígitos enteros y 2 decimales; ignora teclas inválidas.
 */
export function teclearMonto(actual: string, tecla: TeclaMonto): string {
  if (tecla === 'borrar') return actual.slice(0, -1);
  if (tecla === '.') {
    if (actual.includes('.')) return actual;
    return actual === '' ? '0.' : actual + '.';
  }
  const [enteros = '', decimales] = actual.split('.');
  if (decimales !== undefined) {
    return decimales.length >= 2 ? actual : actual + tecla;
  }
  if (enteros === '0') return tecla; // evita "05"
  if (enteros.length >= 7) return actual;
  return actual + tecla;
}

/** Suma de centavos. */
export function sumar(montos: readonly number[]): number {
  return montos.reduce((total, m) => total + m, 0);
}
