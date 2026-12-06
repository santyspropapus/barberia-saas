import type { Gasto } from '../types';
import { db } from './db';

export const gastosRepo = {
  async agregar(gasto: Gasto): Promise<void> {
    await db().gastos.add(gasto);
  },

  async reemplazar(gasto: Gasto): Promise<void> {
    await db().gastos.put(gasto);
  },

  async eliminar(id: string): Promise<void> {
    await db().gastos.delete(id);
  },

  async obtener(id: string): Promise<Gasto | undefined> {
    return db().gastos.get(id);
  },

  /** Gastos entre dos días (incluidos), del más reciente al más antiguo. */
  async listarRango(desde: string, hasta: string): Promise<Gasto[]> {
    const lista = await db().gastos.where('fechaDia').between(desde, hasta, true, true).toArray();
    return lista.sort(
      (a, b) => b.fechaDia.localeCompare(a.fechaDia) || b.creadoEn.localeCompare(a.creadoEn),
    );
  },
};
