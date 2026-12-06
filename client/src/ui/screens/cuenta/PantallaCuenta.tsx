import { useEffect, useState, type ReactNode } from 'react';
import { almacenamientoService, type EstadoAlmacenamiento } from '../../../services/almacenamientoService';
import { gastosService } from '../../../services/gastosService';
import { MAXIMO_SERVICIOS, serviciosService } from '../../../services/serviciosService';
import { temaService } from '../../../services/temaService';
import type { SesionGuardada, Tema } from '../../../types';
import { formatearMonedaCorta } from '../../../utils/dinero';
import { mensajeDeError } from '../../../utils/errores';
import { useAvisos } from '../../components/Avisos';
import {
  IconoAbajo,
  IconoArriba,
  IconoCerrar,
  IconoLuna,
  IconoMas,
  IconoSistema,
  IconoSol,
} from '../../components/Iconos';
import { Encabezado, Tarjeta } from '../../components/Tarjeta';
import { useObservable } from '../../hooks/useObservable';
import { HojaServicio, type EstadoHojaServicio } from './HojaServicio';
import { SeccionMiCuenta } from './SeccionMiCuenta';
import { SeccionRespaldo } from './SeccionRespaldo';
import { negocioService, NOMBRE_POR_DEFECTO } from '../../../services/negocioService';

const OPCIONES_TEMA: { valor: Tema; etiqueta: string; Icono: typeof IconoSol }[] = [
  { valor: 'claro', etiqueta: 'Claro', Icono: IconoSol },
  { valor: 'oscuro', etiqueta: 'Oscuro', Icono: IconoLuna },
  { valor: 'sistema', etiqueta: 'Automático', Icono: IconoSistema },
];

export function PantallaCuenta({ sesion }: { sesion: SesionGuardada }) {
  return (
    <>
      <Encabezado titulo="Cuenta" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pb-6">
        <SeccionMiCuenta sesion={sesion} />
        <SeccionNegocio />
        <SeccionTema />
        <SeccionServicios />
        <SeccionCategorias />
        <SeccionRespaldo />
        <SeccionAlmacenamiento />
        <p className="pt-2 text-center text-xs text-zinc-400">Versión {__APP_VERSION__}</p>
      </div>
    </>
  );
}

function Titulo({ children, extra }: { children: string; extra?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="font-bold">{children}</h2>
      {extra}
    </div>
  );
}

function SeccionNegocio() {
  const nombre = useObservable(() => negocioService.observarNombre(), []);
  const [texto, setTexto] = useState<string | null>(null);
  const valor = texto ?? (nombre === NOMBRE_POR_DEFECTO ? '' : (nombre ?? ''));

  async function guardar() {
    if (texto === null) return;
    await negocioService.guardarNombre(texto);
    setTexto(null);
  }

  return (
    <Tarjeta>
      <label className="block">
        <span className="font-bold">Nombre de la barbería</span>
        <input
          value={valor}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => void guardar()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          maxLength={40}
          placeholder={NOMBRE_POR_DEFECTO}
          className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-transparent px-4 text-base outline-none focus:border-brand-500 dark:border-zinc-700"
        />
      </label>
      <p className="mt-1 text-xs text-zinc-500">Aparece en tus reportes.</p>
    </Tarjeta>
  );
}

