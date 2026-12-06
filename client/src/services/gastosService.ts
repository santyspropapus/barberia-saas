import { ajustesRepo } from '../repositories/ajustesRepo';
import { gastosRepo } from '../repositories/gastosRepo';
import { observar } from '../repositories/reactivo';
import type { DatosGasto, Gasto, Observable } from '../types';
import { sumar } from '../utils/dinero';
import { ErrorValidacion } from '../utils/errores';
import { hoy, rangoDeMes } from '../utils/fechas';
import { nuevoId } from '../utils/ids';
import { limpiarTexto, textoObligatorio, validarFechaDia, validarMonto } from './validacion';

export const CLAVE_CATEGORIAS = 'categoriasGasto';
export const CATEGORIAS_INICIALES = ['Renta', 'Productos', 'Luz y agua', 'Sueldos', 'Limpieza', 'Otro'];

function normalizar(datos: DatosGasto, ahora: Date) {
  return {
    montoCentavos: validarMonto(datos.montoCentavos),
    categoria: textoObligatorio(datos.categoria, 'la categoría'),
    concepto: limpiarTexto(datos.concepto),
    fechaDia: validarFechaDia(datos.fechaDia ?? hoy(ahora)),
  };
}

async function leerCategorias(): Promise<string[]> {
  return (await ajustesRepo.obtener<string[]>(CLAVE_CATEGORIAS)) ?? CATEGORIAS_INICIALES;
}

export const gastosService = {
  async registrar(datos: DatosGasto, ahora: Date = new Date()): Promise<Gasto> {
    const marca = ahora.toISOString();
    const gasto: Gasto = { id: nuevoId(), ...normalizar(datos, ahora), creadoEn: marca, actualizadoEn: marca };
    if (gasto.concepto === undefined) delete gasto.concepto;
    await gastosRepo.agregar(gasto);
    return gasto;
  },

  async actualizar(id: string, datos: DatosGasto, ahora: Date = new Date()): Promise<Gasto> {
    const actual = await gastosRepo.obtener(id);
    if (!actual) throw new ErrorValidacion('Este gasto ya no existe.');
    const gasto: Gasto = {
      ...actual,
      ...normalizar({ ...datos, fechaDia: datos.fechaDia ?? actual.fechaDia }, ahora),
      actualizadoEn: ahora.toISOString(),
    };
    if (gasto.concepto === undefined) delete gasto.concepto;
    await gastosRepo.reemplazar(gasto);
    return gasto;
  },

  async eliminar(id: string): Promise<void> {
    await gastosRepo.eliminar(id);
  },

  /** Gastos de un mes 'YYYY-MM' con su total. */
  observarDelMes(mes: string): Observable<{ gastos: Gasto[]; totalCentavos: number }> {
    const { desde, hasta } = rangoDeMes(mes);
    return observar(async () => {
      const gastos = await gastosRepo.listarRango(desde, hasta);
      return { gastos, totalCentavos: sumar(gastos.map((g) => g.montoCentavos)) };
    });
  },

  // ---- Categorías ----

  obtenerCategorias: leerCategorias,

  observarCategorias(): Observable<string[]> {
    return observar(leerCategorias);
  },

  async agregarCategoria(nombre: string): Promise<void> {
    const limpio = textoObligatorio(nombre, 'el nombre de la categoría', 30);
    const actuales = await leerCategorias();
    if (actuales.some((c) => c.toLowerCase() === limpio.toLowerCase())) {
      throw new ErrorValidacion('Esa categoría ya existe.');
    }
    await ajustesRepo.guardar(CLAVE_CATEGORIAS, [...actuales, limpio]);
  },

  /** Quita la categoría de la lista; los gastos ya registrados la conservan. */
  async quitarCategoria(nombre: string): Promise<void> {
    const actuales = await leerCategorias();
    if (actuales.length <= 1) throw new ErrorValidacion('Debe quedar al menos una categoría.');
    await ajustesRepo.guardar(
      CLAVE_CATEGORIAS,
      actuales.filter((c) => c !== nombre),
    );
  },
};
