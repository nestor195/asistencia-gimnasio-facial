// Persistencia local con IndexedDB. Nada sale del navegador.
// Convención de campos: prefijo por tabla (s_ socios, a_ asistencias).

const NOMBRE_DB = 'aforo-gimnasio';
const VERSION_DB = 1;

let promesaDB = null;

export function abrirDB() {
  if (promesaDB) return promesaDB;
  promesaDB = new Promise((resolver, rechazar) => {
    const pedido = indexedDB.open(NOMBRE_DB, VERSION_DB);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      if (!db.objectStoreNames.contains('socios')) {
        const socios = db.createObjectStore('socios', { keyPath: 's_id' });
        socios.createIndex('s_apellido', 's_apellido');
        socios.createIndex('s_estado', 's_estado');
      }
      if (!db.objectStoreNames.contains('asistencias')) {
        const asistencias = db.createObjectStore('asistencias', { keyPath: 'a_id' });
        asistencias.createIndex('a_socio_id', 'a_socio_id');
        asistencias.createIndex('a_fecha_hora', 'a_fecha_hora');
      }
      if (!db.objectStoreNames.contains('ajustes')) {
        db.createObjectStore('ajustes', { keyPath: 'k' });
      }
    };
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rechazar(pedido.error);
  });
  return promesaDB;
}

async function conAlmacen(nombre, modo, operacion) {
  const db = await abrirDB();
  return new Promise((resolver, rechazar) => {
    const transaccion = db.transaction(nombre, modo);
    const almacen = transaccion.objectStore(nombre);
    let resultado;
    try {
      resultado = operacion(almacen);
    } catch (error) {
      rechazar(error);
      return;
    }
    transaccion.oncomplete = () => resolver(resultado && resultado.__pedido ? resultado.__pedido.result : resultado);
    transaccion.onerror = () => rechazar(transaccion.error);
    transaccion.onabort = () => rechazar(transaccion.error);
  });
}

function pedido(request) {
  return { __pedido: request };
}

// ---------- Socios ----------

export async function listarSocios() {
  const socios = await conAlmacen('socios', 'readonly', (almacen) => pedido(almacen.getAll()));
  return (socios || []).sort((a, b) =>
    `${a.s_apellido} ${a.s_nombre}`.localeCompare(`${b.s_apellido} ${b.s_nombre}`, 'es')
  );
}

export function guardarSocio(socio) {
  return conAlmacen('socios', 'readwrite', (almacen) => {
    almacen.put(socio);
    return true;
  });
}

export function borrarSocio(socioId) {
  return conAlmacen('socios', 'readwrite', (almacen) => {
    almacen.delete(socioId);
    return true;
  });
}

// ---------- Asistencias ----------

export async function listarAsistencias({ desdeMs, hastaMs, socioId, limite } = {}) {
  const db = await abrirDB();
  return new Promise((resolver, rechazar) => {
    const transaccion = db.transaction('asistencias', 'readonly');
    const almacen = transaccion.objectStore('asistencias');
    const indice = socioId ? almacen.index('a_socio_id') : almacen.index('a_fecha_hora');
    const rango = socioId
      ? IDBKeyRange.only(socioId)
      : IDBKeyRange.bound(
          new Date(desdeMs ?? 0).toISOString(),
          new Date(hastaMs ?? Date.now() + 86400000).toISOString()
        );
    const filas = [];
    const cursor = indice.openCursor(rango, 'prev');
    cursor.onsuccess = () => {
      const actual = cursor.result;
      if (!actual) return;
      filas.push(actual.value);
      if (limite && filas.length >= limite) {
        resolver(filas);
        return;
      }
      actual.continue();
    };
    cursor.onerror = () => rechazar(cursor.error);
    transaccion.oncomplete = () =>
      resolver(filas.sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora)));
    transaccion.onerror = () => rechazar(transaccion.error);
  });
}

export function guardarAsistencia(asistencia) {
  return conAlmacen('asistencias', 'readwrite', (almacen) => {
    almacen.put(asistencia);
    return true;
  });
}

export function borrarAsistencia(asistenciaId) {
  return conAlmacen('asistencias', 'readwrite', (almacen) => {
    almacen.delete(asistenciaId);
    return true;
  });
}

// ---------- Ajustes ----------

export async function leerAjustes() {
  const fila = await conAlmacen('ajustes', 'readonly', (almacen) => pedido(almacen.get('config')));
  return fila ? fila.v : null;
}

export function guardarAjustes(valor) {
  return conAlmacen('ajustes', 'readwrite', (almacen) => {
    almacen.put({ k: 'config', v: valor });
    return true;
  });
}

// ---------- Mantenimiento ----------

export async function borrarTodo() {
  const db = await abrirDB();
  return new Promise((resolver, rechazar) => {
    const transaccion = db.transaction(['socios', 'asistencias'], 'readwrite');
    transaccion.objectStore('socios').clear();
    transaccion.objectStore('asistencias').clear();
    transaccion.oncomplete = () => resolver(true);
    transaccion.onerror = () => rechazar(transaccion.error);
  });
}

export async function contarAsistencias() {
  const total = await conAlmacen('asistencias', 'readonly', (almacen) => pedido(almacen.count()));
  return total || 0;
}
