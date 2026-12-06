import { useEffect } from 'react';
import { sesionService } from '../../services/sesionService';
import { ProveedorAvisos } from '../components/Avisos';
import { useEstadoApp } from '../hooks/useSesion';
import { PantallaAcceso } from '../screens/acceso/PantallaAcceso';
import { PantallaBloqueada } from '../screens/acceso/PantallaBloqueada';
import { App } from './App';

const SEIS_HORAS = 6 * 3_600_000;
const MAX_TIMEOUT = 2_147_483_647;

/** Decide qué mostrar según la sesión: entrar, cuenta bloqueada o la app. */
export function Raiz() {
  const estado = useEstadoApp();

  // Verifica al abrir, al volver a primer plano, al recuperar internet y cada 6 horas.
  useEffect(() => {
    void sesionService.verificar();
    const alVolver = () => {
      if (document.visibilityState === 'visible') void sesionService.verificarSiHaceFalta();
    };
    const alConectar = () => void sesionService.verificar();
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alConectar);
    const intervalo = setInterval(() => void sesionService.verificar(), SEIS_HORAS);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alConectar);
      clearInterval(intervalo);
    };
  }, []);

  // Si la app sigue abierta cuando vence la verificación (p. ej. a medianoche del bloqueo), revisa otra vez.
  const limite = estado.fase === 'listo' ? estado.sesion.revalidarAntesDe : null;
  useEffect(() => {
    if (!limite) return;
    const espera = Math.min(Math.max(Date.parse(limite) - Date.now() + 1000, 0), MAX_TIMEOUT);
    const t = setTimeout(() => void sesionService.verificar(), espera);
    return () => clearTimeout(t);
  }, [limite]);

  return (
    <ProveedorAvisos>
      {estado.fase === 'cargando' && (
        <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
          <img src="./icon.svg" alt="Cargando" className="h-16 w-16 animate-pulse rounded-2xl" />
        </div>
      )}
      {estado.fase === 'sin-sesion' && <PantallaAcceso />}
      {estado.fase === 'bloqueado' && <PantallaBloqueada sesion={estado.sesion} />}
      {estado.fase === 'sin-conexion' && <PantallaBloqueada sesion={estado.sesion} sinConexion />}
      {estado.fase === 'listo' && <App key={estado.sesion.usuario.id} sesion={estado.sesion} />}
    </ProveedorAvisos>
  );
}
