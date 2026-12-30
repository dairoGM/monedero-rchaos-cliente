import test from 'node:test';
import assert from 'node:assert/strict';
import { corto, dinero, diaYMes, escribirCodigo, espera, fechaLarga, hora, leerCodigo, linea, teclaPin } from '../web/nucleo.js';
import { leerConfig } from '../herramientas/construir.mjs';

test('código de la tarjeta', () => {
  assert.equal(leerCodigo(' rc-000148-7k2m '), 'RC-000148-7K2M');
  for (const x of ['', null, 'https://x.com', 'RC-00148-7K2M', 'RC-000148-7K2MM', '<b>RC-000148-7K2M</b>']) assert.equal(leerCodigo(x), null);
  for (const x of ['rc0001487k2m', 'RC 000148 7K2M', 'RC-000148-7K2M']) assert.equal(escribirCodigo(x), 'RC-000148-7K2M');
  for (const x of ['', 'RC000148', 'XX0001487K2M']) assert.equal(escribirCodigo(x), null);
});
test('dinero', () => {
  assert.deepEqual([0, 5, 100, 123450, 9999999999, -4005].map(dinero), ['0.00', '0.05', '1.00', '1,234.50', '99,999,999.99', '−40.05']);
  assert.deepEqual([95000, 95050, 500, 750, 100000, 0].map(corto), ['950', '950.5', '5', '7.5', '1,000', '0']);
});
test('fechas y esperas', () => {
  const d = (...a) => new Date(...a).getTime();
  assert.equal(fechaLarga(d(2026, 11, 17)), '17 de diciembre de 2026');
  assert.deepEqual([d(2026, 0, 1, 0, 5), d(2026, 0, 1, 12, 0), d(2026, 0, 1, 15, 1)].map((x) => hora(x).replaceAll('\u00A0', ' ')), ['12:05 a. m.', '12:00 p. m.', '3:01 p. m.']);
  assert.deepEqual(diaYMes(d(2025, 8, 3), d(2026, 0, 1)), { dia: '3', mes: 'Septiembre 2025' });
  assert.deepEqual(diaYMes(d(2026, 8, 30), d(2026, 10, 1)), { dia: '30', mes: 'Septiembre' });
  // En la app de Android manda la hora del teléfono, aunque el navegador interno tenga otra.
  globalThis.Telefono = { desfase: () => -240 }; const t = Date.UTC(2027, 0, 1, 2, 11);
  try { assert.deepEqual([hora(t).replaceAll('\u00A0', ' '), fechaLarga(t), diaYMes(t, t).dia], ['10:11 p. m.', '31 de diciembre de 2026', '31']); } finally { delete globalThis.Telefono; }
  assert.deepEqual([1, 15, 59, 60, 61, 1440].map(espera), ['1 minuto', '15 minutos', '59 minutos', '1 hora', '2 horas', '24 horas']);
});
test('movimientos', () => {
  const m = { type: 'in', cents: 200000, balance: 200000, at: 0, usd_cents: 250, rate_cents: 84200, fee_bp: 500 };
  const l = linea(m, 0); assert.deepEqual([l.titulo, l.detalle, l.importe, l.saldo], ['Apertura', '2.50 USD a 842, −5 %', '+2,000.00', '2,000.00']);
  assert.deepEqual([linea({ ...m, fee_bp: 0 }, 0).detalle, linea({ ...m, fee_bp: null }, 0).titulo], ['2.50 USD a 842', 'Asignación']);
  assert.deepEqual([linea({ ...m, type: 'out', usd_cents: null, rate_cents: null }, 0).titulo, linea({ ...m, type: 'out' }, 0).importe], ['Retiro', '−2,000.00']);
});
test('PIN', () => assert.deepEqual([teclaPin('48', '2'), teclaPin('4820', '1'), teclaPin('48', '<'), teclaPin('', '<'), teclaPin('4', 'x')], ['482', '1', '4', '', '4']));
test('sin --real se construye con datos de ejemplo', () => assert.deepEqual(leerConfig(false), { demo: true }));
