import { ajustesRepo } from '../repositories/ajustesRepo';
import { observar } from '../repositories/reactivo';
import { serviciosRepo } from '../repositories/serviciosRepo';
import type { DatosServicio, Observable, ServicioRapido } from '../types';
import { ErrorValidacion } from '../utils/errores';
import { nuevoId } from '../utils/ids';
import { textoObligatorio, validarMonto } from './validacion';

export const CLAVE_SEMILLA = 'serviciosIniciales';
export const MAXIMO_SERVICIOS = 12;

export const SERVICIOS_INICIALES: DatosServicio[] = [
  { nombre: 'Corte', precioCentavos: 15000 },
  { nombre: 'Barba', precioCentavos: 10000 },
  { nombre: 'Corte y barba', precioCentavos: 22000 },
  { nombre: 'Ceja', precioCentavos: 5000 },
];

function normalizar(datos: DatosServicio) {
  return {
    nombre: textoObligatorio(datos.nombre, 'el nombre del servicio', 24),
    precioCentavos: validarMonto(datos.precioCentavos),
  };
}

export const serviciosService = {
  observar(): Observable<ServicioRapido[]> {
    return observar(() => serviciosRepo.listar());
  },

  listar(): Promise<ServicioRapido[]> {
    return serviciosRepo.listar();
  },

  /** Crea los servicios de ejemplo solo la primera vez que se abre la app. */
  async sembrarSiHaceFalta(): Promise<void> {
    if (await ajustesRepo.obtener<boolean>(CLAVE_SEMILLA)) return;
    const existentes = await serviciosRepo.listar();
    if (existentes.length === 0) {
      await serviciosRepo.guardarVarios(
        SERVICIOS_INICIALES.map((s, i) => ({ id: nuevoId(), ...s, orden: i })),
      );
    }
    await ajustesRepo.guardar(CLAVE_SEMILLA, true);
  },

  async crear(datos: DatosServicio): Promise<ServicioRapido> {
    const lista = await serviciosRepo.listar();
    if (lista.length >= MAXIMO_SERVICIOS) {
      throw new ErrorValidacion(`Máximo ${MAXIMO_SERVICIOS} servicios rápidos.`);
    }
    const orden = lista.reduce((max, s) => Math.max(max, s.orden), -1) + 1;
    const servicio: ServicioRapido = { id: nuevoId(), ...normalizar(datos), orden };
    await serviciosRepo.guardar(servicio);
    return servicio;
  },

  async actualizar(id: string, datos: DatosServicio): Promise<void> {
    const actual = await serviciosRepo.obtener(id);
    if (!actual) throw new ErrorValidacion('Este servicio ya no existe.');
    await serviciosRepo.guardar({ ...actual, ...normalizar(datos) });
  },

  async eliminar(id: string): Promise<void> {
    await serviciosRepo.eliminar(id);
  },

  /** Mueve un servicio una posición arriba (-1) o abajo (+1). */
  async mover(id: string, direccion: -1 | 1): Promise<void> {
    const lista = await serviciosRepo.listar();
    const i = lista.findIndex((s) => s.id === id);
    const j = i + direccion;
    if (i < 0 || j < 0 || j >= lista.length) return;
    const reordenada = [...lista];
    [reordenada[i], reordenada[j]] = [reordenada[j]!, reordenada[i]!];
    await serviciosRepo.guardarVarios(reordenada.map((s, orden) => ({ ...s, orden })));
  },
};
