// Vista Socios: listado, alta/edición, ficha con historial, captura de rostro e ingreso manual.

import * as core from './core.js';
import * as face from './face.js';
import { estado, cuotaDe, guardarSocio, eliminarSocio, registrarIngreso, socioPorId, hoy, recargarAsistencias } from './datos.js';
import { esc, icono, avatarHTML, badgeCuota, abrirModal, confirmar, toast, sonarConfirmacion } from './ui.js';

const filtro = { texto: '', estado: 'todos', cuota: 'todas' };

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

function asistenciasDelMes(socioId) {
  const ahora = new Date();
  return estado.asistencias.filter((a) => {
    if (a.a_socio_id !== socioId) return false;
    const fecha = new Date(a.a_fecha_hora);
    return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
  }).length;
}

function sociosFiltrados() {
  return estado.socios.filter((socio) => {
    if (!core.coincideBusqueda(socio, filtro.texto)) return false;
    if (filtro.estado !== 'todos' && socio.s_estado !== filtro.estado) return false;
    if (filtro.cuota !== 'todas') {
      const clave = cuotaDe(socio).clave;
      if (filtro.cuota === 'vencida' && clave !== 'vencida') return false;
      if (filtro.cuota === 'al_dia' && clave === 'vencida') return false;
    }
    return true;
  });
}

