/**
 * Genera el hash de una contraseña para pegarlo a mano en la columna password_hash.
 * Uso:  npm run hash-password -w server
 * (La pide sin mostrarla, para que no quede en el historial de la terminal.)
 */
import { createInterface } from 'node:readline';
import { hashPassword } from '../src/seguridad.js';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const salida = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
let ocultar = false;
salida._writeToOutput = (s: string) => {
  if (!ocultar || s.includes('Contraseña')) salida.output.write(s);
};

rl.question('Contraseña: ', async (password) => {
  rl.close();
  console.log();
  if (password.length < 8) {
    console.error('Debe tener al menos 8 caracteres.');
    process.exit(1);
  }
  console.log(await hashPassword(password));
});
ocultar = true;
