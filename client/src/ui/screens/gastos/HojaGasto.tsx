import { useState } from 'react';
import { gastosService } from '../../../services/gastosService';
import type { Gasto } from '../../../types';
import { centavosATexto, formatearMoneda, parsearMonto } from '../../../utils/dinero';
import { mensajeDeError } from '../../../utils/errores';
import { hoy } from '../../../utils/fechas';
import { useAvisos } from '../../components/Avisos';
import { CampoMonto } from '../../components/CampoMonto';
import { DialogoConfirmar } from '../../components/DialogoConfirmar';
import { Hoja } from '../../components/Hoja';

export type EstadoHojaGasto = { modo: 'nuevo'; fechaDia: string } | { modo: 'editar'; gasto: Gasto };

interface Props {
  estado: EstadoHojaGasto | null;
  categorias: string[];
  alCerrar: () => void;
}

export function HojaGasto({ estado, categorias, alCerrar }: Props) {
  return (
    <Hoja
      abierta={estado !== null}
      titulo={estado?.modo === 'editar' ? 'Editar gasto' : 'Nuevo gasto'}
      alCerrar={alCerrar}
    >
      {estado && (
        <Contenido
          key={estado.modo === 'editar' ? estado.gasto.id : 'nuevo'}
          estado={estado}
          categorias={categorias}
          alCerrar={alCerrar}
        />
      )}
    </Hoja>
  );
}

function Contenido({ estado, categorias, alCerrar }: { estado: EstadoHojaGasto; categorias: string[]; alCerrar: () => void }) {
  const avisos = useAvisos();
  const g = estado.modo === 'editar' ? estado.gasto : null;

  const [montoTexto, setMontoTexto] = useState(g ? centavosATexto(g.montoCentavos) : '');
  const [categoria, setCategoria] = useState(g?.categoria ?? '');
  const [concepto, setConcepto] = useState(g?.concepto ?? '');
  const [fechaDia, setFechaDia] = useState(g?.fechaDia ?? (estado.modo === 'nuevo' ? estado.fechaDia : hoy()));
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  const montoCentavos = parsearMonto(montoTexto) ?? 0;
  // Si el gasto tiene una categoría que ya se quitó de la lista, se sigue mostrando.
  const opciones = g && !categorias.includes(g.categoria) ? [...categorias, g.categoria] : categorias;

  async function guardar() {
    if (guardando) return;
    setGuardando(true);
    try {
      const datos = { montoCentavos, categoria, concepto, fechaDia };
      if (g) {
        await gastosService.actualizar(g.id, datos);
        avisos.exito('Gasto actualizado');
      } else {
        const nuevo = await gastosService.registrar(datos);
        avisos.exito(`Gasto de ${formatearMoneda(nuevo.montoCentavos)} registrado`, {
          texto: 'Deshacer',
          alTocar: () => void gastosService.eliminar(nuevo.id),
        });
      }
      alCerrar();
    } catch (e) {
      avisos.error(mensajeDeError(e));
      setGuardando(false);
    }
  }

  async function eliminar() {
    if (!g) return;
    setConfirmarBorrado(false);
    try {
      await gastosService.eliminar(g.id);
      avisos.exito('Gasto eliminado');
      alCerrar();
    } catch (e) {
      avisos.error(mensajeDeError(e));
    }
  }

  return (
    <div className="space-y-4">
      <CampoMonto valor={montoTexto} alCambiar={setMontoTexto} autoFocus={!g} />

      <div>
        <p className="mb-2 text-sm font-medium text-zinc-500">Categoría</p>
        <div className="flex flex-wrap gap-2">
          {opciones.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoria(c)}
              className={`rounded-full border px-4 py-2 font-medium ${
                categoria === c
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <input
        value={concepto}
        onChange={(e) => setConcepto(e.target.value)}
        placeholder="Nota (opcional): ej. navajas, gel…"
        maxLength={60}
        className="h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-4 text-base outline-none focus:border-brand-500 dark:border-zinc-700"
      />

      <label className="block text-sm font-medium text-zinc-500">
        Fecha
        <input
          type="date"
          value={fechaDia}
          max={hoy()}
          onChange={(e) => setFechaDia(e.target.value)}
          className="mt-1 h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-3 text-base text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
        />
      </label>

      <button
        type="button"
        disabled={guardando || montoCentavos <= 0 || !categoria || !fechaDia}
        onClick={() => void guardar()}
        className="h-14 w-full rounded-2xl bg-rose-600 text-lg font-bold text-white active:bg-rose-700 disabled:opacity-40"
      >
        {g ? 'Guardar cambios' : 'Registrar gasto'}
      </button>

      {g && (
        <button
          type="button"
          onClick={() => setConfirmarBorrado(true)}
          className="h-12 w-full rounded-2xl font-semibold text-rose-600 active:bg-rose-50 dark:text-rose-400 dark:active:bg-rose-500/10"
        >
          Eliminar gasto
        </button>
      )}

      <DialogoConfirmar
        abierto={confirmarBorrado}
        titulo="¿Eliminar este gasto?"
        mensaje={`Se borrará el gasto de ${formatearMoneda(montoCentavos)}. No se puede deshacer.`}
        textoConfirmar="Eliminar"
        peligro
        alConfirmar={() => void eliminar()}
        alCancelar={() => setConfirmarBorrado(false)}
      />
    </div>
  );
}