function SeccionTema() {
  const [tema, setTema] = useState<Tema>(() => temaService.obtener());
  return (
    <Tarjeta>
      <Titulo>Apariencia</Titulo>
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800">
        {OPCIONES_TEMA.map(({ valor, etiqueta, Icono }) => (
          <button
            key={valor}
            type="button"
            aria-pressed={tema === valor}
            onClick={() => {
              temaService.cambiar(valor);
              setTema(valor);
            }}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold ${
              tema === valor ? 'bg-white shadow-sm dark:bg-zinc-950' : 'text-zinc-500'
            }`}
          >
            <Icono className="text-lg" />
            {etiqueta}
          </button>
        ))}
      </div>
    </Tarjeta>
  );
}

function SeccionServicios() {
  const servicios = useObservable(() => serviciosService.observar(), []) ?? [];
  const [hoja, setHoja] = useState<EstadoHojaServicio>(null);
  const boton =
    'flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-500 active:bg-zinc-100 disabled:opacity-25 dark:active:bg-zinc-800';

  return (
    <Tarjeta>
      <Titulo
        extra={
          <button
            type="button"
            disabled={servicios.length >= MAXIMO_SERVICIOS}
            onClick={() => setHoja('nuevo')}
            className="flex items-center gap-1 rounded-full bg-brand-500 px-3 py-1.5 text-sm font-bold text-zinc-950 disabled:opacity-40"
          >
            <IconoMas /> Agregar
          </button>
        }
      >
        Servicios rápidos
      </Titulo>
      <p className="mb-3 text-sm text-zinc-500">Botones de la pantalla Cobrar. Toca uno para editarlo.</p>
      {servicios.length === 0 ? (
        <p className="py-4 text-center text-sm text-zinc-500">Sin servicios. Agrega el primero.</p>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {servicios.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1 py-1">
              <button
                type="button"
                onClick={() => setHoja(s)}
                className="flex min-h-12 flex-1 items-center justify-between rounded-lg px-1 text-left active:bg-zinc-50 dark:active:bg-zinc-800"
              >
                <span className="font-medium">{s.nombre}</span>
                <span className="tabular font-bold text-brand-600 dark:text-brand-400">
                  {formatearMonedaCorta(s.precioCentavos)}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Subir ${s.nombre}`}
                disabled={i === 0}
                onClick={() => void serviciosService.mover(s.id, -1)}
                className={boton}
              >
                <IconoArriba />
              </button>
              <button
                type="button"
                aria-label={`Bajar ${s.nombre}`}
                disabled={i === servicios.length - 1}
                onClick={() => void serviciosService.mover(s.id, 1)}
                className={boton}
              >
                <IconoAbajo />
              </button>
            </li>
          ))}
        </ul>
      )}
      <HojaServicio estado={hoja} alCerrar={() => setHoja(null)} />
    </Tarjeta>
  );
}

function SeccionCategorias() {
  const avisos = useAvisos();
  const categorias = useObservable(() => gastosService.observarCategorias(), []) ?? [];
  const [nueva, setNueva] = useState('');

  async function agregar() {
    try {
      await gastosService.agregarCategoria(nueva);
      setNueva('');
    } catch (e) {
      avisos.error(mensajeDeError(e));
    }
  }

  async function quitar(nombre: string) {
    try {
      await gastosService.quitarCategoria(nombre);
    } catch (e) {
      avisos.error(mensajeDeError(e));
    }
  }

  return (
    <Tarjeta>
      <Titulo>Categorías de gasto</Titulo>
      <div className="flex flex-wrap gap-2">
        {categorias.map((c) => (
          <span
            key={c}
            className="flex items-center gap-1 rounded-full bg-zinc-100 py-1 pr-1 pl-3 text-sm font-medium dark:bg-zinc-800"
          >
            {c}
            <button
              type="button"
              aria-label={`Quitar ${c}`}
              onClick={() => void quitar(c)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 active:bg-zinc-200 dark:active:bg-zinc-700"
            >
              <IconoCerrar />
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void agregar();
        }}
      >
        <input
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          maxLength={30}
          placeholder="Nueva categoría"
          className="h-12 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-transparent px-4 text-base outline-none focus:border-brand-500 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={!nueva.trim()}
          className="h-12 rounded-xl bg-zinc-900 px-4 font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
        >
          Agregar
        </button>
      </form>
    </Tarjeta>
  );
}

function SeccionAlmacenamiento() {
  const [estado, setEstado] = useState<EstadoAlmacenamiento | null>(null);
  useEffect(() => {
    almacenamientoService.estado().then(setEstado).catch(() => {});
  }, []);

  return (
    <Tarjeta>
      <Titulo>Tus datos</Titulo>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Tus cobros y gastos se guardan solo en este dispositivo y funcionan sin internet.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
          <dt className="text-zinc-500">Protección</dt>
          <dd className="font-semibold">
            {estado === null ? '…' : estado.persistente ? 'Activa ✓' : 'Básica'}
          </dd>
        </div>
        <div className="rounded-xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
          <dt className="text-zinc-500">Espacio usado</dt>
          <dd className="font-semibold">{estado?.usadoMB != null ? `${estado.usadoMB} MB` : '…'}</dd>
        </div>
      </dl>
      {estado && !estado.persistente && (
        <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
          Instala la app en tu pantalla de inicio para que el teléfono no borre tus datos. En iPhone: Compartir →
          “Agregar a inicio”.
        </p>
      )}
    </Tarjeta>
  );
}
