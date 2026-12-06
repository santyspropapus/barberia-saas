import { useState } from 'react';
import { cobrosService } from '../../../services/cobrosService';
import type { Cobro, MetodoPago, ServicioRapido } from '../../../types';
import {
  centavosATexto,
  formatearMoneda,
  formatearMonedaCorta,
  parsearMonto,
} from '../../../utils/dinero';
import { mensajeDeError } from '../../../utils/errores';
import { aFechaDia, combinarFechaHora, hoy, horaLocal } from '../../../utils/fechas';
import { useAvisos } from '../../components/Avisos';
import { DialogoConfirmar } from '../../components/DialogoConfirmar';
import { Hoja } from '../../components/Hoja';
import { IconoEfectivo, IconoTarjeta } from '../../components/Iconos';
import { TecladoMonto } from '../../components/TecladoMonto';

export type EstadoHojaCobro =
  | { modo: 'nuevo'; montoCentavos?: number; concepto?: string; fechaDia: string; conTeclado: boolean }
  | { modo: 'editar'; cobro: Cobro };

interface Props {
  estado: EstadoHojaCobro | null;
  servicios: ServicioRapido[];
  alCerrar: () => void;
}

export function HojaCobro({ estado, servicios, alCerrar }: Props) {
  const titulo = estado?.modo === 'editar' ? 'Editar cobro' : 'Nuevo cobro';
  return (
    <Hoja abierta={estado !== null} titulo={titulo} alCerrar={alCerrar}>
      {estado && (
        <Contenido
          key={estado.modo === 'editar' ? estado.cobro.id : `nuevo-${estado.concepto ?? ''}`}
          estado={estado}
          servicios={servicios}
          alCerrar={alCerrar}
        />
      )}
    </Hoja>
  );
}

const ESTILO_METODO: Record<MetodoPago, { etiqueta: string; activo: string; Icono: typeof IconoEfectivo }> = {
  efectivo: {
    etiqueta: 'Efectivo',
    activo: 'bg-emerald-600 text-white active:bg-emerald-700',
    Icono: IconoEfectivo,
  },
  tarjeta: {
    etiqueta: 'Tarjeta',
    activo: 'bg-sky-600 text-white active:bg-sky-700',
    Icono: IconoTarjeta,
  },
};

