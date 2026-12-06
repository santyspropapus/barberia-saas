import { archivosRepo } from '../repositories/archivosRepo';
import { cobrosRepo } from '../repositories/cobrosRepo';
import { preferenciasRepo } from '../repositories/preferenciasRepo';
import { respaldoRepo } from '../repositories/respaldoRepo';
import type { Ajuste, Cobro, DatosLocales, Gasto, Respaldo, ServicioRapido } from '../types';
import { METODOS_PAGO } from '../types';
import { MONTO_MAXIMO_CENTAVOS } from '../utils/dinero';
import { ErrorValidacion } from '../utils/errores';
import { esFechaDiaValida, hoy } from '../utils/fechas';
import { CLAVE_CATEGORIAS } from './gastosService';
import { negocioService } from './negocioService';
import { CLAVE_SEMILLA } from './serviciosService';

export const DIAS_RECORDATORIO = 7;
const DIA_MS = 86_400_000;

// ---------- Validación del archivo ----------

type Registro = Record<string, unknown>;
const esObjeto = (v: unknown): v is Registro => typeof v === 'object' && v !== null && !Array.isArray(v);
const esTexto = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const esMonto = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= MONTO_MAXIMO_CENTAVOS;
const esIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const textoOpcional = (v: unknown) => (typeof v === 'string' && v.trim() ? { concepto: v.trim().slice(0, 60) } : {});

function lista(datos: Registro, campo: string): unknown[] {
  const v = datos[campo];
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ErrorValidacion(`El respaldo está dañado (${campo}).`);
  return v;
}

function fallo(campo: string, i: number): never {
  throw new ErrorValidacion(`El respaldo está dañado: ${campo} #${i + 1} no es válido.`);
}

function leerCobro(v: unknown, i: number, respaldo: string): Cobro {
  if (!esObjeto(v) || !esTexto(v.id) || !esMonto(v.montoCentavos) || !METODOS_PAGO.includes(v.metodo as never)
    || !esIso(v.fechaHora) || typeof v.fechaDia !== 'string' || !esFechaDiaValida(v.fechaDia)) fallo('cobro', i);
  return {
    id: v.id,
    montoCentavos: v.montoCentavos,
    metodo: v.metodo as Cobro['metodo'],
    ...textoOpcional(v.concepto),
    fechaHora: v.fechaHora,
    fechaDia: v.fechaDia,
    creadoEn: esIso(v.creadoEn) ? v.creadoEn : respaldo,
    actualizadoEn: esIso(v.actualizadoEn) ? v.actualizadoEn : respaldo,
  };
}

function leerGasto(v: unknown, i: number, respaldo: string): Gasto {
  if (!esObjeto(v) || !esTexto(v.id) || !esMonto(v.montoCentavos) || !esTexto(v.categoria)
    || typeof v.fechaDia !== 'string' || !esFechaDiaValida(v.fechaDia)) fallo('gasto', i);
  return {
    id: v.id,
    montoCentavos: v.montoCentavos,
    categoria: v.categoria.slice(0, 40),
    ...textoOpcional(v.concepto),
    fechaDia: v.fechaDia,
    creadoEn: esIso(v.creadoEn) ? v.creadoEn : respaldo,
    actualizadoEn: esIso(v.actualizadoEn) ? v.actualizadoEn : respaldo,
  };
}

function leerServicio(v: unknown, i: number): ServicioRapido {
  if (!esObjeto(v) || !esTexto(v.id) || !esTexto(v.nombre) || !esMonto(v.precioCentavos)) fallo('servicio', i);
  return {
    id: v.id,
    nombre: v.nombre.slice(0, 24),
    precioCentavos: v.precioCentavos,
    orden: typeof v.orden === 'number' && Number.isFinite(v.orden) ? v.orden : i,
  };
}

function leerAjuste(v: unknown, i: number): Ajuste {
  if (!esObjeto(v) || !esTexto(v.clave)) fallo('ajuste', i);
  return { clave: v.clave, valor: v.valor };
}

function sinDuplicados<T>(items: T[], id: (x: T) => string): T[] {
  return [...new Map(items.map((x) => [id(x), x])).values()];
}

/** Valida y limpia un respaldo leído de un archivo. Lanza ErrorValidacion con un mensaje claro. */
export function validarRespaldo(datos: unknown): Respaldo {
  if (!esObjeto(datos) || datos.app !== 'barberia-saas') {
    throw new ErrorValidacion('Este archivo no es un respaldo de la app.');
  }
  if (typeof datos.schemaVersion !== 'number' || datos.schemaVersion > 1) {
    throw new ErrorValidacion('Este respaldo es de una versión más nueva de la app. Actualiza la app e intenta de nuevo.');
  }
  const exportadoEn = esIso(datos.exportadoEn) ? datos.exportadoEn : new Date().toISOString();
  return {
    app: 'barberia-saas',
    schemaVersion: 1,
    exportadoEn,
    cobros: sinDuplicados(lista(datos, 'cobros').map((v, i) => leerCobro(v, i, exportadoEn)), (x) => x.id),
    gastos: sinDuplicados(lista(datos, 'gastos').map((v, i) => leerGasto(v, i, exportadoEn)), (x) => x.id),
    servicios: sinDuplicados(lista(datos, 'servicios').map(leerServicio), (x) => x.id),
    ajustes: sinDuplicados(lista(datos, 'ajustes').map(leerAjuste), (x) => x.clave),
  };
}

// ---------- Combinar ----------

