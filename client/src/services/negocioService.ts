import { ajustesRepo } from '../repositories/ajustesRepo';
import { observar } from '../repositories/reactivo';
import type { Observable } from '../types';
import { limpiarTexto } from './validacion';

const CLAVE_NOMBRE = 'nombreNegocio';
export const NOMBRE_POR_DEFECTO = 'Mi barbería';

async function leerNombre(): Promise<string> {
  return (await ajustesRepo.obtener<string>(CLAVE_NOMBRE)) ?? NOMBRE_POR_DEFECTO;
}

/** Nombre del negocio que aparece en los reportes. En la Fase 3 se toma de la cuenta. */
export const negocioService = {
  obtenerNombre: leerNombre,

  observarNombre(): Observable<string> {
    return observar(leerNombre);
  },

  async guardarNombre(nombre: string): Promise<void> {
    await ajustesRepo.guardar(CLAVE_NOMBRE, limpiarTexto(nombre, 40) ?? NOMBRE_POR_DEFECTO);
  },
};
