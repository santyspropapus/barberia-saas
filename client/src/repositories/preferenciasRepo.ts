import type { Tema } from '../types';

/**
 * Preferencias del dispositivo en localStorage (lectura síncrona, antes de pintar).
 * La clave del tema también la lee el script de index.html.
 */
const CLAVE_TEMA = 'barberia.tema';
const CLAVE_ULTIMO_RESPALDO = 'barberia.ultimoRespaldo';
const CLAVE_PRIMERA_APERTURA = 'barberia.primeraApertura';

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribir(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento disponible: se ignora.
  }
}

export const preferenciasRepo = {
  leerUltimoRespaldo: () => leer(CLAVE_ULTIMO_RESPALDO),
  guardarUltimoRespaldo: (iso: string) => escribir(CLAVE_ULTIMO_RESPALDO, iso),
  leerPrimeraApertura: () => leer(CLAVE_PRIMERA_APERTURA),
  guardarPrimeraApertura: (iso: string) => escribir(CLAVE_PRIMERA_APERTURA, iso),

  leerTema(): Tema | null {
    try {
      const valor = localStorage.getItem(CLAVE_TEMA);
      return valor === 'claro' || valor === 'oscuro' || valor === 'sistema' ? valor : null;
    } catch {
      return null;
    }
  },

  guardarTema(tema: Tema): void {
    try {
      localStorage.setItem(CLAVE_TEMA, tema);
    } catch {
      // Modo privado sin almacenamiento: el tema solo dura esta sesión.
    }
  },
};
