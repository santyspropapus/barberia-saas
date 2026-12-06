import { useSyncExternalStore } from 'react';
import { sesionService } from '../../services/sesionService';
import type { EstadoApp } from '../../types';

export function useEstadoApp(): EstadoApp {
  return useSyncExternalStore(
    (o) => sesionService.suscribir(o),
    () => sesionService.obtener(),
  );
}
