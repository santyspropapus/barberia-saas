import { useEffect, useState } from 'react';
import type { SesionGuardada } from '../../types';
import { PantallaCobrar } from '../screens/cobrar/PantallaCobrar';
import { PantallaCortes } from '../screens/cortes/PantallaCortes';
import { PantallaCuenta } from '../screens/cuenta/PantallaCuenta';
import { PantallaGastos } from '../screens/gastos/PantallaGastos';
import { BannerProrroga } from './BannerProrroga';
import { NavegacionInferior, PESTANAS, type Pestana } from './NavegacionInferior';

function leerPestana(): Pestana {
  const id = location.hash.replace('#/', '');
  return PESTANAS.some((p) => p.id === id) ? (id as Pestana) : 'cobrar';
}

export function App({ sesion }: { sesion: SesionGuardada }) {
  const [pestana, setPestana] = useState<Pestana>(leerPestana);

  useEffect(() => {
    const alCambiarHash = () => setPestana(leerPestana());
    window.addEventListener('hashchange', alCambiarHash);
    return () => window.removeEventListener('hashchange', alCambiarHash);
  }, []);

  function cambiar(p: Pestana) {
    if (p === pestana) return;
    location.hash = `/${p}`;
    window.scrollTo(0, 0);
  }

  return (
    <>
      <main className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <BannerProrroga sesion={sesion} />
        {pestana === 'cobrar' && <PantallaCobrar />}
        {pestana === 'gastos' && <PantallaGastos />}
        {pestana === 'cortes' && <PantallaCortes />}
        {pestana === 'cuenta' && <PantallaCuenta sesion={sesion} />}
      </main>
      <NavegacionInferior activa={pestana} alCambiar={cambiar} />
    </>
  );
}
