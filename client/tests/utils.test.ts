import { centavosATexto, parsearMonto, teclearMonto } from '../src/utils/dinero';
import {
  combinarFechaHora,
  esFechaDiaValida,
  horaLocal,
  rangoDeMes,
  sumarDias,
  sumarMeses,
} from '../src/utils/fechas';

describe('dinero', () => {
  it('parsea montos con coma de miles y decimales', () => {
    expect(parsearMonto('150')).toBe(15000);
    expect(parsearMonto('1,500.50')).toBe(150050);
    expect(parsearMonto('$ 99.9')).toBe(9990);
    expect(parsearMonto('.5')).toBe(50);
    expect(parsearMonto('150.')).toBe(15000);
  });

  it('rechaza montos inválidos', () => {
    expect(parsearMonto('')).toBeNull();
    expect(parsearMonto('abc')).toBeNull();
    expect(parsearMonto('1.234')).toBeNull();
    expect(parsearMonto('-5')).toBeNull();
  });

  it('convierte centavos a texto editable', () => {
    expect(centavosATexto(15000)).toBe('150');
    expect(centavosATexto(15050)).toBe('150.5');
    expect(centavosATexto(15005)).toBe('150.05');
    expect(centavosATexto(5)).toBe('0.05');
  });

  it('el teclado respeta 2 decimales, 7 enteros y no deja ceros a la izquierda', () => {
    const escribir = (teclas: Parameters<typeof teclearMonto>[1][]) =>
      teclas.reduce((t, k) => teclearMonto(t, k), '');
    expect(escribir(['1', '5', '0'])).toBe('150');
    expect(escribir(['0', '5'])).toBe('5');
    expect(escribir(['.', '5'])).toBe('0.5');
    expect(escribir(['1', '.', '2', '3', '4'])).toBe('1.23');
    expect(escribir(['1', '.', '.', '5'])).toBe('1.5');
    expect(escribir(['1', '2', '3', '4', '5', '6', '7', '8'])).toBe('1234567');
    expect(escribir(['1', '2', 'borrar'])).toBe('1');
  });
});

describe('fechas', () => {
  it('valida fechas reales', () => {
    expect(esFechaDiaValida('2026-02-28')).toBe(true);
    expect(esFechaDiaValida('2026-02-30')).toBe(false);
    expect(esFechaDiaValida('2026-2-3')).toBe(false);
  });

  it('suma días y meses cruzando fin de mes y año', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarMeses('2026-12', 1)).toBe('2027-01');
    expect(sumarMeses('2026-01', -1)).toBe('2025-12');
  });

  it('calcula el rango de un mes', () => {
    expect(rangoDeMes('2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    expect(rangoDeMes('2026-12')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
  });

  it('combina día y hora local ida y vuelta', () => {
    const iso = combinarFechaHora('2026-12-06', '18:45');
    expect(horaLocal(iso)).toBe('18:45');
  });
});
