/**
 * Caribe After Dark — API del sistema de pedidos
 * Archivo: js/sistema/api.js  (requiere js/sistema/datos.js)
 *
 * Reúne las reglas de negocio de los módulos Mesero, Bartender, Cajero y Gerente:
 * autenticación por rol, carta, pedidos con cola FIFO, recibos, pagos, inventario,
 * estadísticas y reportes CSV. Cada función devuelve una promesa con
 * { ok: true, ... } o { ok: false, error: '...' }, de modo que en el futuro pueda
 * reemplazarse por llamadas fetch() a un servidor sin cambiar los módulos.
 *
 * Expone el objeto global `API`.
 */
(function (global) {
    'use strict';

    var D = global.AD_DATOS;
    var CLAVE_SESION = 'afterdark_sesion';
    var ROLES = ['gerente', 'mesero', 'bartender', 'cajero'];
    var PAGINAS_ROL = {
        gerente: 'sistema/gerente.html', mesero: 'sistema/mesero.html',
        bartender: 'sistema/bartender.html', cajero: 'sistema/cajero.html'
    };
    var METODOS_PAGO = ['efectivo', 'tarjeta', 'nequi', 'daviplata', 'transfiya', 'mixto'];

    function ok(datos) { return Promise.resolve(Object.assign({ ok: true }, datos || {})); }
    function error(msg, status) { return Promise.resolve({ ok: false, error: msg, status: status || 400 }); }
    function ahora() { return new Date().toISOString(); }
    function hoyLocal() { return D.fechaLocal(new Date()); }
    function nombreCompleto(u) { return ((u.nombre || '') + ' ' + (u.apellido || '')).trim(); }

    // ═════════════════════════════════════════════ SESIÓN
    function sesionActual() {
        try {
            var raw = global.sessionStorage.getItem(CLAVE_SESION);
            return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
    }

    /** Verifica sesión y rol; devuelve null si está permitido o un error. */
    function requiere() {
        var roles = Array.prototype.slice.call(arguments);
        var s = sesionActual();
        if (!s) return { ok: false, error: 'No autenticado.', status: 401 };
        if (roles.length && roles.indexOf(s.rol) === -1) return { ok: false, error: 'Sin permisos para este recurso.', status: 403 };
        return null;
    }

    function sanitizar(u) {
        var c = D.clonar(u);
        delete c.hash_contrasena;
        return c;
    }

    function login(loginInput, contrasena, rol) {
        loginInput = (loginInput || '').trim().toLowerCase();
        rol = (rol || '').trim().toLowerCase();
        if (!loginInput || !contrasena || !rol) return error('Todos los campos son obligatorios.');
        var db = D.leer();
        var hash = D.hashClave(contrasena);
        var u = db.usuarios.find(function (x) {
            return (x.usuario === loginInput || (x.correo || '').toLowerCase() === loginInput) && x.hash_contrasena === hash;
        });
        if (!u) return error('Usuario o contraseña incorrectos.', 401);
        if (!u.activo) return error('Usuario inactivo. Contacte al gerente.', 403);
        if (u.rol !== rol) return error('Su rol asignado es "' + u.rol + '". Seleccione el módulo correcto.', 403);
        D.transaccion(function (d) {
            var x = d.usuarios.find(function (y) { return y.id_usuario === u.id_usuario; });
            if (x) x.ultimo_acceso = ahora();
        });
        var sesion = {
            id: u.id_usuario, id_usuario: u.id_usuario, nombre: nombreCompleto(u), usuario: u.usuario,
            correo: u.correo || '', rol: u.rol, modulo: PAGINAS_ROL[u.rol]
        };
        try { global.sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion)); } catch (e) { /* sin almacenamiento */ }
        return ok({ usuario: sesion });
    }

    function logout() {
        try { global.sessionStorage.removeItem(CLAVE_SESION); } catch (e) { /* nada */ }
        return ok({ mensaje: 'Sesión cerrada.' });
    }

    function getSesion() {
        var s = sesionActual();
        return s ? ok({ usuario: s }) : error('Sin sesión activa.', 401);
    }

    function ping() { return ok({ sistema: 'Caribe After Dark', version: '1.0', almacenamiento: 'localStorage', timestamp: ahora() }); }

    /** Para páginas de /sistema/: redirige al login si no hay sesión o el rol no coincide. */
    function verificarSesion(rolEsperado) {
        var s = sesionActual();
        if (!s) { global.location.replace('../login.html'); return Promise.resolve(null); }
        // El usuario pudo ser desactivado por el gerente mientras tenía la sesión abierta.
        var u = D.leer().usuarios.find(function (x) { return x.id_usuario === s.id; });
        if (!u || !u.activo) { logout(); global.location.replace('../login.html'); return Promise.resolve(null); }
        if (rolEsperado && s.rol !== rolEsperado) { global.location.replace('../' + (s.modulo || 'login.html')); return Promise.resolve(null); }
        return Promise.resolve(s);
    }

    function cerrarSesion() {
        logout();
        global.location.replace('../login.html');
    }

    // ═════════════════════════════════════════════ USUARIOS
    function getUsuarios() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return ok({ usuarios: D.leer().usuarios.map(sanitizar) });
    }

    function crearUsuario(d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        d = d || {};
        var faltan = ['nombre', 'apellido', 'rol', 'contrasena', 'usuario'].filter(function (c) { return !String(d[c] || '').trim(); });
        if (faltan.length) return error('Campos faltantes: ' + faltan.join(', '));
        if (ROLES.indexOf(d.rol) === -1) return error('Rol no válido. Roles permitidos: ' + ROLES.join(', '));
        if (String(d.contrasena).length < 6) return error('La contraseña debe tener al menos 6 caracteres.');
        var usuario = String(d.usuario).trim().toLowerCase().replace(/\s+/g, '');
        var s = sesionActual();
        return Promise.resolve(D.transaccion(function (db) {
            if (db.usuarios.some(function (u) { return u.usuario === usuario; })) {
                return { ok: false, error: 'El nombre de usuario "' + usuario + '" ya está registrado.' };
            }
            var titulo = function (t) { return String(t).trim().toLowerCase().replace(/(^|\s)\S/g, function (m) { return m.toUpperCase(); }); };
            var nuevo = {
                id_usuario: D.idAleatorio('USR-'), usuario: usuario, nombre: titulo(d.nombre), apellido: titulo(d.apellido),
                rol: d.rol, correo: String(d.correo || '').trim().toLowerCase() || usuario + '@afterdark.co',
                cedula: String(d.cedula || '').trim(), activo: true, principal: false,
                hash_contrasena: D.hashClave(d.contrasena), fecha_registro: ahora(), ultimo_acceso: null, registrado_por: s.id
            };
            db.usuarios.push(nuevo);
            return { ok: true, usuario: sanitizar(nuevo) };
        }));
    }

    function actualizarUsuario(id, cambios) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var u = db.usuarios.find(function (x) { return x.id_usuario === id; });
            if (!u) return { ok: false, error: 'No encontrado.' };
            ['nombre', 'apellido', 'correo', 'cedula'].forEach(function (c) { if (c in cambios) u[c] = String(cambios[c] || '').trim(); });
            return { ok: true, mensaje: 'Empleado actualizado.' };
        }));
    }

    function eliminarUsuario(id) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var i = db.usuarios.findIndex(function (x) { return x.id_usuario === id; });
            if (i === -1) return { ok: false, error: 'No encontrado.' };
            if (db.usuarios[i].principal) return { ok: false, error: 'No se puede eliminar al gerente principal.' };
            db.usuarios.splice(i, 1);
            return { ok: true, mensaje: 'Empleado eliminado.' };
        }));
    }

    function cambiarEstadoUsuario(id, activo) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var u = db.usuarios.find(function (x) { return x.id_usuario === id; });
            if (!u) return { ok: false, error: 'No encontrado.' };
            if (u.principal && !activo) return { ok: false, error: 'No se puede desactivar al gerente principal.' };
            u.activo = !!activo;
            return { ok: true };
        }));
    }

    function cambiarContrasena(id, nueva, actual) {
        var e = requiere(); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var esGerente = s.rol === 'gerente';
        var esPropio = s.id === id;
        if (!esGerente && !esPropio) return error('Sin permisos.', 403);
        if (!nueva || String(nueva).trim().length < 6) return error('La nueva contraseña debe tener al menos 6 caracteres.');
        return Promise.resolve(D.transaccion(function (db) {
            var u = db.usuarios.find(function (x) { return x.id_usuario === id; });
            if (!u) return { ok: false, error: 'No encontrado.' };
            // Para su propia contraseña se exige la actual (incluido el gerente).
            if (esPropio && u.hash_contrasena !== D.hashClave(actual || '')) return { ok: false, error: 'La contraseña actual no es correcta.' };
            u.hash_contrasena = D.hashClave(nueva);
            return { ok: true, mensaje: 'Contraseña actualizada.' };
        }));
    }

    function getConteoUsuarios() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var conteo = {};
        ROLES.forEach(function (r) { conteo[r] = 0; });
        D.leer().usuarios.forEach(function (u) { if (u.activo) conteo[u.rol] = (conteo[u.rol] || 0) + 1; });
        return ok({ conteo: conteo });
    }

    // ═════════════════════════════════════════════ PRODUCTOS (carta)
    function nivelStock(p) {
        if (p.cat === 'coctel') return 'ok';
        if (p.stock <= 0 || p.stock <= p.stockMin) return 'critico';
        if (p.stock <= p.stockMin * 2) return 'bajo';
        return 'ok';
    }

    /** Pública (la usa también la carta del sitio): no requiere sesión. */
    function getProductos(soloDisponibles) {
        var prods = D.leer().productos.slice();
        if (soloDisponibles) prods = prods.filter(function (p) { return p.disp; });
        prods.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
        prods.forEach(function (p) { p.nivel_stock = nivelStock(p); });
        return ok({ productos: prods });
    }

    function normalizarProducto(d, base) {
        var p = base || {};
        ['nombre', 'cat', 'desc', 'ingr', 'marca', 'imagen'].forEach(function (c) { if (c in d) p[c] = typeof d[c] === 'string' ? d[c].trim() : d[c]; });
        if ('precio' in d) p.precio = Math.round(parseFloat(d.precio) || 0);
        ['stock', 'stockMin', 'disp'].forEach(function (c) { if (c in d) p[c] = parseInt(d[c], 10) || 0; });
        return p;
    }

    function crearProducto(d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        d = d || {};
        if (!d.id || !d.nombre || !(parseFloat(d.precio) > 0)) return error('Código, nombre y precio son obligatorios.');
        if (!D.CATEGORIAS[d.cat]) return error('Categoría no válida.');
        var pid = String(d.id).trim().toUpperCase();
        return Promise.resolve(D.transaccion(function (db) {
            if (db.productos.some(function (p) { return p.id === pid; })) return { ok: false, error: 'El código "' + pid + '" ya existe.' };
            var nuevo = normalizarProducto(d, { id: pid, desc: '', ingr: '', marca: '', stock: 0, stockMin: 5, disp: 1, imagen: D.IMAGEN_GENERICA });
            if (!nuevo.imagen) nuevo.imagen = D.IMAGEN_GENERICA;
            db.productos.push(nuevo);
            return { ok: true, producto: nuevo };
        }));
    }

    function actualizarProducto(id, d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var pid = String(id).toUpperCase();
        if (d && 'cat' in d && !D.CATEGORIAS[d.cat]) return error('Categoría no válida.');
        return Promise.resolve(D.transaccion(function (db) {
            var p = db.productos.find(function (x) { return x.id === pid; });
            if (!p) return { ok: false, error: 'No encontrado.' };
            var copia = Object.assign({}, d);
            delete copia.id;
            normalizarProducto(copia, p);
            if (!p.imagen) p.imagen = D.IMAGEN_GENERICA;
            return { ok: true, producto: p };
        }));
    }

    function toggleDisponibilidad(id) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var p = db.productos.find(function (x) { return x.id === String(id).toUpperCase(); });
            if (!p) return { ok: false, error: 'No encontrado.' };
            p.disp = p.disp ? 0 : 1;
            return { ok: true, disponible: p.disp };
        }));
    }

    function eliminarProducto(id) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var pid = String(id).toUpperCase();
            var activo = db.pedidos.some(function (p) {
                return p.estado !== 'PAGADO' && p.items.some(function (it) { return it.id_producto === pid; });
            });
            if (activo) return { ok: false, error: 'La bebida tiene pedidos en curso. Deshabilítela y elimínela cuando se cobren.' };
            var i = db.productos.findIndex(function (x) { return x.id === pid; });
            if (i === -1) return { ok: false, error: 'No encontrado.' };
            db.productos.splice(i, 1);
            return { ok: true };
        }));
    }

    // ═════════════════════════════════════════════ INGREDIENTES
    function getIngredientes() {
        var e = requiere(); if (e) return Promise.resolve(e);
        var ings = D.leer().ingredientes;
        var criticos = ings.filter(function (i) { return i.stock <= 0 || i.stock <= i.stockMin; });
        var bajos = ings.filter(function (i) { return i.stock > i.stockMin && i.stock <= i.stockMin * 2; });
        return ok({ ingredientes: ings, alertas: criticos.length, criticos: criticos.map(function (i) { return i.id; }), bajos: bajos.length });
    }

    function crearIngrediente(d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        if (!d || !String(d.nombre || '').trim()) return error('El nombre del ingrediente es obligatorio.');
        return Promise.resolve(D.transaccion(function (db) {
            var nuevo = {
                id: D.idAleatorio('ING-', 6), nombre: d.nombre.trim(), unidad: d.unidad || 'unidad',
                stock: parseFloat(d.stock) || 0, stockMin: parseFloat(d.stockMin) || 5, costo: parseFloat(d.costo) || 0,
                proveedor: String(d.proveedor || '').trim(), activo: true
            };
            db.ingredientes.push(nuevo);
            return { ok: true, ingrediente: nuevo };
        }));
    }

    function actualizarIngrediente(id, d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var ing = db.ingredientes.find(function (x) { return x.id === id; });
            if (!ing) return { ok: false, error: 'Ingrediente no encontrado.' };
            ['nombre', 'unidad', 'proveedor', 'activo'].forEach(function (c) { if (c in d) ing[c] = d[c]; });
            ['stock', 'stockMin', 'costo'].forEach(function (c) { if (c in d) ing[c] = parseFloat(d[c]) || 0; });
            return { ok: true, ingrediente: ing };
        }));
    }

    function movimientoIngrediente(tipo, d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var cantidad = parseFloat(tipo === 'entrada' ? d.cantidad : d.delta) || 0;
        if (tipo === 'entrada' && cantidad <= 0) return error('La cantidad debe ser mayor a 0.');
        return Promise.resolve(D.transaccion(function (db) {
            var ing = db.ingredientes.find(function (x) { return x.id === d.id_ingrediente; });
            if (!ing) return { ok: false, error: 'Ingrediente no encontrado.' };
            if (ing.stock + cantidad < 0) return { ok: false, error: 'Stock insuficiente. Actual: ' + ing.stock };
            ing.stock = Math.round((ing.stock + cantidad) * 100) / 100;
            var mov = {
                id_movimiento: D.idAleatorio('IMOV-'), id_ingrediente: ing.id, nombre: ing.nombre, tipo: tipo, cantidad: cantidad,
                proveedor: d.proveedor || '', num_factura: d.num_factura || '',
                observacion: d.observacion || (tipo === 'ajuste' ? 'Ajuste manual' : ''), responsable: s.nombre, fecha: ahora()
            };
            db.movIngredientes.unshift(mov);
            return { ok: true, movimiento: mov, stock_nuevo: ing.stock };
        }));
    }
    function entradaIngrediente(d) { return movimientoIngrediente('entrada', d || {}); }
    function ajusteIngrediente(d) { return movimientoIngrediente('ajuste', d || {}); }
    function getMovimientosIngredientes() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return ok({ movimientos: D.leer().movIngredientes });
    }

    // ═════════════════════════════════════════════ PEDIDOS
    var TRANSICIONES = {
        bartender: { PENDIENTE: 'EN_PREPARACION', EN_PREPARACION: 'LISTO' },
        mesero: { LISTO: 'ENTREGADO' },
        gerente: { PENDIENTE: 'EN_PREPARACION', EN_PREPARACION: 'LISTO', LISTO: 'ENTREGADO' }
    };

    function getPedidos(filtros) {
        var e = requiere(); if (e) return Promise.resolve(e);
        filtros = filtros || {};
        var s = sesionActual();
        var todos = D.leer().pedidos;
        if (s.rol === 'mesero') todos = todos.filter(function (p) { return p.id_mesero === s.id; });
        else if (s.rol === 'bartender') todos = todos.filter(function (p) { return ['PENDIENTE', 'EN_PREPARACION', 'LISTO'].indexOf(p.estado) !== -1; });
        else if (s.rol === 'cajero') todos = todos.filter(function (p) { return ['LISTO', 'ENTREGADO', 'PAGADO'].indexOf(p.estado) !== -1; });
        if (filtros.estado) todos = todos.filter(function (p) { return p.estado === String(filtros.estado).toUpperCase(); });
        todos.sort(function (a, b) { return a.timestamp_creacion < b.timestamp_creacion ? -1 : 1; });
        return ok({ pedidos: todos, total: todos.length });
    }

    function getPedido(id) {
        var e = requiere(); if (e) return Promise.resolve(e);
        var p = D.leer().pedidos.find(function (x) { return x.id_pedido === id; });
        return p ? ok({ pedido: p }) : error('No encontrado.', 404);
    }

    function crearPedido(d) {
        var e = requiere('mesero'); if (e) return Promise.resolve(e);
        d = d || {};
        var items = d.items || [];
        var cli = d.cliente || {};
        var s = sesionActual();
        if (!items.length) return error('El pedido debe tener al menos una bebida.');
        if (!String(cli.nombre || '').trim() || !String(cli.apellido || '').trim()) return error('Nombre y apellido del cliente son obligatorios.');
        var mesa = parseInt(d.mesa_numero, 10);
        return Promise.resolve(D.transaccion(function (db) {
            if (!(mesa >= 1 && mesa <= db.config.mesas)) return { ok: false, error: 'Número de mesa inválido (1 a ' + db.config.mesas + ').' };
            // Validación previa: precio vigente, disponibilidad y stock (las bebidas directas sí manejan stock).
            var lineas = [];
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                var pid = it.id_producto || it.id;
                var prod = db.productos.find(function (p) { return p.id === pid; });
                var cantidad = parseInt(it.cantidad, 10) || 0;
                if (!prod) return { ok: false, error: 'La bebida "' + (it.nombre || pid) + '" ya no está en la carta.' };
                if (!prod.disp) return { ok: false, error: '"' + prod.nombre + '" no está disponible en este momento.' };
                if (cantidad < 1 || cantidad > db.config.maxCantidad) return { ok: false, error: 'Cantidad no válida para "' + prod.nombre + '".' };
                if (prod.cat !== 'coctel' && prod.stock < cantidad) {
                    return { ok: false, error: 'Stock insuficiente de "' + prod.nombre + '". Disponible: ' + prod.stock + ' uds. Solicitado: ' + cantidad + ' uds.' };
                }
                lineas.push({ prod: prod, cantidad: cantidad });
            }
            var momento = ahora();
            var idPedido = D.idAleatorio('PED-');
            var cliente = {
                id_cliente: D.idAleatorio('CLI-'), nombre: String(cli.nombre).trim(), apellido: String(cli.apellido).trim(),
                correo: String(cli.correo || '').trim(), personas: parseInt(cli.personas, 10) || 1
            };
            var itemsFinal = lineas.map(function (l) {
                return { id_producto: l.prod.id, nombre: l.prod.nombre, cantidad: l.cantidad, precio_unitario: l.prod.precio,
                         subtotal: l.prod.precio * l.cantidad, imagen: l.prod.imagen };
            });
            var total = itemsFinal.reduce(function (a, x) { return a + x.subtotal; }, 0);
            // Descuento de stock (solo bebidas directas) y movimiento de salida.
            lineas.forEach(function (l) {
                if (l.prod.cat === 'coctel') return;
                l.prod.stock = Math.max(0, l.prod.stock - l.cantidad);
                db.movimientos.unshift({
                    id_movimiento: D.idAleatorio('MOV-'), id_producto: l.prod.id, nombre: l.prod.nombre, tipo: 'salida',
                    cantidad: l.cantidad, proveedor: '', num_factura: '', costo_unit: 0,
                    observacion: 'Venta — Pedido ' + idPedido + ' Mesa ' + mesa, responsable: s.nombre, fecha: momento
                });
            });
            var pedido = {
                id_pedido: idPedido, id_mesero: s.id, nombre_mesero: s.nombre, cliente: cliente, mesa_numero: mesa,
                notas: String(d.notas || '').trim(), estado: 'PENDIENTE', items: itemsFinal, total_cop: total,
                timestamp_creacion: momento, timestamp_actualizacion: momento,
                historial_estados: [{ estado: 'PENDIENTE', actor: s.nombre, timestamp: momento }]
            };
            // Recibo anticipado para la caja (el pedido llega a la vez al bartender y al cajero).
            var impo = db.config.impoAuto ? Math.round(total * db.config.impoconsumo / 100) : 0;
            var recibo = {
                id_recibo: 'REC-' + idPedido.replace('PED-', ''), id_pedido: idPedido, subtotal: total, impoconsumo: impo,
                propina: 0, total_cop: total + impo, estado_pago: 'PENDIENTE', metodo_pago: null, correo_enviado: false,
                fecha_emision: momento, fecha_pago: null, cliente: cliente, mesa_numero: mesa, mesero: s.nombre,
                items: itemsFinal, cajero: '', cambio: 0
            };
            db.pedidos.push(pedido);
            db.recibos.push(recibo);
            return { ok: true, pedido: pedido, recibo: recibo };
        }));
    }

    function cambiarEstadoPedido(id, estado) {
        var e = requiere(); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var nuevo = String(estado || '').toUpperCase();
        return Promise.resolve(D.transaccion(function (db) {
            var p = db.pedidos.find(function (x) { return x.id_pedido === id; });
            if (!p) return { ok: false, error: 'Pedido no encontrado.' };
            var permitidas = TRANSICIONES[s.rol] || {};
            if (permitidas[p.estado] !== nuevo) {
                return { ok: false, error: 'Transición inválida: ' + p.estado + ' → ' + nuevo + ' para "' + s.rol + '".' };
            }
            var momento = ahora();
            p.estado = nuevo;
            p.timestamp_actualizacion = momento;
            p.historial_estados.push({ estado: nuevo, actor: s.nombre, timestamp: momento });
            if (nuevo === 'EN_PREPARACION') p.timestamp_preparacion = momento;
            if (nuevo === 'LISTO') {
                p.timestamp_listo = momento;
                var inicio = p.timestamp_preparacion || momento;
                var tiempo = Math.max(0, Math.round((new Date(momento) - new Date(inicio)) / 1000));
                db.historialBartender.unshift({
                    id: D.idAleatorio('HBAR-'), id_pedido: p.id_pedido, id_bartender: s.id, nombre_bartender: s.nombre,
                    mesa_numero: p.mesa_numero, cliente_nombre: (p.cliente.nombre + ' ' + p.cliente.apellido).trim(),
                    items: p.items, total_cop: p.total_cop, estado_final: 'LISTO', tiempo_prep_seg: tiempo,
                    timestamp_inicio: inicio, timestamp_fin: momento
                });
            }
            return { ok: true, pedido: p };
        }));
    }

    // ═════════════════════════════════════════════ HISTORIAL BARTENDER
    function getHistorialBartender(filtros) {
        var e = requiere('bartender', 'gerente'); if (e) return Promise.resolve(e);
        filtros = filtros || {};
        var s = sesionActual();
        var hist = D.leer().historialBartender.slice();
        if (s.rol === 'bartender') hist = hist.filter(function (h) { return h.id_bartender === s.id; });
        if (filtros.bartender_id && s.rol === 'gerente') hist = hist.filter(function (h) { return h.id_bartender === filtros.bartender_id; });
        if (filtros.fecha) hist = hist.filter(function (h) { return D.fechaLocal(h.timestamp_fin) === filtros.fecha; });
        hist.sort(function (a, b) { return a.timestamp_fin < b.timestamp_fin ? 1 : -1; });
        return ok({ historial: hist, total: hist.length });
    }

    function contarBebidas(listaItems) {
        var conteo = {};
        listaItems.forEach(function (it) { conteo[it.nombre] = (conteo[it.nombre] || 0) + (it.cantidad || 1); });
        return Object.keys(conteo).map(function (n) { return { nombre: n, cantidad: conteo[n] }; })
            .sort(function (a, b) { return b.cantidad - a.cantidad; });
    }

    function getEstadisticasBartender() {
        var e = requiere('bartender', 'gerente'); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var hist = D.leer().historialBartender.filter(function (h) { return s.rol === 'gerente' || h.id_bartender === s.id; });
        var items = [];
        hist.forEach(function (h) { items = items.concat(h.items || []); });
        var tiempos = hist.map(function (h) { return h.tiempo_prep_seg; }).filter(function (t) { return t > 0; });
        return ok({
            total_completados: hist.length,
            bebidas_total: items.reduce(function (a, it) { return a + (it.cantidad || 1); }, 0),
            ingresos: hist.reduce(function (a, h) { return a + (h.total_cop || 0); }, 0),
            tiempo_promedio_seg: tiempos.length ? Math.round(tiempos.reduce(function (a, t) { return a + t; }, 0) / tiempos.length) : 0,
            top_bebidas: contarBebidas(items).slice(0, 10)
        });
    }

    // ═════════════════════════════════════════════ RECIBOS Y PAGOS
    function getRecibos(filtros) {
        var e = requiere('cajero', 'gerente'); if (e) return Promise.resolve(e);
        filtros = filtros || {};
        var lista = D.leer().recibos.slice();
        if (filtros.estado) lista = lista.filter(function (r) { return r.estado_pago === String(filtros.estado).toUpperCase(); });
        lista.sort(function (a, b) { return a.fecha_emision < b.fecha_emision ? 1 : -1; });
        return ok({ recibos: lista });
    }

    function getRecibo(idPedido) {
        var e = requiere(); if (e) return Promise.resolve(e);
        var r = D.leer().recibos.find(function (x) { return x.id_pedido === idPedido; });
        return r ? ok({ recibo: r }) : error('Recibo no encontrado.', 404);
    }

    function procesarPago(idPedido, d) {
        var e = requiere('cajero'); if (e) return Promise.resolve(e);
        d = d || {};
        var s = sesionActual();
        var metodo = String(d.metodo_pago || 'efectivo').toLowerCase();
        return Promise.resolve(D.transaccion(function (db) {
            var r = db.recibos.find(function (x) { return x.id_pedido === idPedido; });
            var p = db.pedidos.find(function (x) { return x.id_pedido === idPedido; });
            if (!r || !p) return { ok: false, error: 'Recibo no encontrado.' };
            if (r.estado_pago === 'PAGADO') return { ok: false, error: 'Este pedido ya fue pagado.' };
            if (['LISTO', 'ENTREGADO'].indexOf(p.estado) === -1) return { ok: false, error: 'Solo se cobran pedidos listos o entregados.' };
            if (METODOS_PAGO.indexOf(metodo) === -1 || !db.config.metodos[metodo]) return { ok: false, error: 'Método de pago "' + metodo + '" no habilitado.' };
            var propina = d.con_propina ? Math.round(r.subtotal * db.config.propina / 100) : 0;
            var totalFinal = r.subtotal + r.impoconsumo + propina;
            var recibido = parseFloat(d.efectivo_recibido) || 0;
            if (metodo === 'efectivo' && recibido > 0 && recibido < totalFinal) {
                return { ok: false, error: 'El efectivo recibido no cubre el total.' };
            }
            var momento = ahora();
            Object.assign(r, {
                propina: propina, total_cop: totalFinal, estado_pago: 'PAGADO', metodo_pago: metodo,
                fecha_pago: momento, cajero: s.nombre, cambio: metodo === 'efectivo' && recibido ? Math.round(recibido - totalFinal) : 0
            });
            p.estado = 'PAGADO';
            p.timestamp_actualizacion = momento;
            p.historial_estados.push({ estado: 'PAGADO', actor: s.nombre, timestamp: momento });
            return { ok: true, recibo: r, cambio: r.cambio };
        }));
    }

    // ═════════════════════════════════════════════ INVENTARIO (bebidas directas)
    function getInventario(soloDirectas) {
        var e = requiere(); if (e) return Promise.resolve(e);
        var prods = D.leer().productos;
        if (soloDirectas) prods = prods.filter(function (p) { return p.cat !== 'coctel'; });
        var criticos = prods.filter(function (p) { return p.cat !== 'coctel' && (p.stock <= 0 || p.stock <= p.stockMin); });
        return ok({ productos: prods, alertas: criticos.length, criticos: criticos.map(function (p) { return p.id; }) });
    }

    function movimientoProducto(tipo, d) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var cantidad = parseInt(tipo === 'entrada' ? d.cantidad : d.delta, 10) || 0;
        if (tipo === 'entrada' && cantidad <= 0) return error('La cantidad debe ser mayor a 0.');
        return Promise.resolve(D.transaccion(function (db) {
            var p = db.productos.find(function (x) { return x.id === String(d.id_producto || '').toUpperCase(); });
            if (!p) return { ok: false, error: 'Producto no encontrado.' };
            if (p.stock + cantidad < 0) return { ok: false, error: 'Stock insuficiente. Actual: ' + p.stock };
            p.stock += cantidad;
            var mov = {
                id_movimiento: D.idAleatorio('MOV-'), id_producto: p.id, nombre: p.nombre, tipo: tipo, cantidad: cantidad,
                proveedor: d.proveedor || '', num_factura: d.num_factura || '', costo_unit: parseFloat(d.costo_unit) || 0,
                observacion: d.observacion || (tipo === 'ajuste' ? 'Ajuste manual' : ''), responsable: s.nombre, fecha: ahora()
            };
            db.movimientos.unshift(mov);
            return { ok: true, movimiento: mov, stock_nuevo: p.stock };
        }));
    }
    function registrarEntrada(d) { return movimientoProducto('entrada', d || {}); }
    function ajustarStock(d) { return movimientoProducto('ajuste', d || {}); }
    function getMovimientos() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return ok({ movimientos: D.leer().movimientos });
    }

    function getAlertasStock() {
        var e = requiere(); if (e) return Promise.resolve(e);
        var db = D.leer();
        var directas = db.productos.filter(function (p) { return p.cat !== 'coctel'; });
        var bebCrit = directas.filter(function (p) { return p.stock <= 0 || p.stock <= p.stockMin; });
        var bebBajas = directas.filter(function (p) { return p.stock > p.stockMin && p.stock <= p.stockMin * 2; });
        var ingAct = db.ingredientes.filter(function (i) { return i.activo !== false; });
        var ingCrit = ingAct.filter(function (i) { return i.stock <= 0 || i.stock <= i.stockMin; });
        var ingBajos = ingAct.filter(function (i) { return i.stock > i.stockMin && i.stock <= i.stockMin * 2; });
        return ok({
            total_criticos: bebCrit.length + ingCrit.length, total_bajos: bebBajas.length + ingBajos.length,
            bebidas_criticas: bebCrit, bebidas_bajas: bebBajas, ingredientes_criticos: ingCrit, ingredientes_bajos: ingBajos
        });
    }

    // ═════════════════════════════════════════════ ESTADÍSTICAS
    function recibosPagados(db, desdeDias) {
        var lista = db.recibos.filter(function (r) { return r.estado_pago === 'PAGADO'; });
        if (desdeDias !== undefined) {
            var limite = new Date();
            limite.setHours(0, 0, 0, 0);
            limite.setDate(limite.getDate() - (desdeDias - 1));
            lista = lista.filter(function (r) { return new Date(r.fecha_pago) >= limite; });
        }
        return lista;
    }

    function getEstadisticasDashboard() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var db = D.leer();
        var hoy = hoyLocal();
        var pagadosHoy = recibosPagados(db).filter(function (r) { return D.fechaLocal(r.fecha_pago) === hoy; });
        var ventasHoy = pagadosHoy.reduce(function (a, r) { return a + r.total_cop; }, 0);
        var pedidosHoy = db.pedidos.filter(function (p) { return D.fechaLocal(p.timestamp_creacion) === hoy; });
        var activos = db.pedidos.filter(function (p) { return p.estado !== 'PAGADO'; });
        var critBeb = db.productos.filter(function (p) { return p.cat !== 'coctel' && p.stock <= p.stockMin; });
        var critIng = db.ingredientes.filter(function (i) { return i.activo !== false && (i.stock <= 0 || i.stock <= i.stockMin); });
        var itemsPagados = [];
        recibosPagados(db).forEach(function (r) { itemsPagados = itemsPagados.concat(r.items || []); });
        return ok({
            ventas_hoy: ventasHoy, pagados_hoy: pagadosHoy.length, pedidos_hoy: pedidosHoy.length,
            ticket_promedio: pagadosHoy.length ? Math.round(ventasHoy / pagadosHoy.length) : 0,
            pedidos_activos: activos.length,
            pendientes: activos.filter(function (p) { return p.estado === 'PENDIENTE'; }).length,
            en_preparacion: activos.filter(function (p) { return p.estado === 'EN_PREPARACION'; }).length,
            stock_critico: critBeb.length, ingredientes_criticos: critIng.length,
            total_empleados: db.usuarios.filter(function (u) { return u.activo; }).length,
            total_productos: db.productos.length,
            pagados: recibosPagados(db).length,
            ventas_totales: recibosPagados(db).reduce(function (a, r) { return a + r.total_cop; }, 0),
            top_bebidas: contarBebidas(itemsPagados).slice(0, 5)
        });
    }

    function getVentasDia() {
        var e = requiere('cajero', 'gerente'); if (e) return Promise.resolve(e);
        var db = D.leer();
        var hoy = hoyLocal();
        var pagados = recibosPagados(db).filter(function (r) { return D.fechaLocal(r.fecha_pago) === hoy; });
        var total = pagados.reduce(function (a, r) { return a + r.total_cop; }, 0);
        var metodos = {}, porHora = {}, items = [];
        pagados.forEach(function (r) {
            var m = r.metodo_pago || 'efectivo';
            metodos[m] = (metodos[m] || 0) + 1;
            var h = new Date(r.fecha_pago).getHours();
            porHora[h] = (porHora[h] || 0) + r.total_cop;
            items = items.concat(r.items || []);
        });
        return ok({
            total_ventas: total, num_pedidos: pagados.length, ticket_prom: pagados.length ? Math.round(total / pagados.length) : 0,
            metodos: metodos, por_hora: porHora, top_bebidas: contarBebidas(items).slice(0, 5)
        });
    }

    /** Análisis por rango de días (7, 15, 30) calculado con las ventas registradas. */
    function getAnalisis(dias) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        dias = parseInt(dias, 10) || 7;
        var db = D.leer();
        var pagados = recibosPagados(db, dias);
        var etiquetas = [], valores = [], indice = {};
        for (var i = dias - 1; i >= 0; i--) {
            var f = new Date();
            f.setDate(f.getDate() - i);
            var clave = D.fechaLocal(f);
            indice[clave] = etiquetas.length;
            etiquetas.push(i === 0 ? 'Hoy' : f.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }));
            valores.push(0);
        }
        var metodos = {}, categorias = {}, items = [], horas = {};
        var prodPorId = {};
        db.productos.forEach(function (p) { prodPorId[p.id] = p; });
        pagados.forEach(function (r) {
            var k = D.fechaLocal(r.fecha_pago);
            if (k in indice) valores[indice[k]] += r.total_cop;
            var m = r.metodo_pago || 'efectivo';
            metodos[m] = (metodos[m] || 0) + 1;
            (r.items || []).forEach(function (it) {
                var p = prodPorId[it.id_producto];
                var cat = p ? p.cat : 'otro';
                categorias[cat] = (categorias[cat] || 0) + it.subtotal;
                items.push(it);
            });
        });
        var limite = new Date();
        limite.setHours(0, 0, 0, 0);
        limite.setDate(limite.getDate() - (dias - 1));
        db.pedidos.forEach(function (p) {
            var t = new Date(p.timestamp_creacion);
            if (t >= limite) horas[t.getHours()] = (horas[t.getHours()] || 0) + 1;
        });
        var total = pagados.reduce(function (a, r) { return a + r.total_cop; }, 0);
        return ok({
            dias: dias, etiquetas: etiquetas, valores: valores, metodos: metodos, categorias: categorias, horas: horas,
            top_bebidas: contarBebidas(items).slice(0, 5), ingresos: total, pagados: pagados.length,
            ticket_promedio: pagados.length ? Math.round(total / pagados.length) : 0,
            empleados_activos: db.usuarios.filter(function (u) { return u.activo; }).length
        });
    }

    // ═════════════════════════════════════════════ CONFIGURACIÓN
    function getConfig() {
        var e = requiere(); if (e) return Promise.resolve(e);
        return ok({ config: D.leer().config });
    }

    function guardarConfig(cambios) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return Promise.resolve(D.transaccion(function (db) {
            var c = db.config;
            ['nombre', 'nit', 'direccion', 'telefono', 'mensajeRecibo', 'apertura', 'cierre'].forEach(function (k) {
                if (k in cambios) c[k] = String(cambios[k] || '').trim();
            });
            ['impoconsumo', 'propina', 'mesas', 'maxCantidad'].forEach(function (k) {
                if (k in cambios) c[k] = Math.max(0, parseFloat(cambios[k]) || 0);
            });
            if (c.mesas < 1) c.mesas = 1;
            if (c.maxCantidad < 1) c.maxCantidad = 1;
            ['impoAuto', 'propinaVoluntaria'].forEach(function (k) { if (k in cambios) c[k] = !!cambios[k]; });
            if (cambios.metodos) Object.keys(c.metodos).forEach(function (m) { if (m in cambios.metodos) c.metodos[m] = !!cambios.metodos[m]; });
            if (!Object.keys(c.metodos).some(function (m) { return c.metodos[m]; })) c.metodos.efectivo = true;
            return { ok: true, config: c };
        }));
    }

    function restablecerDatos(conHistorial) {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        D.restablecer(conHistorial);
        logout();
        return ok({});
    }

    // ═════════════════════════════════════════════ REPORTES (CSV)
    function filasVentas(filtros) {
        var db = D.leer();
        filtros = filtros || {};
        return recibosPagados(db)
            .filter(function (r) {
                var f = D.fechaLocal(r.fecha_pago);
                return (!filtros.desde || f >= filtros.desde) && (!filtros.hasta || f <= filtros.hasta);
            })
            .sort(function (a, b) { return a.fecha_pago < b.fecha_pago ? 1 : -1; })
            .map(function (r) {
                var d = new Date(r.fecha_pago);
                return {
                    id_pedido: r.id_pedido, recibo: r.id_recibo, fecha: D.fechaLocal(r.fecha_pago),
                    hora: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
                    mesa: r.mesa_numero, cliente: ((r.cliente.nombre || '') + ' ' + (r.cliente.apellido || '')).trim(),
                    correo: r.cliente.correo || '', mesero: r.mesero || '', subtotal: r.subtotal, impoconsumo: r.impoconsumo,
                    propina: r.propina, total: r.total_cop, metodo_pago: r.metodo_pago || '', cajero: r.cajero || ''
                };
            });
    }

    function getReporteVentas(filtros) {
        var e = requiere('gerente', 'cajero'); if (e) return Promise.resolve(e);
        var filas = filasVentas(filtros);
        return ok({ registros: filas, total: filas.reduce(function (a, f) { return a + f.total; }, 0), cantidad: filas.length });
    }

    function estadoNivel(stock, min) { return stock <= 0 || stock <= min ? 'Crítico' : stock <= min * 2 ? 'Bajo' : 'Normal'; }

    function getReporteInventario() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return ok({ productos: D.leer().productos.map(function (p) {
            return { id: p.id, nombre: p.nombre, categoria: D.CATEGORIAS[p.cat] ? D.CATEGORIAS[p.cat].nombre : p.cat,
                     stock_actual: p.cat === 'coctel' ? 'N/A' : p.stock, stock_minimo: p.cat === 'coctel' ? 'N/A' : p.stockMin,
                     disponible: p.disp ? 'Sí' : 'No', precio: p.precio,
                     estado: p.cat === 'coctel' ? 'Preparado' : estadoNivel(p.stock, p.stockMin) };
        }) });
    }

    function getReporteIngredientes() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        return ok({ ingredientes: D.leer().ingredientes.filter(function (i) { return i.activo !== false; }).map(function (i) {
            return { id: i.id, nombre: i.nombre, unidad: i.unidad, stock_actual: i.stock, stock_minimo: i.stockMin,
                     costo_unitario: i.costo, proveedor: i.proveedor, estado: estadoNivel(i.stock, i.stockMin) };
        }) });
    }

    function getReporteEmpleados() {
        var e = requiere('gerente'); if (e) return Promise.resolve(e);
        var db = D.leer();
        var conteo = {};
        db.pedidos.forEach(function (p) { conteo[p.id_mesero] = (conteo[p.id_mesero] || 0) + 1; });
        return ok({ empleados: db.usuarios.map(function (u) {
            return { usuario: u.usuario, nombre: nombreCompleto(u), rol: u.rol, correo: u.correo || '',
                     activo: u.activo ? 'Sí' : 'No', fecha_registro: String(u.fecha_registro || '').slice(0, 10),
                     pedidos_atendidos: conteo[u.id_usuario] || 0 };
        }) });
    }

    function getReporteBartender() {
        var e = requiere('gerente', 'bartender'); if (e) return Promise.resolve(e);
        var s = sesionActual();
        var hist = D.leer().historialBartender.filter(function (h) { return s.rol === 'gerente' || h.id_bartender === s.id; });
        return ok({ historial: hist.map(function (h) {
            return { id_pedido: h.id_pedido, bartender: h.nombre_bartender, mesa: h.mesa_numero, cliente: h.cliente_nombre,
                     bebidas: (h.items || []).map(function (it) { return it.nombre + ' x' + it.cantidad; }).join(', '),
                     total: h.total_cop, tiempo_prep_min: Math.round((h.tiempo_prep_seg || 0) / 6) / 10, timestamp: h.timestamp_fin };
        }), total: hist.length });
    }

    function aCSV(filas) {
        if (!filas.length) return 'Sin registros\n';
        var cols = Object.keys(filas[0]);
        var esc = function (v) {
            var t = v === null || v === undefined ? '' : String(v);
            return /[",;\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
        };
        return [cols.join(',')].concat(filas.map(function (f) { return cols.map(function (c) { return esc(f[c]); }).join(','); })).join('\n') + '\n';
    }

    /** Descarga un reporte CSV: 'ventas' | 'inventario' | 'ingredientes' | 'empleados' | 'bartender'. */
    function descargarCSV(tipo, filtros) {
        var fuentes = {
            ventas: function () { return getReporteVentas(filtros).then(function (r) { return r.ok ? r.registros : r; }); },
            inventario: function () { return getReporteInventario().then(function (r) { return r.ok ? r.productos : r; }); },
            ingredientes: function () { return getReporteIngredientes().then(function (r) { return r.ok ? r.ingredientes : r; }); },
            empleados: function () { return getReporteEmpleados().then(function (r) { return r.ok ? r.empleados : r; }); },
            bartender: function () { return getReporteBartender().then(function (r) { return r.ok ? r.historial : r; }); }
        };
        if (!fuentes[tipo]) return error('Reporte no disponible.');
        return fuentes[tipo]().then(function (filas) {
            if (!Array.isArray(filas)) return filas;
            var blob = new Blob(['﻿' + aCSV(filas)], { type: 'text/csv;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'reporte_' + tipo + '_' + hoyLocal() + '.csv';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            return { ok: true, filas: filas.length };
        });
    }

    // ═════════════════════════════════════════════ FORMATOS
    function formatCOP(n) {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);
    }
    function formatFecha(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    function formatHora(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    }
    function formatTiempo(seg) {
        if (!seg) return '—';
        var m = Math.floor(seg / 60), s = seg % 60;
        return m > 0 ? m + 'm ' + s + 's' : s + 's';
    }

    global.API = {
        ROLES: ROLES, PAGINAS_ROL: PAGINAS_ROL, METODOS_PAGO: METODOS_PAGO,
        login: login, logout: logout, getSesion: getSesion, ping: ping, verificarSesion: verificarSesion, cerrarSesion: cerrarSesion, sesionActual: sesionActual,
        getUsuarios: getUsuarios, crearUsuario: crearUsuario, actualizarUsuario: actualizarUsuario, eliminarUsuario: eliminarUsuario,
        cambiarEstadoUsuario: cambiarEstadoUsuario, cambiarContrasena: cambiarContrasena, getConteoUsuarios: getConteoUsuarios,
        getProductos: getProductos, crearProducto: crearProducto, actualizarProducto: actualizarProducto,
        toggleDisponibilidad: toggleDisponibilidad, eliminarProducto: eliminarProducto,
        getIngredientes: getIngredientes, crearIngrediente: crearIngrediente, actualizarIngrediente: actualizarIngrediente,
        entradaIngrediente: entradaIngrediente, ajusteIngrediente: ajusteIngrediente, getMovimientosIngredientes: getMovimientosIngredientes,
        getPedidos: getPedidos, getPedido: getPedido, crearPedido: crearPedido, cambiarEstadoPedido: cambiarEstadoPedido,
        getHistorialBartender: getHistorialBartender, getEstadisticasBartender: getEstadisticasBartender,
        getRecibos: getRecibos, getRecibo: getRecibo, procesarPago: procesarPago,
        getInventario: getInventario, registrarEntrada: registrarEntrada, getMovimientos: getMovimientos, ajustarStock: ajustarStock,
        getAlertasStock: getAlertasStock,
        getEstadisticasDashboard: getEstadisticasDashboard, getVentasDia: getVentasDia, getAnalisis: getAnalisis,
        getConfig: getConfig, guardarConfig: guardarConfig, restablecerDatos: restablecerDatos,
        getReporteVentas: getReporteVentas, getReporteInventario: getReporteInventario, getReporteIngredientes: getReporteIngredientes,
        getReporteEmpleados: getReporteEmpleados, getReporteBartender: getReporteBartender, descargarCSV: descargarCSV,
        formatCOP: formatCOP, formatFecha: formatFecha, formatHora: formatHora, formatTiempo: formatTiempo
    };
})(window);
