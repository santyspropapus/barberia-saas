import { archivosRepo } from '../repositories/archivosRepo';
import type {
  Celda,
  Cobro,
  Corte,
  FormatoReporte,
  Gasto,
  MejoresVentas,
  Periodo,
  Reporte,
  SeccionReporte,
  TipoReporte,
} from '../types';
import { sumar } from '../utils/dinero';
import { reporteACsv } from '../utils/exportar/csv';
import { reporteAExcel } from '../utils/exportar/excel';
import { reporteAPdf } from '../utils/exportar/pdf';
import { formatearDiaCorto, formatearDiaLargo, horaLocal } from '../utils/fechas';
import { cortesService } from './cortesService';
import { calcularMejoresVentas } from './metricasService';
import { negocioService } from './negocioService';

const NOMBRE_PERIODO = { dia: 'diario', semana: 'semanal', mes: 'mensual' } as const;
const $ = (centavos: number): Celda => ({ centavos });

function describirPeriodo(p: Periodo): string {
  if (p.tipo === 'dia') return formatearDiaLargo(p.desde);
  return `${formatearDiaCorto(p.desde)} al ${formatearDiaCorto(p.hasta)} (${p.etiqueta})`;
}

function slug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'barberia'
  );
}

function nombreArchivo(tipo: TipoReporte, p: Periodo, negocio: string): string {
  const rango = p.desde === p.hasta ? p.desde : `${p.desde}_a_${p.hasta}`;
  return `${slug(negocio)}-${tipo}-${NOMBRE_PERIODO[p.tipo]}-${rango}`;
}

const metodoTexto = (m: Cobro['metodo']) => (m === 'efectivo' ? 'Efectivo' : 'Tarjeta');

function seccionResumen(corte: Corte): SeccionReporte {
  return {
    tipo: 'resumen',
    titulo: 'Resumen',
    filas: [
      ['Ingresos', $(corte.ingresos.totalCentavos)],
      ['  Efectivo', $(corte.ingresos.efectivoCentavos)],
      ['  Tarjeta', $(corte.ingresos.tarjetaCentavos)],
      ['Gastos', $(corte.gastosCentavos)],
      ['Ganancia neta', $(corte.gananciaNetaCentavos)],
      ['Número de cobros', corte.ingresos.cantidad],
      ['Ticket promedio', $(corte.ticketPromedioCentavos)],
    ],
  };
}

function seccionCobros(cobros: readonly Cobro[]): SeccionReporte {
  const ordenados = [...cobros].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
  return {
    tipo: 'tabla',
    titulo: 'Cobros',
    columnas: ['Fecha', 'Hora', 'Concepto', 'Método', 'Monto'],
    filas: ordenados.map((c) => [c.fechaDia, horaLocal(c.fechaHora), c.concepto ?? '', metodoTexto(c.metodo), $(c.montoCentavos)]),
    totales: ['Total', '', `${cobros.length} cobros`, '', $(sumar(cobros.map((c) => c.montoCentavos)))],
  };
}

function seccionGastos(gastos: readonly Gasto[]): SeccionReporte {
  const ordenados = [...gastos].sort((a, b) => a.fechaDia.localeCompare(b.fechaDia) || a.creadoEn.localeCompare(b.creadoEn));
  return {
    tipo: 'tabla',
    titulo: 'Gastos',
    columnas: ['Fecha', 'Categoría', 'Nota', 'Monto'],
    filas: ordenados.map((g) => [g.fechaDia, g.categoria, g.concepto ?? '', $(g.montoCentavos)]),
    totales: ['Total', `${gastos.length} gastos`, '', $(sumar(gastos.map((g) => g.montoCentavos)))],
  };
}

function seccionMejoresDias(m: MejoresVentas): SeccionReporte {
  return {
    tipo: 'tabla',
    titulo: 'Ventas por día de la semana',
    columnas: ['Día', 'Días contados', 'Total', 'Promedio por día'],
    filas: m.porDiaSemana.map((d) => [
      d.dia === m.mejorDiaSemana ? `${d.nombre} (mejor)` : d.nombre,
      d.dias,
      $(d.totalCentavos),
      $(d.promedioCentavos),
    ]),
  };
}

