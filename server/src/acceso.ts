import { DIAS_PRORROGA, HORAS_CACHE_OFFLINE } from './config.js';
import { diferenciaDias, fechaLocal, inicioDelDia, sumarDias } from './fechas.js';

export type Status = 'pendiente' | 'activo' | 'suspendido';

export type EstadoAcceso =
  | { estado: 'activo'; venceEl: string; diasRestantes: number }
  | { estado: 'prorroga'; venceEl: string; bloqueoEl: string; diasProrrogaRestantes: number }
  | { estado: 'bloqueado'; motivo: 'pendiente' | 'suspendido' | 'vencido'; venceEl: string | null };

export interface Acceso {
  acceso: EstadoAcceso;
  /** Fecha local del negocio usada para el cálculo. */
  hoy: string;
  /** Hasta cuándo la app puede funcionar sin volver a consultar al servidor (ISO). */
  revalidarAntesDe: string;
}

/**
 * Regla de acceso (fechas locales de la zona del negocio, nunca UTC):
 *  - status distinto de 'activo' o sin fecha de vencimiento -> bloqueado
 *  - hoy <= vencimiento                                    -> activo
 *  - vencimiento < hoy <= vencimiento + 3                  -> prórroga (acceso completo con aviso)
 *  - hoy > vencimiento + 3                                 -> bloqueado (a medianoche local)
 */
export function calcularAcceso(
  usuario: { status: string; fecha_vencimiento: string | null },
  ahora: Date,
  tz: string,
): Acceso {
  const hoy = fechaLocal(ahora, tz);
  const venceEl = usuario.fecha_vencimiento;
  const cacheMaximo = ahora.getTime() + HORAS_CACHE_OFFLINE * 3_600_000;

  const bloqueado = (motivo: 'pendiente' | 'suspendido' | 'vencido'): Acceso => ({
    acceso: { estado: 'bloqueado', motivo, venceEl },
    hoy,
    // Bloqueado: no hay nada que conservar sin conexión.
    revalidarAntesDe: ahora.toISOString(),
  });

  if (usuario.status !== 'activo') return bloqueado(usuario.status === 'suspendido' ? 'suspendido' : 'pendiente');
  if (!venceEl) return bloqueado('pendiente');

  const bloqueoEl = sumarDias(venceEl, DIAS_PRORROGA); // último día con acceso
  if (hoy > bloqueoEl) return bloqueado('vencido');

  // La caché sin conexión nunca alcanza la medianoche en que se bloquea la cuenta.
  const finAcceso = inicioDelDia(sumarDias(bloqueoEl, 1), tz).getTime();
  const revalidarAntesDe = new Date(Math.min(cacheMaximo, finAcceso)).toISOString();

  if (hoy <= venceEl) {
    return { acceso: { estado: 'activo', venceEl, diasRestantes: diferenciaDias(hoy, venceEl) }, hoy, revalidarAntesDe };
  }
  return {
    acceso: { estado: 'prorroga', venceEl, bloqueoEl, diasProrrogaRestantes: diferenciaDias(hoy, bloqueoEl) },
    hoy,
    revalidarAntesDe,
  };
}
