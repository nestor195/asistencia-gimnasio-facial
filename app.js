// Arranque, navegación y vista de Ingreso (cámara + reconocimiento en vivo).

import * as core from './core.js';
import * as face from './face.js';
import {
  estado,
  cargarTodo,
  cargarDatosEjemplo,
  cuotaDe,
  candidatosFaciales,
  socioPorId,
  ultimoPorSocio,
  registrarIngreso,
  asistenciasDeHoy,
  recargarAsistencias,
} from './datos.js';
import { esc, icono, avatarHTML, badgeCuota, toast, sonarConfirmacion, abrirModal } from './ui.js';
import { renderPanel, renderAsistencias } from './vistas-panel.js';
import { renderSocios, abrirFormularioSocio, abrirCapturaRostro, abrirIngresoManual } from './vistas-socios.js';
import { renderAjustes } from './vistas-ajustes.js';

const VISTAS = {
  panel: { titulo: 'Panel', bajada: 'Resumen del gimnasio', icono: 'panel', render: (c) => renderPanel(c, renderVista) },
  ingreso: { titulo: 'Ingreso', bajada: 'Marcado de asistencia por reconocimiento facial', icono: 'camara', render: (c) => renderIngreso(c) },
  socios: { titulo: 'Socios', bajada: 'Padrón, cuotas y rostros registrados', icono: 'usuarios', render: (c) => renderSocios(c, renderVista) },
  asistencias: { titulo: 'Asistencias', bajada: 'Historial de ingresos', icono: 'reloj', render: (c) => renderAsistencias(c) },
  ajustes: { titulo: 'Ajustes', bajada: 'Reconocimiento, cámara y datos', icono: 'ajustes', render: (c) => renderAjustes(c, renderVista) },
};

const camara = {
  stream: null,
  activa: false,
  video: null,
  lienzo: null,
  detectando: false,
  ultimo: 0,
  resultado: null,
  firma: '',
  color: '#2dd4bf',
  bloqueoHasta: 0,
  registrando: false,
  desconocido: null,
};

// ---------- Navegación ----------

function construirNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = Object.entries(VISTAS)
    .map(
      ([clave, vista]) =>
        `<a class="nav-enlace" data-vista="${clave}" href="#/${clave}">${icono(vista.icono)}<span>${esc(vista.titulo)}</span></a>`
    )
    .join('');
}

function aplicarHash() {
  const nombre = (location.hash.replace(/^#\/?/, '') || 'panel').split('?')[0];
  estado.vista = VISTAS[nombre] ? nombre : 'panel';
  renderVista();
}

function renderVista() {
  const vista = VISTAS[estado.vista];
  detenerCamara();

  document.querySelectorAll('.nav-enlace').forEach((enlace) => {
    enlace.classList.toggle('activo', enlace.dataset.vista === estado.vista);
  });
  document.getElementById('tituloVista').textContent = vista.titulo;
  document.getElementById('bajadaVista').textContent = vista.bajada;

  const acciones = document.getElementById('accionesVista');
  acciones.innerHTML = '';
  if (estado.vista === 'socios') {
    const boton = document.createElement('button');
    boton.className = 'btn primario';
    boton.innerHTML = `${icono('mas')} Nuevo socio`;
    boton.addEventListener('click', () => abrirFormularioSocio({ refrescar: renderVista }));
    acciones.appendChild(boton);
  }
  if (estado.vista === 'ingreso' || estado.vista === 'panel') {
    const boton = document.createElement('button');
    boton.className = 'btn';
    boton.innerHTML = `${icono('mano')} Ingreso manual`;
    boton.addEventListener('click', () => abrirIngresoManual(renderVista));
    acciones.appendChild(boton);
  }

  vista.render(document.getElementById('vista'));
}

// ---------- Vista Ingreso ----------

function renderIngreso(contenedor) {
  const hoyAsistencias = asistenciasDeHoy().sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora));

  contenedor.innerHTML = `
    <div class="ingreso-grilla">
      <section class="card">
        <div class="marco-camara">
          <video id="videoIngreso" autoplay playsinline muted></video>
          <canvas id="lienzoOverlay"></canvas>
          <div class="estado-camara" id="estadoCamara">Iniciando cámara…</div>
        </div>
        <div class="barra-camara">
          <select id="selectCamara" aria-label="Cámara"><option value="">Cámara por defecto</option></select>
          <button class="btn chico" data-accion="reiniciar">${icono('renovar')} Reiniciar</button>
          <span class="chip" style="margin-left:auto" id="chipModelos">${icono('rostro')} ${estado.modelosOk ? 'Modelos listos' : 'Cargando modelos…'}</span>
        </div>
      </section>

      <aside class="pila">
        <div class="card panel-ingreso" id="panelIngreso"><div class="card-cuerpo" id="panelIngresoCuerpo"></div></div>
        <section class="card">
          <div class="card-cabecera">
            <h2>Ingresos de hoy <span id="contadorHoy" style="color:var(--texto-3);font-weight:500">${hoyAsistencias.length}</span></h2>
          </div>
          <ul class="lista-ingresos" id="listaHoy"></ul>
        </section>
      </aside>
    </div>`;

  contenedor.onclick = (evento) => {
    const boton = evento.target.closest('[data-accion]');
    if (!boton) return;
    const accion = boton.dataset.accion;
    if (accion === 'reiniciar') {
      detenerCamara();
      iniciarCamara(contenedor);
    }
    if (accion === 'manual') abrirIngresoManual(renderVista);
    if (accion === 'alta' && camara.desconocido) {
      const capturado = camara.desconocido;
      camara.desconocido = null;
      abrirFormularioSocio({ descriptor: capturado.descriptor, refrescar: renderVista });
    }
    if (accion === 'socios') {
      location.hash = '#/socios';
    }
    if (accion === 'ejemplo') {
      boton.disabled = true;
      cargarDatosEjemplo().then((resultado) => {
        toast(`Ejemplo cargado: ${resultado.socios} socios y ${resultado.asistencias} asistencias`);
        renderVista();
      });
    }
  };

  actualizarListaHoy(contenedor);
  pintarPanel(contenedor, estado.socios.length ? 'esperando' : 'vacio');
  iniciarCamara(contenedor);
  prepararSelectCamara(contenedor);
}

