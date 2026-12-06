import { db } from './db';

/** Ajustes del negocio guardados en la base local (viajan en el respaldo). */
export const ajustesRepo = {
  async obtener<T>(clave: string): Promise<T | undefined> {
    const fila = await db().ajustes.get(clave);
    return fila?.valor as T | undefined;
  },

  async guardar(clave: string, valor: unknown): Promise<void> {
    await db().ajustes.put({ clave, valor });
  },
};
