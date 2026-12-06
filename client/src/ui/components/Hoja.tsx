import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconoCerrar } from './Iconos';

interface Props {
  abierta: boolean;
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}

/** Panel que sube desde abajo (bottom sheet). */
export function Hoja({ abierta, titulo, alCerrar, children }: Props) {
  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar();
    };
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', alTeclear);
    return () => {
      document.body.style.overflow = overflowPrevio;
      window.removeEventListener('keydown', alTeclear);
    };
  }, [abierta, alCerrar]);

  if (!abierta) return null;

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div className="anim-aparecer absolute inset-0 bg-black/50" onClick={alCerrar} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="anim-subir pb-safe relative max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl dark:bg-zinc-900"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 pt-4 pb-2 dark:bg-zinc-900">
          <h2 className="text-lg font-bold">{titulo}</h2>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar"
            className="-mr-2 rounded-full p-2 text-2xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <IconoCerrar />
          </button>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
