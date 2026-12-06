import type { Reporte } from '../../types';
import { celdaATexto, esDinero } from './celdas';

/** La fuente Helvetica de jsPDF no tiene signos como − o –: se cambian por ASCII. */
function ascii(texto: string): string {
  return texto.replace(/[−–—]/g, '-').replace(/[“”]/g, '"').replace(/·/g, '-');
}

/** Reporte a PDF tamaño carta. jsPDF se carga solo al exportar. */
export async function reporteAPdf(reporte: Reporte, generadoEn: Date = new Date()): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const margen = 40;
  const ultimaY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  doc.setFont('helvetica', 'bold').setFontSize(18).text(ascii(reporte.titulo), margen, 54);
  doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(100).text(ascii(reporte.subtitulo), margen, 72);
  doc.setTextColor(0);
  let y = 92;

  for (const s of reporte.secciones) {
    if (y > doc.internal.pageSize.getHeight() - 100) {
      doc.addPage();
      y = 54;
    }
    doc.setFont('helvetica', 'bold').setFontSize(12).text(ascii(s.titulo), margen, y + 8);

    if (s.tipo === 'resumen') {
      autoTable(doc, {
        startY: y + 16,
        margin: { left: margen, right: margen },
        theme: 'plain',
        styles: { fontSize: 11, cellPadding: 4 },
        body: s.filas.map(([e, v]) => [ascii(e), ascii(celdaATexto(v))]),
        columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
        tableWidth: 300,
      });
    } else {
      const derecha = Object.fromEntries(
        s.columnas.map((_, i) => [i, s.filas.some((f) => esDinero(f[i] ?? '')) ? { halign: 'right' as const } : {}]),
      );
      autoTable(doc, {
        startY: y + 16,
        margin: { left: margen, right: margen },
        theme: 'striped',
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [39, 39, 42] },
        footStyles: { fillColor: [244, 244, 245], textColor: 20, fontStyle: 'bold' },
        head: [s.columnas.map(ascii)],
        body: s.filas.map((f) => f.map((c) => ascii(celdaATexto(c)))),
        ...(s.totales ? { foot: [s.totales.map((c) => ascii(celdaATexto(c)))] } : {}),
        columnStyles: derecha,
        // Encabezado y totales alineados igual que su columna.
        didParseCell: (d) => {
          if (d.section !== 'body' && derecha[d.column.index]?.halign) d.cell.styles.halign = 'right';
        },
      });
    }
    y = ultimaY() + 24;
  }

  const paginas = doc.getNumberOfPages();
  const fecha = generadoEn.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(130);
    doc.text(ascii(`Generado el ${fecha}`), margen, doc.internal.pageSize.getHeight() - 20);
    doc.text(`${i} / ${paginas}`, doc.internal.pageSize.getWidth() - margen, doc.internal.pageSize.getHeight() - 20, {
      align: 'right',
    });
  }
  return doc.output('blob');
}