async function prepararSelectCamara(contenedor) {
  const select = contenedor.querySelector('#selectCamara');
  if (!select) return;
  const camaras = await face.listarCamaras();
  if (!camaras.length) return;
  select.innerHTML =
    `<option value="">Cámara por defecto</option>` +
    camaras
      .map((c) => `<option value="${esc(c.id)}"${estado.ajustes.camaraId === c.id ? ' selected' : ''}>${esc(c.nombre)}</option>`)
      .join('');
}

async function iniciarCamara(contenedor) {
  const video = contenedor.querySelector('#videoIngreso');
  const lienzo = contenedor.querySelector('#lienzoOverlay');
  const etiqueta = contenedor.querySelector('#estadoCamara');
  if (!video) return;
  camara.video = video;
  camara.lienzo = lienzo;
  try {
    camara.stream = await face.iniciarCamara({ video, deviceId: estado.ajustes.camaraId || undefined });
    camara.activa = true;
    if (etiqueta) etiqueta.innerHTML = '<span class="punto-vivo"></span> Cámara activa';
    cicloDeteccion(contenedor);
  } catch (error) {
    camara.activa = false;
    if (etiqueta) etiqueta.textContent = 'Cámara no disponible';
    pintarPanel(contenedor, 'sin_camara', { mensaje: error.message });
  }
}

function detenerCamara() {
  camara.activa = false;
  if (camara.stream) {
    face.detenerCamara(camara.stream);
    camara.stream = null;
  }
  camara.video = null;
  camara.lienzo = null;
  camara.resultado = null;
  camara.firma = '';
  camara.desconocido = null;
}

async function cicloDeteccion(contenedor) {
  if (!camara.activa) return;
  const ahora = performance.now();
  if (estado.modelosOk && !camara.detectando && ahora - camara.ultimo > 550 && camara.video) {
    camara.ultimo = ahora;
    camara.detectando = true;
    try {
      const resultado = await face.detectarRostro(camara.video);
      camara.resultado = resultado;
      procesarDeteccion(contenedor, resultado);
    } catch (error) {
      console.warn('Fallo la detección', error);
    }
    camara.detectando = false;
  }
  dibujarOverlay();
  if (camara.activa) requestAnimationFrame(() => cicloDeteccion(contenedor));
}

function procesarDeteccion(contenedor, resultado) {
  if (Date.now() < camara.bloqueoHasta) return;
  if (!resultado) {
    camara.desconocido = null;
    camara.color = '#2dd4bf';
    pintarPanel(contenedor, estado.socios.length ? 'esperando' : 'vacio');
    return;
  }
  const coincidencia = core.buscarCoincidencia(resultado.descriptor, candidatosFaciales(), estado.ajustes.umbral);
  if (!coincidencia) {
    camara.desconocido = resultado;
    camara.color = '#fbbf24';
    pintarPanel(contenedor, 'desconocido');
    return;
  }
  const socio = socioPorId(coincidencia.id);
  if (!socio) return;
  camara.desconocido = null;
  camara.color = '#2dd4bf';

  if (socio.s_estado === 'inactivo') {
    pintarPanel(contenedor, 'inactivo', { socio, similitud: coincidencia.similitud });
    return;
  }
  const ultima = ultimoPorSocio.get(socio.s_id);
  if (core.dentroDeCooldown(ultima, Date.now(), estado.ajustes.cooldownMin)) {
    pintarPanel(contenedor, 'repetido', { socio, ultima, similitud: coincidencia.similitud });
    return;
  }
  registrarYMostrar(contenedor, socio, coincidencia);
}

