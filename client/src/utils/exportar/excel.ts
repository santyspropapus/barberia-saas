import type { Celda, Reporte } from '../../types';
import { esDinero } from './celdas';

const FORMATO_DINERO = '"$"#,##0.00';

function nombreHoja(titulo: string, usados: Set<string>): string {
  const base = titulo.replace(/[[\]:*?/\\]/g, ' ').slice(0, 28).trim() || 'Hoja';
  let nombre = base;
  for (let i = 2; usados.has(nombre.toLowerCase()); i++) nombre = `${base} ${i}`;
  usados.add(nombre.toLowerCase());
  return nombre;
}

function valor(c: Celda): string | number {
  return esDinero(c) ? c.centavos / 100 : c;
}

/** Reporte a Excel (.xlsx): una hoja por sección. ExcelJS se carga solo al exportar. */
export async function reporteAExcel(reporte: Reporte): Promise<Blob> {
  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Barbería';
  libro.created = new Date();
  const usados = new Set<string>();

  for (const seccion of reporte.secciones) {
    const hoja = libro.addWorksheet(nombreHoja(seccion.titulo, usados));
    hoja.addRow([reporte.titulo]).font = { bold: true, size: 14 };
    hoja.addRow([`${seccion.titulo} · ${reporte.subtitulo}`]).font = { color: { argb: 'FF71717A' } };
    hoja.addRow([]);

    const agregar = (fila: Celda[], negrita = false) => {
      const r = hoja.addRow(fila.map(valor));
      fila.forEach((c, i) => {
        if (esDinero(c)) r.getCell(i + 1).numFmt = FORMATO_DINERO;
      });
      if (negrita) r.font = { bold: true };
    };

    if (seccion.tipo === 'resumen') {
      seccion.filas.forEach(([etiqueta, v]) => agregar([etiqueta, v]));
      hoja.getColumn(1).width = 28;
      hoja.getColumn(2).width = 18;
    } else {
      const encabezado = hoja.addRow(seccion.columnas);
      encabezado.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      encabezado.eachCell((celda) => {
        celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF27272A' } };
      });
      seccion.filas.forEach((f) => agregar(f));
      if (seccion.totales) agregar(seccion.totales, true);
      seccion.columnas.forEach((col, i) => {
        const largo = Math.max(col.length, ...seccion.filas.map((f) => String(valor(f[i] ?? '')).length));
        hoja.getColumn(i + 1).width = Math.min(Math.max(largo + 4, 12), 40);
      });
    }
  }

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
