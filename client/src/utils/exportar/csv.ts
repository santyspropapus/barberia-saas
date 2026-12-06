import type { Celda, Reporte } from '../../types';
import { celdaAPlano, esDinero } from './celdas';

/** Evita que Excel interprete un texto como fórmula (inyección CSV). */
function neutralizar(texto: string): string {
  return /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
}

function campo(c: Celda): string {
  const plano = esDinero(c) || typeof c === 'number' ? celdaAPlano(c) : neutralizar(celdaAPlano(c));
  return /[",\n\r]/.test(plano) ? `"${plano.replace(/"/g, '""')}"` : plano;
}

/** Filas a texto CSV (sin BOM). */
export function filasACsv(filas: Celda[][]): string {
  return filas.map((f) => f.map(campo).join(',')).join('\r\n');
}

/** Reporte completo a CSV con BOM UTF-8 para que Excel muestre bien los acentos. */
export function reporteACsv(reporte: Reporte): Blob {
  const filas: Celda[][] = [[reporte.titulo], [reporte.subtitulo]];
  for (const s of reporte.secciones) {
    filas.push([], [s.titulo]);
    if (s.tipo === 'resumen') {
      filas.push(...s.filas);
    } else {
      filas.push(s.columnas, ...s.filas);
      if (s.totales) filas.push(s.totales);
    }
  }
  return new Blob(['﻿' + filasACsv(filas)], { type: 'text/csv;charset=utf-8' });
}
