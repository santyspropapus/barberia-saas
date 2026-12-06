import type { SesionGuardada } from '../../types';
import { formatearFechaCompleta } from '../../utils/fechas';
import { mensajeRenovacion } from '../../utils/whatsapp';
import { BotonWhatsApp } from '../components/BotonWhatsApp';

/** Aviso visible durante los 3 días de gracia después del vencimiento. */
export function BannerProrroga({ sesion }: { sesion: SesionGuardada }) {
  const a = sesion.acceso;
  if (a.estado !== 'prorroga') return null;
  const dias = a.diasProrrogaRestantes;
  const cuando =
    dias === 0 ? 'Hoy es tu último día' : dias === 1 ? 'Te queda 1 día más' : `Te quedan ${dias} días más`;

  return (
    <div role="status" className="pt-safe bg-rose-600 text-white">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        <p className="flex-1 text-sm">
          <span className="font-bold">Tu pago venció el {formatearFechaCompleta(a.venceEl)}.</span> {cuando} antes de que se pause
          tu cuenta (después del {formatearFechaCompleta(a.bloqueoEl)}).
        </p>
        <BotonWhatsApp
          variante="chico"
          texto="Renovar"
          mensaje={mensajeRenovacion(sesion.usuario.barberiaNombre, sesion.usuario.email, 'renovar')}
        />
      </div>
    </div>
  );
}
