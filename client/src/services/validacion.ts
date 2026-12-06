import { METODOS_PAGO, type MetodoPago } from '../types';
import { MONTO_MAXIMO_CENTAVOS } from '../utils/dinero';
import { ErrorValidacion } from '../utils/errores';
import { esFechaDiaValida } from '../utils/fechas';

export function validarMonto(centavos: number): number {
  if (!Number.isSafeInteger(centavos) || centavos <= 0) {
    throw new ErrorValidacion('Escribe un monto mayor a cero.');
  }
  if (centavos > MONTO_MAXIMO_CENTAVOS) {
    throw new ErrorValidacion('El monto es demasiado grande.');
  }
  return centavos;
}

export function validarMetodo(metodo: string): MetodoPago {
  if (!METODOS_PAGO.includes(metodo as MetodoPago)) {
    throw new ErrorValidacion('Elige Efectivo o Tarjeta.');
  }
  return metodo as MetodoPago;
}

export function validarFechaDia(fechaDia: string): string {
  if (!esFechaDiaValida(fechaDia)) throw new ErrorValidacion('La fecha no es válida.');
  return fechaDia;
}

export function validarFechaHora(iso: string): string {
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) throw new ErrorValidacion('La fecha u hora no es válida.');
  return f.toISOString();
}

/** Recorta y limita texto libre; devuelve undefined si queda vacío. */
export function limpiarTexto(texto: string | undefined, maximo = 60): string | undefined {
  const limpio = (texto ?? '').trim().replace(/\s+/g, ' ').slice(0, maximo);
  return limpio === '' ? undefined : limpio;
}

export function textoObligatorio(texto: string | undefined, campo: string, maximo = 40): string {
  const limpio = limpiarTexto(texto, maximo);
  if (!limpio) throw new ErrorValidacion(`Escribe ${campo}.`);
  return limpio;
}
