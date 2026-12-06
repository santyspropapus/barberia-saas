import { liveQuery } from 'dexie';
import type { Observable } from '../types';

/** Envuelve una consulta para que avise cada vez que cambian los datos que lee. */
export function observar<T>(consulta: () => Promise<T>): Observable<T> {
  return liveQuery(consulta);
}
