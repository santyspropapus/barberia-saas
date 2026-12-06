import type { ConfigServidor, SesionGuardada } from '../types';

/** Sesión y configuración guardadas en el teléfono (localStorage) para arrancar sin internet. */
const CLAVE_SESION = 'barberia.sesion';
const CLAVE_CONFIG = 'barberia.config';
const CLAVE_MIGRADO = 'barberia.migrado.';

function leer<T>(clave: string): T | null {
  try {
    const texto = localStorage.getItem(clave);
    return texto ? (JSON.parse(texto) as T) : null;
  } catch {
    return null;
  }
}

function escribir(clave: string, valor: unknown): void {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento: la sesión solo dura mientras la app esté abierta.
  }
}

export const sesionRepo = {
  leerSesion: () => leer<SesionGuardada>(CLAVE_SESION),
  guardarSesion: (s: SesionGuardada | null) => escribir(CLAVE_SESION, s),
  leerConfig: () => leer<ConfigServidor>(CLAVE_CONFIG),
  guardarConfig: (c: ConfigServidor) => escribir(CLAVE_CONFIG, c),
  /** Marca que los datos de antes del inicio de sesión ya se pasaron a esta cuenta. */
  migracionHecha: (userId: string) => leer<boolean>(CLAVE_MIGRADO + userId) === true,
  marcarMigracion: (userId: string) => escribir(CLAVE_MIGRADO + userId, true),
};
