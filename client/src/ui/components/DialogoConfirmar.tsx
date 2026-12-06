import { createPortal } from 'react-dom';

interface Props {
  abierto: boolean;
  titulo: string;
  mensaje?: string;
  textoConfirmar?: string;
  peligro?: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
}

export function DialogoConfirmar({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  peligro = false,
  alConfirmar,
  alCancelar,
}: Props) {
  if (!abierto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div className="anim-aparecer absolute inset-0 bg-black/60" onClick={alCancelar} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={titulo}
        className="anim-aparecer relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-zinc-900"
      >
        <h2 className="text-lg font-bold">{titulo}</h2>
        {mensaje && <p className="mt-2 text-zinc-600 dark:text-zinc-400">{mensaje}</p>}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={alCancelar}
            className="h-12 rounded-xl bg-zinc-100 font-semibold dark:bg-zinc-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={alConfirmar}
            className={`h-12 rounded-xl font-semibold text-white ${
              peligro ? 'bg-rose-600 active:bg-rose-700' : 'bg-brand-600 active:bg-brand-700'
            }`}
          >
            {textoConfirmar}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
