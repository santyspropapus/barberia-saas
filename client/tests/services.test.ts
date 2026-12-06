import { borrarBaseActual } from '../src/repositories/db';
import { cobrosService, resumirCobros } from '../src/services/cobrosService';
import { CATEGORIAS_INICIALES, gastosService } from '../src/services/gastosService';
import { SERVICIOS_INICIALES, serviciosService } from '../src/services/serviciosService';
import type { Observable } from '../src/types';
import { ErrorValidacion } from '../src/utils/errores';
import { aFechaDia } from '../src/utils/fechas';

beforeEach(async () => {
  await borrarBaseActual();
});

/** Primer valor que emite un observable. */
function primerValor<T>(obs: Observable<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const sub = obs.subscribe({
      next: (v) => {
        resolve(v);
        queueMicrotask(() => sub.unsubscribe());
      },
      error: reject,
    });
  });
}

describe('cobrosService', () => {
  const ahora = new Date(2026, 11, 6, 14, 30);

  it('registra un cobro con fecha y hora automáticas', async () => {
    const cobro = await cobrosService.registrar({ montoCentavos: 15000, metodo: 'efectivo', concepto: '  Corte  ' }, ahora);
    expect(cobro.fechaDia).toBe('2026-12-06');
    expect(cobro.concepto).toBe('Corte');
    expect(await cobrosService.listarDelDia('2026-12-06')).toHaveLength(1);
  });

  it('exige monto positivo y método válido', async () => {
    await expect(cobrosService.registrar({ montoCentavos: 0, metodo: 'efectivo' })).rejects.toBeInstanceOf(ErrorValidacion);
    await expect(
      cobrosService.registrar({ montoCentavos: 100, metodo: 'transferencia' as never }),
    ).rejects.toThrow('Elige Efectivo o Tarjeta.');
  });

  it('no guarda concepto vacío', async () => {
    const cobro = await cobrosService.registrar({ montoCentavos: 100, metodo: 'tarjeta', concepto: '   ' }, ahora);
    expect('concepto' in cobro).toBe(false);
  });

  it('editar la fecha mueve el cobro de día', async () => {
    const cobro = await cobrosService.registrar({ montoCentavos: 15000, metodo: 'efectivo' }, ahora);
    const nuevaFecha = new Date(2026, 11, 5, 19, 0).toISOString();
    const editado = await cobrosService.actualizar(cobro.id, { montoCentavos: 20000, metodo: 'tarjeta', fechaHora: nuevaFecha });
    expect(editado.fechaDia).toBe('2026-12-05');
    expect(editado.creadoEn).toBe(cobro.creadoEn);
    expect(await cobrosService.listarDelDia('2026-12-06')).toHaveLength(0);
    expect(await cobrosService.listarDelDia('2026-12-05')).toHaveLength(1);
  });

  it('elimina y el observable del día refleja el resumen', async () => {
    const a = await cobrosService.registrar({ montoCentavos: 15000, metodo: 'efectivo' }, ahora);
    await cobrosService.registrar({ montoCentavos: 22000, metodo: 'tarjeta' }, ahora);
    await cobrosService.registrar({ montoCentavos: 5000, metodo: 'efectivo' }, ahora);
    await cobrosService.eliminar(a.id);
    const { resumen } = await primerValor(cobrosService.observarDelDia(aFechaDia(ahora)));
    expect(resumen).toEqual({ totalCentavos: 27000, efectivoCentavos: 5000, tarjetaCentavos: 22000, cantidad: 2 });
  });

  it('resumirCobros de lista vacía da ceros', () => {
    expect(resumirCobros([])).toEqual({ totalCentavos: 0, efectivoCentavos: 0, tarjetaCentavos: 0, cantidad: 0 });
  });
});

