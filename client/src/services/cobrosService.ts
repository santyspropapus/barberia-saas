import { cobrosRepo } from '../repositories/cobrosRepo';
import { observar } from '../repositories/reactivo';
import type { Cobro, DatosCobro, Observable, ResumenDia } from '../types';
import { ErrorValidacion } from '../utils/errores';
import { aFechaDia } from '../utils/fechas';
import { nuevoId } from '../utils/ids';
import { limpiarTexto, validarFechaHora, validarMetodo, validarMonto } from './validacion';

/** Totales de una lista de cobros. Función pura. */
export function resumirCobros(cobros: readonly Cobro[]): ResumenDia {
  let efectivo = 0;
  let tarjeta = 0;
  for (const c of cobros) {
    if (c.metodo === 'efectivo') efectivo += c.montoCentavos;
    else tarjeta += c.montoCentavos;
  }
  return {
    totalCentavos: efectivo + tarjeta,
    efectivoCentavos: efectivo,
    tarjetaCentavos: tarjeta,
    cantidad: cobros.length,
  };
}

function normalizar(datos: DatosCobro, ahora: Date) {
  const fechaHora = validarFechaHora(datos.fechaHora ?? ahora.toISOString());
  return {
    montoCentavos: validarMonto(datos.montoCentavos),
    metodo: validarMetodo(datos.metodo),
    concepto: limpiarTexto(datos.concepto),
    fechaHora,
    fechaDia: aFechaDia(new Date(fechaHora)),
  };
}

export const cobrosService = {
  async registrar(datos: DatosCobro, ahora: Date = new Date()): Promise<Cobro> {
    const marca = ahora.toISOString();
    const cobro: Cobro = { id: nuevoId(), ...normalizar(datos, ahora), creadoEn: marca, actualizadoEn: marca };
    if (cobro.concepto === undefined) delete cobro.concepto;
    await cobrosRepo.agregar(cobro);
    return cobro;
  },

  async actualizar(id: string, datos: DatosCobro, ahora: Date = new Date()): Promise<Cobro> {
    const actual = await cobrosRepo.obtener(id);
    if (!actual) throw new ErrorValidacion('Este cobro ya no existe.');
    const cobro: Cobro = {
      ...actual,
      ...normalizar({ ...datos, fechaHora: datos.fechaHora ?? actual.fechaHora }, ahora),
      actualizadoEn: ahora.toISOString(),
    };
    if (cobro.concepto === undefined) delete cobro.concepto;
    await cobrosRepo.reemplazar(cobro);
    return cobro;
  },

  async eliminar(id: string): Promise<void> {
    await cobrosRepo.eliminar(id);
  },

  async listarDelDia(fechaDia: string): Promise<Cobro[]> {
    return cobrosRepo.listarPorDia(fechaDia);
  },

  /** Cobros del día y su resumen; se actualiza solo cuando cambian los datos. */
  observarDelDia(fechaDia: string): Observable<{ cobros: Cobro[]; resumen: ResumenDia }> {
    return observar(async () => {
      const cobros = await cobrosRepo.listarPorDia(fechaDia);
      return { cobros, resumen: resumirCobros(cobros) };
    });
  },
};