function masReciente<T extends { id: string; actualizadoEn: string }>(actuales: T[], entrantes: T[]): T[] {
  const mapa = new Map(actuales.map((x) => [x.id, x]));
  for (const x of entrantes) {
    const previo = mapa.get(x.id);
    if (!previo || x.actualizadoEn > previo.actualizadoEn) mapa.set(x.id, x);
  }
  return [...mapa.values()];
}

/**
 * Une los datos del respaldo con los del dispositivo sin perder nada.
 * Cobros y gastos: gana la versión editada más recientemente. Servicios: se agregan los que
 * no existan (por id o por nombre). Ajustes: las categorías se unen; los demás se conservan.
 */
export function combinarDatos(actual: DatosLocales, entrante: DatosLocales): DatosLocales {
  const servicios = [...actual.servicios].sort((a, b) => a.orden - b.orden);
  const ids = new Set(servicios.map((s) => s.id));
  const nombres = new Set(servicios.map((s) => s.nombre.toLowerCase()));
  let orden = servicios.reduce((m, s) => Math.max(m, s.orden), -1);
  for (const s of [...entrante.servicios].sort((a, b) => a.orden - b.orden)) {
    if (ids.has(s.id) || nombres.has(s.nombre.toLowerCase())) continue;
    servicios.push({ ...s, orden: ++orden });
    ids.add(s.id);
    nombres.add(s.nombre.toLowerCase());
  }

  const ajustes = new Map(actual.ajustes.map((a) => [a.clave, a]));
  for (const a of entrante.ajustes) {
    const previo = ajustes.get(a.clave);
    if (a.clave === CLAVE_CATEGORIAS && previo && Array.isArray(previo.valor) && Array.isArray(a.valor)) {
      const union = [...(previo.valor as string[])];
      for (const c of a.valor as string[]) {
        if (typeof c === 'string' && !union.some((u) => u.toLowerCase() === c.toLowerCase())) union.push(c);
      }
      ajustes.set(a.clave, { clave: a.clave, valor: union });
    } else if (!previo) {
      ajustes.set(a.clave, a);
    }
  }

  return {
    cobros: masReciente(actual.cobros, entrante.cobros),
    gastos: masReciente(actual.gastos, entrante.gastos),
    servicios,
    ajustes: [...ajustes.values()],
  };
}

// ---------- Servicio ----------

export type ModoRestaurar = 'reemplazar' | 'combinar';

export const respaldoService = {
  async crear(ahora: Date = new Date()): Promise<Respaldo> {
    const datos = await respaldoRepo.leerTodo();
    return { app: 'barberia-saas', schemaVersion: 1, exportadoEn: ahora.toISOString(), ...datos };
  },

  /** Genera el archivo .json y lo descarga o comparte. */
  async exportar(modo: 'descargar' | 'compartir' = 'descargar'): Promise<void> {
    const ahora = new Date();
    const [respaldo, negocio] = await Promise.all([this.crear(ahora), negocioService.obtenerNombre()]);
    const blob = new Blob([JSON.stringify(respaldo)], { type: 'application/json' });
    const base = negocio.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const nombre = `${base || 'barberia'}-respaldo-${hoy(ahora)}.json`;
    if (modo === 'compartir' && archivosRepo.puedeCompartir()) {
      const enviado = await archivosRepo.compartir(blob, nombre, 'Respaldo de la barbería');
      if (!enviado) return;
    } else {
      archivosRepo.descargar(blob, nombre);
    }
    preferenciasRepo.guardarUltimoRespaldo(ahora.toISOString());
  },

  async leerArchivo(archivo: File): Promise<Respaldo> {
    let json: unknown;
    try {
      json = JSON.parse(await archivosRepo.leerTexto(archivo));
    } catch {
      throw new ErrorValidacion('No se pudo leer el archivo. Elige el .json del respaldo.');
    }
    return validarRespaldo(json);
  },

  async restaurar(respaldo: Respaldo, modo: ModoRestaurar): Promise<void> {
    const entrante: DatosLocales = respaldo;
    const datos = modo === 'reemplazar' ? entrante : combinarDatos(await respaldoRepo.leerTodo(), entrante);
    // Marca la semilla como hecha para que no reaparezcan los servicios de ejemplo.
    const ajustes = datos.ajustes.filter((a) => a.clave !== CLAVE_SEMILLA);
    ajustes.push({ clave: CLAVE_SEMILLA, valor: true });
    await respaldoRepo.reemplazarTodo({ ...datos, ajustes });
  },

  ultimoRespaldo(): string | null {
    return preferenciasRepo.leerUltimoRespaldo();
  },

  /** Registra la primera apertura (para medir cuándo recordar el respaldo). */
  registrarPrimeraApertura(ahora: Date = new Date()): void {
    if (!preferenciasRepo.leerPrimeraApertura()) preferenciasRepo.guardarPrimeraApertura(ahora.toISOString());
  },

  /** Días sin respaldo si ya toca recordarlo (hay cobros y pasaron 7+ días), o null. */
  async diasSinRespaldo(ahora: Date = new Date()): Promise<number | null> {
    const referencia = preferenciasRepo.leerUltimoRespaldo() ?? preferenciasRepo.leerPrimeraApertura();
    if (!referencia) return null;
    const dias = Math.floor((ahora.getTime() - Date.parse(referencia)) / DIA_MS);
    if (dias < DIAS_RECORDATORIO) return null;
    return (await cobrosRepo.contar()) > 0 ? dias : null;
  },
};
