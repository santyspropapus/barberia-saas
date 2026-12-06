# Barbería · Cobros y Cortes

PWA para barberías. Los cobros, gastos y cortes viven **en el teléfono** (IndexedDB, funciona sin internet).
El servidor (Railway + Postgres) solo guarda cuentas y el estado de la suscripción.

```
client/   React + Vite + Dexie (PWA)      → se compila a client/dist
server/   Express + Postgres (API /api)   → sirve también client/dist
```

## Desarrollo local

```powershell
npm install
docker run -d --name barberia-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=barberia -p 5432:5432 postgres:17
copy server\.env.example server\.env
npm run dev:server    # API en http://localhost:3000 (crea las tablas al arrancar)
npm run dev           # app en http://localhost:5173 (redirige /api al 3000)
npm test              # pruebas de client y server
```

## Desplegar en Railway

1. Sube el proyecto a un repositorio de GitHub.
2. En Railway: **New Project → Deploy from GitHub repo** y elige el repositorio.
   `railway.json` ya indica cómo compilar (`npm run build`), arrancar (`npm start`) y el healthcheck (`/api/health`).
3. En el mismo proyecto: **New → Database → PostgreSQL**.
4. En el servicio de la app → **Variables**:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia, no la copies a mano) |
   | `JWT_SECRET` | texto aleatorio de 32+ caracteres (ej. `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`) |
   | `NODE_ENV` | `production` |
   | `TZ_NEGOCIO` | `America/Mazatlan` |
   | `WHATSAPP_SOPORTE` | tu número con lada de país, solo dígitos (ej. `521669…`) |
   | `REGISTRO_ABIERTO` | `true` (o `false` para crear las cuentas tú mismo) |

5. **Settings → Networking → Generate Domain**. Esa URL (HTTPS) es la que abren los barberos y la instalan
   con "Agregar a pantalla de inicio".

Las tablas se crean solas al arrancar (las migraciones de `server/sql` se aplican una sola vez).
**No cambies `JWT_SECRET` después**: cerraría la sesión de todos.

## Activar, renovar o suspender cuentas

Todo se hace a mano en **Railway → Postgres → Data → tabla `users`**:

- **Activar / renovar:** `status` = `activo` y `fecha_vencimiento` = último día pagado (ej. `2027-02-15`).
- **Suspender:** `status` = `suspendido`.
- Fechas en hora de Mazatlán: la cuenta funciona hasta el final de `fecha_vencimiento`, sigue 3 días más con
  un aviso (prórroga) y se bloquea a la medianoche del día 4.

El cambio se ve **en cuanto la app vuelve a revisar**: al abrirla, al volver a ella o al pulsar
"Ya pagué, revisar de nuevo". Sin internet la app sigue funcionando hasta 48 h con la última revisión
(nunca más allá de la medianoche del bloqueo).

Para ver quién está al día, en prórroga o bloqueado, pega `server/sql/consulta-estado.sql` en **Postgres → Query**.

### Desde tu computadora (opcional)

Copia la **Public Network URL** de Postgres (Connect) y úsala como `DATABASE_URL`:

```powershell
$env:DATABASE_URL = "postgresql://...railway.app:PUERTO/railway"
npm run activar -w server -- correo@cliente.com 2027-02-15
npm run reset-password -w server -- correo@cliente.com
```

`reset-password` genera una contraseña temporal que le mandas al barbero por WhatsApp, y cierra sus sesiones abiertas.

## Datos del barbero

Los cobros y gastos no salen del teléfono. Si cambia de teléfono o borra el navegador, solo los recupera con
un respaldo: **Cuenta → Respaldo → Descargar respaldo** (JSON con cobros, gastos, servicios y ajustes),
y luego **Restaurar** en el teléfono nuevo. La app recuerda hacerlo cada 7 días.
