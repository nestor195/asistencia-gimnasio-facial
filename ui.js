// Helpers de interfaz: iconos, avatares, modales, toasts y el gráfico de barras.

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const TRAZOS = {
  panel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  camara: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.2a2 2 0 0 0 1.7-.95l.5-.8A2 2 0 0 1 10.6 3h2.8a2 2 0 0 1 1.7.95l.5.8A2 2 0 0 0 17.3 6h1.2A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/>',
  usuarios: '<path d="M16 20v-1.6a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20"/><circle cx="9" cy="7" r="3.4"/><path d="M22 20v-1.6a4 4 0 0 0-3-3.87"/><path d="M16 3.6a4 4 0 0 1 0 7.75"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 1.9"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  editar: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M13.5 6.5 17.5 10.5"/>',
  borrar: '<path d="M4 7h16M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M6.5 7l.8 12A2 2 0 0 0 9.3 21h5.4a2 2 0 0 0 2-1.9l.8-12"/>',
  rostro: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10.5v.01M15 10.5v.01M9.5 15a3.5 3.5 0 0 0 5 0"/>',
  renovar: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
  descargar: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 19h16"/>',
  subir: '<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/><path d="M4 19h16"/>',
  alerta: '<path d="M12 4 2.8 19.2A1 1 0 0 0 3.7 20h16.6a1 1 0 0 0 .9-1.5z"/><path d="M12 9v4.5M12 17v.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.01"/>',
  historial: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5V10H9"/><path d="M12 8v4.2l3 1.8"/>',
  grafico: '<path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/>',
  tarjeta: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/>',
  mano: '<path d="M8 13V6.5a1.8 1.8 0 0 1 3.6 0V12M11.6 11V5.2a1.8 1.8 0 0 1 3.6 0V12M15.2 11.4V7.4a1.8 1.8 0 0 1 3.6 0V15a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.9-2.6L4.6 14a1.7 1.7 0 0 1 2.7-2z"/>',
};

export function icono(nombre, clase = '') {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"${clase ? ` class="${clase}"` : ''} aria-hidden="true">${TRAZOS[nombre] || ''}</svg>`;
}

const COLORES_AVATAR = ['#0f766e', '#1d4ed8', '#7c3aed', '#b45309', '#9d174d', '#047857', '#b91c1c', '#0369a1'];

export function colorAvatar(texto) {
  let suma = 0;
  for (let i = 0; i < String(texto).length; i++) suma = (suma + String(texto).charCodeAt(i)) % 997;
  return COLORES_AVATAR[suma % COLORES_AVATAR.length];
}

export function avatarHTML(socio, clase = '') {
  const clases = `avatar${clase ? ` ${clase}` : ''}`;
  if (socio.s_avatar) {
    return `<span class="${clases}"><img src="${esc(socio.s_avatar)}" alt=""></span>`;
  }
  const iniciales = `${(socio.s_nombre || '').charAt(0)}${(socio.s_apellido || '').charAt(0)}`.toUpperCase() || '?';
  return `<span class="${clases}" style="background:${colorAvatar(`${socio.s_nombre}${socio.s_apellido}`)}">${esc(iniciales)}</span>`;
}

export function badgeCuota(cuota) {
  return `<span class="badge ${cuota.tono}">${esc(cuota.etiqueta)}</span>`;
}

// ---------- Toasts ----------

export function toast(mensaje, tipo = '') {
  const contenedor = document.getElementById('toasts');
  if (!contenedor) return;
  const nodo = document.createElement('div');
  nodo.className = `toast ${tipo}`;
  nodo.innerHTML = `${icono(tipo === 'error' ? 'alerta' : 'check')}<span>${esc(mensaje)}</span>`;
  contenedor.appendChild(nodo);
  setTimeout(() => nodo.remove(), 3600);
}

// ---------- Modales ----------

let modalAbierto = null;

export function abrirModal({ titulo, cuerpo = '', pie = '', ancho = false, alCerrar = null }) {
  cerrarModal();
  const capa = document.createElement('div');
  capa.className = 'capa-modal';
  capa.innerHTML = `
    <div class="modal${ancho ? ' ancho' : ''}" role="dialog" aria-modal="true">
      <div class="modal-cabecera">
        <h2>${esc(titulo)}</h2>
        <button class="btn fantasma chico" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button>
      </div>
      <div class="modal-cuerpo">${cuerpo}</div>
      ${pie ? `<div class="modal-pie">${pie}</div>` : ''}
    </div>`;
  document.getElementById('modales').appendChild(capa);

  const cerrar = () => {
    if (modalAbierto !== capa) return;
    capa.remove();
    modalAbierto = null;
    document.removeEventListener('keydown', alEscape);
    if (alCerrar) alCerrar();
  };
  const alEscape = (evento) => {
    if (evento.key === 'Escape') cerrar();
  };
  capa.addEventListener('click', (evento) => {
    if (evento.target === capa || evento.target.closest('[data-cerrar]')) cerrar();
  });
  document.addEventListener('keydown', alEscape);
  modalAbierto = capa;
  return { raiz: capa, cerrar, $: (selector) => capa.querySelector(selector) };
}

