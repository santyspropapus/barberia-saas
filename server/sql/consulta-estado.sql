-- Pégala en Railway > Postgres > Query para ver quién está al día, en prórroga o bloqueado.
-- Usa la fecha de Mazatlán, igual que el servidor.
SELECT id, email, barberia_nombre, status, fecha_vencimiento,
       CASE
         WHEN status <> 'activo' OR fecha_vencimiento IS NULL THEN 'BLOQUEADO'
         WHEN (now() AT TIME ZONE 'America/Mazatlan')::date <= fecha_vencimiento THEN 'AL DIA'
         WHEN (now() AT TIME ZONE 'America/Mazatlan')::date <= fecha_vencimiento + 3 THEN 'PRORROGA'
         ELSE 'BLOQUEADO'
       END AS acceso,
       notas
FROM users
ORDER BY fecha_vencimiento NULLS FIRST, id;
