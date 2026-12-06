import Dexie, { type EntityTable } from 'dexie';
import type { Ajuste, Cobro, Gasto, ServicioRapido } from '../types';

/**
 * Base local (IndexedDB). Hay una base por usuario: 'barberia-u-<id>'.
 * Mientras no exista inicio de sesión (Fase 3) se usa el perfil 'local'.
 */
export type BaseLocal = Dexie & {
  cobros: EntityTable<Cobro, 'id'>;
  gastos: EntityTable<Gasto, 'id'>;
  servicios: EntityTable<ServicioRapido, 'id'>;
  ajustes: EntityTable<Ajuste, 'clave'>;
};

export const PERFIL_LOCAL = 'local';

function crearBase(nombre: string): BaseLocal {
  // `new Dexie()` en vez de subclase: TS7 marca TS2589 con subclases tipadas.
  const base = new Dexie(nombre) as BaseLocal;
  base.version(1).stores({
    cobros: 'id, fechaDia, metodo, fechaHora',
    gastos: 'id, fechaDia, categoria',
    servicios: 'id, orden',
    ajustes: 'clave',
  });
  return base;
}

let perfilActual = PERFIL_LOCAL;
let baseActual: BaseLocal | null = null;

export function nombreDeBase(perfil: string): string {
  return `barberia-u-${perfil}`;
}

export function db(): BaseLocal {
  if (!baseActual) baseActual = crearBase(nombreDeBase(perfilActual));
  return baseActual;
}

/** Cambia la base activa (se usará al iniciar sesión en la Fase 3). */
export function usarPerfil(perfil: string): void {
  if (perfil === perfilActual && baseActual) return;
  baseActual?.close();
  baseActual = null;
  perfilActual = perfil;
}

export function perfilActivo(): string {
  return perfilActual;
}

export async function existePerfil(perfil: string): Promise<boolean> {
  return Dexie.exists(nombreDeBase(perfil));
}

/** Abre otra base (sin cambiar la activa), ejecuta la función y la cierra. */
export async function conPerfil<T>(perfil: string, fn: (base: BaseLocal) => Promise<T>): Promise<T> {
  const base = crearBase(nombreDeBase(perfil));
  try {
    return await fn(base);
  } finally {
    base.close();
  }
}

export async function borrarPerfil(perfil: string): Promise<void> {
  if (perfil === perfilActual) throw new Error('No se puede borrar la base activa.');
  await Dexie.delete(nombreDeBase(perfil));
}

/** Solo para pruebas: borra la base activa. */
export async function borrarBaseActual(): Promise<void> {
  const nombre = nombreDeBase(perfilActual);
  baseActual?.close();
  baseActual = null;
  await Dexie.delete(nombre);
}
