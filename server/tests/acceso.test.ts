import { describe, expect, it } from 'vitest';
import { calcularAcceso } from '../src/acceso.js';
import { diferenciaDias, fechaLocal, inicioDelDia, sumarDias } from '../src/fechas.js';

const TZ = 'America/Mazatlan'; // UTC-7 todo el año

const activo = (fecha_vencimiento: string | null) => ({ status: 'activo', fecha_vencimiento });
/** Instante a una hora local de Mazatlán. */
const enMazatlan = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-07:00`);

describe('fechas en la zona del negocio', () => {
  it('usa la fecha local, no la UTC', () => {
    // 23:30 del 15 en Mazatlán ya es el 16 en UTC.
    expect(fechaLocal(enMazatlan('2027-01-15', '23:30'), TZ)).toBe('2027-01-15');
    expect(fechaLocal(new Date('2027-01-16T06:30:00Z'), TZ)).toBe('2027-01-15');
  });

  it('calcula la medianoche local', () => {
    expect(inicioDelDia('2027-01-19', TZ).toISOString()).toBe('2027-01-19T07:00:00.000Z');
    // Zona con horario de verano: Nueva York el día del cambio.
    expect(inicioDelDia('2027-03-14', 'America/New_York').toISOString()).toBe('2027-03-14T05:00:00.000Z');
    expect(inicioDelDia('2027-03-15', 'America/New_York').toISOString()).toBe('2027-03-15T04:00:00.000Z');
  });

  it('suma y resta días de calendario', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(diferenciaDias('2027-01-15', '2027-01-18')).toBe(3);
    expect(diferenciaDias('2027-01-18', '2027-01-15')).toBe(-3);
  });
});

describe('regla de acceso con 3 días de prórroga', () => {
  const venc = '2027-01-15';

  it('pendiente, suspendido o sin fecha: bloqueado', () => {
    const ahora = enMazatlan('2027-01-10', '12:00');
    expect(calcularAcceso({ status: 'pendiente', fecha_vencimiento: null }, ahora, TZ).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'pendiente' });
    expect(calcularAcceso({ status: 'suspendido', fecha_vencimiento: venc }, ahora, TZ).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'suspendido' });
    expect(calcularAcceso(activo(null), ahora, TZ).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'pendiente' });
  });

  it('el día del vencimiento todavía es acceso normal', () => {
    const r = calcularAcceso(activo(venc), enMazatlan(venc, '23:59'), TZ);
    expect(r.acceso).toEqual({ estado: 'activo', venceEl: venc, diasRestantes: 0 });
  });

  it('días 1, 2 y 3 después: prórroga con días restantes', () => {
    const casos: [string, number][] = [
      ['2027-01-16', 2],
      ['2027-01-17', 1],
      ['2027-01-18', 0],
    ];
    for (const [dia, restantes] of casos) {
      const r = calcularAcceso(activo(venc), enMazatlan(dia, '10:00'), TZ);
      expect(r.acceso).toEqual({ estado: 'prorroga', venceEl: venc, bloqueoEl: '2027-01-18', diasProrrogaRestantes: restantes });
    }
  });

  it('se bloquea exactamente a la medianoche local del día 4', () => {
    expect(calcularAcceso(activo(venc), enMazatlan('2027-01-18', '23:59'), TZ).acceso.estado).toBe('prorroga');
    // 06:59 UTC del 19 = 23:59 del 18 en Mazatlán: todavía entra.
    expect(calcularAcceso(activo(venc), new Date('2027-01-19T06:59:00Z'), TZ).acceso.estado).toBe('prorroga');
    expect(calcularAcceso(activo(venc), new Date('2027-01-19T07:00:00Z'), TZ).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'vencido' });
  });

  it('la caché sin conexión dura 48 h pero nunca pasa la medianoche del bloqueo', () => {
    const lejos = calcularAcceso(activo('2027-03-01'), enMazatlan('2027-01-10', '12:00'), TZ);
    expect(lejos.revalidarAntesDe).toBe(new Date(enMazatlan('2027-01-10', '12:00').getTime() + 48 * 3_600_000).toISOString());

    const cerca = calcularAcceso(activo(venc), enMazatlan('2027-01-18', '09:00'), TZ);
    expect(cerca.revalidarAntesDe).toBe('2027-01-19T07:00:00.000Z');

    const bloqueado = calcularAcceso(activo(venc), enMazatlan('2027-01-20', '09:00'), TZ);
    expect(Date.parse(bloqueado.revalidarAntesDe)).toBe(enMazatlan('2027-01-20', '09:00').getTime());
  });

  it('reactivar (nueva fecha) devuelve el acceso de inmediato', () => {
    const ahora = enMazatlan('2027-01-25', '10:00');
    expect(calcularAcceso(activo(venc), ahora, TZ).acceso.estado).toBe('bloqueado');
    expect(calcularAcceso(activo('2027-02-15'), ahora, TZ).acceso).toEqual({ estado: 'activo', venceEl: '2027-02-15', diasRestantes: 21 });
  });
});
