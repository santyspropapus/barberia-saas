import type { ReactNode } from 'react';

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-900 ${className}`}>
      {children}
    </section>
  );
}

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="pt-safe sticky top-0 z-20 bg-zinc-100/95 backdrop-blur dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-3">
        <h1 className="text-2xl font-extrabold tracking-tight">{titulo}</h1>
        {children}
      </div>
    </header>
  );
}

interface NavegadorProps {
  etiqueta: string;
  alAnterior: () => void;
  alSiguiente: () => void;
  siguienteDeshabilitado?: boolean;
}

/** Flechas ‹ etiqueta › para cambiar de día o de mes. */
export function Navegador({ etiqueta, alAnterior, alSiguiente, siguienteDeshabilitado }: NavegadorProps) {
  const boton =
    'flex h-10 w-10 items-center justify-center rounded-full text-xl active:bg-zinc-200 disabled:opacity-30 dark:active:bg-zinc-800';
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={alAnterior} aria-label="Anterior" className={boton}>
        ‹
      </button>
      <span className="min-w-20 text-center text-sm font-semibold">{etiqueta}</span>
      <button
        type="button"
        onClick={alSiguiente}
        disabled={siguienteDeshabilitado}
        aria-label="Siguiente"
        className={boton}
      >
        ›
      </button>
    </div>
  );
}