export function renderSocios(contenedor, refrescar) {
  const lista = sociosFiltrados();
  const conRostro = estado.socios.filter((s) => (s.s_descriptores || []).length).length;

  contenedor.innerHTML = `
    <section class="card">
      <div class="barra-filtros">
        <div class="buscador">
          ${icono('buscar')}
          <input type="search" id="buscarSocio" placeholder="Buscar por nombre, documento o email" value="${esc(filtro.texto)}">
        </div>
        <div class="campo"><label for="filtroEstado">Estado</label>
          <select id="filtroEstado">
            <option value="todos"${filtro.estado === 'todos' ? ' selected' : ''}>Todos</option>
            <option value="activo"${filtro.estado === 'activo' ? ' selected' : ''}>Activos</option>
            <option value="inactivo"${filtro.estado === 'inactivo' ? ' selected' : ''}>Inactivos</option>
          </select>
        </div>
        <div class="campo"><label for="filtroCuota">Cuota</label>
          <select id="filtroCuota">
            <option value="todas"${filtro.cuota === 'todas' ? ' selected' : ''}>Todas</option>
            <option value="al_dia"${filtro.cuota === 'al_dia' ? ' selected' : ''}>Al día</option>
            <option value="vencida"${filtro.cuota === 'vencida' ? ' selected' : ''}>Vencidas</option>
          </select>
        </div>
        <button class="btn primario" id="btnNuevoSocio" style="margin-left:auto">${icono('mas')} Nuevo socio</button>
      </div>
      <div class="card-cabecera">
        <h2>${lista.length} socios</h2>
        <span class="chip">${icono('rostro')} ${conRostro} con rostro registrado</span>
      </div>
      ${
        lista.length
          ? `<div class="tabla-envoltorio"><table>
              <thead><tr><th>Socio</th><th>Plan</th><th>Cuota</th><th>Rostro</th><th>Este mes</th><th></th></tr></thead>
              <tbody>${lista
                .map((socio) => {
                  const cuota = cuotaDe(socio);
                  const tieneRostro = (socio.s_descriptores || []).length > 0;
                  return `<tr>
                    <td><div class="celda-socio">${avatarHTML(socio)}
                      <div><strong>${esc(core.nombreCompleto(socio))}</strong>
                      <small>${esc(socio.s_documento ? `DNI ${socio.s_documento}` : socio.s_email || 'Sin documento')}${socio.s_estado === 'inactivo' ? ' · Inactivo' : ''}</small></div>
                    </div></td>
                    <td>${esc(core.planPorId(socio.s_plan).nombre)}</td>
                    <td><div style="display:flex;flex-direction:column;gap:3px">${badgeCuota(cuota)}
                      <small style="color:var(--texto-3);font-size:11.5px">${esc(core.formatearFecha(socio.s_cuota_vence))}</small></div></td>
                    <td>${tieneRostro ? `<span class="badge ok">Registrado</span>` : `<span class="badge neutro">Sin rostro</span>`}</td>
                    <td style="font-variant-numeric:tabular-nums">${asistenciasDelMes(socio.s_id)}</td>
                    <td><div class="acciones-fila">
                      <button class="btn fantasma chico" data-ficha="${esc(socio.s_id)}" title="Ver ficha">${icono('historial')}</button>
                      <button class="btn fantasma chico" data-rostro="${esc(socio.s_id)}" title="Registrar rostro">${icono('rostro')}</button>
                      <button class="btn fantasma chico" data-editar="${esc(socio.s_id)}" title="Editar">${icono('editar')}</button>
                      <button class="btn fantasma chico" data-eliminar="${esc(socio.s_id)}" title="Eliminar">${icono('borrar')}</button>
                    </div></td>
                  </tr>`;
                })
                .join('')}</tbody></table></div>`
          : `<div class="vacio"><strong>Sin socios que coincidan</strong>Probá con otro filtro o cargá uno nuevo.</div>`
      }
    </section>`;

  const buscar = contenedor.querySelector('#buscarSocio');
  buscar.addEventListener('input', () => {
    filtro.texto = buscar.value;
    const posicion = buscar.selectionStart;
    renderSocios(contenedor, refrescar);
    const nuevo = contenedor.querySelector('#buscarSocio');
    nuevo.focus();
    nuevo.setSelectionRange(posicion, posicion);
  });
  contenedor.querySelector('#filtroEstado').addEventListener('change', (evento) => {
    filtro.estado = evento.target.value;
    renderSocios(contenedor, refrescar);
  });
  contenedor.querySelector('#filtroCuota').addEventListener('change', (evento) => {
    filtro.cuota = evento.target.value;
    renderSocios(contenedor, refrescar);
  });
  contenedor.querySelector('#btnNuevoSocio').addEventListener('click', () =>
    abrirFormularioSocio({ refrescar })
  );

  contenedor.querySelectorAll('[data-ficha]').forEach((boton) =>
    boton.addEventListener('click', () => abrirFichaSocio(socioPorId(boton.dataset.ficha), refrescar))
  );
  contenedor.querySelectorAll('[data-rostro]').forEach((boton) =>
    boton.addEventListener('click', () => abrirCapturaRostro(socioPorId(boton.dataset.rostro), refrescar))
  );
  contenedor.querySelectorAll('[data-editar]').forEach((boton) =>
    boton.addEventListener('click', () => abrirFormularioSocio({ socio: socioPorId(boton.dataset.editar), refrescar }))
  );
  contenedor.querySelectorAll('[data-eliminar]').forEach((boton) =>
    boton.addEventListener('click', async () => {
      const socio = socioPorId(boton.dataset.eliminar);
      if (!socio) return;
      const ok = await confirmar(
        `Se va a eliminar a ${core.nombreCompleto(socio)} y todo su historial de asistencias.`,
        { textoBoton: 'Eliminar socio' }
      );
      if (!ok) return;
      await eliminarSocio(socio.s_id);
      toast('Socio eliminado');
      refrescar();
    })
  );
}

// ---------- Alta / edición ----------

