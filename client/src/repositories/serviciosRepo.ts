import type { ServicioRapido } from '../types';
import { db } from './db';

export const serviciosRepo = {
  async listar(): Promise<ServicioRapido[]> {
    return db().servicios.orderBy('orden').toArray();
  },

  async obtener(id: string): Promise<ServicioRapido | undefined> {
    return db().servicios.get(id);
  },

  async guardar(servicio: ServicioRapido): Promise<void> {
    await db().servicios.put(servicio);
  },

  async guardarVarios(servicios: ServicioRapido[]): Promise<void> {
    await db().servicios.bulkPut(servicios);
  },

  async eliminar(id: string): Promise<void> {
    await db().servicios.delete(id);
  },
};
