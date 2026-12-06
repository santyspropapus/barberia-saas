import { useMemo, useState } from 'react';
import { gastosService } from '../../../services/gastosService';
import type { Gasto } from '../../../types';
import { formatearMoneda, sumar } from '../../../utils/dinero';
import { etiquetaDia, formatearMes, hoy, mesDe, sumarMeses } from '../../../utils/fechas';
import { IconoMas } from '../../components/Iconos';
import { Encabezado, Navegador, Tarjeta } from '../../components/Tarjeta';
import { useObservable } from '../../hooks/useObservable';
import { HojaGasto, type EstadoHojaGasto } from './HojaGasto';

export function PantallaGastos() {
  const hoyDia = hoy();
  const mesActual = mesDe(hoyDia);
  const [mes, setMes] = useState(mesActual);
  const [hoja, setHoja] = useState<EstadoHojaGasto | null>(null);

  const datos = useObservable(() => gastosService.observarDelMes(mes), [mes]);
  const categorias = useObservable(() => gastosService.observarCategorias(), []) ?? [];

  const porDia = useMemo(() => {
    const grupos = new Map<string, Gasto[]>();
    for (const g of datos?.gastos ?? []) {
      const lista = grupos.get(g.fechaDia) ?? [];
      lista.push(g);
      grupos.set(g.fechaDia, lista);
    }
    return [...grupos.entries()];
  }, [datos]);

  const esMesActual = mes === mesActual;

  return (
    <>
      <Encabezado titulo="Gastos">
        <Navegador
          etiqueta={formatearMes(mes).replace(' de ', ' ')}
          alAnterior={() => setMes(sumarMeses(mes, -1))}
          alSiguiente={() => setMes(sumarMeses(mes, 1))}
          siguienteDeshabilitado={esMesActual}
        />
      </Encabezado>

      <div className="mx-auto max-w-lg space-y-4 px-4 pb-6">
        <Tarjeta>
          <p className="text-sm text-zinc-500">Gastos de {formatearMes(mes).toLowerCase()}</p>
          <p className="tabular mt-1 text-4xl font-extrabold tracking-tight text-rose-600 dark:text-rose-400">
            {formatearMoneda(datos?.totalCentavos ?? 0)}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            {datos?.gastos.length ?? 0} {datos?.gastos.length === 1 ? 'registro' : 'registros'}
          </p>
        </Tarjeta>

        <button
          type="button"
          onClick={() =>
            setHoja({ modo: 'nuevo', fechaDia: esMesActual ? hoyDia : `${mes}-01` })
          }
          className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 text-lg font-bold text-white shadow-sm active:bg-rose-700"
        >
          <IconoMas className="text-2xl" />
          Registrar gasto
        </button>

        {datos && porDia.length === 0 && (
          <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-8 text-center text-zinc-500 dark:border-zinc-700">
            No hay gastos en este mes.
          </p>
        )}

        {porDia.map(([dia, gastos]) => (
          <section key={dia}>
            <h2 className="mb-2 flex items-baseline justify-between px-1">
              <span className="font-bold">{etiquetaDia(dia, hoyDia)}</span>
              <span className="tabular text-sm text-zinc-500">
                {formatearMoneda(sumar(gastos.map((g) => g.montoCentavos)))}
              </span>
            </h2>
            <ul className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-zinc-800 dark:bg-zinc-900">
              {gastos.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => setHoja({ modo: 'editar', gasto: g })}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-zinc-50 dark:active:bg-zinc-800"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{g.categoria}</span>
                      {g.concepto && (
                        <span className="block truncate text-sm text-zinc-500">{g.concepto}</span>
                      )}
                    </span>
                    <span className="tabular font-bold text-rose-600 dark:text-rose-400">
                      −{formatearMoneda(g.montoCentavos)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <HojaGasto estado={hoja} categorias={categorias} alCerrar={() => setHoja(null)} />
    </>
  );
}
