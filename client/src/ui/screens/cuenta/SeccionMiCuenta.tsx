import { useState } from 'react';
import { sesionService } from '../../../services/sesionService';
import type { SesionGuardada } from '../../../types';
import { formatearFechaCompleta } from '../../../utils/fechas';
import { mensajeRenovacion } from '../../../utils/whatsapp';
import { BotonWhatsApp } from '../../components/BotonWhatsApp';
import { DialogoConfirmar } from '../../components/DialogoConfirmar';
import { Tarjeta } from '../../components/Tarjeta';

function estadoTexto(sesion: SesionGuardada): { texto: string; clase: string } {
  const a = sesion.acceso;
  if (a.estado === 'activo') {
    return {
      texto: `Activa hasta el ${formatearFechaCompleta(a.venceEl)}`,
      clase: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    };
  }
  if (a.estado === 'prorroga') {
    return {
      texto: `Vencida · se pausa después del ${formatearFechaCompleta(a.bloqueoEl)}`,
      clase: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
    };
  }
  return { texto: 'Pausada', clase: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' };
}

export function SeccionMiCuenta({ sesion }: { sesion: SesionGuardada }) {
  const [confirmar, setConfirmar] = useState(false);
  const { texto, clase } = estadoTexto(sesion);
  const verificado = new Date(sesion.verificadoEn).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <Tarjeta>
      <h2 className="font-bold">Mi cuenta</h2>
      <p className="mt-1 truncate text-sm text-zinc-500">{sesion.usuario.email}</p>
      <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${clase}`}>{texto}</p>
      <p className="mt-2 text-xs text-zinc-500">Última verificación: {verificado}</p>

      <div className="mt-3 space-y-2">
        <BotonWhatsApp
          texto="Renovar por WhatsApp"
          mensaje={mensajeRenovacion(sesion.usuario.barberiaNombre, sesion.usuario.email, 'renovar')}
        />
        <button
          type="button"
          onClick={() => setConfirmar(true)}
          className="h-12 w-full rounded-2xl border border-zinc-300 font-semibold dark:border-zinc-700"
        >
          Cerrar sesión
        </button>
      </div>

      <DialogoConfirmar
        abierto={confirmar}
        titulo="¿Cerrar sesión?"
        mensaje="Tus cobros y gastos se quedan guardados en este teléfono. Al volver a entrar con tu correo los verás de nuevo."
        textoConfirmar="Cerrar sesión"
        alConfirmar={() => {
          setConfirmar(false);
          void sesionService.cerrarSesion();
        }}
        alCancelar={() => setConfirmar(false)}
      />
    </Tarjeta>
  );
}
