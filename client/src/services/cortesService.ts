import { cobrosRepo } from '../repositories/cobrosRepo';
import { gastosRepo } from '../repositories/gastosRepo';
import { observar } from '../repositories/reactivo';
import type { Cobro, Corte, Gasto, Observable, Periodo, TipoPeriodo, TotalPorClave } from '../types';
import { sumar } from '../utils/dinero';
import {
  etiquetaDia,
  formatearMes,
  formatearRango,
  hoy,
  listarDias,
  mesDe,
  rangoDeMes,
  rangoDeSemana,
  sumarDias,
  sumarMeses,
} from '../utils/fechas';
import { resumirCobros } from './cobrosService';

/** Periodo (día, semana lunes-domingo o mes) que contiene la fecha dada. */
export function periodoDe(tipo: TipoPeriodo, fechaDia: string, hoyDia: string = hoy()): Periodo {
  if (tipo === 'dia') {
    return { tipo, desde: fechaDia, hasta: fechaDia, etiqueta: etiquetaDia(fechaDia, hoyDia) };
  }
  if (tipo === 'semana') {
    const { desde, hasta } = rangoDeSemana(fechaDia);
    const actual = desde === rangoDeSemana(hoyDia).desde;
    return { tipo, desde, hasta, etiqueta: actual ? 'Esta semana' : formatearRango(desde, hasta) };
  }
  const mes = mesDe(fechaDia);
  const { desde, hasta } = rangoDeMes(mes);
  return { tipo, desde, hasta, etiqueta: formatearMes(mes) };
}

/** Periodo anterior (-1) o siguiente (+1) del mismo tipo. */
export function moverPeriodo(periodo: Periodo, direccion: -1 | 1, hoyDia: string = hoy()): Periodo {
  const fecha =
    periodo.tipo === 'dia'
      ? sumarDias(periodo.desde, direccion)
      : periodo.tipo === 'semana'
        ? sumarDias(periodo.desde, 7 * direccion)
        : `${sumarMeses(mesDe(periodo.desde), direccion)}-01`;
  return periodoDe(periodo.tipo, fecha, hoyDia);
}

export function esPeriodoActualOFuturo(periodo: Periodo, hoyDia: string = hoy()): boolean {
  return periodo.hasta >= hoyDia;
}

function agrupar<T>(items: readonly T[], clave: (i: T) => string, monto: (i: T) => number): TotalPorClave[] {
  const mapa = new Map<string, TotalPorClave>();
  for (const i of items) {
    const k = clave(i);
    const actual = mapa.get(k) ?? { clave: k, totalCentavos: 0, cantidad: 0 };
    actual.totalCentavos += monto(i);
    actual.cantidad += 1;
    mapa.set(k, actual);
  }
  return [...mapa.values()].sort((a, b) => b.totalCentavos - a.totalCentavos || a.clave.localeCompare(b.clave));
}

/** Corte de caja de un periodo. Función pura: solo usa los cobros y gastos que recibe dentro del rango. */
export function calcularCorte(periodo: Periodo, cobros: readonly Cobro[], gastos: readonly Gasto[]): Corte {
  const enRango = (d: string) => d >= periodo.desde && d <= periodo.hasta;
  const c = cobros.filter((x) => enRango(x.fechaDia));
  const g = gastos.filter((x) => enRango(x.fechaDia));

  const ingresos = resumirCobros(c);
  const gastosCentavos = sumar(g.map((x) => x.montoCentavos));

  const porDia = listarDias(periodo.desde, periodo.hasta).map((fechaDia) => ({
    fechaDia,
    ingresosCentavos: 0,
    gastosCentavos: 0,
    cobros: 0,
  }));
  const indice = new Map(porDia.map((d) => [d.fechaDia, d]));
  for (const x of c) {
    const d = indice.get(x.fechaDia)!;
    d.ingresosCentavos += x.montoCentavos;
    d.cobros += 1;
  }
  for (const x of g) indice.get(x.fechaDia)!.gastosCentavos += x.montoCentavos;

  return {
    periodo,
    ingresos,
    gastosCentavos,
    gananciaNetaCentavos: ingresos.totalCentavos - gastosCentavos,
    ticketPromedioCentavos: ingresos.cantidad ? Math.round(ingresos.totalCentavos / ingresos.cantidad) : 0,
    gastosPorCategoria: agrupar(g, (x) => x.categoria, (x) => x.montoCentavos),
    ingresosPorConcepto: agrupar(c, (x) => x.concepto ?? 'Sin concepto', (x) => x.montoCentavos),
    porDia,
  };
}

export const cortesService = {
  async obtener(periodo: Periodo): Promise<{ corte: Corte; cobros: Cobro[]; gastos: Gasto[] }> {
    const [cobros, gastos] = await Promise.all([
      cobrosRepo.listarRango(periodo.desde, periodo.hasta),
      gastosRepo.listarRango(periodo.desde, periodo.hasta),
    ]);
    return { corte: calcularCorte(periodo, cobros, gastos), cobros, gastos };
  },

  observar(periodo: Periodo): Observable<Corte> {
    return observar(async () => (await this.obtener(periodo)).corte);
  },
};
