import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { DIAS_SESION } from './config.js';

const COSTO_BCRYPT = 12;
// Hash de relleno: si el correo no existe se compara igual, para que el tiempo de respuesta
// no revele qué correos están registrados.
let hashRelleno: Promise<string> | null = null;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COSTO_BCRYPT);
}

export async function verificarPassword(password: string, hash: string | null): Promise<boolean> {
  hashRelleno ??= bcrypt.hash('relleno-sin-uso', COSTO_BCRYPT);
  const ok = await bcrypt.compare(password, hash ?? (await hashRelleno));
  return hash !== null && ok;
}

export interface DatosToken {
  id: string;
  version: number;
}

export function nombreCookie(produccion: boolean): string {
  // __Host- exige Secure, Path=/ y sin Domain: un subdominio no puede plantar esta cookie.
  return produccion ? '__Host-sesion' : 'sesion';
}

export function opcionesCookie(produccion: boolean) {
  return {
    httpOnly: true,
    secure: produccion,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: DIAS_SESION * 86_400_000,
  };
}

export async function firmarToken(datos: DatosToken, secreto: string): Promise<string> {
  return new SignJWT({ v: datos.version })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(datos.id)
    .setIssuedAt()
    .setExpirationTime(`${DIAS_SESION}d`)
    .sign(new TextEncoder().encode(secreto));
}

export async function leerToken(token: string, secreto: string): Promise<DatosToken | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secreto), { algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string' || typeof payload.v !== 'number') return null;
    return { id: payload.sub, version: payload.v };
  } catch {
    return null;
  }
}
