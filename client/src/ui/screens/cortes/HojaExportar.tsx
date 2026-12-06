import { useState } from 'react';
import { reportesService, type ModoEntrega } from '../../../services/reportesService';
import type { FormatoReporte, Periodo, TipoReporte } from '../../../types';
import { mensajeDeError } from '../../../utils/errores';
import { useAvisos } from '../../components/Avisos';
import { Hoja } from '../../components/Hoja';

const REPORTES: { tipo: TipoReporte; titulo: string; detalle: string }[] = [
  { tipo: 'corte', titulo: 'Corte de caja', detalle: 'Resumen, efectivo/tarjeta, gastos y ganancia' },
  { tipo: 'cobros', titulo: 'Cobros', detalle: 'Cada cobro con hora, concepto y método' },
  { tipo: 'gastos', titulo: 'Gastos', detalle: 'Cada gasto con categoría y nota' },
];

const FORMATOS: { formato: FormatoReporte; etiqueta: string }[] = [
  { formato: 'pdf', etiqueta: 'PDF' },
  { formato: 'xlsx', etiqueta: 'Excel' },
  { formato: 'csv', etiqueta: 'CSV' },
];

const NOMBRE_TIPO = { dia: 'del día', semana: 'de la semana', mes: 'del mes' } as const;

export function HojaExportar({ periodo, abierta, alCerrar }: { periodo: Periodo; abierta: boolean; alCerrar: () => void }) {
  const avisos = useAvisos();
  const [modo, setModo] = useState<ModoEntrega>('descargar');
  const [generando, setGenerando] = useState<string | null>(null);
  const puedeCompartir = reportesService.puedeCompartir();

  async function exportar(tipo: TipoReporte, formato: FormatoReporte) {
    if (generando) return;
    setGenerando(`${tipo}-${formato}`);
    try {
      await reportesService.exportar(tipo, formato, periodo, modo);
      if (modo === 'descargar') avisos.exito('Archivo descargado');
    } catch (e) {
      avisos.error(mensajeDeError(e));
    } finally {
      setGenerando(null);
    }
  }

  return (
    <Hoja abierta={abierta} titulo="Descargar reportes" alCerrar={alCerrar}>
      <p className="-mt-1 mb-4 text-sm text-zinc-500">
        Reportes {NOMBRE_TIPO[periodo.tipo]}: <span className="font-semibold text-zinc-800 dark:text-zinc-200">{periodo.etiqueta}</span>
      </p>

      {puedeCompartir && (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {(['descargar', 'compartir'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={`h-11 rounded-xl text-sm font-semibold ${modo === m ? 'bg-white shadow-sm dark:bg-zinc-950' : 'text-zinc-500'}`}
            >
              {m === 'descargar' ? 'Descargar' : 'Compartir (WhatsApp…)'}
            </button>
          ))}
        </div>
      )}

      <ul className="space-y-3">
        {REPORTES.map(({ tipo, titulo, detalle }) => (
          <li key={tipo} className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-700">
            <p className="font-bold">{titulo}</p>
            <p className="mb-3 text-sm text-zinc-500">{detalle}</p>
            <div className="grid grid-cols-3 gap-2">
              {FORMATOS.map(({ formato, etiqueta }) => {
                const clave = `${tipo}-${formato}`;
                return (
                  <button
                    key={formato}
                    type="button"
                    disabled={generando !== null}
                    onClick={() => void exportar(tipo, formato)}
                    className="h-12 rounded-xl bg-zinc-900 font-semibold text-white active:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    {generando === clave ? '…' : etiqueta}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-zinc-500">
        El CSV se abre en cualquier hoja de cálculo. El PDF es ideal para imprimir o enviar.
      </p>
    </Hoja>
  );
}
