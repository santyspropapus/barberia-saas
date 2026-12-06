import { useState } from 'react';
import { cortesService, esPeriodoActualOFuturo, moverPeriodo, periodoDe } from '../../../services/cortesService';
import { metricasService } from '../../../services/metricasService';
import type { Periodo, TipoPeriodo, TotalPorClave } from '../../../types';
import { formatearMoneda } from '../../../utils/dinero';
import { formatearDiaCorto, hoy } from '../../../utils/fechas';
import { Encabezado, Navegador, Tarjeta } from '../../components/Tarjeta';
import { useObservable } from '../../hooks/useObservable';
import { BarraMetodos, BarrasDiaSemana, BarrasPorDia } from './Graficas';
import { HojaExportar } from './HojaExportar';

const TIPOS: { tipo: TipoPeriodo; etiqueta: string }[] = [
  { tipo: 'dia', etiqueta: 'Diario' },
  { tipo: 'semana', etiqueta: 'Semanal' },
  { tipo: 'mes', etiqueta: 'Mensual' },
];

export function PantallaCortes() {
  const hoyDia = hoy();
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoDe('dia', hoyDia, hoyDia));
  const [exportando, setExportando] = useState(false);
  const clave = `${periodo.tipo}-${periodo.desde}`;
  const corte = useObservable(() => cortesService.observar(periodo), [clave]);

  function cambiarTipo(tipo: TipoPeriodo) {
    const referencia = periodo.hasta < hoyDia ? periodo.hasta : hoyDia;
    setPeriodo(periodoDe(tipo, referencia < periodo.desde ? periodo.desde : referencia, hoyDia));
  }

  const neto = corte?.gananciaNetaCentavos ?? 0;

  return (
    <>
      <Encabezado titulo="Cortes">
        <button
          type="button"
          onClick={() => setExportando(true)}
          className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Descargar
        </button>
      </Encabezado>

      <div className="mx-auto max-w-lg space-y-4 px-4 pb-6">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-900">
          {TIPOS.map(({ tipo, etiqueta }) => (
            <button
              key={tipo}
              type="button"
              aria-pressed={periodo.tipo === tipo}
              onClick={() => cambiarTipo(tipo)}
              className={`h-11 rounded-xl text-sm font-semibold ${
                periodo.tipo === tipo ? 'bg-white shadow-sm dark:bg-zinc-700' : 'text-zinc-500'
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>

        <div className="flex justify-center">
          <Navegador
            etiqueta={periodo.etiqueta}
            alAnterior={() => setPeriodo(moverPeriodo(periodo, -1, hoyDia))}
            alSiguiente={() => setPeriodo(moverPeriodo(periodo, 1, hoyDia))}
            siguienteDeshabilitado={esPeriodoActualOFuturo(periodo, hoyDia)}
          />
        </div>

        {/* Ganancia neta: el número que importa */}
        <Tarjeta>
          <p className="text-sm text-zinc-500">Ganancia neta</p>
          <p
            className={`tabular mt-1 text-4xl font-extrabold tracking-tight ${
              neto < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {neto < 0 ? '−' : ''}
            {formatearMoneda(Math.abs(neto))}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
              <p className="text-xs text-zinc-500">Ingresos</p>
              <p className="tabular font-bold">{formatearMoneda(corte?.ingresos.totalCentavos ?? 0)}</p>
            </div>
            <div className="rounded-xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
              <p className="text-xs text-zinc-500">Gastos</p>
              <p className="tabular font-bold">{formatearMoneda(corte?.gastosCentavos ?? 0)}</p>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta>
          <h2 className="mb-3 font-bold">Efectivo vs. tarjeta</h2>
          <BarraMetodos efectivo={corte?.ingresos.efectivoCentavos ?? 0} tarjeta={corte?.ingresos.tarjetaCentavos ?? 0} />
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
            <p>
              <span className="text-zinc-500">Cobros</span>
              <br />
              <span className="tabular font-bold">{corte?.ingresos.cantidad ?? 0}</span>
            </p>
            <p>
              <span className="text-zinc-500">Ticket promedio</span>
              <br />
              <span className="tabular font-bold">{formatearMoneda(corte?.ticketPromedioCentavos ?? 0)}</span>
            </p>
          </div>
        </Tarjeta>

        {corte && periodo.tipo !== 'dia' && (
          <Tarjeta>
            <h2 className="mb-1 font-bold">Ingresos por día</h2>
            <BarrasPorDia key={clave} dias={corte.porDia} />
          </Tarjeta>
        )}

        <MejoresVentas periodo={periodo} />

        {corte && corte.ingresosPorConcepto.length > 0 && (
          <ListaTotales titulo="Ingresos por servicio" items={corte.ingresosPorConcepto} />
        )}
        {corte && corte.gastosPorCategoria.length > 0 && (
          <ListaTotales titulo="Gastos por categoría" items={corte.gastosPorCategoria} />
        )}

        <button
          type="button"
          onClick={() => setExportando(true)}
          className="h-14 w-full rounded-2xl bg-brand-500 text-lg font-bold text-zinc-950 active:bg-brand-600"
        >
          Descargar reportes (PDF, Excel, CSV)
        </button>
      </div>

      <HojaExportar periodo={periodo} abierta={exportando} alCerrar={() => setExportando(false)} />
    </>
  );
}

function MejoresVentas({ periodo }: { periodo: Periodo }) {
  const conPeriodo = periodo.tipo !== 'dia';
  const [historico, setHistorico] = useState(false);
  const verHistorico = historico || !conPeriodo;
  const datos = useObservable(
    () => metricasService.observar(verHistorico ? null : periodo),
    [verHistorico, periodo.tipo, periodo.desde],
  );

  return (
    <Tarjeta>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold">Mejores ventas</h2>
        {conPeriodo ? (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-0.5 text-xs font-semibold dark:bg-zinc-800">
            {[false, true].map((h) => (
              <button
                key={String(h)}
                type="button"
                aria-pressed={historico === h}
                onClick={() => setHistorico(h)}
                className={`rounded-lg px-2.5 py-1.5 ${historico === h ? 'bg-white shadow-sm dark:bg-zinc-950' : 'text-zinc-500'}`}
              >
                {h ? 'Histórico' : 'Este periodo'}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs font-semibold text-zinc-500">Histórico</span>
        )}
      </div>

      {!datos || datos.mejoresFechas.length === 0 ? (
        <p className="py-4 text-center text-sm text-zinc-500">Aún no hay ventas para comparar.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
            Promedio vendido por día de la semana
            {datos.mejorDiaSemana !== null && (
              <>
                . Tu mejor día es el{' '}
                <span className="font-bold text-zinc-900 dark:text-zinc-100">
                  {datos.porDiaSemana[datos.mejorDiaSemana]!.nombre.toLowerCase()}
                </span>
              </>
            )}
            .
          </p>
          <BarrasDiaSemana datos={datos.porDiaSemana} mejor={datos.mejorDiaSemana} />

          <h3 className="mt-5 mb-2 text-sm font-bold">Fechas con más ventas</h3>
          <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {datos.mejoresFechas.map((f, i) => (
              <li key={f.fechaDia} className="flex items-center gap-3 py-2 text-sm">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    i === 0 ? 'bg-brand-500 text-zinc-950' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex-1">
                  {formatearDiaCorto(f.fechaDia)} {f.fechaDia.slice(0, 4)}
                  <span className="text-zinc-500"> · {f.cobros} cobros</span>
                </span>
                <span className="tabular font-bold">{formatearMoneda(f.totalCentavos)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Tarjeta>
  );
}

function ListaTotales({ titulo, items }: { titulo: string; items: TotalPorClave[] }) {
  return (
    <Tarjeta>
      <h2 className="mb-2 font-bold">{titulo}</h2>
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {items.map((it) => (
          <li key={it.clave} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">
              {it.clave} <span className="text-zinc-500">· {it.cantidad}</span>
            </span>
            <span className="tabular font-bold">{formatearMoneda(it.totalCentavos)}</span>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}