export function abrirFormularioSocio({ socio = null, descriptor = null, avatar = null, refrescar = () => {} } = {}) {
  const esNuevo = !socio;
  const base = socio || {
    s_nombre: '',
    s_apellido: '',
    s_documento: '',
    s_email: '',
    s_telefono: '',
    s_plan: 'mensual',
    s_cuota_vence: core.sumarDias(hoy(), 30),
    s_estado: 'activo',
    s_notas: '',
  };

  const modal = abrirModal({
    titulo: esNuevo ? (descriptor ? 'Alta de socio con rostro' : 'Nuevo socio') : `Editar ${core.nombreCompleto(socio)}`,
    ancho: true,
    cuerpo: `
      <form id="formSocio">
        <div class="fila-campos">
          <div class="campo"><label for="sNombre">Nombre *</label><input id="sNombre" type="text" required value="${esc(base.s_nombre)}"></div>
          <div class="campo"><label for="sApellido">Apellido *</label><input id="sApellido" type="text" required value="${esc(base.s_apellido)}"></div>
        </div>
        <div class="fila-campos">
          <div class="campo"><label for="sDocumento">Documento</label><input id="sDocumento" type="text" value="${esc(base.s_documento)}"></div>
          <div class="campo"><label for="sTelefono">Teléfono</label><input id="sTelefono" type="tel" value="${esc(base.s_telefono)}"></div>
        </div>
        <div class="campo"><label for="sEmail">Email</label><input id="sEmail" type="email" value="${esc(base.s_email)}"></div>
        <div class="fila-campos">
          <div class="campo"><label for="sPlan">Plan</label>
            <select id="sPlan">${core.PLANES.map((plan) => `<option value="${plan.id}"${base.s_plan === plan.id ? ' selected' : ''}>${esc(plan.nombre)} (${plan.dias} días)</option>`).join('')}</select>
          </div>
          <div class="campo"><label for="sVence">Cuota vence</label><input id="sVence" type="date" value="${esc(base.s_cuota_vence || '')}"></div>
        </div>
        <div class="fila-campos">
          <div class="campo"><label for="sEstado">Estado</label>
            <select id="sEstado">
              <option value="activo"${base.s_estado === 'activo' ? ' selected' : ''}>Activo</option>
              <option value="inactivo"${base.s_estado === 'inactivo' ? ' selected' : ''}>Inactivo</option>
            </select>
          </div>
          <div class="campo"><label>&nbsp;</label>
            <div style="display:flex;align-items:center;gap:10px;height:38px">
              ${avatarHTML({ ...base, s_avatar: avatar || base.s_avatar })}
              <span style="font-size:12px;color:var(--texto-3)">${descriptor ? 'Rostro capturado, se guarda al crear el socio' : 'Foto del rostro opcional'}</span>
            </div>
          </div>
        </div>
        <div class="campo"><label for="sNotas">Notas</label><textarea id="sNotas">${esc(base.s_notas || '')}</textarea></div>
      </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" data-guardar>${esNuevo ? 'Crear socio' : 'Guardar cambios'}</button>`,
  });

  modal.$('[data-guardar]').addEventListener('click', async () => {
    const nombre = modal.$('#sNombre').value.trim();
    const apellido = modal.$('#sApellido').value.trim();
    if (!nombre || !apellido) {
      toast('Nombre y apellido son obligatorios', 'error');
      return;
    }
    const nuevo = {
      ...base,
      s_id: base.s_id || core.generarId('s_'),
      s_nombre: nombre,
      s_apellido: apellido,
      s_documento: modal.$('#sDocumento').value.trim(),
      s_email: modal.$('#sEmail').value.trim(),
      s_telefono: modal.$('#sTelefono').value.trim(),
      s_plan: modal.$('#sPlan').value,
      s_cuota_vence: modal.$('#sVence').value,
      s_estado: modal.$('#sEstado').value,
      s_notas: modal.$('#sNotas').value.trim(),
      s_descriptores: base.s_descriptores || [],
      s_avatar: avatar || base.s_avatar || null,
      s_creado_en: base.s_creado_en || new Date().toISOString(),
      s_actualizado_en: new Date().toISOString(),
    };
    if (descriptor) nuevo.s_descriptores = [descriptor];
    await guardarSocio(nuevo);
    modal.cerrar();
    toast(esNuevo ? 'Socio creado' : 'Datos guardados');
    refrescar();
  });
}

// ---------- Captura de rostro ----------

