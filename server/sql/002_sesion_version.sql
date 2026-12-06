-- Versión de sesión: al restablecer la contraseña se incrementa y todas las sesiones abiertas
-- de esa cuenta dejan de valer. No hace falta editarla a mano.
ALTER TABLE users ADD COLUMN IF NOT EXISTS sesion_version INTEGER NOT NULL DEFAULT 0;