function Contenido({ estado, servicios, alCerrar }: { estado: EstadoHojaCobro; servicios: ServicioRapido[]; alCerrar: () => void }) {
  const avisos = useAvisos();
  const editando = estado.modo === 'editar';
  const inicial = editando ? estado.cobro : null;

  const [montoTexto, setMontoTexto] = useState(() => {
    const c = editando ? estado.cobro.montoCentavos : estado.montoCentavos;
    return c ? centavosATexto(c) : '';
  });
  const [concepto, setConcepto] = useState(
    (editando ? estado.cobro.concepto : estado.concepto) ?? '',
  );
  const [conTeclado, setConTeclado] = useState(editando || estado.conTeclado);
  const [metodo, setMetodo] = useState<MetodoPago | null>(inicial?.metodo ?? null);
  const [fecha, setFecha] = useState(inicial ? aFechaDia(new Date(inicial.fechaHora)) : '');
  const [hora, setHora] = useState(inicial ? horaLocal(inicial.fechaHora) : '');
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  const montoCentavos = parsearMonto(montoTexto) ?? 0;

  async function guardar(metodoElegido: MetodoPago) {
    if (guardando) return;
    setGuardando(true);
    try {
      if (estado.modo === 'editar') {
        await cobrosService.actualizar(estado.cobro.id, {
          montoCentavos,
          metodo: metodoElegido,
          concepto,
          fechaHora: combinarFechaHora(fecha, hora),
        });
        avisos.exito('Cobro actualizado');
      } else {
        const fechaHora =
          estado.fechaDia === hoy()
            ? undefined
            : combinarFechaHora(estado.fechaDia, horaLocal(new Date().toISOString()));
        const cobro = await cobrosService.registrar({
          montoCentavos,
          metodo: metodoElegido,
          concepto,
          ...(fechaHora ? { fechaHora } : {}),
        });
        avisos.exito(
          `${formatearMoneda(cobro.montoCentavos)} en ${ESTILO_METODO[cobro.metodo].etiqueta.toLowerCase()}`,
          { texto: 'Deshacer', alTocar: () => void cobrosService.eliminar(cobro.id) },
        );
      }
      alCerrar();
    } catch (e) {
      avisos.error(mensajeDeError(e));
      setGuardando(false);
    }
  }

  async function eliminar() {
    if (estado.modo !== 'editar') return;
    setConfirmarBorrado(false);
    try {
      await cobrosService.eliminar(estado.cobro.id);
      avisos.exito('Cobro eliminado');
      alCerrar();
    } catch (e) {
      avisos.error(mensajeDeError(e));
    }
  }

  return (
    <div className="space-y-4">
      {/* Monto */}
      <button
        type="button"
        onClick={() => setConTeclado(true)}
        className="w-full rounded-2xl bg-zinc-100 px-4 py-4 text-center dark:bg-zinc-800"
        aria-label="Monto"
      >
        <span className="tabular block text-5xl font-extrabold tracking-tight">
          ${montoTexto || '0'}
        </span>
        {!conTeclado && (
          <span className="mt-1 block text-sm font-medium text-brand-600 dark:text-brand-400">
            Cambiar monto
          </span>
        )}
      </button>

      {conTeclado && servicios.length > 0 && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {servicios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setConcepto(s.nombre);
                setMontoTexto(centavosATexto(s.precioCentavos));
              }}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${
                concepto === s.nombre
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {s.nombre} · {formatearMonedaCorta(s.precioCentavos)}
            </button>
          ))}
        </div>
      )}

      <input
        value={concepto}
        onChange={(e) => setConcepto(e.target.value)}
        placeholder="Concepto (opcional)"
        maxLength={60}
        className="h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-4 text-base outline-none focus:border-brand-500 dark:border-zinc-700"
      />

      {conTeclado && <TecladoMonto valor={montoTexto} alCambiar={setMontoTexto} />}

      {editando && (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium text-zinc-500">
            Fecha
            <input
              type="date"
              value={fecha}
              max={hoy()}
              onChange={(e) => setFecha(e.target.value)}
              className="mt-1 h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-3 text-base text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </label>
          <label className="text-sm font-medium text-zinc-500">
            Hora
            <input
              type="time"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              className="mt-1 h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-3 text-base text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </label>
        </div>
      )}

      {/* Método de pago: en un cobro nuevo, tocarlo guarda de inmediato. */}
      <div>
        <p className="mb-2 text-sm font-semibold text-zinc-500">
          {editando ? 'Método de pago' : '¿Cómo pagó? Toca para guardar'}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {(['efectivo', 'tarjeta'] as const).map((m) => {
            const { etiqueta, activo, Icono } = ESTILO_METODO[m];
            const marcado = !editando || metodo === m;
            return (
              <button
                key={m}
                type="button"
                disabled={guardando || montoCentavos <= 0}
                onClick={() => (editando ? setMetodo(m) : void guardar(m))}
                className={`flex h-16 items-center justify-center gap-2 rounded-2xl text-lg font-bold transition disabled:opacity-40 ${
                  marcado ? activo : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'
                }`}
              >
                <Icono className="text-2xl" />
                {etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      {editando && (
        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={guardando || montoCentavos <= 0 || !metodo || !fecha || !hora}
            onClick={() => metodo && void guardar(metodo)}
            className="h-14 w-full rounded-2xl bg-brand-600 text-lg font-bold text-white active:bg-brand-700 disabled:opacity-40"
          >
            Guardar cambios
          </button>
          <button
            type="button"
            onClick={() => setConfirmarBorrado(true)}
            className="h-12 w-full rounded-2xl font-semibold text-rose-600 active:bg-rose-50 dark:text-rose-400 dark:active:bg-rose-500/10"
          >
            Eliminar cobro
          </button>
        </div>
      )}

      <DialogoConfirmar
        abierto={confirmarBorrado}
        titulo="¿Eliminar este cobro?"
        mensaje={`Se borrará el cobro de ${formatearMoneda(montoCentavos)}. No se puede deshacer.`}
        textoConfirmar="Eliminar"
        peligro
        alConfirmar={() => void eliminar()}
        alCancelar={() => setConfirmarBorrado(false)}
      />
    </div>
  );
}
