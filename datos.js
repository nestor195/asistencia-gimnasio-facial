// Estado compartido, carga de datos y datos de ejemplo.

import * as core from './core.js';
import * as db from './db.js';

export const AJUSTES_DEFECTO = {
  umbral: 0.5,
  cooldownMin: 5,
  diasAviso: 7,
  camaraId: '',
  sonido: true,
};

export const estado = {
  socios: [],
  asistencias: [],
  ajustes: { ...AJUSTES_DEFECTO },
  vista: 'panel',
  ultimoIngreso: null,
  rostro: null,
  modelosOk: false,
};

// Última asistencia de cada socio (para el anti-duplicado de la cámara).
export const ultimoPorSocio = new Map();

export function hoy() {
  return core.fechaLocalISO();
}

export function socioPorId(id) {
  return estado.socios.find((s) => s.s_id === id) || null;
}

export function cuotaDe(socio) {
  return core.estadoCuota(socio.s_cuota_vence, hoy(), estado.ajustes.diasAviso);
}

export function candidatosFaciales() {
  return estado.socios
    .filter((s) => Array.isArray(s.s_descriptores) && s.s_descriptores.length)
    .map((s) => ({ id: s.s_id, descriptores: s.s_descriptores }));
}

export function asistenciasDeHoy() {
  return estado.asistencias.filter((a) => core.fechaLocalDeISO(a.a_fecha_hora) === hoy());
}

export async function cargarTodo() {
  const guardados = await db.leerAjustes();
  estado.ajustes = { ...AJUSTES_DEFECTO, ...(guardados || {}) };
  await recargarSocios();
  await recargarAsistencias();
}

export async function recargarSocios() {
  estado.socios = await db.listarSocios();
}

export async function recargarAsistencias() {
  estado.asistencias = await db.listarAsistencias({ desdeMs: Date.now() - 60 * 86400000 });
  ultimoPorSocio.clear();
  for (const asistencia of estado.asistencias) {
    const previa = ultimoPorSocio.get(asistencia.a_socio_id);
    if (!previa || new Date(asistencia.a_fecha_hora) > new Date(previa)) {
      ultimoPorSocio.set(asistencia.a_socio_id, asistencia.a_fecha_hora);
    }
  }
}

export async function guardarAjustes(cambios) {
  estado.ajustes = { ...estado.ajustes, ...cambios };
  await db.guardarAjustes(estado.ajustes);
}

export async function guardarSocio(socio) {
  await db.guardarSocio(socio);
  await recargarSocios();
}

export async function eliminarSocio(socioId) {
  await db.borrarSocio(socioId);
  const propias = estado.asistencias.filter((a) => a.a_socio_id === socioId);
  for (const asistencia of propias) await db.borrarAsistencia(asistencia.a_id);
  await recargarSocios();
  await recargarAsistencias();
}

export async function registrarIngreso(socio, { metodo = 'facial', distancia = null, cuando = new Date() } = {}) {
  const cuota = cuotaDe(socio);
  const asistencia = {
    a_id: core.generarId('a_'),
    a_socio_id: socio.s_id,
    a_socio_nombre: core.nombreCompleto(socio),
    a_fecha_hora: cuando.toISOString(),
    a_metodo: metodo,
    a_distancia: distancia,
    a_cuota_clave: cuota.clave,
  };
  await db.guardarAsistencia(asistencia);
  estado.asistencias.unshift(asistencia);
  estado.asistencias.sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora));
  ultimoPorSocio.set(socio.s_id, asistencia.a_fecha_hora);
  estado.ultimoIngreso = { socio, asistencia, cuota };
  return asistencia;
}

// ---------- Respaldo ----------

export function exportarRespaldo() {
  return {
    formato: 'aforo-gimnasio',
    version: 1,
    exportado_en: new Date().toISOString(),
    ajustes: estado.ajustes,
    socios: estado.socios,
    asistencias: estado.asistencias,
  };
}

export async function importarRespaldo(texto) {
  const datos = JSON.parse(texto);
  if (!datos || !Array.isArray(datos.socios)) throw new Error('El archivo no tiene el formato esperado.');
  await db.borrarTodo();
  for (const socio of datos.socios) await db.guardarSocio(socio);
  for (const asistencia of datos.asistencias || []) await db.guardarAsistencia(asistencia);
  if (datos.ajustes) await db.guardarAjustes({ ...AJUSTES_DEFECTO, ...datos.ajustes });
  await cargarTodo();
  return { socios: (datos.socios || []).length, asistencias: (datos.asistencias || []).length };
}