async function registrarYMostrar(contenedor, socio, coincidencia) {
  if (camara.registrando) return;
  camara.registrando = true;
  try {
    await registrarIngreso(socio, { metodo: 'facial', distancia: coincidencia.distancia });
    camara.bloqueoHasta = Date.now() + 6000;
    camara.color = '#34d399';
    pintarPanel(contenedor, 'ingreso', {
      socio,
      asistencia: estado.ultimoIngreso.asistencia,
      cuota: estado.ultimoIngreso.cuota,
      similitud: coincidencia.similitud,
    });
    actualizarListaHoy(contenedor);
    if (estado.ajustes.sonido) sonarConfirmacion();
    const panel = contenedor.querySelector('#panelIngreso');
    if (panel) {
      panel.classList.add('destello');
      setTimeout(() => panel.classList.remove('destello'), 900);
    }
  } catch (error) {
    toast(`No se pudo registrar: ${error.message}`, 'error');
  } finally {
    camara.registrando = false;
  }
}

function pintarPanel(contenedor, tipo, datos = {}) {
  const cuerpo = contenedor.querySelector('#panelIngresoCuerpo');
  if (!cuerpo) return;
  const firma = `${tipo}:${datos.socio ? datos.socio.s_id : ''}:${datos.ultima || ''}`;
  if (firma === camara.firma) return;
  camara.firma = firma;

  let html = '';
  if (tipo === 'esperando') {
    html = `<div class="estado-espera">${icono('rostro')}<strong>Esperando un rostro</strong>Acercate a la cámara para marcar el ingreso.</div>`;
  } else if (tipo === 'vacio') {
    html = `<div class="estado-espera">${icono('usuarios')}<strong>Todavía no hay socios</strong>Cargá el padrón de ejemplo o dá de alta el primero.
      <div style="margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn primario" data-accion="ejemplo">${icono('mas')} Cargar datos de ejemplo</button>
        <button class="btn" data-accion="socios">Ir a Socios</button>
      </div></div>`;
  } else if (tipo === 'sin_camara') {
    html = `<div class="alerta peligro" style="margin-top:0">${icono('alerta')}<div><strong>No se pudo abrir la cámara</strong><br>${esc(datos.mensaje || '')}<br>Podés marcar el ingreso a mano.</div></div>
      <div style="margin-top:12px"><button class="btn primario" data-accion="manual">${icono('mano')} Ingreso manual</button></div>`;
  } else if (tipo === 'desconocido') {
    html = `<div class="alerta aviso" style="margin-top:0">${icono('alerta')}<div><strong>Rostro no reconocido</strong><br>No coincide con ningún socio registrado (o está por encima del umbral de ${estado.ajustes.umbral.toFixed(2)}).</div></div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn primario" data-accion="alta">${icono('mas')} Dar de alta con este rostro</button>
        <button class="btn" data-accion="manual">${icono('mano')} Ingreso manual</button>
      </div>`;
  } else if (tipo === 'inactivo') {
    html = `<div class="ingreso-ok">${avatarHTML(datos.socio, 'mediano')}
        <div><h3>${esc(core.nombreCompleto(datos.socio))}</h3><div class="meta">Socio inactivo · similitud ${datos.similitud}%</div></div></div>
      <div class="alerta peligro">${icono('alerta')}<div>El socio está marcado como inactivo: el ingreso no se registra.</div></div>`;
  } else if (tipo === 'repetido') {
    html = `<div class="ingreso-ok">${avatarHTML(datos.socio, 'mediano')}
        <div><h3>${esc(core.nombreCompleto(datos.socio))}</h3>
        <div class="meta">Ya registrado hoy a las ${esc(core.formatearHora(datos.ultima))} · similitud ${datos.similitud}%</div></div></div>
      <div class="alerta info">${icono('info')}<div>No se duplica el ingreso (anti-duplicado de ${estado.ajustes.cooldownMin} minutos).</div></div>`;
  } else if (tipo === 'ingreso') {
    const cuota = datos.cuota;
    html = `<div class="ingreso-ok">${avatarHTML(datos.socio, 'mediano')}
        <div style="flex:1">
          <h3>${esc(core.nombreCompleto(datos.socio))}</h3>
          <div class="meta">Ingreso registrado ${esc(core.formatearHora(datos.asistencia.a_fecha_hora))} · similitud ${datos.similitud}%</div>
        </div>
        <span class="badge ok sin-punto">${icono('check')}</span>
      </div>
      <div class="ingreso-datos">
        <div><span>Cuota</span><strong>${badgeCuota(cuota)}</strong></div>
        <div><span>Vence</span><strong>${esc(core.formatearFecha(datos.socio.s_cuota_vence))}</strong></div>
      </div>
      ${cuota.clave === 'vencida' ? `<div class="alerta aviso">${icono('alerta')}<div>Ingresó con la cuota vencida. Conviene avisarle en recepción.</div></div>` : ''}`;
  }
  cuerpo.innerHTML = html;
}

