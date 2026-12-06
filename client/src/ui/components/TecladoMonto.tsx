import { teclearMonto, type TeclaMonto } from '../../utils/dinero';
import { IconoBorrar } from './Iconos';

const TECLAS: TeclaMonto[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'borrar'];

interface Props {
  valor: string;
  alCambiar: (valor: string) => void;
}

/** Teclado numérico grande para capturar montos sin abrir el teclado del sistema. */
export function TecladoMonto({ valor, alCambiar }: Props) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {TECLAS.map((tecla) => (
        <button
          key={tecla}
          type="button"
          onClick={() => alCambiar(teclearMonto(valor, tecla))}
          aria-label={tecla === 'borrar' ? 'Borrar' : tecla === '.' ? 'Punto decimal' : tecla}
          className="flex h-14 items-center justify-center rounded-xl bg-zinc-100 text-2xl font-semibold active:bg-zinc-200 dark:bg-zinc-800 dark:active:bg-zinc-700"
        >
          {tecla === 'borrar' ? <IconoBorrar /> : tecla}
        </button>
      ))}
    </div>
  );
}
