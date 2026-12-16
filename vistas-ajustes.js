// Vista Ajustes: reconocimiento, cámara, datos y respaldo.

import * as face from './face.js';
import {
  estado,
  guardarAjustes,
  exportarRespaldo,
  importarRespaldo,
  cargarDatosEjemplo,
  vaciarTodo,
} from './datos.js';
import { esc, icono, toast, confirmar } from './ui.js';

export function renderAjustes(contenedor, refrescar) {
  const ajustes = estado.ajustes;
  const conRostro = estado.socios.filter((s) => (s.s_descriptores || []).length).length;

  contenedor.innerHTML = `
    <div class="grilla-2">
      <div class="pila">
        <section class="card">
          <div class="card-cabecera"><h2>Reconocimiento facial</h2><span class="chip">face-api.js · TinyFaceDetector</span></div>
          <div class="card-cuerpo">
            <div class="campo">
              <label for="ajUmbral">Umbral de coincidencia: <strong id="valorUmbral">${ajustes.umbral.toFixed(2)}</strong></label>
              <input id="ajUmbral" type="range" min="0.35" max="0.65" step="0.01" value="${ajustes.umbral}">
              <p class="ayuda" style="margin:6px 0 0">Distancia euclidiana máxima entre rostros. Más bajo = más estricto (menos falsos positivos, más rechazos). 0,50 es el valor recomendado.</p>
            </div>
            <div class="fila-campos">
              <div class="campo">
                <label for="ajCooldown">Anti-duplicado (minutos)</label>
                <input id="ajCooldown" type="number" min="1" max="120" value="${ajustes.cooldownMin}">
                <p class="ayuda" style="margin:6px 0 0">Si la misma persona sigue frente a la cámara, no se vuelve a marcar el ingreso.</p>
              </div>
              <div class="campo">
                <label for="ajAviso">Aviso de cuota (días)</label>
                <input id="ajAviso" type="number" min="1" max="60" value="${ajustes.diasAviso}">
                <p class="ayuda" style="margin:6px 0 0">Cuántos días antes se muestra "por vencer".</p>
              </div>
            </div>
            <label class="chip" style="cursor:pointer;gap:8px">
              <input id="ajSonido" type="checkbox" ${ajustes.sonido ? 'checked' : ''} style="width:auto;margin:0">
              Sonido al confirmar un ingreso
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card-cabecera"><h2>Cámara</h2><button class="btn chico" id="btnRefrescarCamaras">${icono('renovar')} Actualizar</button></div>
          <div class="card-cuerpo">
            <div class="campo">
              <label for="ajCamara">Dispositivo preferido</label>
              <select id="ajCamara"><option value="">Cámara por defecto del sistema</option></select>
              <p class="ayuda" style="margin:6px 0 0">Los nombres aparecen después de dar permiso de cámara al menos una vez.</p>
            </div>
          </div>
        </section>
      </div>

      <div class="pila">
        <section class="card">
          <div class="card-cabecera"><h2>Datos</h2></div>
          <div class="card-cuerpo" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;gap:18px">
              <div><div class="kpi-etiqueta">Socios</div><div style="font-size:20px;font-weight:650">${estado.socios.length}</div></div>
              <div><div class="kpi-etiqueta">Con rostro</div><div style="font-size:20px;font-weight:650">${conRostro}</div></div>
              <div><div class="kpi-etiqueta">Asistencias</div><div style="font-size:20px;font-weight:650">${estado.asistencias.length}</div></div>
            </div>
            <button class="btn" id="btnExportar">${icono('descargar')} Descargar respaldo JSON</button>
            <button class="btn" id="btnImportar">${icono('subir')} Restaurar desde un respaldo</button>
            <input type="file" id="archivoImportar" accept="application/json" hidden>
            <button class="btn" id="btnEjemplo">${icono('usuarios')} Cargar datos de ejemplo</button>
            <button class="btn peligro" id="btnVaciar">${icono('borrar')} Borrar todos los datos</button>
          </div>
        </section>

        <section class="card">
          <div class="card-cabecera"><h2>Privacidad</h2></div>
          <div class="card-cuerpo" style="font-size:13px;color:var(--texto-2);display:flex;flex-direction:column;gap:8px">
            <p style="margin:0">Todo corre en este navegador: los modelos de reconocimiento se cargan desde el propio sitio y las fotos, los rostros y el historial se guardan en IndexedDB.</p>
            <p style="margin:0">No hay servidor, ni subida de imágenes, ni servicios de terceros. Si borrás los datos del navegador, se pierde el padrón: descargá el respaldo JSON para conservarlo.</p>
          </div>
        </section>
      </div>
    </div>`;

  const umbral = contenedor.querySelector('#ajUmbral');
  umbral.addEventListener('input', () => {
    contenedor.querySelector('#valorUmbral').textContent = Number(umbral.value).toFixed(2);
  });
  umbral.addEventListener('change', async () => {
    await guardarAjustes({ umbral: Number(umbral.value) });
    toast('Umbral actualizado');
  });

  contenedor.querySelector('#ajCooldown').addEventListener('change', async (evento) => {
    await guardarAjustes({ cooldownMin: Math.max(1, Number(evento.target.value) || 5) });
    toast('Anti-duplicado actualizado');
  });
  contenedor.querySelector('#ajAviso').addEventListener('change', async (evento) => {
    await guardarAjustes({ diasAviso: Math.max(1, Number(evento.target.value) || 7) });
    refrescar();
  });
  contenedor.querySelector('#ajSonido').addEventListener('change', async (evento) => {
    await guardarAjustes({ sonido: evento.target.checked });
  });

  const selectCamara = contenedor.querySelector('#ajCamara');
  const cargarCamaras = async () => {
    const camaras = await face.listarCamaras();
    selectCamara.innerHTML =
      `<option value="">Cámara por defecto del sistema</option>` +
      camaras.map((c) => `<option value="${esc(c.id)}"${estado.ajustes.camaraId === c.id ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('');
  };
  cargarCamaras();
  contenedor.querySelector('#btnRefrescarCamaras').addEventListener('click', async () => {
    await cargarCamaras();
    toast('Lista de cámaras actualizada');
  });
  selectCamara.addEventListener('change', async () => {
    await guardarAjustes({ camaraId: selectCamara.value });
    toast('Cámara guardada');
  });

  contenedor.querySelector('#btnExportar').addEventListener('click', () => {
    const datos = exportarRespaldo();
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `aforo-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
    toast('Respaldo descargado');
  });

  const archivo = contenedor.querySelector('#archivoImportar');
  contenedor.querySelector('#btnImportar').addEventListener('click', () => archivo.click());
  archivo.addEventListener('change', async () => {
    const seleccionado = archivo.files && archivo.files[0];
    if (!seleccionado) return;
    try {
      const resultado = await importarRespaldo(await seleccionado.text());
      toast(`Restaurado: ${resultado.socios} socios y ${resultado.asistencias} asistencias`);
      refrescar();
    } catch (error) {
      toast(`No se pudo importar: ${error.message}`, 'error');
    }
  });

  contenedor.querySelector('#btnEjemplo').addEventListener('click', async () => {
    if (estado.socios.length) {
      const ok = await confirmar('Los datos actuales se van a reemplazar por el padrón de ejemplo.', { textoBoton: 'Cargar ejemplo' });
      if (!ok) return;
      await vaciarTodo();
    }
    const resultado = await cargarDatosEjemplo();
    toast(`Ejemplo cargado: ${resultado.socios} socios y ${resultado.asistencias} asistencias`);
    refrescar();
  });

  contenedor.querySelector('#btnVaciar').addEventListener('click', async () => {
    const ok = await confirmar('Se borran todos los socios, rostros y asistencias de este navegador.', { textoBoton: 'Borrar todo' });
    if (!ok) return;
    await vaciarTodo();
    toast('Datos borrados');
    refrescar();
  });
}
