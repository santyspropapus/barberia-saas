/** Tipos del dominio. Todo el dinero se maneja en centavos (enteros). */

export type MetodoPago = 'efectivo' | 'tarjeta';
export const METODOS_PAGO: readonly MetodoPago[] = ['efectivo', 'tarjeta'];

/** Fecha local del dispositivo en formato 'YYYY-MM-DD'. */
export type FechaDia = string;

export interface Cobro {
  id: string;
  montoCentavos: number;
  metodo: MetodoPago;
  concepto?: string;
  /** Fecha y hora completa en ISO (UTC). */
  fechaHora: string;
  /** Día local en que cuenta el cobro; se indexa para los cortes. */
  fechaDia: FechaDia;
  creadoEn: string;
  actualizadoEn: string;
}

export interface Gasto {
  id: string;
  montoCentavos: number;
  categoria: string;
  concepto?: string;
  fechaDia: FechaDia;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ServicioRapido {
  id: string;
  nombre: string;
  precioCentavos: number;
  orden: number;
}

export interface Ajuste {
  clave: string;
  valor: unknown;
}

export type Tema = 'claro' | 'oscuro' | 'sistema';

/** Datos que captura la UI para crear o editar un cobro. */
export interface DatosCobro {
  montoCentavos: number;
  metodo: MetodoPago;
  concepto?: string;
  /** Si no se manda, se usa la hora actual. */
  fechaHora?: string;
}

export interface DatosGasto {
  montoCentavos: number;
  categoria: string;
  concepto?: string;
  fechaDia?: FechaDia;
}

export interface DatosServicio {
  nombre: string;
  precioCentavos: number;
}

export interface ResumenDia {
  totalCentavos: number;
  efectivoCentavos: number;
  tarjetaCentavos: number;
  cantidad: number;
}

// ---------- Cortes y métricas ----------

export type TipoPeriodo = 'dia' | 'semana' | 'mes';

export interface Periodo {
  tipo: TipoPeriodo;
  desde: FechaDia;
  hasta: FechaDia;
  etiqueta: string;
}

export interface TotalPorClave {
  clave: string;
  totalCentavos: number;
  cantidad: number;
}

export interface TotalDia {
  fechaDia: FechaDia;
  ingresosCentavos: number;
  gastosCentavos: number;
  cobros: number;
}

export interface Corte {
  periodo: Periodo;
  ingresos: ResumenDia;
  gastosCentavos: number;
  gananciaNetaCentavos: number;
  ticketPromedioCentavos: number;
  gastosPorCategoria: TotalPorClave[];
  ingresosPorConcepto: TotalPorClave[];
  porDia: TotalDia[];
}

export interface TotalDiaSemana {
  /** 0 = lunes … 6 = domingo */
  dia: number;
  nombre: string;
  totalCentavos: number;
  /** Días de ese tipo dentro del rango (hasta hoy). */
  dias: number;
  promedioCentavos: number;
}

export interface MejoresVentas {
  desde: FechaDia | null;
  hasta: FechaDia | null;
  porDiaSemana: TotalDiaSemana[];
  /** Índice (0-6) del día de la semana con mejor promedio, o null si no hay ventas. */
  mejorDiaSemana: number | null;
  mejoresFechas: { fechaDia: FechaDia; totalCentavos: number; cobros: number }[];
}

// ---------- Respaldo ----------

export interface Respaldo {
  app: 'barberia-saas';
  schemaVersion: 1;
  exportadoEn: string;
  cobros: Cobro[];
  gastos: Gasto[];
  servicios: ServicioRapido[];
  ajustes: Ajuste[];
}

export type DatosLocales = Pick<Respaldo, 'cobros' | 'gastos' | 'servicios' | 'ajustes'>;

// ---------- Reportes (modelo neutral que se convierte a CSV, Excel o PDF) ----------

export type Celda = string | number | { centavos: number };

export type SeccionReporte =
  | { tipo: 'resumen'; titulo: string; filas: [string, Celda][] }
  | { tipo: 'tabla'; titulo: string; columnas: string[]; filas: Celda[][]; totales?: Celda[] };

export interface Reporte {
  /** Nombre base del archivo, sin extensión. */
  archivo: string;
  titulo: string;
  subtitulo: string;
  secciones: SeccionReporte[];
}

export type FormatoReporte = 'csv' | 'xlsx' | 'pdf';
export type TipoReporte = 'corte' | 'cobros' | 'gastos';

// ---------- Cuenta y acceso (Fase 3) ----------

export type EstadoAcceso =
  | { estado: 'activo'; venceEl: string; diasRestantes: number }
  | { estado: 'prorroga'; venceEl: string; bloqueoEl: string; diasProrrogaRestantes: number }
  | { estado: 'bloqueado'; motivo: 'pendiente' | 'suspendido' | 'vencido'; venceEl: string | null };

export interface Usuario {
  id: string;
  email: string;
  barberiaNombre: string;
}

/** Respuesta de /api/auth/me, /login y /registro. */
export interface SesionServidor {
  usuario: Usuario;
  acceso: EstadoAcceso;
  hoy: string;
  revalidarAntesDe: string;
  servidorAhora: string;
}

/** Lo que se guarda en el teléfono para funcionar sin conexión. */
export interface SesionGuardada extends SesionServidor {
  /** Hora del teléfono cuando se verificó con el servidor. */
  verificadoEn: string;
}

export interface ConfigServidor {
  whatsapp: string | null;
  registroAbierto: boolean;
}

export type EstadoApp =
  | { fase: 'cargando' }
  | { fase: 'sin-sesion' }
  | { fase: 'sin-conexion'; sesion: SesionGuardada }
  | { fase: 'bloqueado'; sesion: SesionGuardada }
  | { fase: 'listo'; sesion: SesionGuardada; sinConexion: boolean };

/** Forma mínima de un observable (compatible con el liveQuery de Dexie). */
export interface Observable<T> {
  subscribe(observador: { next: (valor: T) => void; error?: (error: unknown) => void }): {
    unsubscribe(): void;
  };
}
