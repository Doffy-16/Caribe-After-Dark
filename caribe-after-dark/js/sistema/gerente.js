/**
 * Caribe After Dark — Panel del Gerente (administrador)
 * Archivo: js/sistema/gerente.js
 *
 * Control total: resumen y análisis de ventas, gestión del personal, carta de
 * bebidas (con su ilustración), seguimiento de pedidos, inventario de bebidas e
 * ingredientes, ventas, reportes CSV y configuración del negocio.
 */
(function () {
    'use strict';

    var esc = UI.esc, $ = UI.$, $$ = UI.$$;
    var SESION = null;
    var nav = null;
    var CAT = AD_DATOS.CATEGORIAS;
    var METODOS = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', nequi: 'Nequi', daviplata: 'Daviplata', transfiya: 'Transfiya', mixto: 'Mixto' };
    var TITULOS = {
        dashboard: ['Resumen del bar', 'Indicadores del día calculados con las ventas registradas.'],
        analisis: ['Análisis de ventas', 'Tendencias del período, horas pico y bebidas más vendidas.'],
        usuarios: ['Gestión del personal', 'Crea, edita, activa o desactiva a los empleados del bar.'],
        catalogo: ['Carta de bebidas', 'Agrega, edita o retira bebidas; los cambios aparecen en la carta del sitio.'],
        pedidos: ['Pedidos', 'Seguimiento de cada pedido y su estado.'],
        inventario: ['Inventario', 'Existencias de bebidas directas e ingredientes, con alertas de reposición.'],
        ventas: ['Ventas y transacciones', 'Historial de cobros con filtros por fecha.'],
        reportes: ['Reportes', 'Descarga la información en CSV para análisis y auditoría.'],
        configuracion: ['Configuración', 'Datos del negocio, impuestos, métodos de pago y seguridad.']
    };

    function kpi(etq, valor, sub, icono, oro) {
        return '<div class="kpi"><i class="bi ' + icono + ' kpi-ico"></i><div class="kpi-etq">' + esc(etq) + '</div><div class="kpi-valor' + (oro ? ' oro' : '') + '">' + esc(valor) + '</div><div class="kpi-sub">' + esc(sub || '') + '</div></div>';
    }
    function ranking(lista) {
        var max = lista.length ? lista[0].cantidad : 1;
        return lista.length ? lista.map(function (b, i) {
            return '<div class="fila"><span class="pos' + (i === 0 ? ' oro' : '') + '">' + (i + 1) + '</span><span class="nombre">' + esc(b.nombre) + '</span>' +
                '<span class="barra"><span style="width:' + Math.round(b.cantidad / max * 100) + '%"></span></span><span class="val">' + b.cantidad + '</span></div>';
        }).join('') : '<p class="texto-suave text-center py-3 mb-0">Sin ventas en el período.</p>';
    }
    function nombreCat(c) { return CAT[c] ? CAT[c].nombre : c; }
    var moneda = function (v) { return API.formatCOP(v); };
    var monedaCorta = function (v) { return v >= 1000000 ? '$' + (v / 1000000).toFixed(1) + 'M' : '$' + Math.round(v / 1000) + 'k'; };

    API.verificarSesion('gerente').then(function (s) {
        if (!s) return;
        SESION = s;
        UI.iniciarCabecera(s);
        UI.initModales();
        $('#fechaHoy').textContent = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
        prepararCatalogo();
        nav = UI.initPestanas(function (id) {
            var t = TITULOS[id];
            if (t) { $('#tituloSeccion').textContent = t[0]; $('#subtituloSeccion').textContent = t[1]; }
            ({ dashboard: pintarResumen, analisis: pintarAnalisis, usuarios: pintarPersonal, catalogo: pintarCatalogo,
               pedidos: pintarPedidos, inventario: pintarInventario, ventas: pintarVentas, reportes: pintarReportes,
               configuracion: pintarConfig })[id]();
        });
        actualizarInsignias();
        UI.alCambiarDatos(function () {
            actualizarInsignias();
            var id = nav.actual();
            if (id === 'dashboard') pintarResumen();
            if (id === 'pedidos') pintarPedidos();
            if (id === 'inventario') pintarInventario();
        }, 15000);
    });

    document.addEventListener('click', function (e) {
        var ir = e.target.closest('[data-ir]');
        if (ir) nav.ir(ir.getAttribute('data-ir'));
        var csv = e.target.closest('[data-csv]');
        if (csv) API.descargarCSV(csv.getAttribute('data-csv')).then(function (r) {
            if (r && r.ok) UI.toast('Reporte descargado (' + r.filas + ' filas).', 'ok'); else UI.toast((r && r.error) || 'No se pudo exportar.', 'error');
        });
    });

    function actualizarInsignias() {
        API.getAlertasStock().then(function (r) { $('#insigniaInventario').textContent = r.ok && r.total_criticos ? r.total_criticos : ''; });
        API.getConteoUsuarios().then(function (r) {
            if (!r.ok) return;
            var n = r.conteo.mesero + r.conteo.bartender + r.conteo.cajero;
            $('#insigniaPersonal').textContent = n || '';
        });
    }

    // ═══════════════════════════════════════ RESUMEN
    function pintarResumen() {
        API.getEstadisticasDashboard().then(function (d) {
            if (!d.ok) return;
            $('#kpisResumen').innerHTML = [
                kpi('Ventas hoy', moneda(d.ventas_hoy), d.pagados_hoy + ' cobro(s) confirmados', 'bi-cash-stack', true),
                kpi('Pedidos hoy', d.pedidos_hoy, d.pedidos_activos + ' activos · ' + d.en_preparacion + ' en preparación', 'bi-receipt'),
                kpi('Ticket promedio', moneda(d.ticket_promedio), 'Por cobro de hoy', 'bi-graph-up'),
                kpi('Stock bajo', d.stock_critico + d.ingredientes_criticos, d.stock_critico + ' bebidas · ' + d.ingredientes_criticos + ' ingredientes', 'bi-exclamation-triangle')
            ].map(function (h) { return '<div class="col-6 col-xl-3">' + h + '</div>'; }).join('');
        });
        API.getAlertasStock().then(function (a) {
            var cont = $('#alertaStock');
            if (!a.ok || !a.total_criticos) { cont.innerHTML = ''; return; }
            cont.innerHTML = '<div class="alerta-stock"><h3><i class="bi bi-exclamation-octagon"></i> ' + a.total_criticos + ' ítem(s) en nivel crítico — requieren reposición</h3>' +
                '<div class="d-flex flex-wrap gap-2">' +
                a.bebidas_criticas.map(function (b) { return '<span class="chip"><i class="bi bi-cup"></i> ' + esc(b.nombre) + ' — <b>' + b.stock + '</b> uds</span>'; }).join('') +
                a.ingredientes_criticos.map(function (i) { return '<span class="chip"><i class="bi bi-basket"></i> ' + esc(i.nombre) + ' — <b>' + i.stock + '</b> ' + esc(i.unidad) + '</span>'; }).join('') +
                '</div><button class="btn-neon btn-sm mt-3" type="button" data-ir="inventario">Ir al inventario <i class="bi bi-arrow-right"></i></button></div>';
        });
        API.getAnalisis(7).then(function (a) {
            if (!a.ok) return;
            GRAFICAS.barras('graficaSemana', a.etiquetas, a.valores, { formato: moneda, formatoEje: monedaCorta, resaltarUltimo: true });
            var cats = Object.keys(a.categorias);
            GRAFICAS.dona('graficaCategorias', cats.map(nombreCat), cats.map(function (c) { return a.categorias[c]; }), { formato: moneda });
        });
        Promise.all([API.getPedidos(), API.getRecibos()]).then(function (res) {
            var recibos = {};
            (res[1].recibos || []).forEach(function (r) { recibos[r.id_pedido] = r; });
            var recientes = (res[0].pedidos || []).slice().reverse().slice(0, 6);
            $('#tablaRecientes').innerHTML = recientes.length ? recientes.map(function (p) {
                var r = recibos[p.id_pedido];
                return '<tr><td class="idt">' + esc(p.id_pedido) + '</td><td>' + API.formatHora(p.timestamp_creacion) + '</td>' +
                    '<td><strong class="text-white">' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</strong> <small>Mesa ' + p.mesa_numero + '</small></td>' +
                    '<td>' + esc(p.nombre_mesero) + '</td><td>' + (r && r.metodo_pago ? esc(METODOS[r.metodo_pago] || r.metodo_pago) : '<span class="texto-suave">Pendiente</span>') + '</td>' +
                    '<td class="num" style="color:var(--oro)">' + moneda(r ? r.total_cop : p.total_cop) + '</td><td>' + UI.estado(p.estado) + '</td></tr>';
            }).join('') : '<tr><td colspan="7">' + UI.vacio('bi-receipt', 'Sin pedidos', 'Aún no hay pedidos registrados.') + '</td></tr>';
        });
    }

    // ═══════════════════════════════════════ ANÁLISIS
    var diasAnalisis = 7;
    $$('#rangoAnalisis .filtro').forEach(function (b) {
        b.addEventListener('click', function () {
            diasAnalisis = parseInt(b.getAttribute('data-dias'), 10);
            $$('#rangoAnalisis .filtro').forEach(function (x) { x.classList.toggle('activo', x === b); });
            pintarAnalisis();
        });
    });

    function pintarAnalisis() {
        API.getAnalisis(diasAnalisis).then(function (a) {
            if (!a.ok) return;
            $('#kpisAnalisis').innerHTML = [
                kpi('Ingresos del período', moneda(a.ingresos), 'Últimos ' + a.dias + ' días', 'bi-cash-stack', true),
                kpi('Cobros', a.pagados, 'Pedidos pagados', 'bi-receipt'),
                kpi('Ticket promedio', moneda(a.ticket_promedio), 'Por cobro', 'bi-graph-up'),
                kpi('Empleados activos', a.empleados_activos, 'En el sistema', 'bi-people')
            ].map(function (h) { return '<div class="col-6 col-xl-3">' + h + '</div>'; }).join('');
            GRAFICAS.linea('graficaIngresos', a.etiquetas, a.valores, { formato: moneda, formatoEje: monedaCorta });
            var horas = Object.keys(a.horas).map(Number).sort(function (x, y) { return ((x + 7) % 24) - ((y + 7) % 24); });
            GRAFICAS.barras('graficaHoras', horas.map(function (h) { return h + 'h'; }), horas.map(function (h) { return a.horas[h]; }), { formato: function (v) { return v + ' pedidos'; } });
            var met = Object.keys(a.metodos);
            GRAFICAS.dona('graficaMetodos', met.map(function (m) { return METODOS[m] || m; }), met.map(function (m) { return a.metodos[m]; }));
            $('#topAnalisis').innerHTML = ranking(a.top_bebidas);
        });
    }

    // ═══════════════════════════════════════ PERSONAL
    var editandoEmpleado = null;
    var ROL_ICONO = { gerente: 'bi-shield-lock', mesero: 'bi-journal-text', bartender: 'bi-cup-straw', cajero: 'bi-cash-coin' };

    function pintarPersonal() {
        API.getUsuarios().then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); return; }
            var usuarios = r.usuarios;
            $('#conteoRoles').innerHTML = ['mesero', 'bartender', 'cajero'].map(function (rol) {
                var n = usuarios.filter(function (u) { return u.rol === rol && u.activo; }).length;
                return '<div class="col-4">' + kpi(rol.charAt(0).toUpperCase() + rol.slice(1) + 's', n, 'Activos', ROL_ICONO[rol]) + '</div>';
            }).join('');
            var empleados = usuarios.filter(function (u) { return u.rol !== 'gerente'; });
            $('#gridEmpleados').innerHTML = empleados.length ? empleados.map(function (u) {
                var ini = ((u.nombre || '?').charAt(0) + (u.apellido || '').charAt(0)).toUpperCase();
                return '<div class="col-md-6 col-xl-4"><div class="emp-card' + (u.activo ? '' : ' inactivo') + '">' +
                    '<div class="top"><div class="avatar">' + esc(ini) + '</div><div><div class="nombre">' + esc(u.nombre + ' ' + u.apellido) + '</div>' +
                    '<div class="usuario">@' + esc(u.usuario) + '</div><div class="mt-1 d-flex gap-1 flex-wrap"><span class="etiqueta-rol m-0"><i class="bi ' + ROL_ICONO[u.rol] + '"></i> ' + esc(u.rol) + '</span>' +
                    '<span class="estado ' + (u.activo ? 'estado-activo' : 'estado-inactivo') + '">' + (u.activo ? 'Activo' : 'Inactivo') + '</span></div></div></div>' +
                    '<div class="meta"><i class="bi bi-envelope"></i> ' + esc(u.correo || 'Sin correo') + '<br><i class="bi bi-calendar3"></i> Registro: ' +
                    (u.fecha_registro ? new Date(u.fecha_registro).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—') +
                    (u.ultimo_acceso ? '<br><i class="bi bi-door-open"></i> Último acceso: ' + API.formatFecha(u.ultimo_acceso) : '') + '</div>' +
                    '<div class="acciones">' +
                    '<button class="btn-icono" type="button" data-emp-editar="' + esc(u.id_usuario) + '" title="Editar" aria-label="Editar empleado"><i class="bi bi-pencil"></i></button>' +
                    '<button class="btn-icono' + (u.activo ? ' peligro' : '') + '" type="button" data-emp-estado="' + esc(u.id_usuario) + '" data-activo="' + (u.activo ? 1 : 0) + '" title="' + (u.activo ? 'Desactivar' : 'Reactivar') + '" aria-label="' + (u.activo ? 'Desactivar' : 'Reactivar') + ' empleado"><i class="bi ' + (u.activo ? 'bi-person-dash' : 'bi-person-check') + '"></i></button>' +
                    '<button class="btn-icono peligro" type="button" data-emp-eliminar="' + esc(u.id_usuario) + '" data-nombre="' + esc(u.nombre + ' ' + u.apellido) + '" title="Eliminar" aria-label="Eliminar empleado"><i class="bi bi-trash"></i></button>' +
                    '</div></div></div>';
            }).join('') : '<div class="col-12"><div class="panel">' + UI.vacio('bi-people', 'Sin empleados registrados', 'Usa «Añadir empleado» para comenzar.') + '</div></div>';
            $('#resetEmpleado').innerHTML = '<option value="">— Seleccione —</option>' + empleados.map(function (u) {
                return '<option value="' + esc(u.id_usuario) + '">' + esc(u.nombre + ' ' + u.apellido) + ' (' + esc(u.rol) + ')' + (u.activo ? '' : ' — inactivo') + '</option>';
            }).join('');
        });
    }

    function abrirEmpleado(u) {
        editandoEmpleado = u ? u.id_usuario : null;
        $('#tituloEmpleado').textContent = u ? 'Editar empleado' : 'Añadir empleado';
        $('#empNombre').value = u ? u.nombre : '';
        $('#empApellido').value = u ? u.apellido : '';
        $('#empCedula').value = u ? u.cedula || '' : '';
        $('#empRol').value = u ? u.rol : '';
        $('#empRol').disabled = !!u;
        $('#empUsuario').value = u ? u.usuario : '';
        $('#empUsuario').disabled = !!u;
        $('#empCorreo').value = u ? u.correo || '' : '';
        $('#empClave').value = '';
        $('#etqClave').innerHTML = u ? 'Nueva contraseña (opcional)' : 'Contraseña inicial <span class="req">*</span>';
        $$('#formEmpleado .is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
        UI.abrirModal('modalEmpleado');
    }

    $('#btnNuevoEmpleado').addEventListener('click', function () { abrirEmpleado(null); });

    document.addEventListener('click', function (e) {
        var ed = e.target.closest('[data-emp-editar]');
        var es = e.target.closest('[data-emp-estado]');
        var el = e.target.closest('[data-emp-eliminar]');
        if (ed) API.getUsuarios().then(function (r) { abrirEmpleado(r.usuarios.find(function (u) { return u.id_usuario === ed.getAttribute('data-emp-editar'); })); });
        if (es) {
            var activo = es.getAttribute('data-activo') === '1';
            UI.confirmar('¿Desea ' + (activo ? 'desactivar' : 'reactivar') + ' a este empleado? ' + (activo ? 'No podrá iniciar sesión, pero su historial se conserva.' : ''), activo ? 'Desactivar' : 'Reactivar').then(function (si) {
                if (!si) return;
                API.cambiarEstadoUsuario(es.getAttribute('data-emp-estado'), !activo).then(function (r) {
                    UI.toast(r.ok ? 'Empleado ' + (activo ? 'desactivado' : 'reactivado') + '.' : r.error, r.ok ? 'ok' : 'error');
                    pintarPersonal(); actualizarInsignias();
                });
            });
        }
        if (el) {
            UI.confirmar('¿Eliminar permanentemente a ' + el.getAttribute('data-nombre') + '? Esta acción no se puede deshacer.', 'Eliminar').then(function (si) {
                if (!si) return;
                API.eliminarUsuario(el.getAttribute('data-emp-eliminar')).then(function (r) {
                    UI.toast(r.ok ? 'Empleado eliminado.' : r.error, r.ok ? 'ok' : 'error');
                    pintarPersonal(); actualizarInsignias();
                });
            });
        }
    });

    $('#formEmpleado').addEventListener('submit', function (e) {
        e.preventDefault();
        var datos = {
            nombre: $('#empNombre').value.trim(), apellido: $('#empApellido').value.trim(), cedula: $('#empCedula').value.trim(),
            rol: $('#empRol').value, usuario: $('#empUsuario').value.trim().toLowerCase().replace(/\s+/g, ''), correo: $('#empCorreo').value.trim()
        };
        var clave = $('#empClave').value || (!editandoEmpleado ? datos.cedula : '');
        var faltan = [];
        if (datos.nombre.length < 2) faltan.push('#empNombre');
        if (datos.apellido.length < 2) faltan.push('#empApellido');
        if (!editandoEmpleado && !datos.rol) faltan.push('#empRol');
        if (!editandoEmpleado && !/^[a-z0-9._-]{3,30}$/.test(datos.usuario)) faltan.push('#empUsuario');
        if (datos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(datos.correo)) faltan.push('#empCorreo');
        if ((!editandoEmpleado || clave) && clave.length < 6) faltan.push('#empClave');
        $$('#formEmpleado .form-control, #formEmpleado .form-select').forEach(function (x) { x.classList.toggle('is-invalid', faltan.indexOf('#' + x.id) !== -1); });
        if (faltan.length) { UI.toast('Revisa los campos marcados (usuario: 3-30 letras/números; contraseña: mínimo 6).', 'error'); $(faltan[0]).focus(); return; }
        var tarea = editandoEmpleado
            ? API.actualizarUsuario(editandoEmpleado, datos).then(function (r) { return r.ok && clave ? API.cambiarContrasena(editandoEmpleado, clave) : r; })
            : API.crearUsuario(Object.assign({ contrasena: clave }, datos));
        tarea.then(function (r) {
            if (!r.ok) { UI.toast(r.error || 'No se pudo guardar.', 'error'); return; }
            UI.toast(editandoEmpleado ? 'Empleado actualizado.' : 'Empleado ' + datos.nombre + ' creado como ' + datos.rol + '.', 'ok');
            UI.cerrarModal('modalEmpleado');
            pintarPersonal(); actualizarInsignias();
        });
    });

    $('#btnResetClave').addEventListener('click', function () { $('#resetClave').value = ''; UI.abrirModal('modalClave'); });
    $('#formResetClave').addEventListener('submit', function (e) {
        e.preventDefault();
        var id = $('#resetEmpleado').value, clave = $('#resetClave').value;
        if (!id) { UI.toast('Seleccione un empleado.', 'error'); return; }
        if (clave.length < 6) { UI.toast('La contraseña debe tener mínimo 6 caracteres.', 'error'); return; }
        API.cambiarContrasena(id, clave).then(function (r) {
            UI.toast(r.ok ? 'Contraseña restablecida.' : r.error, r.ok ? 'ok' : 'error');
            if (r.ok) UI.cerrarModal('modalClave');
        });
    });

    // ═══════════════════════════════════════ CARTA
    var editandoBebida = null;
    var imagenElegida = AD_DATOS.IMAGEN_GENERICA;

    function prepararCatalogo() {
        var opciones = Object.keys(CAT).map(function (k) { return '<option value="' + k + '">' + esc(CAT[k].nombre) + '</option>'; }).join('');
        $('#catCategoria').insertAdjacentHTML('beforeend', opciones);
        $('#bebCategoria').innerHTML = opciones;
        $('#galeriaImagenes').innerHTML = AD_DATOS.GALERIA_IMAGENES.map(function (g) {
            return '<button type="button" data-img="' + esc(g.ruta) + '" title="' + esc(g.nombre) + '"><img class="pixel" src="../' + esc(g.ruta) + '" alt="' + esc(g.nombre) + '" loading="lazy"></button>';
        }).join('');
        ['#catBuscar', '#catCategoria', '#catDisp'].forEach(function (id) { $(id).addEventListener('input', pintarCatalogo); });
        $('#bebCategoria').addEventListener('change', alternarCamposStock);
    }

    function pintarCatalogo() {
        API.getProductos(false).then(function (r) {
            var q = $('#catBuscar').value.trim().toLowerCase(), cat = $('#catCategoria').value, disp = $('#catDisp').value;
            var lista = (r.productos || []).filter(function (p) {
                return (!q || p.nombre.toLowerCase().indexOf(q) !== -1 || p.id.toLowerCase().indexOf(q) !== -1) &&
                    (!cat || p.cat === cat) && (disp === '' || String(p.disp) === disp);
            });
            $('#gridCatalogo').innerHTML = lista.length ? lista.map(function (p) {
                var stock = p.cat === 'coctel' ? '<span class="texto-suave small">Preparado con ingredientes</span>'
                    : '<span class="small ' + (p.nivel_stock === 'ok' ? 'texto-suave' : '') + '" style="' + (p.nivel_stock === 'critico' ? 'color:var(--rojo)' : p.nivel_stock === 'bajo' ? 'color:var(--ambar)' : '') + '">' + p.stock + ' uds en stock</span>' +
                      '<div class="barra-stock ' + (p.nivel_stock === 'ok' ? '' : p.nivel_stock) + '"><span style="width:' + Math.min(100, Math.round(p.stock / Math.max(1, p.stockMin * 3) * 100)) + '%"></span></div>';
                return '<div class="flip" tabindex="0"><div class="flip-interno">' +
                    '<div class="flip-cara">' + (p.disp ? '' : '<span class="etq-nodisp">No disponible</span>') +
                    '<img class="pixel" src="' + UI.img(p) + '" alt="' + esc(p.nombre) + '" loading="lazy"><div class="cuerpo"><div class="d-flex justify-content-between gap-2"><span class="nombre">' + esc(p.nombre) + '</span><span class="texto-suave small">' + esc(p.id) + '</span></div>' +
                    '<div class="d-flex justify-content-between align-items-center"><span class="texto-suave small">' + esc(nombreCat(p.cat)) + '</span><span class="precio">' + moneda(p.precio) + '</span></div>' + stock + '</div></div>' +
                    '<div class="flip-dorso"><h3>' + esc(p.nombre) + '</h3>' +
                    '<div class="fila"><span>Código</span><span>' + esc(p.id) + '</span></div>' +
                    '<div class="fila"><span>Categoría</span><span>' + esc(nombreCat(p.cat)) + '</span></div>' +
                    '<div class="fila"><span>Precio</span><span style="color:var(--oro)">' + moneda(p.precio) + '</span></div>' +
                    '<div class="fila"><span>Ingredientes</span><span class="small">' + esc(p.ingr || '—') + '</span></div>' +
                    (p.cat !== 'coctel' ? '<div class="fila"><span>Stock / mínimo</span><span>' + p.stock + ' / ' + p.stockMin + '</span></div>' : '') +
                    '<div class="acciones"><button class="btn-neon btn-sm" type="button" data-beb-disp="' + esc(p.id) + '">' + (p.disp ? 'Deshabilitar' : 'Habilitar') + '</button>' +
                    '<button class="btn-neon-fill btn-sm" type="button" data-beb-editar="' + esc(p.id) + '">Editar</button>' +
                    '<button class="btn-icono peligro" type="button" data-beb-eliminar="' + esc(p.id) + '" data-nombre="' + esc(p.nombre) + '" title="Eliminar" aria-label="Eliminar bebida"><i class="bi bi-trash"></i></button></div>' +
                    '</div></div></div>';
            }).join('') : '<div class="panel" style="grid-column:1/-1">' + UI.vacio('bi-cup', 'Sin bebidas', 'No hay bebidas con estos filtros.') + '</div>';
        });
    }

    function alternarCamposStock() {
        var esCoctel = $('#bebCategoria').value === 'coctel';
        $$('[data-solo-stock]').forEach(function (x) { x.hidden = esCoctel; });
    }

    function elegirImagen(ruta, etiqueta) {
        imagenElegida = ruta;
        $('#bebVista').src = AD_DATOS.rutaImagen({ imagen: ruta }, '../');
        $('#bebVistaEtq').textContent = etiqueta || '';
        $$('#galeriaImagenes button').forEach(function (b) { b.classList.toggle('activo', b.getAttribute('data-img') === ruta); });
    }

    function abrirBebida(p) {
        editandoBebida = p ? p.id : null;
        $('#tituloBebida').textContent = p ? 'Editar bebida' : 'Nueva bebida';
        $('#bebNombre').value = p ? p.nombre : '';
        $('#bebCodigo').value = p ? p.id : '';
        $('#bebCodigo').disabled = !!p;
        $('#bebCategoria').value = p ? p.cat : 'coctel';
        $('#bebPrecio').value = p ? p.precio : '';
        $('#bebDisp').value = p ? String(p.disp) : '1';
        $('#bebDesc').value = p ? p.desc || '' : '';
        $('#bebIngr').value = p ? p.ingr || '' : '';
        $('#bebMarca').value = p ? p.marca || '' : '';
        $('#bebStock').value = p ? p.stock : 0;
        $('#bebStockMin').value = p ? p.stockMin : 5;
        $('#bebArchivo').value = '';
        alternarCamposStock();
        mostrarOrigen('galeria');
        var g = AD_DATOS.GALERIA_IMAGENES.find(function (x) { return p && x.ruta === p.imagen; });
        elegirImagen(p ? p.imagen : AD_DATOS.IMAGEN_GENERICA, p ? (g ? g.nombre : 'Imagen subida') : 'Genérica');
        $$('#formBebida .is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
        UI.abrirModal('modalBebida');
    }

    function mostrarOrigen(o) {
        $$('[data-origen]').forEach(function (b) { b.classList.toggle('activo', b.getAttribute('data-origen') === o); });
        $('#origenGaleria').hidden = o !== 'galeria';
        $('#origenSubir').hidden = o !== 'subir';
    }
    $$('[data-origen]').forEach(function (b) { b.addEventListener('click', function () { mostrarOrigen(b.getAttribute('data-origen')); }); });
    $('#galeriaImagenes').addEventListener('click', function (e) {
        var b = e.target.closest('[data-img]');
        if (b) elegirImagen(b.getAttribute('data-img'), b.getAttribute('title'));
    });
    $('#bebArchivo').addEventListener('change', function () {
        var archivo = this.files[0];
        if (!archivo) return;
        PIXELARTE.convertir(archivo).then(function (dataUrl) {
            elegirImagen(dataUrl, 'Imagen subida (convertida a pixel art)');
        }).catch(function (err) { UI.toast(err.message, 'error'); });
    });

    $('#btnNuevaBebida').addEventListener('click', function () { abrirBebida(null); });

    document.addEventListener('click', function (e) {
        var ed = e.target.closest('[data-beb-editar]');
        var di = e.target.closest('[data-beb-disp]');
        var el = e.target.closest('[data-beb-eliminar]');
        if (ed) API.getProductos().then(function (r) { abrirBebida(r.productos.find(function (p) { return p.id === ed.getAttribute('data-beb-editar'); })); });
        if (di) API.toggleDisponibilidad(di.getAttribute('data-beb-disp')).then(function (r) {
            UI.toast(r.ok ? (r.disponible ? 'Bebida habilitada en la carta.' : 'Bebida retirada temporalmente de la carta.') : r.error, r.ok ? 'ok' : 'error');
            pintarCatalogo();
        });
        if (el) UI.confirmar('¿Eliminar "' + el.getAttribute('data-nombre') + '" de la carta? El historial de ventas se conserva.', 'Eliminar').then(function (si) {
            if (!si) return;
            API.eliminarProducto(el.getAttribute('data-beb-eliminar')).then(function (r) {
                UI.toast(r.ok ? 'Bebida eliminada.' : r.error, r.ok ? 'ok' : 'error');
                pintarCatalogo();
            });
        });
    });

    $('#formBebida').addEventListener('submit', function (e) {
        e.preventDefault();
        var datos = {
            id: $('#bebCodigo').value.trim().toUpperCase(), nombre: $('#bebNombre').value.trim(), cat: $('#bebCategoria').value,
            precio: parseFloat($('#bebPrecio').value) || 0, disp: parseInt($('#bebDisp').value, 10), desc: $('#bebDesc').value.trim(),
            ingr: $('#bebIngr').value.trim(), marca: $('#bebMarca').value.trim(), imagen: imagenElegida,
            stock: $('#bebCategoria').value === 'coctel' ? 0 : parseInt($('#bebStock').value, 10) || 0,
            stockMin: $('#bebCategoria').value === 'coctel' ? 0 : parseInt($('#bebStockMin').value, 10) || 0
        };
        var malos = [];
        if (datos.nombre.length < 2) malos.push('#bebNombre');
        if (!/^[A-Z0-9-]{2,8}$/.test(datos.id)) malos.push('#bebCodigo');
        if (!(datos.precio >= 100)) malos.push('#bebPrecio');
        ['#bebNombre', '#bebCodigo', '#bebPrecio'].forEach(function (id) { $(id).classList.toggle('is-invalid', malos.indexOf(id) !== -1); });
        if (malos.length) { UI.toast('Completa nombre, código (2-8 letras/números) y precio.', 'error'); $(malos[0]).focus(); return; }
        var tarea = editandoBebida ? API.actualizarProducto(editandoBebida, datos) : API.crearProducto(datos);
        tarea.then(function (r) {
            if (!r.ok) { UI.toast(r.error || 'No se pudo guardar.', 'error'); return; }
            UI.toast('Bebida "' + datos.nombre + '" ' + (editandoBebida ? 'actualizada' : 'agregada a la carta') + '.', 'ok');
            UI.cerrarModal('modalBebida');
            pintarCatalogo();
        });
    });

    // ═══════════════════════════════════════ PEDIDOS
    var filtroEstado = '';
    $$('#filtroEstados .filtro').forEach(function (b) {
        b.addEventListener('click', function () {
            filtroEstado = b.getAttribute('data-estado');
            $$('#filtroEstados .filtro').forEach(function (x) { x.classList.toggle('activo', x === b); });
            pintarPedidos();
        });
    });
    $('#btnRefrescarPedidos').addEventListener('click', function () { pintarPedidos(); UI.toast('Pedidos actualizados.', 'info'); });

    function pintarPedidos() {
        API.getPedidos(filtroEstado ? { estado: filtroEstado } : {}).then(function (r) {
            var lista = (r.pedidos || []).slice().reverse();
            $('#tablaPedidos').innerHTML = lista.length ? lista.map(function (p) {
                return '<tr><td class="idt">' + esc(p.id_pedido) + '</td><td>#' + p.mesa_numero + '</td><td>' + esc(p.cliente.nombre + ' ' + p.cliente.apellido) + '</td>' +
                    '<td>' + esc(p.nombre_mesero) + '</td><td class="small">' + (p.items || []).map(function (it) { return esc(it.nombre) + ' ×' + it.cantidad; }).join(', ') + '</td>' +
                    '<td class="num" style="color:var(--oro)">' + moneda(p.total_cop) + '</td><td>' + UI.estado(p.estado) + '</td><td>' + API.formatFecha(p.timestamp_creacion) + '</td></tr>';
            }).join('') : '<tr><td colspan="8">' + UI.vacio('bi-list-check', 'Sin pedidos', 'No hay pedidos con este filtro.') + '</td></tr>';
        });
    }

    // ═══════════════════════════════════════ INVENTARIO
    var movimiento = { tipo: 'entrada', clase: 'producto', id: null };

    function nivel(stock, min) {
        if (stock <= 0 || stock <= min) return '<span class="estado estado-inactivo">Crítico</span>';
        if (stock <= min * 2) return '<span class="estado estado-PENDIENTE">Bajo</span>';
        return '<span class="estado estado-activo">OK</span>';
    }

    function pintarInventario() {
        Promise.all([API.getInventario(true), API.getIngredientes(), API.getMovimientos(), API.getMovimientosIngredientes(), API.getProductos()]).then(function (res) {
            var prods = (res[0].productos || []).slice().sort(function (a, b) { return (a.stock - a.stockMin) - (b.stock - b.stockMin); });
            var ings = (res[1].ingredientes || []).filter(function (i) { return i.activo !== false; }).slice().sort(function (a, b) { return (a.stock / Math.max(1, a.stockMin)) - (b.stock / Math.max(1, b.stockMin)); });
            var critP = prods.filter(function (p) { return p.stock <= 0 || p.stock <= p.stockMin; }).length;
            var critI = ings.filter(function (i) { return i.stock <= 0 || i.stock <= i.stockMin; }).length;
            var cocteles = (res[4].productos || []).filter(function (p) { return p.cat === 'coctel'; }).length;
            $('#kpisInventario').innerHTML = [
                kpi('Bebidas directas', prods.length, critP + ' en nivel crítico', 'bi-cup'),
                kpi('Ingredientes', ings.length, critI + ' en nivel crítico', 'bi-basket'),
                kpi('Cócteles en carta', cocteles, 'Dependen de ingredientes', 'bi-cup-straw'),
                kpi('No disponibles', (res[4].productos || []).filter(function (p) { return !p.disp; }).length, 'Retirados de la carta', 'bi-eye-slash')
            ].map(function (h) { return '<div class="col-6 col-xl-3">' + h + '</div>'; }).join('');
            $('#tablaBebidas').innerHTML = prods.map(function (p) {
                return '<tr><td><img class="pixel me-2" src="' + UI.img(p) + '" alt="" width="30" height="27" style="border-radius:5px">' + esc(p.nombre) + '</td><td class="num">' + p.stock + ' <small>/ ' + p.stockMin + '</small></td><td>' + nivel(p.stock, p.stockMin) + '</td>' +
                    '<td class="text-end"><button class="btn-icono d-inline-grid" type="button" data-mov="producto" data-id="' + esc(p.id) + '" title="Registrar entrada o ajuste" aria-label="Movimiento de ' + esc(p.nombre) + '"><i class="bi bi-plus-slash-minus"></i></button></td></tr>';
            }).join('');
            $('#tablaIngredientes').innerHTML = ings.map(function (i) {
                return '<tr><td>' + esc(i.nombre) + '</td><td class="num">' + i.stock + ' <small>/ ' + i.stockMin + '</small></td><td>' + esc(i.unidad) + '</td><td>' + nivel(i.stock, i.stockMin) + '</td>' +
                    '<td class="text-end"><button class="btn-icono d-inline-grid" type="button" data-mov="ingrediente" data-id="' + esc(i.id) + '" title="Registrar entrada o ajuste" aria-label="Movimiento de ' + esc(i.nombre) + '"><i class="bi bi-plus-slash-minus"></i></button></td></tr>';
            }).join('');
            var movs = (res[2].movimientos || []).map(function (m) { return Object.assign({ clase: 'Bebida' }, m); })
                .concat((res[3].movimientos || []).map(function (m) { return Object.assign({ clase: 'Ingrediente' }, m); }))
                .sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 20);
            $('#tablaMovimientos').innerHTML = movs.length ? movs.map(function (m) {
                var tipo = { entrada: 'Entrada', salida: 'Salida (venta)', ajuste: 'Ajuste' }[m.tipo] || m.tipo;
                return '<tr><td>' + API.formatFecha(m.fecha) + '</td><td>' + esc(m.nombre) + ' <small class="texto-suave">· ' + m.clase + '</small></td><td>' + tipo + '</td>' +
                    '<td class="num" style="color:' + (m.tipo === 'salida' || m.cantidad < 0 ? 'var(--rojo)' : 'var(--verde)') + '">' + (m.tipo === 'salida' ? '−' : m.cantidad > 0 ? '+' : '') + m.cantidad + '</td>' +
                    '<td class="small">' + esc([m.proveedor, m.num_factura, m.observacion].filter(Boolean).join(' · ') || '—') + '</td><td>' + esc(m.responsable) + '</td></tr>';
            }).join('') : '<tr><td colspan="6">' + UI.vacio('bi-arrow-left-right', 'Sin movimientos', 'Las entradas, ajustes y ventas aparecerán aquí.') + '</td></tr>';
        });
    }

    function tipoMovimiento(t) {
        movimiento.tipo = t;
        $$('[data-tipo]').forEach(function (b) { b.classList.toggle('activo', b.getAttribute('data-tipo') === t); });
        $('#movCompra').hidden = t !== 'entrada';
        $('#etqMovCantidad').textContent = t === 'entrada' ? 'Cantidad recibida' : 'Ajuste (usa negativo para descontar, p. ej. −2)';
    }
    $$('[data-tipo]').forEach(function (b) { b.addEventListener('click', function () { tipoMovimiento(b.getAttribute('data-tipo')); }); });

    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mov]');
        if (!b) return;
        movimiento.clase = b.getAttribute('data-mov');
        movimiento.id = b.getAttribute('data-id');
        var fuente = movimiento.clase === 'producto' ? API.getInventario(true).then(function (r) { return r.productos.find(function (p) { return p.id === movimiento.id; }); })
            : API.getIngredientes().then(function (r) { return r.ingredientes.find(function (i) { return i.id === movimiento.id; }); });
        fuente.then(function (item) {
            if (!item) return;
            $('#movItem').textContent = item.nombre;
            $('#movStock').textContent = 'Stock actual: ' + item.stock + (item.unidad ? ' ' + item.unidad : ' uds');
            ['#movCantidad', '#movProveedor', '#movFactura', '#movObs'].forEach(function (id) { $(id).value = ''; });
            tipoMovimiento('entrada');
            UI.abrirModal('modalMovimiento');
        });
    });

    $('#formMovimiento').addEventListener('submit', function (e) {
        e.preventDefault();
        var cant = parseFloat($('#movCantidad').value);
        if (!cant || (movimiento.tipo === 'entrada' && cant <= 0)) { UI.toast(movimiento.tipo === 'entrada' ? 'La cantidad debe ser mayor a 0.' : 'Indica un ajuste distinto de 0.', 'error'); return; }
        if (movimiento.clase === 'producto' && cant % 1 !== 0) { UI.toast('Las bebidas se cuentan en unidades enteras.', 'error'); return; }
        var datos = { cantidad: cant, delta: cant, proveedor: $('#movProveedor').value.trim(), num_factura: $('#movFactura').value.trim(), observacion: $('#movObs').value.trim() };
        var tarea;
        if (movimiento.clase === 'producto') {
            datos.id_producto = movimiento.id;
            tarea = movimiento.tipo === 'entrada' ? API.registrarEntrada(datos) : API.ajustarStock(datos);
        } else {
            datos.id_ingrediente = movimiento.id;
            tarea = movimiento.tipo === 'entrada' ? API.entradaIngrediente(datos) : API.ajusteIngrediente(datos);
        }
        tarea.then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); return; }
            UI.toast('Movimiento registrado. Nuevo stock: ' + r.stock_nuevo + '.', 'ok');
            UI.cerrarModal('modalMovimiento');
            pintarInventario(); actualizarInsignias();
        });
    });

    $('#btnNuevoIngrediente').addEventListener('click', function () {
        ['#ingNombre', '#ingUnidad', '#ingCosto', '#ingStock', '#ingMin', '#ingProveedor'].forEach(function (id) { $(id).value = ''; });
        UI.abrirModal('modalIngrediente');
    });
    $('#formIngrediente').addEventListener('submit', function (e) {
        e.preventDefault();
        API.crearIngrediente({
            nombre: $('#ingNombre').value, unidad: $('#ingUnidad').value.trim() || 'unidad', costo: $('#ingCosto').value,
            stock: $('#ingStock').value, stockMin: $('#ingMin').value || 5, proveedor: $('#ingProveedor').value
        }).then(function (r) {
            if (!r.ok) { UI.toast(r.error, 'error'); $('#ingNombre').focus(); return; }
            UI.toast('Ingrediente creado.', 'ok');
            UI.cerrarModal('modalIngrediente');
            pintarInventario(); actualizarInsignias();
        });
    });

    // ═══════════════════════════════════════ VENTAS
    function filtrosVentas() {
        var f = {};
        if ($('#ventasDesde').value) f.desde = $('#ventasDesde').value;
        if ($('#ventasHasta').value) f.hasta = $('#ventasHasta').value;
        return f;
    }

    function pintarVentas() {
        Promise.all([API.getVentasDia(), API.getReporteVentas(filtrosVentas())]).then(function (res) {
            var d = res[0], rep = res[1];
            if (d.ok) {
                var metodos = Object.keys(d.metodos).map(function (m) { return (METODOS[m] || m) + ': ' + d.metodos[m]; }).join(' · ');
                $('#kpisVentas').innerHTML = [
                    kpi('Ingresos de hoy', moneda(d.total_ventas), 'Cobros confirmados', 'bi-cash-stack', true),
                    kpi('Pedidos pagados hoy', d.num_pedidos, metodos || 'Sin cobros aún', 'bi-receipt'),
                    kpi('Ticket promedio hoy', moneda(d.ticket_prom), 'Por cobro', 'bi-graph-up')
                ].map(function (h) { return '<div class="col-md-4">' + h + '</div>'; }).join('');
            }
            var filas = rep.ok ? rep.registros : [];
            $('#tablaVentas').innerHTML = filas.length ? filas.map(function (f) {
                return '<tr><td class="idt">' + esc(f.recibo) + '</td><td>' + esc(f.fecha) + ' ' + esc(f.hora) + '</td><td><strong class="text-white">' + esc(f.cliente) + '</strong><br><small>Mesa #' + f.mesa + '</small></td>' +
                    '<td class="small">' + esc(f.correo || '—') + '</td><td>' + esc(f.mesero) + '</td><td>' + esc(METODOS[f.metodo_pago] || f.metodo_pago) + '</td>' +
                    '<td class="num" style="color:var(--oro)">' + moneda(f.total) + '</td><td>' + esc(f.cajero || '—') + '</td></tr>';
            }).join('') : '<tr><td colspan="8">' + UI.vacio('bi-cash', 'Sin ventas', 'No hay cobros en el rango elegido.') + '</td></tr>';
            $('#resumenVentas').textContent = rep.ok ? rep.cantidad + ' venta(s) · total ' + moneda(rep.total) : '';
        });
    }
    $('#btnFiltrarVentas').addEventListener('click', function () {
        if ($('#ventasDesde').value && $('#ventasHasta').value && $('#ventasDesde').value > $('#ventasHasta').value) { UI.toast('La fecha «desde» es posterior a «hasta».', 'error'); return; }
        pintarVentas();
    });
    $('#btnCsvVentas').addEventListener('click', function () {
        API.descargarCSV('ventas', filtrosVentas()).then(function (r) { UI.toast(r && r.ok ? 'Reporte descargado (' + r.filas + ' filas).' : 'No se pudo exportar.', r && r.ok ? 'ok' : 'error'); });
    });

    // ═══════════════════════════════════════ REPORTES
    function pintarReportes() {
        Promise.all([API.getEstadisticasDashboard(), API.getReporteEmpleados(), API.getEstadisticasBartender()]).then(function (res) {
            var d = res[0], emps = res[1].ok ? res[1].empleados : [], b = res[2];
            var roles = {};
            emps.forEach(function (e) { roles[e.rol] = (roles[e.rol] || 0) + 1; });
            var tarjetas = [
                ['Ventas acumuladas', moneda(d.ventas_totales), d.pagados + ' pedidos pagados'],
                ['Ticket promedio hoy', moneda(d.ticket_promedio), d.pagados_hoy + ' cobros hoy'],
                ['Pedidos activos', d.pedidos_activos, d.pendientes + ' en cola · ' + d.en_preparacion + ' preparando'],
                ['Preparaciones', b.total_completados, 'Tiempo promedio: ' + API.formatTiempo(b.tiempo_promedio_seg)],
                ['Stock crítico', d.stock_critico, d.ingredientes_criticos + ' ingredientes críticos'],
                ['Empleados', d.total_empleados, emps.filter(function (e) { return e.activo === 'Sí'; }).length + ' activos']
            ];
            $('#resumenEjecutivo').innerHTML = '<div class="row g-3 mb-4">' + tarjetas.map(function (t) {
                return '<div class="col-6 col-lg-4">' + kpi(t[0], t[1], t[2], 'bi-dot') + '</div>';
            }).join('') + '</div><div class="row g-4"><div class="col-lg-6"><h3>Bebidas más vendidas</h3><div class="ranking">' + ranking(d.top_bebidas || []) + '</div></div>' +
                '<div class="col-lg-6"><h3>Distribución de roles</h3><div class="d-flex flex-wrap gap-2">' +
                Object.keys(roles).map(function (r) { return '<span class="chip"><i class="bi ' + (ROL_ICONO[r] || 'bi-person') + '"></i> ' + esc(r) + ': <b>' + roles[r] + '</b></span>'; }).join('') + '</div></div></div>';
        });
    }

    // ═══════════════════════════════════════ CONFIGURACIÓN
    function pintarConfig() {
        API.getConfig().then(function (r) {
            var c = r.config;
            $('#cfgNombre').value = c.nombre; $('#cfgNit').value = c.nit; $('#cfgDireccion').value = c.direccion; $('#cfgTelefono').value = c.telefono;
            $('#cfgMensaje').value = c.mensajeRecibo; $('#cfgApertura').value = c.apertura; $('#cfgCierre').value = c.cierre;
            $('#cfgImpo').value = c.impoconsumo; $('#cfgPropina').value = c.propina; $('#cfgMesas').value = c.mesas; $('#cfgMax').value = c.maxCantidad;
            $('#cfgImpoAuto').checked = c.impoAuto; $('#cfgPropinaVol').checked = c.propinaVoluntaria;
            $('#cfgMetodos').innerHTML = Object.keys(METODOS).map(function (m) {
                return '<div class="interruptor"><span>' + METODOS[m] + '</span><div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" data-metodo-cfg="' + m + '"' + (c.metodos[m] ? ' checked' : '') + ' aria-label="' + METODOS[m] + '"></div></div>';
            }).join('');
        });
    }

    $('#formConfig').addEventListener('submit', function (e) {
        e.preventDefault();
        if (!$('#cfgNombre').value.trim()) { $('#cfgNombre').classList.add('is-invalid'); UI.toast('El nombre del bar es obligatorio.', 'error'); return; }
        $('#cfgNombre').classList.remove('is-invalid');
        var metodos = {};
        $$('[data-metodo-cfg]').forEach(function (x) { metodos[x.getAttribute('data-metodo-cfg')] = x.checked; });
        API.guardarConfig({
            nombre: $('#cfgNombre').value, nit: $('#cfgNit').value, direccion: $('#cfgDireccion').value, telefono: $('#cfgTelefono').value,
            mensajeRecibo: $('#cfgMensaje').value, apertura: $('#cfgApertura').value, cierre: $('#cfgCierre').value,
            impoconsumo: $('#cfgImpo').value, propina: $('#cfgPropina').value, mesas: $('#cfgMesas').value, maxCantidad: $('#cfgMax').value,
            impoAuto: $('#cfgImpoAuto').checked, propinaVoluntaria: $('#cfgPropinaVol').checked, metodos: metodos
        }).then(function (r) {
            UI.toast(r.ok ? 'Configuración guardada.' : r.error, r.ok ? 'ok' : 'error');
            pintarConfig();
        });
    });

    $('#formClaveGerente').addEventListener('submit', function (e) {
        e.preventDefault();
        var actual = $('#claveActual').value, nueva = $('#claveNueva').value;
        if (!actual || !nueva) { UI.toast('Completa los dos campos.', 'error'); return; }
        API.cambiarContrasena(SESION.id, nueva, actual).then(function (r) {
            UI.toast(r.ok ? 'Tu contraseña fue actualizada.' : r.error, r.ok ? 'ok' : 'error');
            if (r.ok) { $('#claveActual').value = ''; $('#claveNueva').value = ''; }
        });
    });

    function restablecer(conHistorial) {
        UI.confirmar(conHistorial ? 'Se borrarán los cambios y se cargará la carta, los usuarios de prueba y el historial de ejemplo. ¿Continuar?'
            : 'Se borrarán todos los pedidos y ventas, y se cargará la carta y los usuarios de prueba. ¿Continuar?', 'Restablecer').then(function (si) {
            if (!si) return;
            API.restablecerDatos(conHistorial).then(function () { location.replace('../login.html'); });
        });
    }
    $('#btnRestablecerDemo').addEventListener('click', function () { restablecer(true); });
    $('#btnRestablecerVacio').addEventListener('click', function () { restablecer(false); });
})();
