interface Props {
  valor: string;
  alCambiar: (valor: string) => void;
  autoFocus?: boolean;
  etiqueta?: string;
}

/** Campo de monto con teclado decimal del sistema. La coma se toma como separador de miles. */
export function CampoMonto({ valor, alCambiar, autoFocus, etiqueta = 'Monto' }: Props) {
  return (
    <label className="block text-sm font-medium text-zinc-500">
      {etiqueta}
      <div className="mt-1 flex h-16 items-center rounded-2xl border border-zinc-200 px-4 focus-within:border-brand-500 dark:border-zinc-700">
        <span className="text-3xl font-bold text-zinc-400">$</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={valor}
          onChange={(e) => alCambiar(e.target.value.replace(/[^\d.,]/g, ''))}
          placeholder="0"
          className="tabular w-full bg-transparent pl-2 text-3xl font-extrabold text-zinc-900 outline-none dark:text-zinc-100"
        />
      </div>
    </label>
  );
}
