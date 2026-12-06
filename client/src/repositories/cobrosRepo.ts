import type { Cobro } from '../types';
import { db } from './db';

export const cobrosRepo = {
  async agregar(cobro: Cobro): Promise<void> {
    await db().cobros.add(cobro);
  },

  async reemplazar(cobro: Cobro): Promise<void> {
    await db().cobros.put(cobro);
  },

  async eliminar(id: string): Promise<void> {
    await db().cobros.delete(id);
  },

  async obtener(id: string): Promise<Cobro | undefined> {
    return db().cobros.get(id);
  },

  /** Cobros de un día, del más reciente al más antiguo. */
  async listarPorDia(fechaDia: string): Promise<Cobro[]> {
    const lista = await db().cobros.where('fechaDia').equals(fechaDia).toArray();
    return lista.sort((a, b) => b.fechaHora.localeCompare(a.fechaHora));
  },

  async listarTodos(): Promise<Cobro[]> {
    return db().cobros.toArray();
  },

  async contar(): Promise<number> {
    return db().cobros.count();
  },

  /** Cobros entre dos días (incluidos). */
  async listarRango(desde: string, hasta: string): Promise<Cobro[]> {
    return db().cobros.where('fechaDia').between(desde, hasta, true, true).toArray();
  },
};
