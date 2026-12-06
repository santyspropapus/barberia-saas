import { apiClient, ErrorApi, ErrorRed } from '../repositories/apiClient';
import { borrarPerfil, existePerfil, PERFIL_LOCAL, perfilActivo, usarPerfil } from '../repositories/db';
import { respaldoRepo } from '../repositories/respaldoRepo';
import { sesionRepo } from '../repositories/sesionRepo';
import type { ConfigServidor, EstadoApp, SesionGuardada, SesionServidor } from '../types';
import { ErrorValidacion } from '../utils/errores';
import { inicializarApp } from './inicioService';
import { negocioService, NOMBRE_POR_DEFECTO } from './negocioService';
import { combinarDatos } from './respaldoService';

/** Margen por si el reloj del teléfono se atrasa un poco respecto a la última verificación. */
const TOLERANCIA_RELOJ_MS = 10 * 60_000;
const UNA_HORA = 3_600_000;

/**
 * ¿Se puede seguir usando la app sin conexión con la última verificación guardada?
 * Solo si estaba activa o en prórroga, no ha llegado `revalidarAntesDe` y el reloj del
 * teléfono no fue atrasado por debajo del momento de la última verificación.
 */
export function cacheVigente(sesion: SesionGuardada | null, ahora: Date): boolean {
  if (!sesion || sesion.acceso.estado === 'bloqueado') return false;
  const t = ahora.getTime();
  return t < Date.parse(sesion.revalidarAntesDe) && t >= Date.parse(sesion.verificadoEn) - TOLERANCIA_RELOJ_MS;
}

/** Convierte una sesión verificada en el estado que muestra la app. */
export function estadoDeSesion(sesion: SesionGuardada, sinConexion: boolean): EstadoApp {
  return sesion.acceso.estado === 'bloqueado' ? { fase: 'bloqueado', sesion } : { fase: 'listo', sesion, sinConexion };
}

// ---------- Estado observable (una sola fuente para toda la app) ----------

let estado: EstadoApp = { fase: 'cargando' };
const oyentes = new Set<() => void>();

function publicar(nuevo: EstadoApp) {
  estado = nuevo;
  oyentes.forEach((o) => o());
}

/**
 * Prepara la base local de la cuenta: la activa y, la primera vez, le pasa los datos
 * capturados antes de iniciar sesión. Se combina por id (idempotente) y la base vieja
 * solo se borra después de comprobar que todo llegó.
 */
export async function prepararPerfil(sesion: SesionServidor): Promise<void> {
  const { id, barberiaNombre } = sesion.usuario;
  usarPerfil(id);

  if (!sesionRepo.migracionHecha(id) && (await existePerfil(PERFIL_LOCAL))) {
    const local = await respaldoRepo.leerTodoDePerfil(PERFIL_LOCAL);
    if (local.cobros.length + local.gastos.length > 0) {
      const destino = await respaldoRepo.leerTodo();
      await respaldoRepo.reemplazarTodo(combinarDatos(destino, local));
      const verificado = await respaldoRepo.leerTodo();
      const ids = new Set([...verificado.cobros, ...verificado.gastos].map((x) => x.id));
      if ([...local.cobros, ...local.gastos].every((x) => ids.has(x.id))) {
        await borrarPerfil(PERFIL_LOCAL);
      }
    }
  }
  sesionRepo.marcarMigracion(id);

  await inicializarApp();
  if ((await negocioService.obtenerNombre()) === NOMBRE_POR_DEFECTO) {
    await negocioService.guardarNombre(barberiaNombre);
  }
}

async function aceptarSesion(servidor: SesionServidor): Promise<SesionGuardada> {
  const sesion: SesionGuardada = { ...servidor, verificadoEn: new Date().toISOString() };
  sesionRepo.guardarSesion(sesion);
  if (perfilActivo() !== sesion.usuario.id) await prepararPerfil(sesion);
  return sesion;
}

let verificando: Promise<EstadoApp> | null = null;

export const sesionService = {
  obtener: (): EstadoApp => estado,

  suscribir(oyente: () => void): () => void {
    oyentes.add(oyente);
    return () => oyentes.delete(oyente);
  },

  /**
   * Consulta al servidor y decide qué mostrar. Con internet manda el servidor (una cuenta
   * reactivada o bloqueada en Railway se refleja aquí). Sin internet usa la última verificación
   * mientras siga vigente.
   */
  verificar(): Promise<EstadoApp> {
    verificando ??= (async () => {
      let nuevo: EstadoApp;
      try {
        const sesion = await aceptarSesion(await apiClient.get<SesionServidor>('auth/me'));
        nuevo = estadoDeSesion(sesion, false);
      } catch (e) {
        if (e instanceof ErrorApi && e.status === 401) {
          sesionRepo.guardarSesion(null);
          nuevo = { fase: 'sin-sesion' };
        } else {
          // Sin internet o error del servidor: no es culpa del barbero, se usa la caché.
          const guardada = sesionRepo.leerSesion();
          if (guardada && cacheVigente(guardada, new Date())) {
            if (perfilActivo() !== guardada.usuario.id) await prepararPerfil(guardada);
            nuevo = estadoDeSesion(guardada, e instanceof ErrorRed);
          } else if (guardada) {
            if (perfilActivo() !== guardada.usuario.id) usarPerfil(guardada.usuario.id);
            nuevo = guardada.acceso.estado === 'bloqueado' ? { fase: 'bloqueado', sesion: guardada } : { fase: 'sin-conexion', sesion: guardada };
          } else {
            nuevo = { fase: 'sin-sesion' };
          }
        }
      }
      publicar(nuevo);
      this.actualizarConfig().catch(() => {});
      return nuevo;
    })().finally(() => {
      verificando = null;
    });
    return verificando;
  },

  /** Revalida si la última verificación tiene más de una hora (al volver a primer plano). */
  async verificarSiHaceFalta(): Promise<void> {
    const guardada = sesionRepo.leerSesion();
    if (!guardada || Date.now() - Date.parse(guardada.verificadoEn) > UNA_HORA || !cacheVigente(guardada, new Date())) {
      await this.verificar();
    }
  },

  async iniciarSesion(email: string, password: string): Promise<void> {
    const sesion = await aceptarSesion(await this.llamar(() => apiClient.post<SesionServidor>('auth/login', { email, password })));
    publicar(estadoDeSesion(sesion, false));
  },

  async registrarse(datos: { email: string; password: string; barberiaNombre: string }): Promise<void> {
    const sesion = await aceptarSesion(await this.llamar(() => apiClient.post<SesionServidor>('auth/registro', datos)));
    publicar(estadoDeSesion(sesion, false));
  },

  /** Cierra la sesión. Los datos de la barbería se quedan en el teléfono. */
  async cerrarSesion(): Promise<void> {
    await apiClient.post('auth/logout').catch(() => {});
    sesionRepo.guardarSesion(null);
    publicar({ fase: 'sin-sesion' });
  },

  /** Traduce errores de red a mensajes para el usuario. */
  async llamar<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ErrorRed) throw new ErrorValidacion('Necesitas internet para entrar. Revisa tu conexión.');
      if (e instanceof ErrorApi) throw new ErrorValidacion(e.message);
      throw e;
    }
  },

  // ---------- Configuración (WhatsApp) ----------

  config(): ConfigServidor | null {
    return sesionRepo.leerConfig();
  },

  async actualizarConfig(): Promise<ConfigServidor> {
    const config = await apiClient.get<ConfigServidor>('config');
    sesionRepo.guardarConfig(config);
    return config;
  },
};
