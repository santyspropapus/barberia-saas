import { preferenciasRepo } from '../repositories/preferenciasRepo';
import type { Tema } from '../types';

const COLOR_BARRA = { claro: '#f4f4f5', oscuro: '#18181b' } as const;

function sistemaEsOscuro(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

export function esOscuro(tema: Tema): boolean {
  return tema === 'oscuro' || (tema === 'sistema' && sistemaEsOscuro());
}

function aplicar(tema: Tema): void {
  const oscuro = esOscuro(tema);
  document.documentElement.classList.toggle('dark', oscuro);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
}

export const temaService = {
  obtener(): Tema {
    return preferenciasRepo.leerTema() ?? 'sistema';
  },

  cambiar(tema: Tema): void {
    preferenciasRepo.guardarTema(tema);
    aplicar(tema);
  },

  /** Aplica el tema guardado y sigue los cambios del sistema si está en 'sistema'. */
  iniciar(): () => void {
    aplicar(this.obtener());
    if (typeof matchMedia !== 'function') return () => {};
    const consulta = matchMedia('(prefers-color-scheme: dark)');
    const alCambiar = () => {
      if (this.obtener() === 'sistema') aplicar('sistema');
    };
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  },
};
