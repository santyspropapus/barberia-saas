import { borrarBaseActual } from '../src/repositories/db';
import { respaldoRepo } from '../src/repositories/respaldoRepo';
import { cobrosService } from '../src/services/cobrosService';
import { calcularCorte, moverPeriodo, periodoDe } from '../src/services/cortesService';
import { gastosService } from '../src/services/gastosService';
import { calcularMejoresVentas } from '../src/services/metricasService';
import { construirReporte } from '../src/services/reportesService';
import { combinarDatos, respaldoService, validarRespaldo } from '../src/services/respaldoService';
import { serviciosService } from '../src/services/serviciosService';
import type { Cobro, Gasto } from '../src/types';
import { filasACsv, reporteACsv } from '../src/utils/exportar/csv';
import { reporteAExcel } from '../src/utils/exportar/excel';
import { reporteAPdf } from '../src/utils/exportar/pdf';
import { rangoDeSemana } from '../src/utils/fechas';

const HOY = '2026-12-06'; // domingo

let n = 0;
function cobro(fechaDia: string, monto: number, metodo: Cobro['metodo'] = 'efectivo', concepto?: string): Cobro {
  const iso = new Date(`${fechaDia}T12:00:00`).toISOString();
  return { id: `c${++n}`, montoCentavos: monto, metodo, fechaHora: iso, fechaDia, creadoEn: iso, actualizadoEn: iso, ...(concepto ? { concepto } : {}) };
}
function gasto(fechaDia: string, monto: number, categoria = 'Renta'): Gasto {
  return { id: `g${++n}`, montoCentavos: monto, categoria, fechaDia, creadoEn: fechaDia, actualizadoEn: fechaDia };
}

describe('periodos', () => {
  it('la semana va de lunes a domingo', () => {
    expect(rangoDeSemana('2026-12-06')).toEqual({ desde: '2026-11-30', hasta: '2026-12-06' });
    expect(rangoDeSemana('2026-12-07')).toEqual({ desde: '2026-12-07', hasta: '2026-12-13' });
    expect(periodoDe('semana', HOY, HOY).etiqueta).toBe('Esta semana');
  });

  it('mueve periodos de día, semana y mes', () => {
    expect(moverPeriodo(periodoDe('dia', HOY, HOY), -1, HOY).desde).toBe('2026-12-05');
    expect(moverPeriodo(periodoDe('semana', HOY, HOY), -1, HOY)).toMatchObject({ desde: '2026-11-23', hasta: '2026-11-29' });
    expect(moverPeriodo(periodoDe('mes', '2026-12-15', HOY), 1, HOY)).toMatchObject({ desde: '2027-01-01', hasta: '2027-01-31' });
  });
});

describe('calcularCorte', () => {
  const periodo = periodoDe('semana', HOY, HOY);
  const cobros = [
    cobro('2026-11-30', 15000, 'efectivo', 'Corte'),
    cobro('2026-12-05', 22000, 'tarjeta', 'Corte y barba'),
    cobro('2026-12-05', 15000, 'efectivo', 'Corte'),
    cobro('2026-12-07', 99999), // fuera del periodo
  ];
  const gastos = [gasto('2026-12-01', 10000, 'Productos'), gasto('2026-11-29', 50000)];
  const corte = calcularCorte(periodo, cobros, gastos);

  it('separa efectivo/tarjeta, ingresos/gastos y ganancia neta', () => {
    expect(corte.ingresos).toEqual({ totalCentavos: 52000, efectivoCentavos: 30000, tarjetaCentavos: 22000, cantidad: 3 });
    expect(corte.gastosCentavos).toBe(10000);
    expect(corte.gananciaNetaCentavos).toBe(42000);
    expect(corte.ticketPromedioCentavos).toBe(17333);
  });

  it('desglosa por día y por servicio', () => {
    expect(corte.porDia).toHaveLength(7);
    expect(corte.porDia.find((d) => d.fechaDia === '2026-12-05')).toMatchObject({ ingresosCentavos: 37000, cobros: 2 });
    expect(corte.ingresosPorConcepto[0]).toEqual({ clave: 'Corte', totalCentavos: 30000, cantidad: 2 });
    expect(corte.gastosPorCategoria).toEqual([{ clave: 'Productos', totalCentavos: 10000, cantidad: 1 }]);
  });

  it('ganancia negativa cuando los gastos superan los ingresos', () => {
    const c = calcularCorte(periodoDe('dia', '2026-12-01', HOY), cobros, gastos);
    expect(c.gananciaNetaCentavos).toBe(-10000);
  });
});

