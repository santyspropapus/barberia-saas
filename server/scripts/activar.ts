/**
 * Activa o renueva una cuenta (alternativa a editar en la pestaña Data de Railway).
 * Uso:  npm run activar -w server -- correo@ejemplo.com 2027-01-15
 */
import { usuariosRepo } from '../src/db.js';
import { esFechaValida } from '../src/fechas.js';
import { poolAdmin } from './_comun.js';

const [email, fecha] = process.argv.slice(2).map((x) => x.trim());
if (!email || !fecha || !esFechaValida(fecha)) {
  console.error('Uso: npm run activar -w server -- correo@ejemplo.com AAAA-MM-DD');
  process.exit(1);
}

const pool = poolAdmin();
try {
  const ok = await usuariosRepo(pool).activar(email, fecha);
  console.log(ok ? `${email} activo hasta el ${fecha} (+3 días de prórroga).` : `No existe una cuenta con el correo ${email}.`);
  if (!ok) process.exitCode = 1;
} finally {
  await pool.end();
}
