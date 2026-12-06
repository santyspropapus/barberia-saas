/** Acceso a la API de almacenamiento del navegador (persistencia y espacio). */
export const almacenamientoRepo = {
  async estaPersistido(): Promise<boolean> {
    if (!navigator.storage?.persisted) return false;
    return navigator.storage.persisted();
  },

  async pedirPersistencia(): Promise<boolean> {
    if (!navigator.storage?.persist) return false;
    return navigator.storage.persist();
  },

  async estimarUso(): Promise<{ usadoBytes: number; cuotaBytes: number } | null> {
    if (!navigator.storage?.estimate) return null;
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usadoBytes: usage, cuotaBytes: quota };
  },
};
