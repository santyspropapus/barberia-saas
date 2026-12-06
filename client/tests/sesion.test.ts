import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { borrarBaseActual, existePerfil, PERFIL_LOCAL, perfilActivo, usarPerfil } from '../src/repositories/db';
import { respaldoRepo } from '../src/repositories/respaldoRepo';
import { cobrosService } from '../src/services/cobrosService';
import { cacheVigente, sesionService } from '../src/services/sesionService';
import type { EstadoAcceso, SesionGuardada, SesionServidor } from '../src/types';

// localStorage mínimo para Node.
const almacen = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => almacen.get(k) ?? null,
  setItem: (k: string, v: string) => void almacen.set(k, v),
  removeItem: (k: string) => void almacen.delete(k),
});

function sesion(acceso: EstadoAcceso, extra: Partial<SesionGuardada> = {}): SesionGuardada {
  return {
    usuario: { id: '7', email: 'b@ejemplo.com', barberiaNombre: 'Don Chuy' },
    acceso,
    hoy: '2027-01-10',
    revalidarAntesDe: '2027-01-12T19:00:00.000Z',
    servidorAhora: '2027-01-10T19:00:00.000Z',
    verificadoEn: '2027-01-10T19:00:00.000Z',
    ...extra,
  };
}
const ACTIVO: EstadoAcceso = { estado: 'activo', venceEl: '2027-02-01', diasRestantes: 22 };

/** Simula el servidor: cada llamada devuelve la siguiente respuesta (o lanza error de red). */
function servidor(...respuestas: (SesionServidor | number | 'sin-red' | object)[]) {
  const fetchFalso = vi.fn(async (url: string) => {
    if (String(url).endsWith('api/config')) return new Response(JSON.stringify({ whatsapp: '5216690000000', registroAbierto: true }));
    const r = respuestas.shift();
    if (r === 'sin-red' || r === undefined) throw new TypeError('Failed to fetch');
    if (typeof r === 'number') return new Response(JSON.stringify({ error: 'x' }), { status: r });
    return new Response(JSON.stringify(r), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

beforeEach(() => {
  almacen.clear();
});
afterEach(async () => {
  vi.useRealTimers();
  await borrarBaseActual();
});

describe('cacheVigente', () => {
  const s = sesion(ACTIVO);
  it('vale hasta revalidarAntesDe', () => {
    expect(cacheVigente(s, new Date('2027-01-12T18:59:00Z'))).toBe(true);
    expect(cacheVigente(s, new Date('2027-01-12T19:00:00Z'))).toBe(false);
  });
  it('no vale si el reloj del teléfono se atrasó antes de la última verificación', () => {
    expect(cacheVigente(s, new Date('2027-01-10T18:55:00Z'))).toBe(true); // tolerancia de 10 min
    expect(cacheVigente(s, new Date('2027-01-09T12:00:00Z'))).toBe(false);
  });
  it('nunca vale para una cuenta bloqueada', () => {
    expect(cacheVigente(sesion({ estado: 'bloqueado', motivo: 'vencido', venceEl: '2027-01-01' }), new Date('2027-01-10T19:00:00Z'))).toBe(false);
  });
});

describe('sesionService.verificar', () => {
  const respuesta = (acceso: EstadoAcceso, revalidar = '2099-01-01T00:00:00.000Z'): SesionServidor => ({
    usuario: { id: '7', email: 'b@ejemplo.com', barberiaNombre: 'Don Chuy' },
    acceso,
    hoy: '2027-01-10',
    revalidarAntesDe: revalidar,
    servidorAhora: new Date().toISOString(),
  });

  it('con internet manda el servidor y guarda la sesión', async () => {
    servidor(respuesta(ACTIVO));
    const e = await sesionService.verificar();
    expect(e).toMatchObject({ fase: 'listo', sinConexion: false });
    expect(perfilActivo()).toBe('7');
  });

  it('una cuenta bloqueada en el servidor se bloquea aunque haya caché', async () => {
    servidor(respuesta(ACTIVO), respuesta({ estado: 'bloqueado', motivo: 'suspendido', venceEl: '2027-02-01' }));
    await sesionService.verificar();
    expect((await sesionService.verificar()).fase).toBe('bloqueado');
  });

  it('sin internet usa la caché vigente y avisa que está sin conexión', async () => {
    servidor(respuesta(ACTIVO), 'sin-red');
    await sesionService.verificar();
    expect(await sesionService.verificar()).toMatchObject({ fase: 'listo', sinConexion: true });
  });

  it('sin internet y con la caché vencida pide conectarse', async () => {
    servidor(respuesta(ACTIVO, new Date(Date.now() + 1000).toISOString()), 'sin-red');
    await sesionService.verificar();
    vi.useFakeTimers({ now: Date.now() + 5000, toFake: ['Date'] });
    expect((await sesionService.verificar()).fase).toBe('sin-conexion');
  });

  it('un error del servidor (500) no saca al barbero si la caché sigue vigente', async () => {
    servidor(respuesta(ACTIVO), 500);
    await sesionService.verificar();
    expect(await sesionService.verificar()).toMatchObject({ fase: 'listo' });
  });

  it('401 cierra la sesión', async () => {
    servidor(respuesta(ACTIVO), 401);
    await sesionService.verificar();
    expect((await sesionService.verificar()).fase).toBe('sin-sesion');
    expect(almacen.has('barberia.sesion')).toBe(false);
  });

  it('el primer inicio de sesión pasa los datos capturados antes a la cuenta y borra la base vieja', async () => {
    usarPerfil(PERFIL_LOCAL);
    await cobrosService.registrar({ montoCentavos: 15000, metodo: 'efectivo', concepto: 'Corte' });
    await cobrosService.registrar({ montoCentavos: 22000, metodo: 'tarjeta' });

    servidor(respuesta(ACTIVO));
    await sesionService.iniciarSesion('b@ejemplo.com', 'secreta123');

    expect(perfilActivo()).toBe('7');
    const datos = await respaldoRepo.leerTodo();
    expect(datos.cobros.map((c) => c.montoCentavos).sort()).toEqual([15000, 22000]);
    expect(await existePerfil(PERFIL_LOCAL)).toBe(false);
    expect(datos.ajustes.find((a) => a.clave === 'nombreNegocio')?.valor).toBe('Don Chuy');
  });

  it('cerrar sesión no borra los datos del teléfono', async () => {
    servidor(respuesta(ACTIVO), {});
    await sesionService.verificar();
    await cobrosService.registrar({ montoCentavos: 5000, metodo: 'efectivo' });
    await sesionService.cerrarSesion();
    expect(sesionService.obtener().fase).toBe('sin-sesion');
    expect((await respaldoRepo.leerTodo()).cobros).toHaveLength(1);
  });
});
