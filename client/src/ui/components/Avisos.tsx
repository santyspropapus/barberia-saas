import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface Accion {
  texto: string;
  alTocar: () => void;
}

interface Aviso {
  id: number;
  mensaje: string;
  tipo: 'exito' | 'error';
  accion?: Accion;
}

interface ApiAvisos {
  exito: (mensaje: string, accion?: Accion) => void;
  error: (mensaje: string) => void;
}

const Contexto = createContext<ApiAvisos | null>(null);

export function useAvisos(): ApiAvisos {
  const api = useContext(Contexto);
  if (!api) throw new Error('useAvisos debe usarse dentro de <ProveedorAvisos>');
  return api;
}

/** Mensajes breves que aparecen sobre la navegación inferior. */
export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const contador = useRef(0);

  const mostrar = useCallback((nuevo: Omit<Aviso, 'id'>) => {
    clearTimeout(temporizador.current);
    const id = ++contador.current;
    setAviso({ ...nuevo, id });
    temporizador.current = setTimeout(
      () => setAviso((actual) => (actual?.id === id ? null : actual)),
      nuevo.accion ? 5000 : 3000,
    );
  }, []);

  const api = useRef<ApiAvisos>({
    exito: (mensaje, accion) => mostrar({ mensaje, tipo: 'exito', ...(accion ? { accion } : {}) }),
    error: (mensaje) => mostrar({ mensaje, tipo: 'error' }),
  }).current;

  return (
    <Contexto.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
      >
        {aviso && (
          <div
            key={aviso.id}
            className={`anim-aparecer pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl px-4 py-3 text-white shadow-lg ${
              aviso.tipo === 'error' ? 'bg-rose-600' : 'bg-zinc-800 dark:bg-zinc-700'
            }`}
          >
            <span className="flex-1 text-sm font-medium">{aviso.mensaje}</span>
            {aviso.accion && (
              <button
                type="button"
                onClick={() => {
                  aviso.accion?.alTocar();
                  setAviso(null);
                }}
                className="rounded-lg px-2 py-1 text-sm font-bold text-brand-300 uppercase"
              >
                {aviso.accion.texto}
              </button>
            )}
          </div>
        )}
      </div>
    </Contexto.Provider>
  );
}
