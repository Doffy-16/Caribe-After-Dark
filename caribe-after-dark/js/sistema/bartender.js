/**
 * Caribe After Dark — Módulo Bartender
 * Archivo: js/sistema/bartender.js
 *
 * Proceso: los pedidos llegan en estado PENDIENTE y se atienden en orden de
 * llegada (FIFO). Iniciar → EN_PREPARACION (empieza a contar el tiempo);
 * Listo → LISTO (se guarda en el historial permanente y el mesero recibe el aviso).
 */
(function () {
    'use strict';

    var esc = UI.esc, $ = UI.$;
    var POR_PAGINA = 15;
    var pagina = 1;
    var historial = [];
    var nav = null;

    API.verificarSesion('bartender').then(function (s) {
        if (!s) return;
        UI.iniciarCabecera(s);
        nav = UI.initPestanas(function (id) {
            if (id === 'cola') pintarCola();
            if (id === 'historial') cargarHistorial();
            if (id === 'estadisticas') pintarEstadisticas();
        });
        actualizarInsignias();
        UI.alCambiarDatos(function () {
            if (nav.actual() === 'cola') pintarCola();
            actualizarInsignias();
        }, 8000);
    });

    // ------------------------------------------------------------ cola FIFO
    function porLlegada(a, b) { return a.timestamp_creacion < b.timestamp_creacion ? -1 : 1; }

    function pintarCola() {
        return API.getPedidos().then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); return; }
            var pendientes = r.pedidos.filter(function (p) { return p.estado === 'PENDIENTE'; }).sort(porLlegada);
            var preparando = r.pedidos.filter(function (p) { return p.estado === 'EN_PREPARACION'; }).sort(porLlegada);
            var listos = r.pedidos.filter(function (p) { return p.estado === 'LISTO'; }).sort(porLlegada);
            var n = function (x) { return x === 1 ? '1 orden' : x + ' órdenes'; };
            $('#cntPendiente').textContent = n(pendientes.length);
            $('#cntPreparando').textContent = n(preparando.length);
            $('#cntListo').textContent = n(listos.length);
            $('#insigniaPendientes').textContent = pendientes.length || '';
            columna('#colPendiente', pendientes, 'pendiente');
            columna('#colPreparando', preparando, 'preparando');
            columna('#colListo', listos, 'listo');
        });
    }

    function tiempoDesde(iso) {
        var ms = Date.now() - new Date(iso).getTime();
        var min = Math.floor(ms / 60000), seg = Math.floor((ms % 60000) / 1000);
        return { texto: min > 0 ? min + 'm ' + seg + 's' : seg + 's', clase: min >= 10 ? 'critico' : min >= 5 ? 'alerta' : '' };
    }

    function columna(sel, pedidos, tipo) {
        var cont = $(sel);
        if (!pedidos.length) {
            var vacios = { pendiente: ['bi-hourglass', 'Sin pedidos en cola'], preparando: ['bi-fire', 'Nada en preparación'], listo: ['bi-check2-circle', 'Sin pedidos listos'] };
            cont.innerHTML = '<div class="vacio py-4"><i class="bi ' + vacios[tipo][0] + '"></i><p class="mb-0">' + vacios[tipo][1] + '</p></div>';
            return;
        }
        cont.innerHTML = pedidos.map(function (p, i) {
            var t = tiempoDesde(p.timestamp_creacion);
            var boton = tipo === 'pendiente'
                ? '<button class="btn-neon-fill btn-sm" data-accion="iniciar" data-id="' + esc(p.id_pedido) + '"' + (i > 0 ? ' title="Recomendado: atender primero el pedido más antiguo"' : '') + '><i class="bi bi-play-fill"></i> Iniciar</button>'
                : tipo === 'preparando'
                ? '<button class="btn-neon-fill btn-sm" data-accion="listo" data-id="' + esc(p.id_pedido) + '"><i class="bi bi-check-lg"></i> Listo</button>'
                : '<span class="texto-suave small"><i class="bi bi-bell"></i> Esperando mesero</span>';
            return '<article class="pedido-card' + (tipo === 'listo' ? ' listo' : '') + '">' +
                '<div class="cab"><div>' + (tipo === 'pendiente' ? '<div class="orden-fifo">Turno ' + (i + 1) + '</div>' : '') +
                '<div class="idp">' + esc(p.id_pedido) + '</div><div class="cliente">Mesa #' + p.mesa_numero + '</div>' +
                '<div class="texto-suave small"><i class="bi bi-person"></i> ' + esc(p.nombre_mesero) + '</div></div>' +
                '<div class="meta"><div class="timer ' + t.clase + '" data-desde="' + esc(p.timestamp_creacion) + '">' + t.texto + '</div>' + API.formatHora(p.timestamp_creacion) + '</div></div>' +
                '<div class="cuerpo">' + (p.items || []).map(function (it) {
                    return '<div class="linea-item"><img class="pixel" src="' + UI.img(it) + '" alt="">' + esc(it.nombre) + '<b>×' + it.cantidad + '</b></div>';
                }).join('') +
                (p.notas ? '<div class="notas mt-2"><i class="bi bi-sticky"></i> ' + esc(p.notas) + '</div>' : '') +
                '<div class="pie mt-2"><div><div class="total">' + API.formatCOP(p.total_cop) + '</div><div class="texto-suave small">' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</div></div>' + boton + '</div>' +
                '</div></article>';
        }).join('');
    }

    // Cronómetros en vivo sin redibujar la cola.
    setInterval(function () {
        UI.$$('[data-desde]').forEach(function (el) {
            var t = tiempoDesde(el.getAttribute('data-desde'));
            el.textContent = t.texto;
            el.className = 'timer ' + t.clase;
        });
    }, 1000);

    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-accion]');
        if (!b) return;
        var id = b.getAttribute('data-id');
        b.disabled = true;
        if (b.getAttribute('data-accion') === 'iniciar') {
            API.cambiarEstadoPedido(id, 'EN_PREPARACION').then(function (r) {
                if (!r.ok) UI.toast(r.error, 'error'); else UI.toast('Preparando pedido ' + id + '.', 'info');
                pintarCola();
            });
        } else {
            API.cambiarEstadoPedido(id, 'LISTO').then(function (r) {
                if (!r.ok) UI.toast(r.error, 'error'); else UI.toast('Pedido ' + id + ' listo: se notificó al mesero.', 'ok');
                pintarCola();
                actualizarInsignias();
            });
        }
    });

    $('#btnActualizar').addEventListener('click', function () {
        var b = this;
        b.classList.add('girando');
        var actual = nav ? nav.actual() : 'cola';
        var tarea = actual === 'historial' ? cargarHistorial() : actual === 'estadisticas' ? pintarEstadisticas() : pintarCola();
        Promise.resolve(tarea).then(function () {
            setTimeout(function () { b.classList.remove('girando'); }, 500);
            UI.toast('Datos actualizados.', 'info');
        });
    });

    function actualizarInsignias() {
        API.getHistorialBartender().then(function (r) { $('#insigniaCompletados').textContent = r.ok && r.total ? r.total : ''; });
        if (!nav || nav.actual() !== 'cola') {
            API.getPedidos({ estado: 'PENDIENTE' }).then(function (r) { $('#insigniaPendientes').textContent = r.ok && r.total ? r.total : ''; });
        }
    }

    // ------------------------------------------------------------ historial
    function cargarHistorial() {
        var fecha = $('#filtroFecha').value;
        var texto = $('#filtroTexto').value.trim().toLowerCase();
        return API.getHistorialBartender(fecha ? { fecha: fecha } : {}).then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); return; }
            historial = r.historial.filter(function (h) {
                return !texto || h.id_pedido.toLowerCase().indexOf(texto) !== -1 ||
                    (h.cliente_nombre || '').toLowerCase().indexOf(texto) !== -1 ||
                    (h.items || []).some(function (it) { return it.nombre.toLowerCase().indexOf(texto) !== -1; });
            });
            pintarPagina();
        });
    }

    function pintarPagina() {
        var total = Math.ceil(historial.length / POR_PAGINA);
        if (pagina > total) pagina = Math.max(1, total);
        var filas = historial.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
        $('#tablaHistorial').innerHTML = filas.length ? filas.map(function (h) {
            return '<tr><td class="idt">' + esc(h.id_pedido) + '</td><td>#' + esc(h.mesa_numero) + '</td><td>' + esc(h.cliente_nombre) + '</td>' +
                '<td>' + (h.items || []).map(function (it) { return esc(it.nombre) + ' ×' + it.cantidad; }).join(', ') + '</td>' +
                '<td>' + (h.tiempo_prep_seg > 0 ? '<i class="bi bi-stopwatch" style="color:var(--cian)"></i> ' + API.formatTiempo(h.tiempo_prep_seg) : '—') + '</td>' +
                '<td class="num" style="color:var(--oro)">' + API.formatCOP(h.total_cop) + '</td><td>' + API.formatFecha(h.timestamp_fin) + '</td></tr>';
        }).join('') : '<tr><td colspan="7">' + UI.vacio('bi-journal', 'Sin registros', 'No hay pedidos completados con estos filtros.') + '</td></tr>';
        var pag = $('#paginacion');
        pag.innerHTML = total > 1 ? Array.from({ length: total }, function (_, i) {
            return '<button type="button" class="filtro' + (i + 1 === pagina ? ' activo' : '') + '" data-pagina="' + (i + 1) + '">' + (i + 1) + '</button>';
        }).join('') : '';
    }

    $('#paginacion').addEventListener('click', function (e) {
        var b = e.target.closest('[data-pagina]');
        if (b) { pagina = parseInt(b.getAttribute('data-pagina'), 10); pintarPagina(); }
    });
    $('#filtroFecha').addEventListener('change', function () { pagina = 1; cargarHistorial(); });
    $('#filtroTexto').addEventListener('input', function () { pagina = 1; cargarHistorial(); });
    $('#btnLimpiarFiltros').addEventListener('click', function () {
        $('#filtroFecha').value = '';
        $('#filtroTexto').value = '';
        pagina = 1;
        cargarHistorial();
    });
    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-csv]');
        if (b) API.descargarCSV(b.getAttribute('data-csv')).then(function (r) {
            if (r && r.ok) UI.toast('Reporte descargado (' + r.filas + ' filas).', 'ok'); else UI.toast((r && r.error) || 'No se pudo exportar.', 'error');
        });
    });

    // ------------------------------------------------------------ estadísticas
    function pintarEstadisticas() {
        return API.getEstadisticasBartender().then(function (d) {
            if (!d.ok) { UI.toast(d.error, 'error'); return; }
            var kpis = [
                ['Total completados', d.total_completados, 'Historial permanente', 'bi-check2-all'],
                ['Bebidas preparadas', d.bebidas_total, 'Unidades', 'bi-cup-straw'],
                ['Tiempo promedio', d.tiempo_promedio_seg ? API.formatTiempo(d.tiempo_promedio_seg) : '—', 'Por pedido', 'bi-stopwatch'],
                ['Ventas atendidas', API.formatCOP(d.ingresos), 'Valor de lo preparado', 'bi-cash-coin']
            ];
            $('#kpisBartender').innerHTML = kpis.map(function (k) {
                return '<div class="col-6 col-lg-3"><div class="kpi"><i class="bi ' + k[3] + ' kpi-ico"></i><div class="kpi-etq">' + k[0] + '</div><div class="kpi-valor">' + esc(k[1]) + '</div><div class="kpi-sub">' + k[2] + '</div></div></div>';
            }).join('');
            pintarRanking('#topBebidas', d.top_bebidas);
        });
    }

    function pintarRanking(sel, lista) {
        var max = lista.length ? lista[0].cantidad : 1;
        $(sel).innerHTML = lista.length ? lista.map(function (b, i) {
            return '<div class="fila"><span class="pos' + (i === 0 ? ' oro' : '') + '">' + (i + 1) + '</span><span class="nombre">' + esc(b.nombre) + '</span>' +
                '<span class="barra"><span style="width:' + Math.round(b.cantidad / max * 100) + '%"></span></span><span class="val">' + b.cantidad + '</span></div>';
        }).join('') : '<p class="texto-suave text-center py-3 mb-0">Sin datos aún.</p>';
    }
})();
