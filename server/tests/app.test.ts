import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import { leerConfig } from '../src/config.js';
import type { Usuario, UsuariosRepo } from '../src/db.js';

/** Repositorio en memoria con el mismo contrato que el de Postgres. */
function repoEnMemoria() {
  const filas: Usuario[] = [];
  let siguiente = 1;
  const repo: UsuariosRepo = {
    async buscarPorEmail(email) {
      return filas.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
    },
    async buscarPorId(id) {
      return filas.find((u) => u.id === id) ?? null;
    },
    async crear({ email, passwordHash, barberiaNombre }) {
      if (filas.some((u) => u.email.toLowerCase() === email.toLowerCase())) return null;
      const u: Usuario = { id: String(siguiente++), email, password_hash: passwordHash, barberia_nombre: barberiaNombre, status: 'pendiente', fecha_vencimiento: null, sesion_version: 0 };
      filas.push(u);
      return u;
    },
    async cambiarPassword(email, hash) {
      const u = filas.find((x) => x.email === email);
      if (!u) return false;
      u.password_hash = hash;
      u.sesion_version++;
      return true;
    },
    async activar(email, fecha) {
      const u = filas.find((x) => x.email === email);
      if (!u) return false;
      u.status = 'activo';
      u.fecha_vencimiento = fecha;
      return true;
    },
  };
  return { repo, filas };
}

let servidor: Server;
let base = '';
const { repo, filas } = repoEnMemoria();
let ahora = new Date('2027-01-10T19:00:00Z');

beforeAll(async () => {
  const config = leerConfig({ DATABASE_URL: 'postgres://x', NODE_ENV: 'test', WHATSAPP_SOPORTE: '+52 669 000 0000' });
  const app = crearApp({ config, usuarios: repo, ahora: () => ahora });
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;
});

afterAll(() => servidor.close());
beforeEach(() => {
  ahora = new Date('2027-01-10T19:00:00Z');
});

async function post(ruta: string, cuerpo: unknown, cookie?: string, extra: Record<string, string> = {}) {
  return fetch(base + ruta, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...extra },
    body: JSON.stringify(cuerpo),
  });
}
const me = (cookie?: string) => fetch(`${base}/auth/me`, { headers: cookie ? { Cookie: cookie } : {} });
const cookieDe = (r: Response) => r.headers.get('set-cookie')?.split(';')[0] ?? '';

describe('API de cuentas', () => {
  let cookie = '';

  it('registro crea la cuenta pendiente e inicia sesión', async () => {
    const r = await post('/auth/registro', { email: '  Barbero@Ejemplo.com ', password: 'secreta123', barberiaNombre: 'El Güero' });
    expect(r.status).toBe(201);
    const datos = await r.json();
    expect(datos.usuario).toMatchObject({ email: 'barbero@ejemplo.com', barberiaNombre: 'El Güero' });
    expect(datos.acceso).toMatchObject({ estado: 'bloqueado', motivo: 'pendiente' });
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly/i);
    expect(r.headers.get('set-cookie')).toMatch(/SameSite=Lax/i);
    expect(filas[0]!.password_hash).toMatch(/^\$2[aby]\$12\$/);
    cookie = cookieDe(r);
  });

  it('no permite correos repetidos ni datos inválidos', async () => {
    expect((await post('/auth/registro', { email: 'BARBERO@ejemplo.com', password: 'otra12345', barberiaNombre: 'X1' })).status).toBe(409);
    const r = await post('/auth/registro', { email: 'nuevo@ejemplo.com', password: 'corta', barberiaNombre: 'Y' });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/8 caracteres/);
  });

  it('login con error genérico para correo o contraseña incorrectos', async () => {
    const a = await post('/auth/login', { email: 'barbero@ejemplo.com', password: 'mala-clave' });
    const b = await post('/auth/login', { email: 'nadie@ejemplo.com', password: 'mala-clave' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(await a.json()).toEqual(await b.json());
  });

  it('/me refleja al momento lo que el dueño cambia en la base', async () => {
    expect((await (await me(cookie)).json()).acceso.estado).toBe('bloqueado');
    await repo.activar('barbero@ejemplo.com', '2027-01-15');
    expect((await (await me(cookie)).json()).acceso).toMatchObject({ estado: 'activo', diasRestantes: 5 });

    ahora = new Date('2027-01-17T19:00:00Z');
    expect((await (await me(cookie)).json()).acceso).toMatchObject({ estado: 'prorroga', diasProrrogaRestantes: 1 });

    filas[0]!.status = 'suspendido';
    expect((await (await me(cookie)).json()).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'suspendido' });
    filas[0]!.status = 'activo';
  });

  it('login correcto aunque la cuenta esté bloqueada (para mostrar cómo reactivarla)', async () => {
    ahora = new Date('2027-02-01T19:00:00Z');
    const r = await post('/auth/login', { email: 'Barbero@Ejemplo.com', password: 'secreta123' });
    expect(r.status).toBe(200);
    expect((await r.json()).acceso).toMatchObject({ estado: 'bloqueado', motivo: 'vencido' });
  });

  it('cambiar la contraseña invalida las sesiones abiertas', async () => {
    await repo.cambiarPassword('barbero@ejemplo.com', filas[0]!.password_hash);
    expect((await me(cookie)).status).toBe(401);
  });

  it('sin cookie o con cookie falsa: 401', async () => {
    expect((await me()).status).toBe(401);
    expect((await me('sesion=abc.def.ghi')).status).toBe(401);
  });

  it('protege contra CSRF: solo JSON y del mismo origen', async () => {
    const otroOrigen = await post('/auth/login', { email: 'a@b.co', password: 'x' }, undefined, { Origin: 'https://malo.example' });
    expect(otroOrigen.status).toBe(403);
    const formulario = await fetch(`${base}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'a=1',
    });
    expect(formulario.status).toBe(415);
  });

  it('logout borra la cookie y config entrega el WhatsApp', async () => {
    const r = await post('/auth/logout', {});
    expect(r.headers.get('set-cookie')).toMatch(/sesion=;/);
    expect(await (await fetch(`${base}/config`)).json()).toEqual({ whatsapp: '526690000000', registroAbierto: true });
    expect((await fetch(`${base}/auth/me`)).headers.get('cache-control')).toBe('no-store');
  });
});
