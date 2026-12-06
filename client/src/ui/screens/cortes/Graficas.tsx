import { useState } from 'react';
import type { TotalDia, TotalDiaSemana } from '../../../types';
import { formatearMoneda } from '../../../utils/dinero';
import { diaSemana, formatearDiaCorto } from '../../../utils/fechas';

const INICIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/**
 * Barras verticales de ingresos por día (una sola serie, un solo tono).
 * Tocar una barra muestra su valor; la del mejor día va resaltada.
 */
export function BarrasPorDia({ dias }: { dias: TotalDia[] }) {
  const max = Math.max(...dias.map((d) => d.ingresosCentavos), 0);
  const mejor = max > 0 ? dias.find((d) => d.ingresosCentavos === max)?.fechaDia : undefined;
  const [elegido, setElegido] = useState<string | undefined>(undefined);
  const activo = dias.find((d) => d.fechaDia === (elegido ?? mejor));
  const semana = dias.length <= 7;

  return (
    <div>
      <p className="mb-2 min-h-10 text-sm" aria-live="polite">
        {activo ? (
          <>
            <span className="text-zinc-500">
              {activo.fechaDia === mejor && !elegido ? 'Mejor día · ' : ''}
              {formatearDiaCorto(activo.fechaDia)}
            </span>
            <br />
            <span className="tabular font-bold">{formatearMoneda(activo.ingresosCentavos)}</span>
            <span className="text-zinc-500"> · {activo.cobros} cobros</span>
          </>
        ) : (
          <span className="text-zinc-500">Sin ventas en este periodo</span>
        )}
      </p>
      <div
        className={`flex h-32 items-end border-b border-zinc-200 dark:border-zinc-700 ${semana ? 'gap-2' : 'gap-[2px]'}`}
        role="list"
        aria-label="Ingresos por día"
      >
        {dias.map((d) => {
          const alto = max > 0 ? Math.max((d.ingresosCentavos / max) * 100, d.ingresosCentavos > 0 ? 3 : 0) : 0;
          const resaltado = d.fechaDia === (elegido ?? mejor);
          return (
            <button
              key={d.fechaDia}
              type="button"
              role="listitem"
              aria-label={`${formatearDiaCorto(d.fechaDia)}: ${formatearMoneda(d.ingresosCentavos)}`}
              onClick={() => setElegido(d.fechaDia === elegido ? undefined : d.fechaDia)}
              className="flex h-full flex-1 items-end justify-center"
            >
              <span
                className={`block w-full max-w-8 rounded-t-[4px] transition-colors ${
                  resaltado ? 'bg-brand-500' : 'bg-brand-500/35 dark:bg-brand-500/30'
                }`}
                style={{ height: `${alto}%` }}
              />
            </button>
          );
        })}
      </div>
      <div className={`mt-1 flex text-[10px] text-zinc-500 ${semana ? 'gap-2' : 'gap-[2px]'}`} aria-hidden="true">
        {dias.map((d, i) => {
          const n = Number(d.fechaDia.slice(8));
          const etiqueta = semana ? INICIALES[diaSemana(d.fechaDia)] : n === 1 || n % 5 === 0 || i === dias.length - 1 ? n : '';
          return (
            <span key={d.fechaDia} className="flex-1 text-center">
              {etiqueta}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Barras horizontales del promedio por día de la semana, resaltando el mejor. */
export function BarrasDiaSemana({ datos, mejor }: { datos: TotalDiaSemana[]; mejor: number | null }) {
  const max = Math.max(...datos.map((d) => d.promedioCentavos), 0);
  return (
    <ul className="space-y-2">
      {datos.map((d) => {
        const esMejor = d.dia === mejor;
        return (
          <li key={d.dia} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
            <span className={esMejor ? 'font-bold' : 'text-zinc-600 dark:text-zinc-400'}>
              {d.nombre}
              {esMejor && ' ★'}
            </span>
            <span className="h-3 rounded-r-[4px] bg-zinc-100 dark:bg-zinc-800">
              <span
                className={`block h-full rounded-r-[4px] ${esMejor ? 'bg-brand-500' : 'bg-brand-500/35 dark:bg-brand-500/30'}`}
                style={{ width: max > 0 ? `${(d.promedioCentavos / max) * 100}%` : '0%' }}
              />
            </span>
            <span className="tabular text-right font-semibold">{formatearMoneda(d.promedioCentavos)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Proporción efectivo / tarjeta en una barra partida con separación de 2px. */
export function BarraMetodos({ efectivo, tarjeta }: { efectivo: number; tarjeta: number }) {
  const total = efectivo + tarjeta;
  const pEf = total ? Math.round((efectivo / total) * 100) : 0;
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-[4px] bg-zinc-100 dark:bg-zinc-800" aria-hidden="true">
        {efectivo > 0 && <span className="bg-emerald-500" style={{ width: `${(efectivo / total) * 100}%` }} />}
        {tarjeta > 0 && <span className="bg-sky-500" style={{ width: `${(tarjeta / total) * 100}%` }} />}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div className="flex items-start gap-2">
          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          <span>
            <span className="text-zinc-500">Efectivo{total ? ` · ${pEf}%` : ''}</span>
            <br />
            <span className="tabular font-bold">{formatearMoneda(efectivo)}</span>
          </span>
        </div>
        <div className="flex items-start gap-2">
          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-sky-500" />
          <span>
            <span className="text-zinc-500">Tarjeta{total ? ` · ${100 - pEf}%` : ''}</span>
            <br />
            <span className="tabular font-bold">{formatearMoneda(tarjeta)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
