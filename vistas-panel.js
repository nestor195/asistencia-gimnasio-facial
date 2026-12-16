// Vista Panel (resumen) y vista Asistencias.

import * as core from './core.js';
import * as db from './db.js';
import { estado, cuotaDe, socioPorId, hoy, cargarDatosEjemplo } from './datos.js';
import { esc, icono, avatarHTML, badgeCuota, dibujarGrafico, toast, confirmar } from './ui.js';

function ingresosOrdenados(limite = 10) {
  return [...estado.asistencias]
    .sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora))
    .slice(0, limite);
}

export function renderPanel(contenedor, refrescar = () => {}) {
  if (!estado.socios.length) {
    contenedor.innerHTML = `
      <section class="card">
        <div class="estado-vacio">
          ${icono('usuarios')}
          <h2>Todavía no hay datos</h2>
          <p>Cargá el padrón de ejemplo: 14 socios con un mes de asistencias, cuotas al día y vencidas. Después podés borrarlo desde Ajustes.</p>
          <div class="acciones">
            <button class="btn primario" id="btnEjemploPanel">${icono('mas')} Cargar datos de ejemplo</button>
            <a class="btn" href="#/socios">Cargar un socio a mano</a>
          </div>
        </div>
      </section>`;
    const boton = contenedor.querySelector('#btnEjemploPanel');
    boton.addEventListener('click', async () => {
      boton.disabled = true;
      boton.textContent = 'Cargando…';
      const resultado = await cargarDatosEjemplo();
      toast(`Ejemplo cargado: ${resultado.socios} socios y ${resultado.asistencias} asistencias`);
      refrescar();
    });
    return;
  }

  const hoyISO = hoy();
  const activos = estado.socios.filter((s) => s.s_estado === 'activo');
  const presentesHoy = new Set(
    estado.asistencias.filter((a) => core.fechaLocalDeISO(a.a_fecha_hora) === hoyISO).map((a) => a.a_socio_id)
  );
  const vencidas = activos.filter((s) => cuotaDe(s).clave === 'vencida');
  const porVencer = activos
    .map((s) => ({ socio: s, cuota: cuotaDe(s) }))
    .filter((x) => ['vence_hoy', 'por_vencer'].includes(x.cuota.clave))
    .sort((a, b) => a.cuota.dias - b.cuota.dias);
  const serie = core.resumenPorDia(estado.asistencias, 14, hoyISO);
  const totalSemana = serie.slice(-7).reduce((suma, dia) => suma + dia.cantidad, 0);
  const ultimos = ingresosOrdenados(9);

  contenedor.innerHTML = `
    <div class="kpis">
      <div class="card kpi">
        <div class="kpi-etiqueta">${icono('usuarios')} Socios activos</div>
        <div class="kpi-valor">${activos.length}</div>
        <div class="kpi-pie">${estado.socios.length} en total</div>
      </div>
      <div class="card kpi">
        <div class="kpi-etiqueta">${icono('camara')} Presentes hoy</div>
        <div class="kpi-valor">${presentesHoy.size}</div>
        <div class="kpi-pie">${activos.length ? Math.round((presentesHoy.size / activos.length) * 100) : 0}% de los activos</div>
      </div>
      <div class="card kpi">
        <div class="kpi-etiqueta">${icono('tarjeta')} Cuotas vencidas</div>
        <div class="kpi-valor">${vencidas.length}</div>
        <div class="kpi-pie">${porVencer.length} por vencer</div>
      </div>
      <div class="card kpi">
        <div class="kpi-etiqueta">${icono('grafico')} Ingresos (7 días)</div>
        <div class="kpi-valor">${totalSemana}</div>
        <div class="kpi-pie">Promedio ${(totalSemana / 7).toFixed(1)} por día</div>
      </div>
    </div>

    <div class="grilla-2">
      <div class="pila">
        <section class="card">
          <div class="card-cabecera">
            <h2>Asistencias de los últimos 14 días</h2>
            <span class="chip">${icono('grafico')} ${serie.reduce((s, d) => s + d.cantidad, 0)} ingresos</span>
          </div>
          <div class="grafico"><canvas id="graficoPanel"></canvas></div>
        </section>

        <section class="card">
          <div class="card-cabecera">
            <h2>Últimos ingresos</h2>
            <a class="btn fantasma chico" href="#/asistencias">Ver todos</a>
          </div>
          ${
            ultimos.length
              ? `<ul class="lista-ingresos">${ultimos
                  .map((a) => {
                    const socio = socioPorId(a.a_socio_id) || { s_nombre: a.a_socio_nombre || 'Socio', s_apellido: '' };
                    return `<li>
                      ${avatarHTML(socio)}
                      <div style="min-width:0">
                        <div style="font-weight:600">${esc(a.a_socio_nombre || core.nombreCompleto(socio))}</div>
                        <div style="font-size:11.5px;color:var(--texto-3)">${a.a_metodo === 'facial' ? 'Reconocimiento facial' : 'Carga manual'}</div>
                      </div>
                      <span class="hora">${esc(core.formatearFechaHora(a.a_fecha_hora))}</span>
                    </li>`;
                  })
                  .join('')}</ul>`
              : `<div class="vacio"><strong>Todavía no hay ingresos</strong>Marcá el primero desde la pestaña Ingreso.</div>`
          }
        </section>
      </div>

      <div class="pila">
        <section class="card">
          <div class="card-cabecera">
            <h2>Cuotas a revisar</h2>
            <a class="btn fantasma chico" href="#/socios">Socios</a>
          </div>
          ${
            [...vencidas.map((s) => ({ socio: s, cuota: cuotaDe(s) })), ...porVencer]
              .slice(0, 7)
              .map(
                ({ socio, cuota }) => `<div style="display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--borde)">
                  ${avatarHTML(socio)}
                  <div style="min-width:0;flex:1">
                    <div style="font-weight:600;font-size:13px">${esc(core.nombreCompleto(socio))}</div>
                    <div style="font-size:11.5px;color:var(--texto-3)">Vence ${esc(core.formatearFecha(socio.s_cuota_vence))}</div>
                  </div>
                  ${badgeCuota(cuota)}
                </div>`
              )
              .join('') ||
            `<div class="vacio"><strong>Todo al día</strong>Ninguna cuota vence esta semana.</div>`
          }
        </section>

        <section class="card">
          <div class="card-cabecera"><h2>Planes</h2></div>
          <div class="card-cuerpo" style="display:flex;flex-direction:column;gap:10px">
            ${core.PLANES.map((plan) => {
              const cantidad = estado.socios.filter((s) => s.s_plan === plan.id).length;
              const porcentaje = estado.socios.length ? Math.round((cantidad / estado.socios.length) * 100) : 0;
              return `<div>
                <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">
                  <span style="font-weight:600">${esc(plan.nombre)}</span>
                  <span style="color:var(--texto-3)">${cantidad} socios</span>
                </div>
                <div style="height:7px;border-radius:999px;background:var(--superficie-2);overflow:hidden">
                  <div style="height:100%;width:${porcentaje}%;background:var(--acento)"></div>
                </div>
              </div>`;
            }).join('')}
          </div>
        </section>
      </div>
    </div>`;

  dibujarGrafico(contenedor.querySelector('#graficoPanel'), serie);
}

