/**
 * Caribe After Dark — Módulo Cajero
 * Archivo: js/sistema/cajero.js
 *
 * Proceso: el recibo se genera al crear el pedido (subtotal + impoconsumo).
 * Cuando el pedido está LISTO o ENTREGADO, la caja elige el método de pago,
 * calcula el cambio (efectivo), agrega la propina voluntaria si el cliente la
 * acepta y confirma: el pedido pasa a PAGADO y queda en el cierre del día.
 */
(function () {
    'use strict';

    var esc = UI.esc, $ = UI.$, $$ = UI.$$;
    var CONFIG = null;
    var nav = null;
    var filtro = '';
    var enCobro = null;
    var metodo = null;
    var ultimoPagado = null;
    var METODOS = {
        efectivo: ['Efectivo', 'bi-cash'], tarjeta: ['Tarjeta', 'bi-credit-card'], nequi: ['Nequi', 'bi-phone'],
        daviplata: ['Daviplata', 'bi-phone-vibrate'], transfiya: ['Transfiya', 'bi-bank'], mixto: ['Mixto', 'bi-shuffle']
    };

    API.verificarSesion('cajero').then(function (s) {
        if (!s) return;
        UI.iniciarCabecera(s);
        UI.initModales();
        return API.getConfig().then(function (r) {
            CONFIG = r.config;
            $('#pctPropina').textContent = CONFIG.propina;
            $('#filaPropina').hidden = !CONFIG.propinaVoluntaria;
            nav = UI.initPestanas(function (id) {
                if (id === 'cobros') pintarCobros();
                if (id === 'reporte') pintarReporte();
                if (id === 'historial') pintarHistorial();
            });
            actualizarTotalDia();
            UI.alCambiarDatos(function () {
                actualizarTotalDia();
                if (nav.actual() === 'cobros') pintarCobros(); else contarCobros();
            }, 10000);
        });
    });

    function actualizarTotalDia() {
        API.getVentasDia().then(function (r) { $('#totalDia').textContent = API.formatCOP(r.ok ? r.total_ventas : 0); });
    }

    function cobrables(lista) { return lista.filter(function (p) { return p.estado === 'LISTO' || p.estado === 'ENTREGADO'; }); }

    function contarCobros() {
        API.getPedidos().then(function (r) { if (r.ok) $('#insigniaCobros').textContent = cobrables(r.pedidos).length || ''; });
    }

    // ------------------------------------------------------------ cobros
    function pintarCobros() {
        return API.getPedidos().then(function (r) {
            if (!r.ok) return;
            var todos = cobrables(r.pedidos);
            $('#insigniaCobros').textContent = todos.length || '';
            var lista = filtro ? todos.filter(function (p) { return p.estado === filtro; }) : todos;
            return API.getRecibos().then(function (rr) {
                var recibos = {};
                (rr.recibos || []).forEach(function (x) { recibos[x.id_pedido] = x; });
                var grid = $('#gridCobros');
                if (!lista.length) { grid.innerHTML = '<div class="col-12"><div class="panel">' + UI.vacio('bi-cash-coin', 'Sin cobros pendientes', 'Los pedidos listos o entregados aparecerán aquí.') + '</div></div>'; return; }
                grid.innerHTML = lista.map(function (p) {
                    var rec = recibos[p.id_pedido];
                    var total = rec ? rec.total_cop : p.total_cop;
                    return '<div class="col-md-6 col-xl-4"><article class="pedido-card cobro-card h-100' + (p.estado === 'LISTO' ? ' listo' : '') + '">' +
                        '<div class="cab"><div><div class="idp">' + esc(p.id_pedido) + '</div><div class="cliente">Mesa #' + p.mesa_numero + ' · ' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</div>' +
                        '<div class="texto-suave small">' + API.formatHora(p.timestamp_creacion) + ' · <i class="bi bi-person"></i> ' + esc(p.nombre_mesero) + '</div></div>' +
                        '<div class="meta">' + UI.estado(p.estado) + '</div></div>' +
                        '<div class="cuerpo"><div class="texto-suave small mb-2">' + (p.items || []).map(function (it) { return esc(it.nombre) + ' ×' + it.cantidad; }).join(' · ') + '</div>' +
                        '<div class="total-cobro mb-2">' + API.formatCOP(total) + '<small>incluye impoconsumo</small></div>' +
                        '<div class="d-flex gap-2"><button class="btn-neon btn-sm" data-recibo="' + esc(p.id_pedido) + '"><i class="bi bi-receipt"></i> Ver recibo</button>' +
                        '<button class="btn-neon-fill btn-sm" data-cobrar="' + esc(p.id_pedido) + '"><i class="bi bi-cash-coin"></i> Cobrar</button></div></div>' +
                        '</article></div>';
                }).join('');
            });
        });
    }

    $$('#filtrosCobro .filtro').forEach(function (b) {
        b.addEventListener('click', function () {
            filtro = b.getAttribute('data-filtro');
            $$('#filtrosCobro .filtro').forEach(function (x) { x.classList.toggle('activo', x === b); });
            pintarCobros();
        });
    });

    document.addEventListener('click', function (e) {
        var rec = e.target.closest('[data-recibo]');
        var cob = e.target.closest('[data-cobrar]');
        if (rec) verRecibo(rec.getAttribute('data-recibo'));
        if (cob) abrirCobro(cob.getAttribute('data-cobrar'));
    });

    // ------------------------------------------------------------ recibo
    function verRecibo(idPedido) {
        API.getRecibo(idPedido).then(function (r) {
            if (!r.ok) { UI.toast('Recibo no encontrado.', 'error'); return; }
            nav.ir('recibo');
            pintarRecibo(r.recibo);
        });
    }

    function htmlRecibo(r, prefijoImg) {
        var pagado = r.estado_pago === 'PAGADO';
        var propinaSug = Math.round(r.subtotal * CONFIG.propina / 100);
        return '<div class="recibo" id="reciboImprimible">' +
            '<div class="banda"><img src="' + prefijoImg + 'img/logo.jpg" alt="Logo"><h2>' + esc(CONFIG.nombre) + '</h2>' +
            '<p>' + esc(CONFIG.direccion) + (CONFIG.telefono ? ' · Tel. ' + esc(CONFIG.telefono) : '') + (CONFIG.nit ? '<br>NIT ' + esc(CONFIG.nit) : '') + '</p>' +
            '<p style="color:var(--oro)">' + esc(r.id_recibo) + ' · ' + API.formatFecha(r.fecha_emision) + '</p></div>' +
            '<div class="bloque-r rejilla">' +
            '<div><div class="etq">Cliente</div><div class="val">' + esc(r.cliente.nombre + ' ' + r.cliente.apellido) + '</div></div>' +
            '<div><div class="etq">Mesa</div><div class="val">#' + esc(r.mesa_numero) + '</div></div>' +
            '<div><div class="etq">Correo</div><div class="val">' + esc(r.cliente.correo || '—') + '</div></div>' +
            '<div><div class="etq">Mesero</div><div class="val">' + esc(r.mesero || '—') + '</div></div></div>' +
            '<div class="bloque-r"><table><thead><tr><th>Bebida</th><th class="text-center">Cant.</th><th class="text-end">P. unit.</th><th class="text-end">Subtotal</th></tr></thead><tbody>' +
            (r.items || []).map(function (it) {
                return '<tr><td>' + esc(it.nombre) + '</td><td class="text-center">' + it.cantidad + '</td><td class="text-end">' + API.formatCOP(it.precio_unitario) + '</td><td class="text-end">' + API.formatCOP(it.subtotal) + '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            '<div class="bloque-r">' +
            '<div class="fila-total"><span>Subtotal</span><span>' + API.formatCOP(r.subtotal) + '</span></div>' +
            '<div class="fila-total"><span>Impoconsumo</span><span>' + API.formatCOP(r.impoconsumo) + '</span></div>' +
            (pagado ? '<div class="fila-total"><span>Propina voluntaria</span><span>' + API.formatCOP(r.propina) + '</span></div>' : '') +
            '<div class="fila-total principal"><span>TOTAL</span><span>' + API.formatCOP(r.total_cop) + '</span></div>' +
            (!pagado && CONFIG.propinaVoluntaria ? '<div class="fila-total small"><span>Propina sugerida (' + CONFIG.propina + '%, voluntaria)</span><span>' + API.formatCOP(propinaSug) + '</span></div>' : '') +
            (pagado ? '<div class="fila-total small"><span>Pagado con</span><span>' + esc(METODOS[r.metodo_pago] ? METODOS[r.metodo_pago][0] : r.metodo_pago) + '</span></div>' : '') +
            (pagado && r.cambio > 0 ? '<div class="fila-total small"><span>Cambio</span><span>' + API.formatCOP(r.cambio) + '</span></div>' : '') +
            '</div>' +
            '<div class="pie-r">' + esc(CONFIG.mensajeRecibo) + '<div class="mt-2">' + UI.estado(pagado ? 'PAGADO' : 'PENDIENTE') + '</div></div></div>';
    }

    function pintarRecibo(r) {
        var pagado = r.estado_pago === 'PAGADO';
        $('#contRecibo').className = '';
        $('#contRecibo').innerHTML = htmlRecibo(r, '../') +
            '<div class="d-flex flex-wrap justify-content-center gap-2 mt-3">' +
            '<button class="btn-neon btn-sm" type="button" id="btnImprimir"><i class="bi bi-printer"></i> Imprimir / PDF</button>' +
            (r.cliente.correo ? '<a class="btn-neon btn-sm" id="btnCorreo" href="' + enlaceCorreo(r) + '"><i class="bi bi-envelope"></i> Enviar por correo</a>' : '') +
            (!pagado ? '<button class="btn-neon-fill btn-sm" type="button" data-cobrar="' + esc(r.id_pedido) + '"><i class="bi bi-cash-coin"></i> Cobrar ahora</button>' : '') +
            '</div>';
        $('#btnImprimir').addEventListener('click', function () { imprimir(r); });
    }

    /** Abre el programa de correo del equipo con el recibo en texto (el sitio es estático: no envía correos por sí mismo). */
    function enlaceCorreo(r) {
        var lineas = [CONFIG.nombre, 'Recibo ' + r.id_recibo + ' · Mesa ' + r.mesa_numero, ''];
        (r.items || []).forEach(function (it) { lineas.push(it.cantidad + ' x ' + it.nombre + '  ' + API.formatCOP(it.subtotal)); });
        lineas.push('', 'Subtotal: ' + API.formatCOP(r.subtotal), 'Impoconsumo: ' + API.formatCOP(r.impoconsumo));
        if (r.estado_pago === 'PAGADO') lineas.push('Propina: ' + API.formatCOP(r.propina));
        lineas.push('TOTAL: ' + API.formatCOP(r.total_cop), '', CONFIG.mensajeRecibo);
        return 'mailto:' + encodeURIComponent(r.cliente.correo) + '?subject=' + encodeURIComponent('Tu recibo de ' + CONFIG.nombre) + '&body=' + encodeURIComponent(lineas.join('\n'));
    }

    function imprimir(r) {
        var base = location.href.replace(/sistema\/[^/]*$/, '');
        var w = window.open('', '_blank', 'width=480,height=760');
        if (!w) { UI.toast('El navegador bloqueó la ventana de impresión.', 'error'); return; }
        w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Recibo ' + esc(r.id_recibo) + '</title>' +
            '<base href="' + esc(base) + '"><link rel="stylesheet" href="css/estilos.css"><link rel="stylesheet" href="css/sistema.css">' +
            '<style>body{background:#fff;padding:16px}.recibo{box-shadow:none;--noche-3:#fff;--noche-2:#f4f1ff;--texto-suave:#555;--borde:#ccc;color:#111}' +
            '.recibo .val,.recibo td{color:#111}.recibo .banda{background:#1b1048}.recibo .banda p{color:#ddd}@media print{.no-imp{display:none}}</style></head><body>' +
            htmlRecibo(r, '') + '<p class="no-imp" style="text-align:center;margin-top:14px"><button onclick="window.print()">Imprimir / Guardar PDF</button></p></body></html>');
        w.document.close();
    }

    // ------------------------------------------------------------ cobro
    function abrirCobro(idPedido) {
        API.getRecibo(idPedido).then(function (r) {
            if (!r.ok) { UI.toast('No se pudo cargar el recibo.', 'error'); return; }
            enCobro = r.recibo;
            metodo = null;
            $('#cobrarId').textContent = enCobro.id_pedido;
            $('#cobrarInfo').textContent = 'Mesa #' + enCobro.mesa_numero + ' · ' + enCobro.cliente.nombre + ' ' + enCobro.cliente.apellido;
            $('#metodosPago').innerHTML = Object.keys(METODOS).map(function (m) {
                var hab = CONFIG.metodos[m];
                return '<button type="button" class="metodo" data-metodo="' + m + '"' + (hab ? '' : ' disabled title="Deshabilitado por el gerente"') + '><i class="bi ' + METODOS[m][1] + '"></i>' + METODOS[m][0] + '</button>';
            }).join('');
            $$('#metodosPago .metodo').forEach(function (b) {
                b.addEventListener('click', function () {
                    metodo = b.getAttribute('data-metodo');
                    $$('#metodosPago .metodo').forEach(function (x) { x.classList.toggle('activo', x === b); });
                    $('#cajaCambio').hidden = metodo !== 'efectivo';
                    calcular();
                });
            });
            $('#cajaCambio').hidden = true;
            $('#efectivoRecibido').value = '';
            $('#conPropina').checked = false;
            calcular();
            UI.abrirModal('modalCobrar');
        });
    }

    function totalConPropina() {
        var propina = $('#conPropina').checked ? Math.round(enCobro.subtotal * CONFIG.propina / 100) : 0;
        return enCobro.subtotal + enCobro.impoconsumo + propina;
    }

    function calcular() {
        if (!enCobro) return;
        var total = totalConPropina();
        $('#cobrarTotal').textContent = API.formatCOP(total);
        var recibido = parseFloat($('#efectivoRecibido').value) || 0;
        var res = $('#resultadoCambio');
        if (metodo !== 'efectivo' || !recibido) { res.hidden = true; return; }
        var cambio = recibido - total;
        res.hidden = false;
        $('#etqCambio').textContent = cambio < 0 ? 'Falta por cobrar:' : 'Cambio a devolver:';
        $('#valorCambio').textContent = API.formatCOP(Math.abs(cambio));
        $('#valorCambio').classList.toggle('falta', cambio < 0);
    }
    $('#efectivoRecibido').addEventListener('input', calcular);
    $('#conPropina').addEventListener('change', calcular);

    $('#btnConfirmarPago').addEventListener('click', function () {
        if (!metodo) { UI.toast('Selecciona un método de pago.', 'error'); return; }
        var btn = this;
        btn.disabled = true;
        var id = enCobro.id_pedido;
        API.procesarPago(id, {
            metodo_pago: metodo, con_propina: $('#conPropina').checked, efectivo_recibido: parseFloat($('#efectivoRecibido').value) || 0
        }).then(function (r) {
            btn.disabled = false;
            if (!r.ok) { UI.toast(r.error || 'No se pudo registrar el pago.', 'error'); return; }
            UI.cerrarModal('modalCobrar');
            ultimoPagado = r.recibo;
            $('#cuerpoPagoOk').innerHTML = '<div class="exito"><div class="ico"><i class="bi bi-check-lg"></i></div><h3>¡Pago confirmado!</h3>' +
                '<p class="texto-suave mb-1">' + esc(id) + ' · Mesa #' + r.recibo.mesa_numero + '<br><i class="bi ' + METODOS[metodo][1] + '"></i> ' + METODOS[metodo][0] + '</p>' +
                (r.cambio > 0 ? '<p class="mb-1" style="color:var(--verde);font-weight:600">Cambio: ' + API.formatCOP(r.cambio) + '</p>' : '') +
                '<div class="codigo">Total cobrado: ' + API.formatCOP(r.recibo.total_cop) + '</div></div>';
            UI.abrirModal('modalPagoOk');
            enCobro = null;
            actualizarTotalDia();
            pintarCobros();
        });
    });

    $('#btnVerReciboPagado').addEventListener('click', function () {
        UI.cerrarModal('modalPagoOk');
        if (ultimoPagado) { nav.ir('recibo'); pintarRecibo(ultimoPagado); }
    });

    // ------------------------------------------------------------ reporte del día
    function pintarReporte() {
        API.getVentasDia().then(function (d) {
            if (!d.ok) return;
            var kpis = [['Ingresos del día', API.formatCOP(d.total_ventas), 'Turno actual', 'bi-cash-stack', true],
                        ['Pagos procesados', d.num_pedidos, 'Cobrados hoy', 'bi-receipt', false],
                        ['Ticket promedio', API.formatCOP(d.ticket_prom), 'Por pedido', 'bi-graph-up', false]];
            $('#kpisDia').innerHTML = kpis.map(function (k) {
                return '<div class="col-md-4"><div class="kpi"><i class="bi ' + k[3] + ' kpi-ico"></i><div class="kpi-etq">' + k[0] + '</div><div class="kpi-valor' + (k[4] ? ' oro' : '') + '">' + esc(k[1]) + '</div><div class="kpi-sub">' + k[2] + '</div></div></div>';
            }).join('');
            // Horas de servicio según configuración (por defecto 5 p. m. a 12 a. m.)
            var ini = parseInt(CONFIG.apertura, 10) || 17;
            var fin = parseInt(CONFIG.cierre, 10);
            var horas = [];
            for (var h = ini; horas.length < 24; h = (h + 1) % 24) { horas.push(h); if (h === fin) break; }
            Object.keys(d.por_hora).forEach(function (hh) { if (horas.indexOf(+hh) === -1) horas.push(+hh); });
            GRAFICAS.barras('graficaHoras', horas.map(function (x) { return x + 'h'; }), horas.map(function (x) { return d.por_hora[x] || 0; }),
                { formato: API.formatCOP, formatoEje: function (v) { return '$' + (v / 1000) + 'k'; } });
            var met = Object.keys(d.metodos);
            GRAFICAS.dona('graficaMetodos', met.map(function (m) { return METODOS[m] ? METODOS[m][0] : m; }), met.map(function (m) { return d.metodos[m]; }));
            var lista = d.top_bebidas, max = lista.length ? lista[0].cantidad : 1;
            $('#topHoy').innerHTML = lista.length ? lista.map(function (b, i) {
                return '<div class="fila"><span class="pos' + (i === 0 ? ' oro' : '') + '">' + (i + 1) + '</span><span class="nombre">' + esc(b.nombre) + '</span>' +
                    '<span class="barra"><span style="width:' + Math.round(b.cantidad / max * 100) + '%"></span></span><span class="val">' + b.cantidad + '</span></div>';
            }).join('') : '<p class="texto-suave text-center py-3 mb-0">Sin ventas hoy todavía.</p>';
        });
    }

    $('#btnCsvVentas').addEventListener('click', function () {
        var hoy = AD_DATOS.fechaLocal(new Date());
        API.descargarCSV('ventas', { desde: hoy, hasta: hoy }).then(function (r) {
            if (r && r.ok) UI.toast('Reporte descargado (' + r.filas + ' ventas).', 'ok'); else UI.toast('No se pudo exportar.', 'error');
        });
    });

    // ------------------------------------------------------------ historial
    function pintarHistorial() {
        API.getRecibos({ estado: 'PAGADO' }).then(function (r) {
            var lista = r.ok ? r.recibos.slice().sort(function (a, b) { return a.fecha_pago < b.fecha_pago ? 1 : -1; }) : [];
            $('#tablaPagos').innerHTML = lista.length ? lista.map(function (x) {
                return '<tr><td class="idt">' + esc(x.id_recibo) + '</td><td>' + API.formatFecha(x.fecha_pago) + '</td>' +
                    '<td><strong class="text-white">' + esc(x.cliente.nombre + ' ' + x.cliente.apellido) + '</strong><br><small>Mesa #' + x.mesa_numero + '</small></td>' +
                    '<td>' + esc(x.cliente.correo || '—') + '</td><td><i class="bi ' + (METODOS[x.metodo_pago] ? METODOS[x.metodo_pago][1] : 'bi-cash') + '"></i> ' + esc(METODOS[x.metodo_pago] ? METODOS[x.metodo_pago][0] : x.metodo_pago) + '</td>' +
                    '<td class="num">' + API.formatCOP(x.subtotal) + '</td><td class="num">' + API.formatCOP(x.impoconsumo) + '</td><td class="num">' + API.formatCOP(x.propina) + '</td>' +
                    '<td class="num" style="color:var(--oro);font-weight:600">' + API.formatCOP(x.total_cop) + '</td>' +
                    '<td><button class="btn-icono" data-recibo="' + esc(x.id_pedido) + '" title="Ver recibo" aria-label="Ver recibo"><i class="bi bi-receipt"></i></button></td></tr>';
            }).join('') : '<tr><td colspan="10">' + UI.vacio('bi-journal', 'Sin pagos registrados', 'Los cobros confirmados aparecerán aquí.') + '</td></tr>';
        });
    }
})();