export async function abrirCapturaRostro(socio, refrescar = () => {}) {
  if (!socio) return;
  if (!estado.modelosOk) {
    toast('Los modelos de reconocimiento todavía se están cargando', 'error');
    return;
  }

  const modal = abrirModal({
    titulo: `Registrar rostro — ${core.nombreCompleto(socio)}`,
    cuerpo: `
      <div class="captura-marco">
        <video id="videoCaptura" autoplay playsinline muted></video>
        <div style="position:absolute;inset:12% 22%;border:2px dashed rgba(255,255,255,.55);border-radius:50%;pointer-events:none"></div>
      </div>
      <div class="puntos"><span class="punto"></span><span class="punto"></span><span class="punto"></span></div>
      <p class="ayuda" id="ayudaCaptura">Mirá de frente a la cámara, con buena luz. Se toman 3 muestras del rostro.</p>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button>
          <button class="btn" data-capturar>${icono('camara')} Capturar</button>
          <button class="btn primario" data-guardar disabled>Guardar rostro</button>`,
  });

  const video = modal.$('#videoCaptura');
  const ayuda = modal.$('#ayudaCaptura');
  const botonCapturar = modal.$('[data-capturar]');
  const botonGuardar = modal.$('[data-guardar]');
  const descriptores = [];
  let foto = null;
  let stream = null;

  try {
    stream = await face.iniciarCamara({ video, deviceId: estado.ajustes.camaraId || undefined });
  } catch (error) {
    ayuda.textContent = `No se pudo abrir la cámara: ${error.message}`;
    botonCapturar.disabled = true;
    return;
  }

  modal.raiz.addEventListener('click', (evento) => {
    if (evento.target.closest('[data-cerrar]')) face.detenerCamara(stream);
  });
  const cerrarOriginal = modal.cerrar;
  modal.cerrar = () => {
    face.detenerCamara(stream);
    cerrarOriginal();
  };

  botonCapturar.addEventListener('click', async () => {
    botonCapturar.disabled = true;
    descriptores.length = 0;
    modal.raiz.querySelectorAll('.punto').forEach((punto) => punto.classList.remove('lleno'));
    ayuda.textContent = 'Buscando el rostro…';
    for (let intento = 0; intento < 3; intento++) {
      await esperar(intento === 0 ? 350 : 700);
      let resultado = null;
      try {
        resultado = await face.detectarRostro(video);
      } catch (error) {
        console.warn(error);
      }
      if (!resultado) {
        ayuda.textContent = 'No se detectó un rostro. Acomodate frente a la cámara y probá otra vez.';
        botonCapturar.disabled = false;
        botonGuardar.disabled = descriptores.length === 0;
        return;
      }
      descriptores.push(resultado.descriptor);
      if (intento === 0) foto = face.capturarFoto(video);
      modal.raiz.querySelectorAll('.punto')[intento].classList.add('lleno');
      ayuda.textContent = `Muestra ${intento + 1} de 3 capturada.`;
    }
    ayuda.textContent = 'Listo. Guardá para habilitar el ingreso por rostro.';
    botonGuardar.disabled = false;
  });

  botonGuardar.addEventListener('click', async () => {
    if (!descriptores.length) return;
    await guardarSocio({
      ...socio,
      s_descriptores: descriptores.slice(),
      s_avatar: foto || socio.s_avatar || null,
      s_actualizado_en: new Date().toISOString(),
    });
    modal.cerrar();
    toast('Rostro registrado');
    refrescar();
  });
}

// ---------- Ficha ----------

