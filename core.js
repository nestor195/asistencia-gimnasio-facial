// Lógica de dominio pura (sin DOM, sin IndexedDB): se puede probar con Node.
// Todo lo que decide cuotas, coincidencias y fechas vive acá.

export const PLANES = [
  { id: 'mensual', nombre: 'Mensual', dias: 30 },
  { id: 'trimestral', nombre: 'Trimestral', dias: 90 },
  { id: 'anual', nombre: 'Anual', dias: 365 },
];

export function planPorId(id) {
  return PLANES.find((p) => p.id === id) || PLANES[0];
}

export function generarId(prefijo = '') {
  const aleatorio =
    globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefijo + aleatorio;
}

// ---------- Fechas ----------

export function fechaLocalISO(fecha = new Date()) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fechaLocalDeISO(iso) {
  return fechaLocalISO(new Date(iso));
}

export function sumarDias(fechaISO, dias) {
  const base = new Date(`${fechaISO}T12:00:00`);
  base.setDate(base.getDate() + dias);
  return fechaLocalISO(base);
}

export function diasHasta(vencimientoISO, hoyISO = fechaLocalISO()) {
  const a = new Date(`${vencimientoISO}T12:00:00`).getTime();
  const b = new Date(`${hoyISO}T12:00:00`).getTime();
  return Math.round((a - b) / 86400000);
}

// ---------- Cuota ----------

// devuelve { clave, dias, etiqueta, tono }
export function estadoCuota(vencimientoISO, hoyISO = fechaLocalISO(), diasAviso = 7) {
  if (!vencimientoISO) {
    return { clave: 'sin_dato', dias: null, etiqueta: 'Sin vencimiento', tono: 'neutro' };
  }
  const dias = diasHasta(vencimientoISO, hoyISO);
  if (dias < 0) {
    const abs = Math.abs(dias);
    return {
      clave: 'vencida',
      dias,
      etiqueta: abs === 1 ? 'Vencida hace 1 día' : `Vencida hace ${abs} días`,
      tono: 'peligro',
    };
  }
  if (dias === 0) return { clave: 'vence_hoy', dias, etiqueta: 'Vence hoy', tono: 'aviso' };
  if (dias <= diasAviso) {
    return { clave: 'por_vencer', dias, etiqueta: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`, tono: 'aviso' };
  }
  return { clave: 'al_dia', dias, etiqueta: 'Al día', tono: 'ok' };
}

// Renueva desde el vencimiento si todavía no venció (no pierde días pagados).
export function renovarCuota(vencimientoISO, diasPlan, hoyISO = fechaLocalISO()) {
  const base = vencimientoISO && diasHasta(vencimientoISO, hoyISO) > 0 ? vencimientoISO : hoyISO;
  return sumarDias(base, diasPlan);
}

// ---------- Reconocimiento facial ----------

export function distanciaEuclidiana(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let suma = 0;
  for (let i = 0; i < a.length; i++) {
    const dif = a[i] - b[i];
    suma += dif * dif;
  }
  return Math.sqrt(suma);
}

// La distancia euclidiana va de 0 (idéntico) a ~1,2 (otra persona).
export function similitudDesdeDistancia(distancia) {
  const valor = Math.round((1 - distancia) * 100);
  return Math.max(0, Math.min(100, valor));
}

// candidatos: [{ id, descriptores: [ [..128 floats], ... ] }]
export function buscarCoincidencia(descriptor, candidatos, umbral = 0.5) {
  let mejor = null;
  for (const candidato of candidatos) {
    const descriptores = candidato.descriptores || [];
    for (const guardado of descriptores) {
      const distancia = distanciaEuclidiana(descriptor, guardado);
      if (!mejor || distancia < mejor.distancia) {
        mejor = { id: candidato.id, distancia };
      }
    }
  }
  if (!mejor || !Number.isFinite(mejor.distancia) || mejor.distancia > umbral) return null;
  return { ...mejor, similitud: similitudDesdeDistancia(mejor.distancia) };
}

// Evita marcar dos veces el mismo ingreso por estar la persona frente a la cámara.
export function dentroDeCooldown(ultimaFechaISO, ahoraMs = Date.now(), minutos = 5) {
  if (!ultimaFechaISO) return false;
  const diferencia = ahoraMs - new Date(ultimaFechaISO).getTime();
  return diferencia >= 0 && diferencia < minutos * 60000;
}

// ---------- Agregados ----------

export function resumenPorDia(asistencias, dias = 14, hoyISO = fechaLocalISO()) {
  const conteo = new Map();
  for (const asistencia of asistencias) {
    const dia = fechaLocalDeISO(asistencia.a_fecha_hora);
    conteo.set(dia, (conteo.get(dia) || 0) + 1);
  }
  const salida = [];
  for (let i = dias - 1; i >= 0; i--) {
    const dia = sumarDias(hoyISO, -i);
    salida.push({ fecha: dia, cantidad: conteo.get(dia) || 0 });
  }
  return salida;
}

export function contarHoy(asistencias, hoyISO = fechaLocalISO()) {
  return asistencias.filter((a) => fechaLocalDeISO(a.a_fecha_hora) === hoyISO).length;
}

// ---------- Texto ----------

export function normalizar(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function coincideBusqueda(socio, termino) {
  const buscado = normalizar(termino);
  if (!buscado) return true;
  const campos = [socio.s_nombre, socio.s_apellido, socio.s_documento, socio.s_email, socio.s_telefono];
  return campos.some((campo) => normalizar(campo || '').includes(buscado));
}

export function nombreCompleto(socio) {
  return `${socio.s_nombre || ''} ${socio.s_apellido || ''}`.trim();
}

export function iniciales(socio) {
  const nombre = (socio.s_nombre || '').trim();
  const apellido = (socio.s_apellido || '').trim();
  const letras = `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
  return letras || '?';
}

export function formatearFecha(fechaISO) {
  if (!fechaISO) return '—';
  const [y, m, d] = fechaISO.split('-');
  return `${d}/${m}/${y}`;
}

export function formatearFechaHora(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatearHora(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}

export function haceCuanto(iso, ahoraMs = Date.now()) {
  const minutos = Math.round((ahoraMs - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'recién';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}
