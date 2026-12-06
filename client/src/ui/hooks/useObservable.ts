import { useEffect, useState, type DependencyList } from 'react';
import type { Observable } from '../../types';

/** Se suscribe a un observable de un servicio y devuelve su último valor. */
export function useObservable<T>(crear: () => Observable<T>, deps: DependencyList): T | undefined {
  const [valor, setValor] = useState<T>();
  useEffect(() => {
    const suscripcion = crear().subscribe({
      next: setValor,
      error: (e) => console.error(e),
    });
    return () => suscripcion.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return valor;
}
