import { useState } from 'react';
import { respaldoService } from '../../../services/respaldoService';
import { sesionService } from '../../../services/sesionService';
import type { SesionGuardada } from '../../../types';
import { mensajeDeError } from '../../../utils/errores';
import { formatearFechaCompleta } from '../../../utils/fechas';
import { mensajeRenovacion } from '../../../utils/whatsapp';
import { useAvisos } from '../../components/Avisos';
import { BotonWhatsApp } from '../../components/BotonWhatsApp';

function textos(sesion: SesionGuardada, sinConexion: boolean): { titulo: string; detalle: string; accion: 'activar' | 'renovar' } {
  if (sinConexion) {
    return {
      titulo: 'Conéctate a internet',
      detalle: 'Hace tiempo que la app no verifica tu cuenta. Conéctate un momento a internet para seguir trabajando.',
      accion: 'renovar',
    };
  }
  const a = sesion.acceso;
  if (a.estado !== 'bloqueado') return { titulo: '', detalle: '', accion: 'renovar' };
  if (a.motivo === 'vencido') {
    return {
      titulo: 'Tu suscripción venció',
      detalle: `Tu periodo pagado terminó el ${formatearFechaCompleta(a.venceEl!)} y ya pasaron los 3 días de gracia. Renueva para seguir usando la app.`,
      accion: 'renovar',
    };
  }
  if (a.motivo === 'suspendido') {
    return {
      titulo: 'Tu cuenta está pausada',
      detalle: 'Escríbenos por WhatsApp para reactivarla.',
      accion: 'renovar',
    };
  }
  return {
    titulo: '¡Ya casi! Activa tu cuenta',
    detalle: 'Tu cuenta está creada. Escríbenos por WhatsApp para activarla y empezar a usar la app.',
    accion: 'activar',
  };
}

export function PantallaBloqueada({ sesion, sinConexion = false }: { sesion: SesionGuardada; sinConexion?: boolean }) {
  const avisos = useAvisos();
  const [revisando, setRevisando] = useState(false);
  const { titulo, detalle, accion } = textos(sesion, sinConexion);

  async function revisar() {
    setRevisando(true);
    const estado = await sesionService.verificar();
    setRevisando(false);
    if (estado.fase === 'bloqueado' || estado.fase === 'sin-conexion') {
      avisos.error(estado.fase === 'sin-conexion' ? 'Sigues sin conexión.' : 'Tu cuenta aún no está activa.');
    }
  }

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-8 text-center">
      <img src="./icon.svg" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow-lg" />
      <p className="mt-4 text-sm font-semibold text-zinc-500">{sesion.usuario.barberiaNombre}</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{titulo}</h1>
      <p className="mt-3 text-zinc-600 dark:text-zinc-400">{detalle}</p>
      <p className="mt-3 rounded-xl bg-zinc-100 px-4 py-2 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
        Tus cobros y gastos siguen guardados en este teléfono.
      </p>

      <div className="mt-6 space-y-3">
        {!sinConexion && (
          <BotonWhatsApp
            texto={accion === 'activar' ? 'Activar por WhatsApp' : 'Renovar por WhatsApp'}
            mensaje={mensajeRenovacion(sesion.usuario.barberiaNombre, sesion.usuario.email, accion)}
          />
        )}
        <button
          type="button"
          disabled={revisando}
          onClick={() => void revisar()}
          className="h-14 w-full rounded-2xl bg-zinc-900 text-lg font-bold text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {revisando ? 'Revisando…' : sinConexion ? 'Reintentar' : 'Ya pagué, revisar de nuevo'}
        </button>
        <button
          type="button"
          onClick={() => respaldoService.exportar().catch((e: unknown) => avisos.error(mensajeDeError(e)))}
          className="h-12 w-full rounded-2xl border border-zinc-300 font-semibold dark:border-zinc-700"
        >
          Descargar mis datos (respaldo)
        </button>
        <button type="button" onClick={() => void sesionService.cerrarSesion()} className="h-12 w-full font-semibold text-zinc-500">
          Cerrar sesión ({sesion.usuario.email})
        </button>
      </div>
    </main>
  );
}
