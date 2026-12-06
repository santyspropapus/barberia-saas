import { useEffect, useState } from 'react';
import { cobrosService } from '../../../services/cobrosService';
import { respaldoService } from '../../../services/respaldoService';
import { mensajeDeError } from '../../../utils/errores';
import { useAvisos } from '../../components/Avisos';
import { serviciosService } from '../../../services/serviciosService';
import { formatearMoneda, formatearMonedaCorta } from '../../../utils/dinero';
import { etiquetaDia, formatearDiaCorto, formatearHora, hoy, sumarDias } from '../../../utils/fechas';
import { IconoEfectivo, IconoMas, IconoTarjeta } from '../../components/Iconos';
import { Encabezado, Navegador, Tarjeta } from '../../components/Tarjeta';
import { useObservable } from '../../hooks/useObservable';
import { HojaCobro, type EstadoHojaCobro } from './HojaCobro';

export function PantallaCobrar() {
  const hoyDia = hoy();
  const [dia, setDia] = useState(hoyDia);
  const [hoja, setHoja] = useState<EstadoHojaCobro | null>(null);

  const datos = useObservable(() => cobrosService.observarDelDia(dia), [dia]);
  const servicios = useObservable(() => serviciosService.observar(), []) ?? [];
  const esHoy = dia === hoyDia;

  const avisos = useAvisos();
  const [diasSinRespaldo, setDiasSinRespaldo] = useState<number | null>(null);
  useEffect(() => {
    respaldoService.diasSinRespaldo().then(setDiasSinRespaldo).catch(() => {});
  }, []);

  return (
    <>
      <Encabezado titulo="Cobrar">
        <Navegador
          etiqueta={esHoy || dia === sumarDias(hoyDia, -1) ? etiquetaDia(dia, hoyDia) : formatearDiaCorto(dia)}
          alAnterior={() => setDia(sumarDias(dia, -1))}
          alSiguiente={() => setDia(sumarDias(dia, 1))}
          siguienteDeshabilitado={esHoy}
        />
      </Encabezado>

      <div className="mx-auto max-w-lg space-y-4 px-4 pb-6">
        {/* Resumen del día */}
        <Tarjeta className="bg-zinc-900 text-white dark:bg-zinc-900">
          <p className="text-sm text-zinc-400">
            {esHoy ? 'Cobrado hoy' : `Cobrado · ${etiquetaDia(dia, hoyDia)}`}
          </p>
          <p className="tabular mt-1 text-4xl font-extrabold tracking-tight">
            {formatearMoneda(datos?.resumen.totalCentavos ?? 0)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
              <IconoEfectivo className="text-emerald-400" />
              <span className="tabular font-semibold">
                {formatearMoneda(datos?.resumen.efectivoCentavos ?? 0)}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
              <IconoTarjeta className="text-sky-400" />
              <span className="tabular font-semibold">
                {formatearMoneda(datos?.resumen.tarjetaCentavos ?? 0)}
              </span>
            </div>
          </div>
        </Tarjeta>

        {diasSinRespaldo !== null && (
          <div className="flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <span className="flex-1">
              {respaldoService.ultimoRespaldo()
                ? `Hace ${diasSinRespaldo} días que no respaldas tus datos.`
                : 'Aún no tienes un respaldo de tus datos.'}
            </span>
            <button
              type="button"
              onClick={() => {
                respaldoService
                  .exportar()
                  .then(() => setDiasSinRespaldo(null))
                  .catch((e: unknown) => avisos.error(mensajeDeError(e)));
              }}
              className="shrink-0 rounded-full bg-brand-500 px-3 py-1.5 font-bold text-zinc-950"
            >
              Respaldar
            </button>
          </div>
        )}

        {!esHoy && (
          <p className="rounded-xl bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            Los cobros nuevos se guardarán en: {etiquetaDia(dia, hoyDia)}
          </p>
        )}

        {/* Servicios rápidos: 1 toque aquí + 1 toque en el método = cobro guardado */}
        <div className="grid grid-cols-2 gap-3">
          {servicios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                setHoja({
                  modo: 'nuevo',
                  montoCentavos: s.precioCentavos,
                  concepto: s.nombre,
                  fechaDia: dia,
                  conTeclado: false,
                })
              }
              className="flex min-h-20 flex-col items-start justify-center rounded-2xl bg-white px-4 py-3 text-left shadow-sm active:scale-[0.98] active:bg-zinc-50 dark:bg-zinc-900 dark:active:bg-zinc-800"
            >
              <span className="line-clamp-1 font-semibold">{s.nombre}</span>
              <span className="tabular text-xl font-extrabold text-brand-600 dark:text-brand-400">
                {formatearMonedaCorta(s.precioCentavos)}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHoja({ modo: 'nuevo', fechaDia: dia, conTeclado: true })}
            className={`flex min-h-20 items-center justify-center gap-2 rounded-2xl bg-brand-500 px-4 py-3 text-lg font-bold text-zinc-950 shadow-sm active:bg-brand-600 ${
              servicios.length % 2 === 0 ? 'col-span-2' : ''
            }`}
          >
            <IconoMas className="text-2xl" />
            Otro monto
          </button>
        </div>

        {/* Lista del día */}
        <section>
          <h2 className="mb-2 flex items-baseline justify-between px-1">
            <span className="font-bold">Cobros {esHoy ? 'de hoy' : 'del día'}</span>
            <span className="text-sm text-zinc-500">{datos?.resumen.cantidad ?? 0}</span>
          </h2>
          {datos && datos.cobros.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-8 text-center text-zinc-500 dark:border-zinc-700">
              Aún no hay cobros. Toca un servicio para registrar el primero.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-zinc-800 dark:bg-zinc-900">
              {datos?.cobros.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setHoja({ modo: 'editar', cobro: c })}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-zinc-50 dark:active:bg-zinc-800"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${
                        c.metodo === 'efectivo'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                          : 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400'
                      }`}
                      aria-label={c.metodo === 'efectivo' ? 'Efectivo' : 'Tarjeta'}
                    >
                      {c.metodo === 'efectivo' ? <IconoEfectivo /> : <IconoTarjeta />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.concepto ?? 'Cobro'}</span>
                      <span className="text-sm text-zinc-500">{formatearHora(c.fechaHora)}</span>
                    </span>
                    <span className="tabular font-bold">{formatearMoneda(c.montoCentavos)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <HojaCobro estado={hoja} servicios={servicios} alCerrar={() => setHoja(null)} />
    </>
  );
}
