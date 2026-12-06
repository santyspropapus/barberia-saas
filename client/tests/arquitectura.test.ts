import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Reglas de capas:
 *  ui           -> services, utils, types   (nunca repositories ni almacenamiento directo)
 *  services     -> repositories, utils, types
 *  repositories -> utils, types
 *  utils, types -> nada de las capas anteriores
 */
const SRC = join(__dirname, '..', 'src');

const PERMITIDAS: Record<string, string[]> = {
  ui: ['ui', 'services', 'utils', 'types'],
  services: ['services', 'repositories', 'utils', 'types'],
  repositories: ['repositories', 'utils', 'types'],
  utils: ['utils', 'types'],
  types: ['types'],
};

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : /\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

function capaDe(ruta: string): string | undefined {
  return relative(SRC, ruta).split(sep)[0];
}

const todos = archivos(SRC);

describe('arquitectura por capas', () => {
  for (const archivo of todos) {
    const capa = capaDe(archivo);
    if (!capa || !(capa in PERMITIDAS)) continue;

    it(`${relative(SRC, archivo)} respeta sus dependencias`, () => {
      const codigo = readFileSync(archivo, 'utf8');
      const imports = [...codigo.matchAll(/from\s+'(\.[^']+)'/g)].map((m) => m[1]!);
      for (const ruta of imports) {
        const destino = capaDe(join(archivo, '..', ruta));
        expect(PERMITIDAS[capa], `${capa} no puede importar ${destino} (${ruta})`).toContain(destino);
      }
    });
  }

  it('la UI no toca el almacenamiento directamente', () => {
    const ui = todos.filter((a) => capaDe(a) === 'ui');
    for (const archivo of ui) {
      const codigo = readFileSync(archivo, 'utf8');
      expect(codigo, relative(SRC, archivo)).not.toMatch(/localStorage|indexedDB|from 'dexie'|navigator\.storage/);
    }
  });
});
