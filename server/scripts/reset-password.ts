/**
 * Restablece la contraseña de una cuenta y cierra todas sus sesiones abiertas.
 * Uso:  npm run reset-password -w server -- correo@ejemplo.com
 * Imprime una contraseña temporal para enviársela al barbero.
 */
import { randomInt } from 'node:crypto';
import { usuariosRepo } from '../src/db.js';
import { hashPassword } from '../src/seguridad.js';
import { poolAdmin } from './_comun.js';

const email = process.argv[2]?.trim();
if (!email) {
  console.error('Uso: npm run reset-password -w server -- correo@ejemplo.com');
  process.exit(1);
}

// Sin letras ambiguas (0/O, 1/l) para dictarla por teléfono.
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
const temporal = Array.from({ length: 10 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

const pool = poolAdmin();
try {
  const ok = await usuariosRepo(pool).cambiarPassword(email, await hashPassword(temporal));
  if (!ok) {
    console.error(`No existe una cuenta con el correo ${email}.`);
    process.exitCode = 1;
  } else {
    console.log(`Contraseña temporal de ${email}: ${temporal}`);
    console.log('Las sesiones abiertas de esa cuenta se cerraron.');
  }
} finally {
  await pool.end();
}