export function abrirFichaSocio(socio, refrescar = () => {}) {
  if (!socio) return;
  const cuota = cuotaDe(socio);
  const historial = estado.asistencias
    .filter((a) => a.a_socio_id === socio.s_id)
    .sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora))
    .slice(0, 15);
  const plan = core.planPorId(socio.s_plan);

  const modal = abrirModal({
    titulo: 'Ficha del socio',
    ancho: true,
    cuerpo: `
      <div style="display:flex;gap:14px;align-items:center">
        ${avatarHTML(socio, 'grande')}
        <div style="flex:1">
          <h3 style="font-size:17px">${esc(core.nombreCompleto(socio))}</h3>
          <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
            ${badgeCuota(cuota)}
            <span class="badge neutro">${esc(plan.nombre)}</span>
            <span class="badge ${socio.s_estado === 'activo' ? 'ok' : 'neutro'}">${socio.s_estado === 'activo' ? 'Activo' : 'Inactivo'}</span>
            ${(socio.s_descriptores || []).length ? '<span class="badge info">Rostro registrado</span>' : '<span class="badge neutro">Sin rostro</span>'}
          </div>
        </div>
      </div>
      <div class="ficha-datos">
        <div><span>Documento</span><strong>${esc(socio.s_documento || '—')}</strong></div>
        <div><span>Teléfono</span><strong>${esc(socio.s_telefono || '—')}</strong></div>
        <div><span>Email</span><strong>${esc(socio.s_email || '—')}</strong></div>
        <div><span>Cuota vence</span><strong>${esc(core.formatearFecha(socio.s_cuota_vence))}</strong></div>
        <div><span>Alta</span><strong>${esc(core.formatearFecha(core.fechaLocalDeISO(socio.s_creado_en || new Date().toISOString())))}</strong></div>
        <div><span>Asistencias este mes</span><strong>${asistenciasDelMes(socio.s_id)}</strong></div>
      </div>
      ${socio.s_notas ? `<p class="ayuda" style="margin-bottom:14px">${esc(socio.s_notas)}</p>` : ''}
      <h4 style="font-size:13px;margin-bottom:8px">Últimas asistencias</h4>
      ${
        historial.length
          ? `<ul class="lista-historial">${historial
              .map(
                (a) => `<li><span style="font-variant-numeric:tabular-nums">${esc(core.formatearFechaHora(a.a_fecha_hora))}</span>
                  <span class="metodo">${a.a_metodo === 'facial' ? 'Facial' : 'Manual'}</span></li>`
              )
              .join('')}</ul>`
          : `<p class="ayuda">Todavía no tiene asistencias registradas.</p>`
      }`,
    pie: `<button class="btn" data-cerrar>Cerrar</button>
          <button class="btn" data-rostro>${icono('rostro')} Rostro</button>
          <button class="btn" data-editar>${icono('editar')} Editar</button>
          <button class="btn primario" data-renovar>${icono('renovar')} Renovar ${plan.dias} días</button>`,
  });

  modal.$('[data-renovar]').addEventListener('click', async () => {
    const nuevaFecha = core.renovarCuota(socio.s_cuota_vence, plan.dias, hoy());
    await guardarSocio({ ...socio, s_cuota_vence: nuevaFecha, s_actualizado_en: new Date().toISOString() });
    modal.cerrar();
    toast(`Cuota renovada hasta ${core.formatearFecha(nuevaFecha)}`);
    refrescar();
  });
  modal.$('[data-editar]').addEventListener('click', () => {
    modal.cerrar();
    abrirFormularioSocio({ socio, refrescar });
  });
  modal.$('[data-rostro]').addEventListener('click', () => {
    modal.cerrar();
    abrirCapturaRostro(socio, refrescar);
  });
}

// ---------- Ingreso manual ----------

export function abrirIngresoManual(refrescar = () => {}) {
  const modal = abrirModal({
    titulo: 'Marcar ingreso manual',
    cuerpo: `
      <div class="buscador" style="margin-bottom:12px">
        ${icono('buscar')}
        <input type="search" id="buscarManual" placeholder="Buscar socio por nombre o documento" autofocus>
      </div>
      <div id="listaManual" style="max-height:320px;overflow-y:auto"></div>`,
    pie: `<button class="btn" data-cerrar>Cerrar</button>`,
  });

  const lista = modal.$('#listaManual');
  const dibujarLista = (texto) => {
    const encontrados = estado.socios.filter((socio) => core.coincideBusqueda(socio, texto)).slice(0, 40);
    lista.innerHTML = encontrados.length
      ? encontrados
          .map(
            (socio) => `<button class="btn fantasma" style="width:100%;justify-content:flex-start;padding:9px 10px;gap:10px" data-socio="${esc(socio.s_id)}">
              ${avatarHTML(socio)}
              <span style="flex:1;text-align:left">
                <span style="display:block;font-weight:600">${esc(core.nombreCompleto(socio))}</span>
                <span style="display:block;font-size:11.5px;color:var(--texto-3)">${esc(core.planPorId(socio.s_plan).nombre)} · vence ${esc(core.formatearFecha(socio.s_cuota_vence))}</span>
              </span>
              ${badgeCuota(cuotaDe(socio))}
            </button>`
          )
          .join('')
      : `<p class="ayuda">Sin resultados.</p>`;

    lista.querySelectorAll('[data-socio]').forEach((boton) =>
      boton.addEventListener('click', async () => {
        const socio = socioPorId(boton.dataset.socio);
        await registrarIngreso(socio, { metodo: 'manual' });
        await recargarAsistencias();
        modal.cerrar();
        if (estado.ajustes.sonido) sonarConfirmacion();
        toast(`Ingreso de ${core.nombreCompleto(socio)} registrado`);
        refrescar();
      })
    );
  };

  dibujarLista('');
  const buscador = modal.$('#buscarManual');
  buscador.addEventListener('input', () => dibujarLista(buscador.value));
  setTimeout(() => buscador.focus(), 50);
}