function actualizarListaHoy(contenedor) {
  const lista = contenedor.querySelector('#listaHoy');
  const contador = contenedor.querySelector('#contadorHoy');
  if (!lista) return;
  const asistencias = asistenciasDeHoy().sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora));
  if (contador) contador.textContent = asistencias.length;
  lista.innerHTML = asistencias.length
    ? asistencias
        .slice(0, 8)
        .map((a) => {
          const socio = socioPorId(a.a_socio_id);
          return `<li>${socio ? avatarHTML(socio) : ''}
            <div style="min-width:0"><div style="font-weight:600;font-size:13px">${esc(a.a_socio_nombre)}</div>
            <div style="font-size:11px;color:var(--texto-3)">${a.a_metodo === 'facial' ? 'Facial' : 'Manual'}</div></div>
            <span class="hora">${esc(core.formatearHora(a.a_fecha_hora))}</span></li>`;
        })
        .join('')
    : `<li style="color:var(--texto-3);font-size:12.5px;justify-content:center;padding:16px">Sin ingresos por ahora.</li>`;
}

function dibujarOverlay() {
  const { video, lienzo, resultado } = camara;
  if (!video || !lienzo || !lienzo.isConnected) return;
  const ancho = lienzo.clientWidth || 640;
  const alto = lienzo.clientHeight || 400;
  const dpr = window.devicePixelRatio || 1;
  if (lienzo.width !== Math.round(ancho * dpr) || lienzo.height !== Math.round(alto * dpr)) {
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
  }
  const ctx = lienzo.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, ancho, alto);
  if (!resultado) return;

  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const escala = Math.max(ancho / vw, alto / vh);
  const desplazadoX = (ancho - vw * escala) / 2;
  const desplazadoY = (alto - vh * escala) / 2;
  const { x, y, ancho: cajaAncho, alto: cajaAlto } = resultado.caja;
  const x1 = desplazadoX + x * escala;
  const y1 = desplazadoY + y * escala;
  const w = cajaAncho * escala;
  const h = cajaAlto * escala;
  const lado = Math.min(w, h) * 0.22;

  ctx.strokeStyle = camara.color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1 + lado);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 + lado, y1);
  ctx.moveTo(x1 + w - lado, y1);
  ctx.lineTo(x1 + w, y1);
  ctx.lineTo(x1 + w, y1 + lado);
  ctx.moveTo(x1 + w, y1 + h - lado);
  ctx.lineTo(x1 + w, y1 + h);
  ctx.lineTo(x1 + w - lado, y1 + h);
  ctx.moveTo(x1 + lado, y1 + h);
  ctx.lineTo(x1, y1 + h);
  ctx.lineTo(x1, y1 + h - lado);
  ctx.stroke();
}

// ---------- Arranque ----------

async function iniciar() {
  construirNav();
  try {
    await cargarTodo();
  } catch (error) {
    toast(`No se pudieron leer los datos locales: ${error.message}`, 'error');
  }
  document.getElementById('cargando').remove();
  window.addEventListener('hashchange', aplicarHash);
  if (!location.hash) location.hash = '#/panel';
  aplicarHash();

  const chip = () => document.getElementById('chipModelos');
  try {
    await face.cargarModelos();
    estado.modelosOk = true;
    if (chip()) chip().innerHTML = `${icono('rostro')} Modelos listos`;
    if (estado.vista === 'ingreso') renderVista();
  } catch (error) {
    if (chip()) chip().innerHTML = `${icono('alerta')} Modelos no disponibles`;
    toast(`No se pudieron cargar los modelos de reconocimiento: ${error.message}`, 'error');
  }
}

iniciar();
