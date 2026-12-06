import { sesionService } from '../../services/sesionService';
import { enlaceWhatsApp } from '../../utils/whatsapp';

interface Props {
  mensaje: string;
  texto: string;
  variante?: 'grande' | 'chico';
}

/** Abre WhatsApp con un mensaje ya escrito hacia el número de soporte configurado en el servidor. */
export function BotonWhatsApp({ mensaje, texto, variante = 'grande' }: Props) {
  const enlace = enlaceWhatsApp(sesionService.config()?.whatsapp, mensaje);
  if (!enlace) return null;
  const clases =
    variante === 'grande'
      ? 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-lg font-bold text-zinc-950 active:brightness-95'
      : 'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-sm font-bold text-zinc-950';
  return (
    <a href={enlace} target="_blank" rel="noopener noreferrer" className={clases}>
      <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4L9.5 7.9c-.2-.4-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z" />
      </svg>
      {texto}
    </a>
  );
}
