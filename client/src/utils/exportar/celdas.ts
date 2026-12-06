import type { Celda } from '../../types';
import { formatearMoneda } from '../dinero';

export function esDinero(c: Celda): c is { centavos: number } {
  return typeof c === 'object' && c !== null && 'centavos' in c;
}

/** Texto para mostrar (PDF). */
export function celdaATexto(c: Celda): string {
  if (esDinero(c)) return formatearMoneda(c.centavos);
  return String(c);
}

/** Valor plano para CSV: dinero como número con 2 decimales y punto. */
export function celdaAPlano(c: Celda): string {
  if (esDinero(c)) return (c.centavos / 100).toFixed(2);
  return String(c);
}
