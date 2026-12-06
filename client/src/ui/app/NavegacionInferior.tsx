import { IconoCobrar, IconoCortes, IconoCuenta, IconoGastos } from '../components/Iconos';

export type Pestana = 'cobrar' | 'gastos' | 'cortes' | 'cuenta';

export const PESTANAS: { id: Pestana; etiqueta: string; Icono: typeof IconoCobrar }[] = [
  { id: 'cobrar', etiqueta: 'Cobrar', Icono: IconoCobrar },
  { id: 'gastos', etiqueta: 'Gastos', Icono: IconoGastos },
  { id: 'cortes', etiqueta: 'Cortes', Icono: IconoCortes },
  { id: 'cuenta', etiqueta: 'Cuenta', Icono: IconoCuenta },
];

interface Props {
  activa: Pestana;
  alCambiar: (p: Pestana) => void;
}

export function NavegacionInferior({ activa, alCambiar }: Props) {
  return (
    <nav
      aria-label="Secciones"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {PESTANAS.map(({ id, etiqueta, Icono }) => {
          const esActiva = id === activa;
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={esActiva ? 'page' : undefined}
                onClick={() => alCambiar(id)}
                className={`flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  esActiva ? 'text-brand-600 dark:text-brand-400' : 'text-zinc-500'
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full text-2xl transition ${
                    esActiva ? 'bg-brand-100 dark:bg-brand-500/15' : ''
                  }`}
                >
                  <Icono />
                </span>
                {etiqueta}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
