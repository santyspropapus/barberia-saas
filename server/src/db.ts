import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { Status } from './acceso.js';

// Las columnas DATE se leen como texto 'YYYY-MM-DD'. Si pg las convierte a Date usa la zona
// del servidor y la fecha puede correrse un día.
pg.types.setTypeParser(1082, (v) => v);

export interface Usuario {
  id: string;
  email: string;
  password_hash: string;
  barberia_nombre: string;
  status: Status;
  fecha_vencimiento: string | null;
  sesion_version: number;
}

export function crearPool(databaseUrl: string, ssl: boolean): pg.Pool {
  return new pg.Pool({
    connectionString: databaseUrl,
    max: 5,
    ...(ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
}

const CARPETA_SQL = fileURLToPath(new URL('../sql/', import.meta.url));

/** Ejecuta en orden los archivos NNN_*.sql (todos son idempotentes). */
export async function migrar(pool: pg.Pool): Promise<string[]> {
  const archivos = (await readdir(CARPETA_SQL)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    // Evita que dos instancias migren a la vez.
    await cliente.query('SELECT pg_advisory_xact_lock(727274)');
    for (const archivo of archivos) {
      await cliente.query(await readFile(CARPETA_SQL + archivo, 'utf8'));
    }
    await cliente.query('COMMIT');
    return archivos;
  } catch (e) {
    await cliente.query('ROLLBACK');
    throw e;
  } finally {
    cliente.release();
  }
}

const COLUMNAS = 'id::text AS id, email, password_hash, barberia_nombre, status, fecha_vencimiento, sesion_version';

export function usuariosRepo(pool: pg.Pool) {
  return {
    async buscarPorEmail(email: string): Promise<Usuario | null> {
      const r = await pool.query<Usuario>(`SELECT ${COLUMNAS} FROM users WHERE lower(email) = lower($1)`, [email]);
      return r.rows[0] ?? null;
    },

    async buscarPorId(id: string): Promise<Usuario | null> {
      if (!/^\d{1,18}$/.test(id)) return null;
      const r = await pool.query<Usuario>(`SELECT ${COLUMNAS} FROM users WHERE id = $1`, [id]);
      return r.rows[0] ?? null;
    },

    /** Crea la cuenta como 'pendiente'. Devuelve null si el correo ya existe. */
    async crear(datos: { email: string; passwordHash: string; barberiaNombre: string }): Promise<Usuario | null> {
      const r = await pool.query<Usuario>(
        `INSERT INTO users (email, password_hash, barberia_nombre) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING ${COLUMNAS}`,
        [datos.email, datos.passwordHash, datos.barberiaNombre],
      );
      return r.rows[0] ?? null;
    },

    /** Cambia la contraseña e invalida todas las sesiones abiertas. */
    async cambiarPassword(email: string, passwordHash: string): Promise<boolean> {
      const r = await pool.query(
        'UPDATE users SET password_hash = $2, sesion_version = sesion_version + 1 WHERE lower(email) = lower($1)',
        [email, passwordHash],
      );
      return r.rowCount === 1;
    },

    async activar(email: string, fechaVencimiento: string): Promise<boolean> {
      const r = await pool.query(
        "UPDATE users SET status = 'activo', fecha_vencimiento = $2 WHERE lower(email) = lower($1)",
        [email, fechaVencimiento],
      );
      return r.rowCount === 1;
    },
  };
}

export type UsuariosRepo = ReturnType<typeof usuariosRepo>;
