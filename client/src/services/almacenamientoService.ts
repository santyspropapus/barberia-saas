import { almacenamientoRepo } from '../repositories/almacenamientoRepo';

export interface EstadoAlmacenamiento {
  persistente: boolean;
  usadoMB: number | null;
}

export const almacenamientoService = {
  /**
   * Pide al navegador que no borre los datos locales cuando le falte espacio.
   * Safari en iPhone solo lo garantiza si la app está instalada en la pantalla de inicio.
   */
  async asegurarPersistencia(): Promise<boolean> {
    if (await almacenamientoRepo.estaPersistido()) return true;
    return almacenamientoRepo.pedirPersistencia();
  },

  async estado(): Promise<EstadoAlmacenamiento> {
    const [persistente, uso] = await Promise.all([
      almacenamientoRepo.estaPersistido(),
      almacenamientoRepo.estimarUso(),
    ]);
    return {
      persistente,
      usadoMB: uso ? Math.round((uso.usadoBytes / 1024 / 1024) * 10) / 10 : null,
    };
  },
};