export function cerrarModal() {
  if (modalAbierto) {
    modalAbierto.remove();
    modalAbierto = null;
  }
}

export function confirmar(mensaje, { titulo = 'Confirmar', textoBoton = 'Confirmar', peligro = true } = {}) {
  return new Promise((resolver) => {
    const modal = abrirModal({
      titulo,
      cuerpo: `<p style="margin:0;color:var(--texto-2)">${esc(mensaje)}</p>`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn ${peligro ? 'peligro' : 'primario'}" data-si>${esc(textoBoton)}</button>`,
      alCerrar: () => resolver(false),
    });
    modal.$('[data-si]').addEventListener('click', () => {
      resolver(true);
      modal.cerrar();
    });
  });
}

// ---------- Gráfico ----------

export function dibujarGrafico(lienzo, serie) {
  if (!lienzo) return;
  const dpr = window.devicePixelRatio || 1;
  const ancho = lienzo.clientWidth || 560;
  const alto = lienzo.clientHeight || 190;
  lienzo.width = Math.round(ancho * dpr);
  lienzo.height = Math.round(alto * dpr);
  const ctx = lienzo.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, ancho, alto);

  const estilos = getComputedStyle(document.documentElement);
  const color = (nombre) => estilos.getPropertyValue(nombre).trim();
  const maximo = Math.max(1, ...serie.map((d) => d.cantidad));
  const margenArriba = 16;
  const margenAbajo = 22;
  const altoUtil = alto - margenArriba - margenAbajo;
  const paso = ancho / serie.length;
  const anchoBarra = Math.min(30, paso * 0.58);

  ctx.strokeStyle = color('--borde');
  ctx.lineWidth = 1;
  for (let i = 0; i <= 2; i++) {
    const y = margenArriba + (altoUtil / 2) * i;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(ancho, y + 0.5);
    ctx.stroke();
  }

  const etiquetaCada = Math.ceil(serie.length / 7);
  serie.forEach((dia, indice) => {
    const altura = Math.round((dia.cantidad / maximo) * altoUtil);
    const x = indice * paso + (paso - anchoBarra) / 2;
    const y = margenArriba + altoUtil - altura;
    ctx.fillStyle = dia.cantidad ? color('--acento') : color('--borde-fuerte');
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, anchoBarra, Math.max(altura, 3), [5, 5, 0, 0]);
    } else {
      ctx.rect(x, y, anchoBarra, Math.max(altura, 3));
    }
    ctx.fill();

    if (dia.cantidad && serie.length <= 20) {
      ctx.fillStyle = color('--texto-2');
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(dia.cantidad), x + anchoBarra / 2, y - 5);
    }

    const [, mes, diaMes] = dia.fecha.split('-');
    if ((serie.length - 1 - indice) % etiquetaCada === 0) {
      ctx.fillStyle = color('--texto-3');
      ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${diaMes}/${mes}`, x + anchoBarra / 2, alto - 6);
    }
  });
}

// ---------- Sonido ----------

let contextoAudio = null;

export function sonarConfirmacion() {
  try {
    contextoAudio = contextoAudio || new (window.AudioContext || window.webkitAudioContext)();
    const ahora = contextoAudio.currentTime;
    [880, 1320].forEach((frecuencia, indice) => {
      const oscilador = contextoAudio.createOscillator();
      const ganancia = contextoAudio.createGain();
      oscilador.type = 'sine';
      oscilador.frequency.value = frecuencia;
      ganancia.gain.setValueAtTime(0.0001, ahora + indice * 0.11);
      ganancia.gain.exponentialRampToValueAtTime(0.12, ahora + indice * 0.11 + 0.02);
      ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + indice * 0.11 + 0.16);
      oscilador.connect(ganancia).connect(contextoAudio.destination);
      oscilador.start(ahora + indice * 0.11);
      oscilador.stop(ahora + indice * 0.11 + 0.18);
    });
  } catch {
    /* sin audio, no pasa nada */
  }
}