export async function vaciarTodo() {
  await db.borrarTodo();
  estado.ultimoIngreso = null;
  await recargarSocios();
  await recargarAsistencias();
}

// ---------- Datos de ejemplo ----------

const NOMBRES_EJEMPLO = [
  ['Lucía', 'Fernández', 'mensual'],
  ['Martín', 'Gómez', 'mensual'],
  ['Sofía', 'Rodríguez', 'trimestral'],
  ['Julián', 'Pereyra', 'mensual'],
  ['Valentina', 'Sosa', 'anual'],
  ['Facundo', 'Molina', 'mensual'],
  ['Camila', 'Ríos', 'trimestral'],
  ['Nicolás', 'Aguirre', 'mensual'],
  ['Agustina', 'Benítez', 'mensual'],
  ['Emiliano', 'Castro', 'trimestral'],
  ['Micaela', 'Vera', 'mensual'],
  ['Tomás', 'Ledesma', 'anual'],
  ['Rocío', 'Medina', 'mensual'],
  ['Bruno', 'Cabrera', 'mensual'],
];

const DESFASES = [18, 4, -6, 26, 63, 2, 41, -14, 11, 25, 0, 120, 7, 33];

export async function cargarDatosEjemplo() {
  const hoyISO = hoy();
  const socios = NOMBRES_EJEMPLO.map(([nombre, apellido, plan], indice) => {
    const documento = String(28000000 + indice * 17321);
    return {
      s_id: core.generarId('s_'),
      s_nombre: nombre,
      s_apellido: apellido,
      s_documento: documento,
      s_email: `${core.normalizar(nombre)}.${core.normalizar(apellido)}@ejemplo.com`,
      s_telefono: `351 ${300 + indice} ${1000 + indice * 7}`,
      s_plan: plan,
      s_cuota_vence: core.sumarDias(hoyISO, DESFASES[indice]),
      s_estado: indice === 13 ? 'inactivo' : 'activo',
      s_notas: '',
      s_descriptores: [],
      s_avatar: null,
      s_creado_en: new Date(Date.now() - (200 - indice * 9) * 86400000).toISOString(),
      s_actualizado_en: new Date().toISOString(),
    };
  });

  for (const socio of socios) await db.guardarSocio(socio);

  // Asistencias de las últimas 4 semanas, sin domingos y con más gente al atardecer.
  const asistencias = [];
  const activos = socios.filter((s) => s.s_estado === 'activo');
  for (let diasAtras = 27; diasAtras >= 0; diasAtras--) {
    const dia = core.sumarDias(hoyISO, -diasAtras);
    const fecha = new Date(`${dia}T12:00:00`);
    if (fecha.getDay() === 0) continue;
    for (const socio of activos) {
      const probabilidad = fecha.getDay() === 6 ? 0.3 : 0.45;
      if (Math.random() > probabilidad) continue;
      const hora = 7 + Math.floor(Math.random() * 14);
      const minuto = Math.floor(Math.random() * 60);
      const cuando = new Date(`${dia}T${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}:00`);
      if (cuando.getTime() > Date.now()) continue;
      asistencias.push({
        a_id: core.generarId('a_'),
        a_socio_id: socio.s_id,
        a_socio_nombre: `${socio.s_nombre} ${socio.s_apellido}`,
        a_fecha_hora: cuando.toISOString(),
        a_metodo: Math.random() > 0.25 ? 'facial' : 'manual',
        a_distancia: null,
        a_cuota_clave: core.estadoCuota(socio.s_cuota_vence, dia, estado.ajustes.diasAviso).clave,
      });
    }
  }

  // Algunos ingresos de hoy para que el panel no arranque vacío.
  const ahora = Date.now();
  activos.slice(0, 4).forEach((socio, indice) => {
    asistencias.push({
      a_id: core.generarId('a_'),
      a_socio_id: socio.s_id,
      a_socio_nombre: `${socio.s_nombre} ${socio.s_apellido}`,
      a_fecha_hora: new Date(ahora - (150 - indice * 35) * 60000).toISOString(),
      a_metodo: 'facial',
      a_distancia: Number((0.28 + Math.random() * 0.16).toFixed(2)),
      a_cuota_clave: 'al_dia',
    });
  });

  for (const asistencia of asistencias) await db.guardarAsistencia(asistencia);
  await recargarSocios();
  await recargarAsistencias();
  return { socios: socios.length, asistencias: asistencias.length };
}
