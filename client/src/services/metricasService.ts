import { cobrosRepo } from '../repositories/cobrosRepo';
import { observar } from '../repositories/reactivo';
import type { Cobro, MejoresVentas, Observable, Periodo } from '../types';
import { diaSemana, hoy, listarDias, NOMBRES_DIA_SEMANA } from '../utils/fechas';

/**
 * Mejores ventas: total y promedio por día de la semana, y las fechas con más ingresos.
 * El promedio divide entre cuántos lunes, martes… hubo en el rango (sin contar días futuros),
 * así un mes con 5 sábados no le gana injustamente a uno con 4.
 * desde = null usa el primer cobro registrado (histórico).
 */
export function calcularMejoresVentas(
  cobros: readonly Cobro[],
  desde: string | null,
  hasta: string | null,
  hoyDia: string = hoy(),
  cuantasFechas = 5,
): MejoresVentas {
  const vacio = (d: string | null, h: string | null): MejoresVentas => ({
    desde: d,
    hasta: h,
    porDiaSemana: NOMBRES_DIA_SEMANA.map((nombre, dia) => ({ dia, nombre, totalCentavos: 0, dias: 0, promedioCentavos: 0 })),
    mejorDiaSemana: null,
    mejoresFechas: [],
  });

  const inicio = desde ?? cobros.reduce<string | null>((min, c) => (min === null || c.fechaDia < min ? c.fechaDia : min), null);
  const finPedido = hasta ?? hoyDia;
  const fin = finPedido < hoyDia ? finPedido : hoyDia;
  if (inicio === null || inicio > fin) return vacio(inicio, fin);

  const resultado = vacio(inicio, fin);
  for (const d of listarDias(inicio, fin)) resultado.porDiaSemana[diaSemana(d)]!.dias += 1;

  const porFecha = new Map<string, { fechaDia: string; totalCentavos: number; cobros: number }>();
  for (const c of cobros) {
    if (c.fechaDia < inicio || c.fechaDia > fin) continue;
    resultado.porDiaSemana[diaSemana(c.fechaDia)]!.totalCentavos += c.montoCentavos;
    const f = porFecha.get(c.fechaDia) ?? { fechaDia: c.fechaDia, totalCentavos: 0, cobros: 0 };
    f.totalCentavos += c.montoCentavos;
    f.cobros += 1;
    porFecha.set(c.fechaDia, f);
  }

  let mejor: number | null = null;
  for (const d of resultado.porDiaSemana) {
    d.promedioCentavos = d.dias ? Math.round(d.totalCentavos / d.dias) : 0;
    if (d.totalCentavos > 0 && (mejor === null || d.promedioCentavos > resultado.porDiaSemana[mejor]!.promedioCentavos)) {
      mejor = d.dia;
    }
  }
  resultado.mejorDiaSemana = mejor;
  resultado.mejoresFechas = [...porFecha.values()]
    .sort((a, b) => b.totalCentavos - a.totalCentavos || b.fechaDia.localeCompare(a.fechaDia))
    .slice(0, cuantasFechas);
  return resultado;
}

export const metricasService = {
  /** Mejores ventas del periodo dado, o del histórico completo si periodo es null. */
  observar(periodo: Periodo | null): Observable<MejoresVentas> {
    return observar(async () => {
      const cobros = periodo
        ? await cobrosRepo.listarRango(periodo.desde, periodo.hasta)
        : await cobrosRepo.listarTodos();
      return calcularMejoresVentas(cobros, periodo?.desde ?? null, periodo?.hasta ?? null);
    });
  },
};
