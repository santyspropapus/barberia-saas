/** Cliente HTTP del backend. Distingue "no hay internet" de "el servidor respondió con error". */

export class ErrorRed extends Error {
  constructor() {
    super('Sin conexión a internet.');
    this.name = 'ErrorRed';
  }
}

export class ErrorApi extends Error {
  constructor(
    public readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

const TIEMPO_MAXIMO_MS = 8000;

async function pedir<T>(ruta: string, opciones: { metodo?: 'GET' | 'POST'; cuerpo?: unknown } = {}): Promise<T> {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
  let respuesta: Response;
  try {
    // Ruta relativa: funciona en la raíz del dominio o en una subcarpeta.
    respuesta = await fetch(`api/${ruta}`, {
      method: opciones.metodo ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: control.signal,
      ...(opciones.cuerpo !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opciones.cuerpo) }
        : {}),
    });
  } catch {
    throw new ErrorRed();
  } finally {
    clearTimeout(temporizador);
  }

  let datos: unknown = null;
  try {
    datos = await respuesta.json();
  } catch {
    // Respuesta sin JSON (p. ej. una página de error del proxy).
  }
  if (!respuesta.ok) {
    const mensaje =
      typeof datos === 'object' && datos !== null && 'error' in datos && typeof datos.error === 'string'
        ? datos.error
        : 'El servidor no respondió bien. Intenta de nuevo.';
    throw new ErrorApi(respuesta.status, mensaje);
  }
  return datos as T;
}

export const apiClient = {
  get: <T>(ruta: string) => pedir<T>(ruta),
  post: <T>(ruta: string, cuerpo: unknown = {}) => pedir<T>(ruta, { metodo: 'POST', cuerpo }),
};
