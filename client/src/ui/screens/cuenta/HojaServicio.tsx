import { useState } from 'react';
import { serviciosService } from '../../../services/serviciosService';
import type { ServicioRapido } from '../../../types';
import { centavosATexto, parsearMonto } from '../../../utils/dinero';
import { mensajeDeError } from '../../../utils/errores';
import { useAvisos } from '../../components/Avisos';
import { CampoMonto } from '../../components/CampoMonto';
import { DialogoConfirmar } from '../../components/DialogoConfirmar';
import { Hoja } from '../../components/Hoja';

/** null = cerrada, 'nuevo' = alta, objeto = edición. */
export type EstadoHojaServicio = null | 'nuevo' | ServicioRapido;

export function HojaServicio({ estado, alCerrar }: { estado: EstadoHojaServicio; alCerrar: () => void }) {
  return (
    <Hoja
      abierta={estado !== null}
      titulo={estado === 'nuevo' ? 'Nuevo servicio' : 'Editar servicio'}
      alCerrar={alCerrar}
    >
      {estado && (
        <Contenido
          key={estado === 'nuevo' ? 'nuevo' : estado.id}
          servicio={estado === 'nuevo' ? null : estado}
          alCerrar={alCerrar}
        />
      )}
    </Hoja>
  );
}

function Contenido({ servicio, alCerrar }: { servicio: ServicioRapido | null; alCerrar: () => void }) {
  const avisos = useAvisos();
  const [nombre, setNombre] = useState(servicio?.nombre ?? '');
  const [precio, setPrecio] = useState(servicio ? centavosATexto(servicio.precioCentavos) : '');
  const [confirmar, setConfirmar] = useState(false);
  const precioCentavos = parsearMonto(precio) ?? 0;

  async function guardar() {
    try {
      const datos = { nombre, precioCentavos };
      if (servicio) await serviciosService.actualizar(servicio.id, datos);
      else await serviciosService.crear(datos);
      avisos.exito('Servicio guardado');
      alCerrar();
    } catch (e) {
      avisos.error(mensajeDeError(e));
    }
  }

  async function eliminar() {
    if (!servicio) return;
    await serviciosService.eliminar(servicio.id);
    avisos.exito('Servicio eliminado');
    alCerrar();
  }

  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium text-zinc-500">
        Nombre del botón
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={24}
          placeholder="Ej. Corte niño"
          autoFocus={!servicio}
          className="mt-1 h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-4 text-base text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-700 dark:text-zinc-100"
        />
      </label>
      <CampoMonto etiqueta="Precio" valor={precio} alCambiar={setPrecio} />
      <button
        type="button"
        disabled={!nombre.trim() || precioCentavos <= 0}
        onClick={() => void guardar()}
        className="h-14 w-full rounded-2xl bg-brand-600 text-lg font-bold text-white active:bg-brand-700 disabled:opacity-40"
      >
        Guardar
      </button>
      {servicio && (
        <button
          type="button"
          onClick={() => setConfirmar(true)}
          className="h-12 w-full rounded-2xl font-semibold text-rose-600 dark:text-rose-400"
        >
          Eliminar servicio
        </button>
      )}
      <DialogoConfirmar
        abierto={confirmar}
        titulo="¿Eliminar este servicio?"
        mensaje="Solo se quita el botón. Los cobros ya registrados no cambian."
        textoConfirmar="Eliminar"
        peligro
        alConfirmar={() => void eliminar()}
        alCancelar={() => setConfirmar(false)}
      />
    </div>
  );
}
