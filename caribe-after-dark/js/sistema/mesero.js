/**
 * Caribe After Dark — Módulo Mesero
 * Archivo: js/sistema/mesero.js
 *
 * Proceso: registrar cliente y mesa → elegir bebidas → confirmar → el pedido
 * entra a la cola FIFO del bartender y genera el recibo anticipado en caja →
 * cuando el bartender lo marca LISTO, el mesero lo recoge y lo marca ENTREGADO.
 */
(function () {
    'use strict';

    var esc = UI.esc, $ = UI.$, $$ = UI.$$;
    var SESION = null;
    var CONFIG = null;
    var productos = [];
    var estado = { seleccion: {}, categoria: '', busqueda: '' };
    var nav = null;

    API.verificarSesion('mesero').then(function (s) {
        if (!s) return;
        SESION = s;
        UI.iniciarCabecera(s);
        UI.initModales();
        return API.getConfig().then(function (r) {
            CONFIG = r.config;
            $('#cliMesa').max = CONFIG.mesas;
            $('#errorMesa').textContent = 'Indica una mesa entre 1 y ' + CONFIG.mesas + '.';
            pintarFiltros();
            nav = UI.initPestanas(function (id) {
                if (id === 'mis-pedidos') pintarMisPedidos();
                if (id === 'historial') pintarHistorial();
            });
            cargarMenu();
            actualizarAvisos();
            UI.alCambiarDatos(function () {
                actualizarAvisos();
                if (nav.actual() === 'mis-pedidos') pintarMisPedidos();
                if (nav.actual() === 'tomar') cargarMenu();
            }, 10000);
        });
    });

    // ------------------------------------------------------------ carta
    function pintarFiltros() {
        var cats = [['', 'Todo', 'bi-grid']].concat(Object.keys(AD_DATOS.CATEGORIAS).map(function (k) {
            return [k, AD_DATOS.CATEGORIAS[k].nombre, AD_DATOS.CATEGORIAS[k].bi];
        }));
        $('#filtrosCategoria').innerHTML = cats.map(function (c) {
            return '<button type="button" class="filtro' + (c[0] === estado.categoria ? ' activo' : '') + '" data-cat="' + c[0] + '"><i class="bi ' + c[2] + '"></i> ' + esc(c[1]) + '</button>';
        }).join('');
        $$('#filtrosCategoria .filtro').forEach(function (b) {
            b.addEventListener('click', function () {
                estado.categoria = b.getAttribute('data-cat');
                $$('#filtrosCategoria .filtro').forEach(function (x) { x.classList.toggle('activo', x === b); });
                pintarMenu();
            });
        });
        $('#buscarBebida').addEventListener('input', function (e) {
            estado.busqueda = e.target.value.trim().toLowerCase();
            pintarMenu();
        });
    }

    function cargarMenu() {
        return API.getProductos(false).then(function (r) {
            productos = r.ok ? r.productos : [];
            // Si el gerente deshabilitó una bebida seleccionada, se retira de la selección.
            Object.keys(estado.seleccion).forEach(function (id) {
                var p = productos.find(function (x) { return x.id === id; });
                if (!p || !p.disp) delete estado.seleccion[id];
                else estado.seleccion[id].precio = p.precio;
            });
            pintarMenu();
            pintarResumen();
        });
    }

    function pintarMenu() {
        var q = estado.busqueda;
        var lista = productos.filter(function (p) {
            return (!estado.categoria || p.cat === estado.categoria) &&
                (!q || p.nombre.toLowerCase().indexOf(q) !== -1 || p.id.toLowerCase().indexOf(q) !== -1);
        }).sort(function (a, b) { return b.disp - a.disp; });
        var grid = $('#menuBebidas');
        if (!lista.length) {
            grid.innerHTML = '<div style="grid-column:1/-1">' + UI.vacio('bi-search', 'Sin bebidas', 'Intenta con otro filtro o búsqueda.') + '</div>';
            return;
        }
        grid.innerHTML = lista.map(function (p) {
            var sel = estado.seleccion[p.id];
            var aviso = '';
            if (p.cat !== 'coctel' && p.disp) {
                if (p.nivel_stock === 'critico') aviso = '<span class="aviso-stock critico">⚠ ' + p.stock + ' uds</span>';
                else if (p.nivel_stock === 'bajo') aviso = '<span class="aviso-stock bajo">↓ ' + p.stock + ' uds</span>';
            }
            if (!p.disp) aviso = '<span class="aviso-stock critico">No disponible</span>';
            return '<div class="beb-card' + (sel ? ' seleccionada' : '') + (p.disp ? '' : ' no-disp') + '" data-id="' + esc(p.id) + '"' +
                (p.disp ? ' tabindex="0" role="button" aria-pressed="' + (sel ? 'true' : 'false') + '"' : ' aria-disabled="true"') + '>' +
                aviso + '<span class="check"><i class="bi bi-check-lg"></i></span>' +
                '<img class="pixel" src="' + UI.img(p) + '" alt="' + esc(p.nombre) + '" loading="lazy">' +
                '<div class="cuerpo"><div class="nombre">' + esc(p.nombre) + '</div>' +
                '<div class="codigo">' + esc(p.id) + ' · ' + esc(AD_DATOS.CATEGORIAS[p.cat] ? AD_DATOS.CATEGORIAS[p.cat].nombre : p.cat) + '</div>' +
                '<div class="precio">' + API.formatCOP(p.precio) + '</div>' +
                '<div class="cantidad"><button type="button" data-delta="-1" aria-label="Quitar uno">−</button>' +
                '<span>' + (sel ? sel.cantidad : 1) + '</span><button type="button" data-delta="1" aria-label="Agregar uno">+</button></div>' +
                '</div></div>';
        }).join('');
        $$('.beb-card', grid).forEach(function (card) {
            var id = card.getAttribute('data-id');
            card.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-delta]');
                if (btn) { e.stopPropagation(); cambiarCantidad(id, parseInt(btn.getAttribute('data-delta'), 10)); return; }
                alternar(id);
            });
            card.addEventListener('keydown', function (e) {
                if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); alternar(id); }
            });
        });
    }

    function alternar(id) {
        var p = productos.find(function (x) { return x.id === id; });
        if (!p || !p.disp) return;
        if (estado.seleccion[id]) delete estado.seleccion[id];
        else estado.seleccion[id] = { id: p.id, nombre: p.nombre, precio: p.precio, cantidad: 1, imagen: p.imagen };
        pintarMenu();
        pintarResumen();
    }

    function cambiarCantidad(id, delta) {
        var it = estado.seleccion[id];
        if (!it) return;
        var nueva = it.cantidad + delta;
        if (nueva <= 0) delete estado.seleccion[id];
        else if (nueva > CONFIG.maxCantidad) { UI.toast('Máximo ' + CONFIG.maxCantidad + ' unidades por bebida.', 'error'); return; }
        else it.cantidad = nueva;
        pintarMenu();
        pintarResumen();
    }

    function itemsSeleccion() { return Object.keys(estado.seleccion).map(function (k) { return estado.seleccion[k]; }); }

    function pintarResumen() {
        var items = itemsSeleccion();
        var hay = items.length > 0;
        $('#barraPedido').classList.toggle('visible', hay);
        $('#panelSeleccion').hidden = !hay;
        var suma = items.reduce(function (a, it) { return a + it.precio * it.cantidad; }, 0);
        $('#totalPedido').textContent = API.formatCOP(suma);
        $('#subtotalSeleccion').textContent = API.formatCOP(suma);
        $('#chipsPedido').innerHTML = items.map(function (it) {
            return '<span class="chip"><b>' + it.cantidad + '×</b>' + esc(it.nombre) + '</span>';
        }).join('');
        $('#listaSeleccion').innerHTML = items.map(function (it) {
            return '<div class="fila"><span>' + esc(it.nombre) + ' <span class="texto-suave">×' + it.cantidad + '</span></span><b>' + API.formatCOP(it.precio * it.cantidad) + '</b></div>';
        }).join('');
    }

    // ------------------------------------------------------------ validación y envío
    function validarCliente() {
        var ok = true;
        function marcar(id, valido) {
            $(id).classList.toggle('is-invalid', !valido);
            if (!valido && ok) $(id).focus();
            ok = ok && valido;
        }
        marcar('#cliNombre', $('#cliNombre').value.trim().length >= 2);
        marcar('#cliApellido', $('#cliApellido').value.trim().length >= 2);
        var correo = $('#cliCorreo').value.trim();
        marcar('#cliCorreo', !correo || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo));
        var mesa = parseInt($('#cliMesa').value, 10);
        marcar('#cliMesa', mesa >= 1 && mesa <= CONFIG.mesas);
        return ok;
    }
    ['#cliNombre', '#cliApellido', '#cliCorreo', '#cliMesa'].forEach(function (id) {
        $(id).addEventListener('input', function () { $(id).classList.remove('is-invalid'); });
    });

    $('#btnEnviar').addEventListener('click', function () {
        var items = itemsSeleccion();
        if (!items.length) { UI.toast('Selecciona al menos una bebida.', 'error'); return; }
        if (!validarCliente()) { UI.toast('Revisa los datos del cliente.', 'error'); return; }
        var suma = items.reduce(function (a, it) { return a + it.precio * it.cantidad; }, 0);
        $('#resumenConfirmar').innerHTML =
            '<div class="d-flex justify-content-between mb-3"><div><div class="idp" style="font-family:Cinzel,serif;color:var(--oro)">Mesa #' + esc($('#cliMesa').value) + '</div>' +
            '<div class="text-white fw-semibold">' + esc($('#cliNombre').value.trim() + ' ' + $('#cliApellido').value.trim()) + '</div></div>' +
            '<div class="text-end texto-suave small">Mesero: ' + esc(SESION.nombre.split(' ')[0]) + '<br>' + new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + '</div></div>' +
            '<div class="seleccion-lista">' + items.map(function (it) {
                return '<div class="fila"><span><img class="pixel me-2" src="' + UI.img(it) + '" alt="" width="26" height="24" style="border-radius:5px">' + esc(it.nombre) + ' <span class="texto-suave">×' + it.cantidad + '</span></span><b>' + API.formatCOP(it.precio * it.cantidad) + '</b></div>';
            }).join('') + '</div>' +
            '<div class="d-flex justify-content-between align-items-center mt-3 pt-2" style="border-top:1px solid var(--borde)"><span class="texto-suave">Total del pedido</span>' +
            '<strong style="font-family:Cinzel,serif;color:var(--oro);font-size:1.25rem">' + API.formatCOP(suma) + '</strong></div>' +
            ($('#cliNotas').value.trim() ? '<p class="small mt-2 mb-0" style="color:var(--ambar)"><i class="bi bi-sticky"></i> ' + esc($('#cliNotas').value.trim()) + '</p>' : '') +
            '<p class="small texto-suave text-center mt-3 mb-0"><i class="bi bi-lightning-charge" style="color:var(--cian)"></i> Se enviará al bartender y a la caja al mismo tiempo.</p>';
        UI.abrirModal('modalConfirmarPedido');
    });

    $('#btnConfirmarPedido').addEventListener('click', function () {
        var btn = this;
        btn.disabled = true;
        var items = itemsSeleccion();
        var payload = {
            cliente: {
                nombre: $('#cliNombre').value.trim(), apellido: $('#cliApellido').value.trim(),
                correo: $('#cliCorreo').value.trim(), personas: parseInt($('#cliPersonas').value, 10) || 1
            },
            mesa_numero: parseInt($('#cliMesa').value, 10),
            notas: $('#cliNotas').value.trim(),
            items: items.map(function (it) { return { id_producto: it.id, nombre: it.nombre, cantidad: it.cantidad, precio_unitario: it.precio }; })
        };
        API.crearPedido(payload).then(function (r) {
            btn.disabled = false;
            UI.cerrarModal('modalConfirmarPedido');
            if (!r.ok) { UI.toast(r.error || 'No se pudo enviar el pedido.', 'error'); cargarMenu(); return; }
            $('#cuerpoExito').innerHTML = '<div class="exito"><div class="ico"><i class="bi bi-check-lg"></i></div><h3>¡Pedido enviado!</h3>' +
                '<p class="texto-suave mb-1">' + esc(payload.cliente.nombre) + ' · Mesa <strong class="text-white">#' + payload.mesa_numero + '</strong> · ' + items.length + ' bebida(s)</p>' +
                '<div class="codigo">' + esc(r.pedido.id_pedido) + '</div></div>';
            UI.abrirModal('modalExito');
            limpiar();
            actualizarAvisos();
        });
    });

    $('#btnOtroPedido').addEventListener('click', function () {
        UI.cerrarModal('modalExito');
        nav.ir('mis-pedidos');
    });

    function limpiar() {
        ['#cliNombre', '#cliApellido', '#cliCorreo', '#cliMesa', '#cliNotas'].forEach(function (id) { $(id).value = ''; });
        $('#cliPersonas').value = '1';
        estado.seleccion = {};
        cargarMenu();
    }

    // ------------------------------------------------------------ seguimiento
    var PASOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO'];
    var ETIQUETAS = { PENDIENTE: 'En cola', EN_PREPARACION: 'Preparando', LISTO: 'Listo', ENTREGADO: 'Entregado' };

    function chipsItems(items) {
        return (items || []).map(function (it) {
            return '<span class="chip"><img class="pixel" src="' + UI.img(it) + '" alt=""><b>' + it.cantidad + '</b> ' + esc(it.nombre) + '</span>';
        }).join('');
    }

    function pintarMisPedidos() {
        API.getPedidos().then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); return; }
            var activos = r.pedidos.filter(function (p) { return p.estado !== 'PAGADO'; }).reverse();
            var cont = $('#listaPedidos');
            if (!activos.length) { cont.innerHTML = '<div class="panel">' + UI.vacio('bi-hourglass', 'Sin pedidos activos', 'Los pedidos que envíes aparecerán aquí con su estado en tiempo real.') + '</div>'; return; }
            cont.innerHTML = activos.map(function (p) {
                var idx = PASOS.indexOf(p.estado);
                var seguimiento = PASOS.map(function (paso, i) {
                    var cls = i < idx ? 'hecho' : i === idx ? 'actual hecho' : '';
                    return '<div class="paso-e ' + cls + '"><div class="punto">' + (i <= idx ? '<i class="bi bi-check"></i>' : i + 1) + '</div><div class="etq">' + ETIQUETAS[paso] + '</div></div>';
                }).join('');
                var accion = p.estado === 'LISTO'
                    ? '<button class="btn-neon-fill btn-sm" data-entregar="' + esc(p.id_pedido) + '"><i class="bi bi-box-arrow-right"></i> Marcar entregado</button>'
                    : p.estado === 'ENTREGADO' ? '<span class="texto-suave small"><i class="bi bi-cash-coin"></i> Esperando cobro en caja</span>'
                    : '<span class="texto-suave small">' + (p.estado === 'PENDIENTE' ? '<i class="bi bi-hourglass-split"></i> En cola del bartender' : '<i class="bi bi-fire"></i> Preparando...') + '</span>';
                return '<article class="pedido-card' + (p.estado === 'LISTO' ? ' listo' : '') + '">' +
                    '<div class="cab"><div><div class="idp">' + esc(p.id_pedido) + '</div><div class="cliente">' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</div></div>' +
                    '<div class="meta"><div class="text-white">Mesa #' + p.mesa_numero + '</div>' + API.formatHora(p.timestamp_creacion) + '</div></div>' +
                    '<div class="seguimiento">' + seguimiento + '</div>' +
                    '<div class="cuerpo"><div class="items">' + chipsItems(p.items) + '</div>' +
                    (p.notas ? '<div class="notas"><i class="bi bi-sticky"></i> ' + esc(p.notas) + '</div>' : '') +
                    '<div class="pie"><span class="total">' + API.formatCOP(p.total_cop) + '</span>' + accion + '</div></div></article>';
            }).join('');
        });
    }

    function marcarEntregado(id) {
        API.cambiarEstadoPedido(id, 'ENTREGADO').then(function (r) {
            if (!r.ok) UI.toast(r.error || 'No se pudo marcar como entregado.', 'error');
            else UI.toast('Pedido ' + id + ' entregado.', 'ok');
            actualizarAvisos();
            if (nav.actual() === 'mis-pedidos') pintarMisPedidos();
        });
    }

    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-entregar]');
        if (b) marcarEntregado(b.getAttribute('data-entregar'));
    });

    var listosConocidos = null;
    function actualizarAvisos() {
        API.getPedidos().then(function (r) {
            if (!r.ok) return;
            var activos = r.pedidos.filter(function (p) { return p.estado !== 'PAGADO'; });
            var listos = activos.filter(function (p) { return p.estado === 'LISTO'; });
            // Notificación cuando el bartender marca un pedido como listo.
            var ids = listos.map(function (p) { return p.id_pedido; });
            if (listosConocidos) {
                listos.filter(function (p) { return listosConocidos.indexOf(p.id_pedido) === -1; }).forEach(function (p) {
                    UI.toast('Pedido ' + p.id_pedido + ' listo para recoger · Mesa #' + p.mesa_numero, 'ok');
                });
            }
            listosConocidos = ids;
            $('#insigniaActivos').textContent = activos.length || '';
            $('#insigniaListos').innerHTML = listos.length ? '<i class="bi bi-bell-fill"></i> ' + listos.length : '';
            $('#alertaListos').classList.toggle('visible', listos.length > 0);
            $('#listaListos').innerHTML = listos.map(function (p) {
                return '<div class="fila"><span><strong class="text-white">' + esc(p.id_pedido) + '</strong> <span class="texto-suave">· Mesa #' + p.mesa_numero + '</span></span>' +
                    '<button class="btn-neon btn-sm" data-entregar="' + esc(p.id_pedido) + '">Recoger</button></div>';
            }).join('');
        });
    }

    function pintarHistorial() {
        API.getPedidos({ estado: 'PAGADO' }).then(function (r) {
            var cont = $('#listaHistorial');
            var lista = r.ok ? r.pedidos.slice().reverse() : [];
            if (!lista.length) { cont.innerHTML = '<div class="panel">' + UI.vacio('bi-journal', 'Historial vacío', 'Los pedidos pagados aparecerán aquí.') + '</div>'; return; }
            cont.innerHTML = lista.map(function (p) {
                return '<article class="pedido-card"><div class="cab"><div><div class="idp">' + esc(p.id_pedido) + '</div><div class="cliente">' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</div></div>' +
                    '<div class="meta"><div>Mesa #' + p.mesa_numero + '</div>' + UI.estado('PAGADO') + '</div></div>' +
                    '<div class="cuerpo"><div class="items">' + chipsItems(p.items) + '</div><div class="pie"><span class="total">' + API.formatCOP(p.total_cop) + '</span>' +
                    '<span class="texto-suave small">' + API.formatFecha(p.timestamp_creacion) + '</span></div></div></article>';
            }).join('');
        });
    }
})();
