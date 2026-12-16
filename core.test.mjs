import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from './core.js';

test('estadoCuota: vencida, vence hoy, por vencer y al día', () => {
  assert.equal(core.estadoCuota('2026-12-10', '2026-12-15').clave, 'vencida');
  assert.equal(core.estadoCuota('2026-12-15', '2026-12-15').clave, 'vence_hoy');
  assert.equal(core.estadoCuota('2026-12-20', '2026-12-15').clave, 'por_vencer');
  assert.equal(core.estadoCuota('2027-01-20', '2026-12-15').clave, 'al_dia');
  assert.equal(core.estadoCuota('2026-12-10', '2026-12-15').dias, -5);
  assert.equal(core.estadoCuota('2026-12-10', '2026-12-15').etiqueta, 'Vencida hace 5 días');
  assert.equal(core.estadoCuota('', '2026-12-15').clave, 'sin_dato');
});

test('renovarCuota suma desde el vencimiento si todavía tiene días', () => {
  assert.equal(core.renovarCuota('2026-12-20', 30, '2026-12-15'), '2027-01-19');
  assert.equal(core.renovarCuota('2026-12-01', 30, '2026-12-15'), '2027-01-14');
  assert.equal(core.renovarCuota('', 90, '2026-12-15'), '2027-03-15');
});

test('fechas locales no se corren de día', () => {
  assert.equal(core.fechaLocalISO(new Date(2026, 11, 15, 23, 30)), '2026-12-15');
  assert.equal(core.sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(core.diasHasta('2027-01-01', '2026-12-31'), 1);
});

test('distanciaEuclidiana y similitud', () => {
  assert.equal(core.distanciaEuclidiana([0, 0], [3, 4]), 5);
  assert.equal(core.distanciaEuclidiana([1, 2], [1, 2]), 0);
  assert.equal(core.distanciaEuclidiana([1, 2], [1, 2, 3]), Infinity);
  assert.equal(core.similitudDesdeDistancia(0), 100);
  assert.equal(core.similitudDesdeDistancia(0.32), 68);
  assert.equal(core.similitudDesdeDistancia(1.4), 0);
});

test('buscarCoincidencia respeta el umbral y elige la menor distancia', () => {
  const candidatos = [
    { id: 'a', descriptores: [[0.1, 0.1, 0.1]] },
    { id: 'b', descriptores: [[0.5, 0.5, 0.5]] },
  ];
  const cerca = core.buscarCoincidencia([0.11, 0.1, 0.1], candidatos, 0.5);
  assert.equal(cerca.id, 'a');
  assert.ok(cerca.distancia < 0.02);
  assert.equal(core.buscarCoincidencia([9, 9, 9], candidatos, 0.5), null);
  assert.equal(core.buscarCoincidencia([0.5, 0.5, 0.5], [], 0.5), null);
  // un socio con varios descriptores (varias capturas) alcanza si una coincide
  const varios = [{ id: 'c', descriptores: [[9, 9, 9], [0.2, 0.2, 0.2]] }];
  assert.equal(core.buscarCoincidencia([0.2, 0.2, 0.2], varios, 0.5).id, 'c');
});

test('dentroDeCooldown evita duplicados recientes', () => {
  const ahora = new Date('2026-12-15T12:00:00Z').getTime();
  assert.equal(core.dentroDeCooldown('2026-12-15T11:57:00Z', ahora, 5), true);
  assert.equal(core.dentroDeCooldown('2026-12-15T11:50:00Z', ahora, 5), false);
  assert.equal(core.dentroDeCooldown(null, ahora, 5), false);
});

test('resumenPorDia devuelve una serie completa, con ceros', () => {
  const asistencias = [
    { a_fecha_hora: new Date(2026, 11, 15, 9, 0).toISOString() },
    { a_fecha_hora: new Date(2026, 11, 15, 18, 0).toISOString() },
    { a_fecha_hora: new Date(2026, 11, 13, 10, 0).toISOString() },
  ];
  const serie = core.resumenPorDia(asistencias, 4, '2026-12-15');
  assert.deepEqual(serie, [
    { fecha: '2026-12-12', cantidad: 0 },
    { fecha: '2026-12-13', cantidad: 1 },
    { fecha: '2026-12-14', cantidad: 0 },
    { fecha: '2026-12-15', cantidad: 2 },
  ]);
  assert.equal(core.contarHoy(asistencias, '2026-12-15'), 2);
});

test('búsqueda sin acentos', () => {
  const socio = { s_nombre: 'Néstor', s_apellido: 'Taborda', s_documento: '30111222', s_email: 'x@y.com', s_telefono: '3517593090' };
  assert.equal(core.coincideBusqueda(socio, 'nestor'), true);
  assert.equal(core.coincideBusqueda(socio, 'tab'), true);
  assert.equal(core.coincideBusqueda(socio, '3011'), true);
  assert.equal(core.coincideBusqueda(socio, 'zzz'), false);
  assert.equal(core.nombreCompleto(socio), 'Néstor Taborda');
  assert.equal(core.iniciales(socio), 'NT');
});
