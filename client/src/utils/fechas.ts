/** Utilidades de fecha. Los días se manejan como 'YYYY-MM-DD' en hora local del dispositivo. */

const dos = (n: number) => String(n).padStart(2, '0');

/** Date -> 'YYYY-MM-DD' local. */
export function aFechaDia(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function hoy(ahora: Date = new Date()): string {
  return aFechaDia(ahora);
}

export function esFechaDiaValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number) as [number, number, number];
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d;
}

/** 'YYYY-MM-DD' -> Date a mediodía local (evita saltos por horario de verano). */
export function deFechaDia(fechaDia: string): Date {
  const [a, m, d] = fechaDia.split('-').map(Number) as [number, number, number];
  return new Date(a, m - 1, d, 12, 0, 0, 0);
}

export function sumarDias(fechaDia: string, dias: number): string {
  const f = deFechaDia(fechaDia);
  f.setDate(f.getDate() + dias);
  return aFechaDia(f);
}

/** 'YYYY-MM' del día dado. */
export function mesDe(fechaDia: string): string {
  return fechaDia.slice(0, 7);
}

export function sumarMeses(mes: string, meses: number): string {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const f = new Date(a, m - 1 + meses, 1, 12);
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}`;
}

/** Primer y último día de un mes 'YYYY-MM'. */
export function rangoDeMes(mes: string): { desde: string; hasta: string } {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const ultimo = new Date(a, m, 0, 12).getDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${dos(ultimo)}` };
}

/** Día de la semana empezando en lunes: 0 = lunes … 6 = domingo. */
export function diaSemana(fechaDia: string): number {
  return (deFechaDia(fechaDia).getDay() + 6) % 7;
}

export const NOMBRES_DIA_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Lunes y domingo de la semana que contiene el día. */
export function rangoDeSemana(fechaDia: string): { desde: string; hasta: string } {
  const desde = sumarDias(fechaDia, -diaSemana(fechaDia));
  return { desde, hasta: sumarDias(desde, 6) };
}

/** Todos los días entre dos fechas, incluidas. */
export function listarDias(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}

/** "1 – 7 dic" o "29 dic – 4 ene" */
export function formatearRango(desde: string, hasta: string): string {
  const f = (d: string, conMes: boolean) => {
    const fecha = deFechaDia(d);
    const mes = fmtMesCorto.format(fecha).replace('.', '');
    return conMes ? `${fecha.getDate()} ${mes}` : String(fecha.getDate());
  };
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  return `${f(desde, !mismoMes)} – ${f(hasta, true)}`;
}

const fmtMesCorto = new Intl.DateTimeFormat('es-MX', { month: 'short' });

/** Combina un día local y una hora 'HH:MM' en ISO (UTC). */
export function combinarFechaHora(fechaDia: string, hora: string): string {
  const [a, m, d] = fechaDia.split('-').map(Number) as [number, number, number];
  const [h, min] = hora.split(':').map(Number) as [number, number];
  return new Date(a, m - 1, d, h, min, 0, 0).toISOString();
}

/** ISO -> 'HH:MM' local. */
export function horaLocal(iso: string): string {
  const f = new Date(iso);
  return `${dos(f.getHours())}:${dos(f.getMinutes())}`;
}

const fmtHora = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' });
const fmtLarga = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtCorta = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtMes = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' });

/** ISO -> "3:45 p.m." */
export function formatearHora(iso: string): string {
  return fmtHora.format(new Date(iso));
}

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Sábado 6 de diciembre" */
export function formatearDiaLargo(fechaDia: string): string {
  return capitalizar(fmtLarga.format(deFechaDia(fechaDia)));
}

/** "Sáb 6 dic" */
export function formatearDiaCorto(fechaDia: string): string {
  return capitalizar(fmtCorta.format(deFechaDia(fechaDia)).replace(/\./g, '').replace(',', ''));
}

const fmtCompleta = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

/** "15 de enero de 2027" */
export function formatearFechaCompleta(fechaDia: string): string {
  return fmtCompleta.format(deFechaDia(fechaDia));
}

/** "Diciembre de 2026" */
export function formatearMes(mes: string): string {
  return capitalizar(fmtMes.format(deFechaDia(`${mes}-01`)));
}

/** Etiqueta amigable: "Hoy", "Ayer" o el día largo. */
export function etiquetaDia(fechaDia: string, referencia: string = hoy()): string {
  if (fechaDia === referencia) return 'Hoy';
  if (fechaDia === sumarDias(referencia, -1)) return 'Ayer';
  return formatearDiaLargo(fechaDia);
}