/** Construye el reporte (modelo neutral). Función pura. */
export function construirReporte(
  tipo: TipoReporte,
  corte: Corte,
  cobros: readonly Cobro[],
  gastos: readonly Gasto[],
  negocio: string,
  hoyDia?: string,
): Reporte {
  const p = corte.periodo;
  const base = { archivo: nombreArchivo(tipo, p, negocio), subtitulo: describirPeriodo(p) };

  if (tipo === 'cobros') {
    return {
      ...base,
      titulo: `${negocio} · Cobros ${NOMBRE_PERIODO[p.tipo]}`,
      secciones: [
        {
          tipo: 'resumen',
          titulo: 'Totales',
          filas: [
            ['Efectivo', $(corte.ingresos.efectivoCentavos)],
            ['Tarjeta', $(corte.ingresos.tarjetaCentavos)],
            ['Total', $(corte.ingresos.totalCentavos)],
          ],
        },
        seccionCobros(cobros),
      ],
    };
  }

  if (tipo === 'gastos') {
    return {
      ...base,
      titulo: `${negocio} · Gastos ${NOMBRE_PERIODO[p.tipo]}`,
      secciones: [
        {
          tipo: 'tabla',
          titulo: 'Por categoría',
          columnas: ['Categoría', 'Registros', 'Total'],
          filas: corte.gastosPorCategoria.map((c) => [c.clave, c.cantidad, $(c.totalCentavos)]),
          totales: ['Total', gastos.length, $(corte.gastosCentavos)],
        },
        seccionGastos(gastos),
      ],
    };
  }

  const secciones: SeccionReporte[] = [seccionResumen(corte)];
  if (p.tipo !== 'dia') {
    secciones.push({
      tipo: 'tabla',
      titulo: 'Por día',
      columnas: ['Fecha', 'Cobros', 'Ingresos', 'Gastos', 'Neto'],
      filas: corte.porDia.map((d) => [
        formatearDiaCorto(d.fechaDia),
        d.cobros,
        $(d.ingresosCentavos),
        $(d.gastosCentavos),
        $(d.ingresosCentavos - d.gastosCentavos),
      ]),
      totales: ['Total', corte.ingresos.cantidad, $(corte.ingresos.totalCentavos), $(corte.gastosCentavos), $(corte.gananciaNetaCentavos)],
    });
    secciones.push(seccionMejoresDias(calcularMejoresVentas(cobros, p.desde, p.hasta, hoyDia)));
  }
  secciones.push({
    tipo: 'tabla',
    titulo: 'Ingresos por servicio',
    columnas: ['Servicio', 'Cobros', 'Total'],
    filas: corte.ingresosPorConcepto.map((c) => [c.clave, c.cantidad, $(c.totalCentavos)]),
  });
  secciones.push({
    tipo: 'tabla',
    titulo: 'Gastos por categoría',
    columnas: ['Categoría', 'Registros', 'Total'],
    filas: corte.gastosPorCategoria.map((c) => [c.clave, c.cantidad, $(c.totalCentavos)]),
  });
  return { ...base, titulo: `${negocio} · Corte de caja ${NOMBRE_PERIODO[p.tipo]}`, secciones };
}

async function convertir(reporte: Reporte, formato: FormatoReporte): Promise<Blob> {
  if (formato === 'csv') return reporteACsv(reporte);
  if (formato === 'xlsx') return reporteAExcel(reporte);
  return reporteAPdf(reporte);
}

export type ModoEntrega = 'descargar' | 'compartir';

export const reportesService = {
  puedeCompartir: () => archivosRepo.puedeCompartir(),

  /** Genera el reporte del periodo y lo descarga o comparte. */
  async exportar(tipo: TipoReporte, formato: FormatoReporte, periodo: Periodo, modo: ModoEntrega = 'descargar'): Promise<void> {
    const [{ corte, cobros, gastos }, negocio] = await Promise.all([
      cortesService.obtener(periodo),
      negocioService.obtenerNombre(),
    ]);
    const reporte = construirReporte(tipo, corte, cobros, gastos, negocio);
    const blob = await convertir(reporte, formato);
    const nombre = `${reporte.archivo}.${formato}`;
    if (modo === 'compartir' && archivosRepo.puedeCompartir()) {
      await archivosRepo.compartir(blob, nombre, reporte.titulo);
    } else {
      archivosRepo.descargar(blob, nombre);
    }
  },
};
