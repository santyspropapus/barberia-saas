import { fileURLToPath } from 'node:url';
import { crearApp } from './app.js';
import { leerConfig } from './config.js';
import { crearPool, migrar, usuariosRepo } from './db.js';

const config = leerConfig();
config.carpetaCliente ??= fileURLToPath(new URL('../../client/dist/', import.meta.url));

const pool = crearPool(config.databaseUrl, config.databaseSsl);
const aplicadas = await migrar(pool);
console.log(`Base de datos lista (${aplicadas.join(', ')})`);

const app = crearApp({ config, usuarios: usuariosRepo(pool) });
const servidor = app.listen(config.puerto, () => {
  console.log(`Servidor en el puerto ${config.puerto} · zona ${config.zonaHoraria}`);
});

function cerrar() {
  servidor.close(() => void pool.end().then(() => process.exit(0)));
}
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);
