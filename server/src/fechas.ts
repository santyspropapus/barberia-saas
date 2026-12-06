/** Fechas de calendario ('YYYY-MM-DD') calculadas en la zona horaria del negocio, nunca en UTC. */

const formateadores = new Map<string, Intl.DateTimeFormat>();

function formateador(tz: string): Intl.DateTimeFormat {
  let f = formateadores.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formateadores.set(tz, f);
  }
  return f;
}

function partes(instante: Date, tz: string) {
  const p = Object.fromEntries(formateador(tz).formatToParts(instante).map((x) => [x.type, x.value]));
  return { a: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), min: Number(p.minute), s: Number(p.second) };
}

const dos = (n: number) => String(n).padStart(2, '0');

/** Fecha local en la zona dada: 'YYYY-MM-DD'. */
export function fechaLocal(instante: Date, tz: string): string {
  const { a, m, d } = partes(instante, tz);
  return `${a}-${dos(m)}-${dos(d)}`;
}

const aUtc = (fecha: string) => {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  return Date.UTC(a, m - 1, d);
};

export function sumarDias(fecha: string, dias: number): string {
  return new Date(aUtc(fecha) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Días de calendario de `desde` a `hasta` (positivo si hasta es posterior). */
export function diferenciaDias(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

/** Desfase de la zona respecto a UTC (ms) en un instante. */
function desfase(instante: number, tz: string): number {
  const { a, m, d, h, min, s } = partes(new Date(instante), tz);
  return Date.UTC(a, m - 1, d, h, min, s) - Math.floor(instante / 1000) * 1000;
}

/** Instante en que empieza (00:00 local) el día dado en la zona. */
export function inicioDelDia(fecha: string, tz: string): Date {
  const utc = aUtc(fecha);
  let instante = utc - desfase(utc, tz);
  // Segunda pasada por si el desfase cambia ese día (horario de verano).
  instante = utc - desfase(instante, tz);
  return new Date(instante);
}

export function esFechaValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  return new Date(aUtc(texto)).toISOString().slice(0, 10) === texto;
}
