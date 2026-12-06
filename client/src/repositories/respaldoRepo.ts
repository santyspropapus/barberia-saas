import type { DatosLocales } from '../types';
import { conPerfil, db, type BaseLocal } from './db';

async function leerDe(base: BaseLocal): Promise<DatosLocales> {
  return base.transaction('r', [base.cobros, base.gastos, base.servicios, base.ajustes], async () => {
    const [cobros, gastos, servicios, ajustes] = await Promise.all([
      base.cobros.toArray(),
      base.gastos.toArray(),
      base.servicios.toArray(),
      base.ajustes.toArray(),
    ]);
    return { cobros, gastos, servicios, ajustes };
  });
}

export const respaldoRepo = {
  async leerTodo(): Promise<DatosLocales> {
    return leerDe(db());
  },

  /** Lee todos los datos de otra base (perfil) sin cambiar la activa. */
  leerTodoDePerfil(perfil: string): Promise<DatosLocales> {
    return conPerfil(perfil, leerDe);
  },

  /** Borra todo y escribe los datos dados en una sola transacción (todo o nada). */
  async reemplazarTodo(datos: DatosLocales): Promise<void> {
    const base = db();
    await base.transaction('rw', [base.cobros, base.gastos, base.servicios, base.ajustes], async () => {
      await Promise.all([base.cobros.clear(), base.gastos.clear(), base.servicios.clear(), base.ajustes.clear()]);
      await Promise.all([
        base.cobros.bulkAdd(datos.cobros),
        base.gastos.bulkAdd(datos.gastos),
        base.servicios.bulkAdd(datos.servicios),
        base.ajustes.bulkAdd(datos.ajustes),
      ]);
    });
  },
};
