import { almacenamientoService } from './almacenamientoService';
import { respaldoService } from './respaldoService';
import { serviciosService } from './serviciosService';

/** Preparación al abrir la app: datos iniciales y protección del almacenamiento. */
export async function inicializarApp(): Promise<void> {
  respaldoService.registrarPrimeraApertura();
  await serviciosService.sembrarSiHaceFalta();
  // No bloquea el arranque si el navegador no lo soporta o lo niega.
  almacenamientoService.asegurarPersistencia().catch(() => {});
}