// ---------- Asistencias ----------

const filtros = { desde: '', hasta: '', texto: '', metodo: 'todos' };

function rangoPorDefecto() {
  if (!filtros.desde) filtros.desde = core.sumarDias(hoy(), -6);
  if (!filtros.hasta) filtros.hasta = hoy();
}

function asistenciasFiltradas() {
  rangoPorDefecto();
  const desdeMs = new Date(`${filtros.desde}T00:00:00`).getTime();
  const hastaMs = new Date(`${filtros.hasta}T23:59:59`).getTime();
  return estado.asistencias
    .filter((a) => {
      const cuando = new Date(a.a_fecha_hora).getTime();
      if (cuando < desdeMs || cuando > hastaMs) return false;
      if (filtros.metodo !== 'todos' && a.a_metodo !== filtros.metodo) return false;
      if (filtros.texto && !core.normalizar(a.a_socio_nombre || '').includes(core.normalizar(filtros.texto))) return false;
      return true;
    })
    .sort((a, b) => new Date(b.a_fecha_hora) - new Date(a.a_fecha_hora));
}

export function exportarAsistenciasCSV() {
  const filas = asistenciasFiltradas();
  const encabezado = ['Fecha', 'Hora', 'Socio', 'Método', 'Similitud', 'Cuota al ingresar'];
  const lineas = filas.map((a) => [
    core.formatearFecha(core.fechaLocalDeISO(a.a_fecha_hora)),
    core.formatearHora(a.a_fecha_hora),
    a.a_socio_nombre || '',
    a.a_metodo === 'facial' ? 'Facial' : 'Manual',
    a.a_distancia != null ? `${core.similitudDesdeDistancia(a.a_distancia)}%` : '',
    a.a_cuota_clave === 'vencida' ? 'Vencida' : 'Al día',
  ]);
  const csv = [encabezado, ...lineas]
    .map((fila) => fila.map((celda) => `"${String(celda).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `asistencias-${filtros.desde}_a_${filtros.hasta}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
  toast(`${filas.length} asistencias exportadas`);
}

export function renderAsistencias(contenedor) {
  const filas = asistenciasFiltradas();
  const faciales = filas.filter((a) => a.a_metodo === 'facial').length;

  contenedor.innerHTML = `
    <section class="card">
      <div class="barra-filtros">
        <div class="buscador">
          ${icono('buscar')}
          <input type="search" id="filtroTexto" placeholder="Buscar socio" value="${esc(filtros.texto)}">
        </div>
        <div class="campo"><label for="filtroDesde">Desde</label><input type="date" id="filtroDesde" value="${esc(filtros.desde)}"></div>
        <div class="campo"><label for="filtroHasta">Hasta</label><input type="date" id="filtroHasta" value="${esc(filtros.hasta)}"></div>
        <div class="campo"><label for="filtroMetodo">Método</label>
          <select id="filtroMetodo">
            <option value="todos"${filtros.metodo === 'todos' ? ' selected' : ''}>Todos</option>
            <option value="facial"${filtros.metodo === 'facial' ? ' selected' : ''}>Facial</option>
            <option value="manual"${filtros.metodo === 'manual' ? ' selected' : ''}>Manual</option>
          </select>
        </div>
        <button class="btn" id="btnExportar" style="margin-left:auto">${icono('descargar')} Exportar CSV</button>
      </div>
      <div class="card-cabecera" style="border-bottom:1px solid var(--borde)">
        <h2>${filas.length} asistencias</h2>
        <span class="chip">${faciales} por reconocimiento facial · ${filas.length - faciales} manuales</span>
      </div>
      ${
        filas.length
          ? `<div class="tabla-envoltorio"><table>
              <thead><tr><th>Fecha y hora</th><th>Socio</th><th>Método</th><th>Cuota</th><th></th></tr></thead>
              <tbody>${filas
                .slice(0, 300)
                .map((a) => {
                  const socio = socioPorId(a.a_socio_id);
                  return `<tr>
                    <td style="white-space:nowrap;font-variant-numeric:tabular-nums">${esc(core.formatearFechaHora(a.a_fecha_hora))}</td>
                    <td><div class="celda-socio">${socio ? avatarHTML(socio) : ''}<div><strong>${esc(a.a_socio_nombre || (socio ? core.nombreCompleto(socio) : 'Socio eliminado'))}</strong></div></div></td>
                    <td>${
                      a.a_metodo === 'facial'
                        ? `<span class="badge info sin-punto">${icono('rostro')} Facial${a.a_distancia != null ? ` · ${core.similitudDesdeDistancia(a.a_distancia)}%` : ''}</span>`
                        : `<span class="badge neutro sin-punto">${icono('mano')} Manual</span>`
                    }</td>
                    <td>${a.a_cuota_clave === 'vencida' ? '<span class="badge peligro">Vencida</span>' : '<span class="badge ok">Al día</span>'}</td>
                    <td><div class="acciones-fila"><button class="btn fantasma chico" data-borrar="${esc(a.a_id)}" title="Eliminar">${icono('borrar')}</button></div></td>
                  </tr>`;
                })
                .join('')}</tbody>
            </table></div>`
          : `<div class="vacio"><strong>Sin asistencias en el rango</strong>Probá con otras fechas o cargá un ingreso manual.</div>`
      }
    </section>`;

  const buscar = contenedor.querySelector('#filtroTexto');
  buscar.addEventListener('input', () => {
    filtros.texto = buscar.value;
    renderAsistencias(contenedor);
    contenedor.querySelector('#filtroTexto').focus();
  });
  contenedor.querySelector('#filtroDesde').addEventListener('change', (evento) => {
    filtros.desde = evento.target.value;
    renderAsistencias(contenedor);
  });
  contenedor.querySelector('#filtroHasta').addEventListener('change', (evento) => {
    filtros.hasta = evento.target.value;
    renderAsistencias(contenedor);
  });
  contenedor.querySelector('#filtroMetodo').addEventListener('change', (evento) => {
    filtros.metodo = evento.target.value;
    renderAsistencias(contenedor);
  });
  contenedor.querySelector('#btnExportar').addEventListener('click', exportarAsistenciasCSV);

  contenedor.querySelectorAll('[data-borrar]').forEach((boton) => {
    boton.addEventListener('click', async () => {
      const id = boton.dataset.borrar;
      if (!(await confirmar('Se va a eliminar esta asistencia del historial.', { textoBoton: 'Eliminar' }))) return;
      await db.borrarAsistencia(id);
      estado.asistencias = estado.asistencias.filter((a) => a.a_id !== id);
      toast('Asistencia eliminada');
      renderAsistencias(contenedor);
    });
  });
}
