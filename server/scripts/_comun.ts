import { crearPool } from '../src/db.js';

/** Conexión para scripts de administración: usa DATABASE_URL (la pública de Railway, con SSL). */
export function poolAdmin() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Falta DATABASE_URL. En Railway: Postgres > Connect > copia "Public Network URL".');
    process.exit(1);
  }
  const ssl = process.env.DATABASE_SSL ? process.env.DATABASE_SSL === 'true' : !/localhost|127\.0\.0\.1|railway\.internal/.test(url);
  return crearPool(url, ssl);
}