describe('gastosService', () => {
  const ahora = new Date(2026, 11, 6, 10, 0);

  it('registra con fecha de hoy por defecto y totaliza el mes', async () => {
    await gastosService.registrar({ montoCentavos: 50000, categoria: 'Renta' }, ahora);
    await gastosService.registrar({ montoCentavos: 12000, categoria: 'Productos', fechaDia: '2026-12-01' }, ahora);
    await gastosService.registrar({ montoCentavos: 9999, categoria: 'Otro', fechaDia: '2026-11-30' }, ahora);
    const { gastos, totalCentavos } = await primerValor(gastosService.observarDelMes('2026-12'));
    expect(totalCentavos).toBe(62000);
    expect(gastos.map((g) => g.fechaDia)).toEqual(['2026-12-06', '2026-12-01']);
  });

  it('exige categoría y fecha válida', async () => {
    await expect(gastosService.registrar({ montoCentavos: 100, categoria: ' ' })).rejects.toThrow('categoría');
    await expect(
      gastosService.registrar({ montoCentavos: 100, categoria: 'Otro', fechaDia: '2026-02-30' }),
    ).rejects.toThrow('fecha');
  });

  it('edita y elimina', async () => {
    const g = await gastosService.registrar({ montoCentavos: 100, categoria: 'Otro' }, ahora);
    const editado = await gastosService.actualizar(g.id, { montoCentavos: 250, categoria: 'Limpieza', concepto: 'Cloro' });
    expect(editado).toMatchObject({ montoCentavos: 250, categoria: 'Limpieza', concepto: 'Cloro', fechaDia: g.fechaDia });
    await gastosService.eliminar(g.id);
    const { gastos } = await primerValor(gastosService.observarDelMes('2026-12'));
    expect(gastos).toHaveLength(0);
  });

  it('administra categorías sin duplicados y sin quedar vacía', async () => {
    expect(await gastosService.obtenerCategorias()).toEqual(CATEGORIAS_INICIALES);
    await gastosService.agregarCategoria('Publicidad');
    await expect(gastosService.agregarCategoria('publicidad')).rejects.toThrow('ya existe');
    for (const c of CATEGORIAS_INICIALES) await gastosService.quitarCategoria(c);
    expect(await gastosService.obtenerCategorias()).toEqual(['Publicidad']);
    await expect(gastosService.quitarCategoria('Publicidad')).rejects.toThrow('al menos una');
  });
});

describe('serviciosService', () => {
  it('siembra los servicios iniciales una sola vez', async () => {
    await serviciosService.sembrarSiHaceFalta();
    const lista = await serviciosService.listar();
    expect(lista.map((s) => s.nombre)).toEqual(SERVICIOS_INICIALES.map((s) => s.nombre));
    // Si el usuario borra todos, no deben volver a aparecer.
    for (const s of lista) await serviciosService.eliminar(s.id);
    await serviciosService.sembrarSiHaceFalta();
    expect(await serviciosService.listar()).toHaveLength(0);
  });

  it('crea al final y reordena', async () => {
    const a = await serviciosService.crear({ nombre: 'A', precioCentavos: 100 });
    const b = await serviciosService.crear({ nombre: 'B', precioCentavos: 200 });
    await serviciosService.crear({ nombre: 'C', precioCentavos: 300 });
    await serviciosService.mover(b.id, -1);
    expect((await serviciosService.listar()).map((s) => s.nombre)).toEqual(['B', 'A', 'C']);
    await serviciosService.mover(b.id, -1); // ya está arriba: no cambia
    await serviciosService.actualizar(a.id, { nombre: 'A2', precioCentavos: 150 });
    expect((await serviciosService.listar()).map((s) => s.nombre)).toEqual(['B', 'A2', 'C']);
  });

  it('valida nombre y precio', async () => {
    await expect(serviciosService.crear({ nombre: '', precioCentavos: 100 })).rejects.toBeInstanceOf(ErrorValidacion);
    await expect(serviciosService.crear({ nombre: 'X', precioCentavos: -1 })).rejects.toBeInstanceOf(ErrorValidacion);
  });
});