describe('mejores ventas', () => {
  it('promedia por día de la semana sin contar días futuros', () => {
    // Diciembre 2026: hasta el 6 hay un solo sábado (5) y un solo domingo (6).
    const cobros = [cobro('2026-12-05', 30000), cobro('2026-12-05', 10000), cobro('2026-12-01', 5000), cobro('2026-12-06', 8000)];
    const m = calcularMejoresVentas(cobros, '2026-12-01', '2026-12-31', HOY);
    expect(m.hasta).toBe(HOY);
    const sabado = m.porDiaSemana[5]!;
    expect(sabado).toMatchObject({ nombre: 'Sábado', dias: 1, totalCentavos: 40000, promedioCentavos: 40000 });
    expect(m.porDiaSemana[0]!.dias).toBe(0); // ningún lunes entre el 1 y el 6
    expect(m.mejorDiaSemana).toBe(5);
    expect(m.mejoresFechas[0]).toEqual({ fechaDia: '2026-12-05', totalCentavos: 40000, cobros: 2 });
  });

  it('histórico arranca en el primer cobro y sin ventas no hay mejor día', () => {
    const m = calcularMejoresVentas([cobro('2026-11-02', 100)], null, null, HOY);
    expect(m.desde).toBe('2026-11-02');
    expect(calcularMejoresVentas([], null, null, HOY).mejorDiaSemana).toBeNull();
  });

  it('un día con más ocurrencias no gana solo por repetirse', () => {
    // Del 1 al 29 de noviembre de 2026 hay 5 domingos y 4 lunes.
    const cobros = [
      ...['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'].map((d) => cobro(d, 10000)),
      ...['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((d) => cobro(d, 12000)),
    ];
    const m = calcularMejoresVentas(cobros, '2026-11-01', '2026-11-29', HOY);
    expect(m.porDiaSemana[6]!.totalCentavos).toBeGreaterThan(m.porDiaSemana[0]!.totalCentavos);
    expect(m.mejorDiaSemana).toBe(0); // lunes: mejor promedio
  });
});

describe('exportación', () => {
  it('CSV neutraliza fórmulas, escapa comillas y usa punto decimal', () => {
    expect(filasACsv([['=HYPERLINK("x")', { centavos: 150050 }, 'a,b', -5]])).toBe(`"'=HYPERLINK(""x"")",1500.50,"a,b",-5`);
  });

  it('construye los tres reportes y los convierte a CSV, Excel y PDF', async () => {
    const periodo = periodoDe('mes', HOY, HOY);
    const cobros = [cobro('2026-12-05', 15000, 'efectivo', 'Corte'), cobro('2026-12-06', 22000, 'tarjeta')];
    const gastos = [gasto('2026-12-01', 5000, 'Luz y agua')];
    const corte = calcularCorte(periodo, cobros, gastos);

    const rCorte = construirReporte('corte', corte, cobros, gastos, 'Barbería El Güero', HOY);
    expect(rCorte.archivo).toBe('barberia-el-guero-corte-mensual-2026-12-01_a_2026-12-31');
    expect(rCorte.secciones.map((s) => s.titulo)).toEqual([
      'Resumen', 'Por día', 'Ventas por día de la semana', 'Ingresos por servicio', 'Gastos por categoría',
    ]);
    const rCobros = construirReporte('cobros', corte, cobros, gastos, 'X', HOY);
    const tabla = rCobros.secciones[1]!;
    expect(tabla.tipo === 'tabla' && tabla.filas).toHaveLength(2);
    const rGastos = construirReporte('gastos', corte, cobros, gastos, 'X', HOY);

    const blobCsv = reporteACsv(rCorte);
    expect([...new Uint8Array(await blobCsv.slice(0, 3).arrayBuffer())]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = await blobCsv.text();
    expect(csv).toContain('Ganancia neta,320.00');

    for (const r of [rCorte, rCobros, rGastos]) {
      expect((await reporteAExcel(r)).size).toBeGreaterThan(3000);
      const pdf = await reporteAPdf(r);
      expect(pdf.size).toBeGreaterThan(1000);
      expect(new TextDecoder().decode(new Uint8Array(await pdf.slice(0, 5).arrayBuffer()))).toBe('%PDF-');
    }
  }, 20000);
});

describe('respaldo', () => {
  beforeEach(async () => {
    await borrarBaseActual();
  });

  it('exporta e importa todo: cobros, gastos, servicios y ajustes', async () => {
    await serviciosService.sembrarSiHaceFalta();
    await serviciosService.crear({ nombre: 'Tinte', precioCentavos: 40000 });
    await gastosService.agregarCategoria('Publicidad');
    await cobrosService.registrar({ montoCentavos: 15000, metodo: 'efectivo', concepto: 'Corte' });
    await gastosService.registrar({ montoCentavos: 5000, categoria: 'Publicidad' });

    const respaldo = await respaldoService.crear();
    const json = JSON.parse(JSON.stringify(respaldo));
    await borrarBaseActual();

    await respaldoService.restaurar(validarRespaldo(json), 'reemplazar');
    const datos = await respaldoRepo.leerTodo();
    expect(datos.cobros).toHaveLength(1);
    expect(datos.gastos).toHaveLength(1);
    expect(datos.servicios.map((s) => s.nombre)).toContain('Tinte');
    expect(await gastosService.obtenerCategorias()).toContain('Publicidad');
    // No vuelven a sembrarse servicios de ejemplo.
    await serviciosService.sembrarSiHaceFalta();
    expect((await serviciosService.listar()).length).toBe(datos.servicios.length);
  });

  it('rechaza archivos que no son respaldos o vienen dañados', () => {
    expect(() => validarRespaldo({ foo: 1 })).toThrow('no es un respaldo');
    expect(() => validarRespaldo({ app: 'barberia-saas', schemaVersion: 2 })).toThrow('más nueva');
    expect(() =>
      validarRespaldo({ app: 'barberia-saas', schemaVersion: 1, cobros: [{ id: 'a', montoCentavos: -1 }] }),
    ).toThrow('cobro #1');
  });

  it('combinar conserva lo local, toma la edición más reciente y une categorías', () => {
    const local = cobro('2026-12-01', 100);
    const remotoViejo = { ...local, montoCentavos: 999, actualizadoEn: '2000-01-01T00:00:00.000Z' };
    const remotoNuevo = cobro('2026-12-02', 200);
    const r = combinarDatos(
      {
        cobros: [local],
        gastos: [],
        servicios: [{ id: 's1', nombre: 'Corte', precioCentavos: 15000, orden: 0 }],
        ajustes: [{ clave: 'categoriasGasto', valor: ['Renta'] }, { clave: 'nombreNegocio', valor: 'Local' }],
      },
      {
        cobros: [remotoViejo, remotoNuevo],
        gastos: [gasto('2026-12-01', 50)],
        servicios: [
          { id: 's9', nombre: 'corte', precioCentavos: 1, orden: 0 },
          { id: 's2', nombre: 'Barba', precioCentavos: 10000, orden: 1 },
        ],
        ajustes: [{ clave: 'categoriasGasto', valor: ['renta', 'Luz'] }, { clave: 'nombreNegocio', valor: 'Otro' }],
      },
    );
    expect(r.cobros.find((c) => c.id === local.id)!.montoCentavos).toBe(100);
    expect(r.cobros).toHaveLength(2);
    expect(r.gastos).toHaveLength(1);
    expect(r.servicios.map((s) => [s.nombre, s.orden])).toEqual([['Corte', 0], ['Barba', 1]]);
    expect(r.ajustes.find((a) => a.clave === 'categoriasGasto')!.valor).toEqual(['Renta', 'Luz']);
    expect(r.ajustes.find((a) => a.clave === 'nombreNegocio')!.valor).toBe('Local');
  });
});
