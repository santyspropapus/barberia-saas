import { useRef, useState } from 'react';
import { reportesService } from '../../../services/reportesService';
import { respaldoService, type ModoRestaurar } from '../../../services/respaldoService';
import type { Respaldo } from '../../../types';
import { mensajeDeError } from '../../../utils/errores';
import { useAvisos } from '../../components/Avisos';
import { DialogoConfirmar } from '../../components/DialogoConfirmar';
import { Hoja } from '../../components/Hoja';
import { Tarjeta } from '../../components/Tarjeta';

const fmtFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

export function SeccionRespaldo() {
  const avisos = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [ultimo, setUltimo] = useState(() => respaldoService.ultimoRespaldo());
  const [porRestaurar, setPorRestaurar] = useState<Respaldo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarReemplazo, setConfirmarReemplazo] = useState(false);
  const puedeCompartir = reportesService.puedeCompartir();

  async function exportar(modo: 'descargar' | 'compartir') {
    setOcupado(true);
    try {
      await respaldoService.exportar(modo);
      setUltimo(respaldoService.ultimoRespaldo());
    } catch (e) {
      avisos.error(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  async function elegirArchivo(archivo: File | undefined) {
    if (!archivo) return;
    try {
      setPorRestaurar(await respaldoService.leerArchivo(archivo));
    } catch (e) {
      avisos.error(mensajeDeError(e));
    } finally {
      if (entrada.current) entrada.current.value = '';
    }
  }

  async function restaurar(modo: ModoRestaurar) {
    if (!porRestaurar) return;
    setOcupado(true);
    try {
      await respaldoService.restaurar(porRestaurar, modo);
      avisos.exito(modo === 'combinar' ? 'Respaldo combinado con tus datos' : 'Datos restaurados');
      setPorRestaurar(null);
    } catch (e) {
      avisos.error(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tarjeta>
      <h2 className="mb-1 font-bold">Respaldo</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Guarda un archivo con todos tus cobros, gastos, servicios y ajustes. Úsalo para cambiar de teléfono o por si algo
        falla.
      </p>
      <p className="mt-2 text-sm">
        <span className="text-zinc-500">Último respaldo: </span>
        <span className="font-semibold">{ultimo ? fmtFecha.format(new Date(ultimo)) : 'Nunca'}</span>
      </p>

      <div className={`mt-3 grid gap-2 ${puedeCompartir ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => void exportar('descargar')}
          className="h-12 rounded-xl bg-brand-500 font-bold text-zinc-950 active:bg-brand-600 disabled:opacity-50"
        >
          Descargar respaldo
        </button>
        {puedeCompartir && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void exportar('compartir')}
            className="h-12 rounded-xl bg-zinc-900 font-bold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Compartir
          </button>
        )}
      </div>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => entrada.current?.click()}
        className="mt-2 h-12 w-full rounded-xl border border-zinc-300 font-semibold disabled:opacity-50 dark:border-zinc-700"
      >
        Restaurar desde archivo…
      </button>
      <input
        ref={entrada}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void elegirArchivo(e.target.files?.[0])}
      />

      <Hoja abierta={porRestaurar !== null} titulo="Restaurar respaldo" alCerrar={() => setPorRestaurar(null)}>
        {porRestaurar && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
              <p className="text-zinc-500">Respaldo del {fmtFecha.format(new Date(porRestaurar.exportadoEn))}</p>
              <p className="mt-1 font-semibold">
                {porRestaurar.cobros.length} cobros · {porRestaurar.gastos.length} gastos · {porRestaurar.servicios.length}{' '}
                servicios
              </p>
            </div>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void restaurar('combinar')}
              className="w-full rounded-2xl border-2 border-brand-500 p-4 text-left disabled:opacity-50"
            >
              <span className="block font-bold">Combinar (recomendado)</span>
              <span className="text-sm text-zinc-500">
                Agrega lo del respaldo sin borrar nada de lo que ya tienes en este teléfono.
              </span>
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setConfirmarReemplazo(true)}
              className="w-full rounded-2xl border-2 border-rose-300 p-4 text-left disabled:opacity-50 dark:border-rose-500/40"
            >
              <span className="block font-bold text-rose-600 dark:text-rose-400">Reemplazar todo</span>
              <span className="text-sm text-zinc-500">
                Borra los datos de este teléfono y deja solo los del respaldo. No se puede deshacer.
              </span>
            </button>
          </div>
        )}
      </Hoja>
      <DialogoConfirmar
        abierto={confirmarReemplazo}
        titulo="¿Reemplazar todos tus datos?"
        mensaje="Se borrarán los cobros, gastos y ajustes de este teléfono y quedarán solo los del respaldo."
        textoConfirmar="Reemplazar"
        peligro
        alConfirmar={() => {
          setConfirmarReemplazo(false);
          void restaurar('reemplazar');
        }}
        alCancelar={() => setConfirmarReemplazo(false)}
      />
    </Tarjeta>
  );
}
