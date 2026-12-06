/** Error de datos capturados: su mensaje se muestra tal cual al usuario. */
export class ErrorValidacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorValidacion';
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorValidacion) return error.message;
  console.error(error);
  return 'Algo salió mal. Intenta de nuevo.';
}
