/**
 * Caribe After Dark — Capa de datos local
 * Archivo: js/sistema/datos.js
 *
 * Guarda toda la información del sistema (usuarios, carta, pedidos, recibos,
 * inventario e historial) en localStorage del navegador, bajo la clave
 * "afterdark_db". Así el sitio funciona como página estática (GitHub Pages)
 * sin servidor. Todos los módulos y la carta pública leen de aquí.
 *
 * Expone el objeto global `AD_DATOS`.
 */
(function (global) {
    'use strict';

    var CLAVE_DB = 'afterdark_db';
    var VERSION_DB = 1;

    /** Categorías de la carta (mismas que muestra el sitio). */
    var CATEGORIAS = {
        coctel:  { nombre: 'Cócteles',     icono: 'img/icono-cocteles.jpg', bi: 'bi-cup-straw' },
        ron:     { nombre: 'Ron',          icono: 'img/icono-ron.jpg',      bi: 'bi-droplet-half' },
        cerveza: { nombre: 'Cerveza',      icono: 'img/icono-cerveza.jpg',  bi: 'bi-cup' },
        whisky:  { nombre: 'Whisky',       icono: 'img/icono-whisky.jpg',   bi: 'bi-cup-hot' },
        otro:    { nombre: 'Otros tragos', icono: 'img/icono-otros.jpg',    bi: 'bi-stars' }
    };

    /** Ilustraciones pixel art incluidas (img/bebidas/*.png). */
    var IMAGEN_GENERICA = 'img/bebidas/bebida-generica.png';
    var GALERIA_IMAGENES = [
        ['mojito-caribeno', 'Mojito'], ['pina-colada', 'Piña colada'], ['cuba-libre', 'Cuba libre'],
        ['margarita-maracuya', 'Margarita'], ['daiquiri-fresa', 'Copa roja'], ['laguna-azul', 'Copa azul'],
        ['atardecer-caribe', 'Vaso degradado'], ['ron-anejo', 'Botella ámbar'], ['ron-blanco', 'Botella clara'],
        ['ron-dorado-limon', 'Vaso corto con limón'], ['ron-coco', 'Coco'], ['whisky-rocas', 'Vaso en las rocas'],
        ['whisky-sour', 'Sour'], ['whisky-soda', 'Vaso alto ámbar'], ['old-fashioned', 'Old fashioned'],
        ['cerveza-rubia', 'Cerveza rubia'], ['cerveza-roja', 'Cerveza roja'], ['cerveza-negra', 'Cerveza negra'],
        ['michelada', 'Michelada'], ['cerveza-artesanal', 'Copa de cerveza'], ['aguardiente', 'Botella y copitas'],
        ['tequila', 'Shot con sal'], ['gin-tonic', 'Copa balón'], ['vodka-naranja', 'Vaso alto naranja'],
        ['bebida-generica', 'Genérica']
    ].map(function (g) { return { ruta: 'img/bebidas/' + g[0] + '.png', nombre: g[1] }; });

    /** Carta inicial. Los cócteles no manejan stock propio (se preparan con ingredientes). */
    var PRODUCTOS_INICIALES = [
        { id: 'C01', nombre: 'Mojito Caribeño', cat: 'coctel', precio: 22000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/mojito-caribeno.png',
          desc: 'Refrescante clásico con hierbabuena fresca y un toque de limón.', ingr: 'Ron blanco, hierbabuena, limón, azúcar, soda, hielo', marca: '' },
        { id: 'C02', nombre: 'Piña Colada', cat: 'coctel', precio: 24000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/pina-colada.png',
          desc: 'Cremosa mezcla tropical de ron, crema de coco y piña.', ingr: 'Ron blanco, crema de coco, jugo de piña, hielo', marca: '' },
        { id: 'C03', nombre: 'Cuba Libre', cat: 'coctel', precio: 18000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/cuba-libre.png',
          desc: 'Ron dorado con cola bien fría y limón.', ingr: 'Ron dorado, gaseosa cola, limón, hielo', marca: '' },
        { id: 'C04', nombre: 'Margarita de Maracuyá', cat: 'coctel', precio: 25000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/margarita-maracuya.png',
          desc: 'Tequila y maracuyá con borde de sal: ácida, dulce y amazónica.', ingr: 'Tequila, triple sec, maracuyá, limón, sal', marca: '' },
        { id: 'C05', nombre: 'Daiquirí de Fresa', cat: 'coctel', precio: 23000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/daiquiri-fresa.png',
          desc: 'Frappé de fresa y ron blanco servido en copa.', ingr: 'Ron blanco, fresa, limón, azúcar, hielo', marca: '' },
        { id: 'C06', nombre: 'Laguna Azul', cat: 'coctel', precio: 22000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/laguna-azul.png',
          desc: 'Azul eléctrico como el mar de noche, con rodaja de naranja.', ingr: 'Vodka, curaçao azul, limonada, naranja, hielo', marca: '' },
        { id: 'C07', nombre: 'Atardecer Caribe', cat: 'coctel', precio: 24000, stock: 0, stockMin: 0, disp: 1, imagen: 'img/bebidas/atardecer-caribe.png',
          desc: 'Degradado de naranja a rojo: el atardecer servido en vaso alto.', ingr: 'Tequila, jugo de naranja, granadina, hielo', marca: '' },

        { id: 'R01', nombre: 'Ron Añejo 8 años', cat: 'ron', precio: 16000, stock: 40, stockMin: 10, disp: 1, imagen: 'img/bebidas/ron-anejo.png',
          desc: 'Trago de ron añejo, suave y aromático, con un cubo de hielo.', ingr: 'Ron añejo', marca: '' },
        { id: 'R02', nombre: 'Ron Blanco', cat: 'ron', precio: 12000, stock: 30, stockMin: 10, disp: 1, imagen: 'img/bebidas/ron-blanco.png',
          desc: 'Trago de ron blanco servido con limón.', ingr: 'Ron blanco, limón', marca: '' },
        { id: 'R03', nombre: 'Ron Dorado con Limón', cat: 'ron', precio: 14000, stock: 25, stockMin: 8, disp: 1, imagen: 'img/bebidas/ron-dorado-limon.png',
          desc: 'Ron dorado en vaso corto con hielo y rodaja de limón.', ingr: 'Ron dorado, limón, hielo', marca: '' },
        { id: 'R04', nombre: 'Coco Loco', cat: 'ron', precio: 26000, stock: 12, stockMin: 5, disp: 1, imagen: 'img/bebidas/ron-coco.png',
          desc: 'Ron y crema de coco servidos dentro de un coco natural.', ingr: 'Ron, crema de coco, coco natural, limón', marca: '' },

        { id: 'B01', nombre: 'Cerveza Rubia', cat: 'cerveza', precio: 7000, stock: 120, stockMin: 24, disp: 1, imagen: 'img/bebidas/cerveza-rubia.png',
          desc: 'Lager ligera y bien fría.', ingr: 'Cerveza tipo lager', marca: '' },
        { id: 'B02', nombre: 'Cerveza Roja', cat: 'cerveza', precio: 8000, stock: 60, stockMin: 24, disp: 1, imagen: 'img/bebidas/cerveza-roja.png',
          desc: 'Notas de caramelo y cuerpo medio.', ingr: 'Cerveza tipo red ale', marca: '' },
        { id: 'B03', nombre: 'Cerveza Negra', cat: 'cerveza', precio: 8500, stock: 4, stockMin: 12, disp: 1, imagen: 'img/bebidas/cerveza-negra.png',
          desc: 'Tostada, con espuma cremosa.', ingr: 'Cerveza tipo stout', marca: '' },
        { id: 'B04', nombre: 'Michelada', cat: 'cerveza', precio: 11000, stock: 40, stockMin: 12, disp: 1, imagen: 'img/bebidas/michelada.png',
          desc: 'Cerveza con limón, sal y borde picante.', ingr: 'Cerveza rubia, limón, sal, salsa picante', marca: '' },
        { id: 'B05', nombre: 'Cerveza Artesanal IPA', cat: 'cerveza', precio: 13000, stock: 18, stockMin: 10, disp: 1, imagen: 'img/bebidas/cerveza-artesanal.png',
          desc: 'Cerveza artesanal lupulada y aromática.', ingr: 'Cerveza artesanal IPA', marca: '' },

        { id: 'W01', nombre: 'Whisky en las Rocas', cat: 'whisky', precio: 20000, stock: 30, stockMin: 8, disp: 1, imagen: 'img/bebidas/whisky-rocas.png',
          desc: 'Whisky servido sobre hielo grande.', ingr: 'Whisky, hielo', marca: '' },
        { id: 'W02', nombre: 'Whisky Sour', cat: 'whisky', precio: 24000, stock: 20, stockMin: 6, disp: 1, imagen: 'img/bebidas/whisky-sour.png',
          desc: 'Whisky, limón y almíbar con espuma suave.', ingr: 'Whisky, limón, almíbar, clara de huevo, cereza', marca: '' },
        { id: 'W03', nombre: 'Whisky con Soda', cat: 'whisky', precio: 19000, stock: 25, stockMin: 8, disp: 1, imagen: 'img/bebidas/whisky-soda.png',
          desc: 'Vaso alto con whisky, soda y limón.', ingr: 'Whisky, soda, limón, hielo', marca: '' },
        { id: 'W04', nombre: 'Old Fashioned', cat: 'whisky', precio: 26000, stock: 15, stockMin: 5, disp: 1, imagen: 'img/bebidas/old-fashioned.png',
          desc: 'Clásico con amargo de angostura y cáscara de naranja.', ingr: 'Whisky, azúcar, angostura, naranja, cereza', marca: '' },

        { id: 'O01', nombre: 'Aguardiente', cat: 'otro', precio: 8000, stock: 50, stockMin: 12, disp: 1, imagen: 'img/bebidas/aguardiente.png',
          desc: 'Trago de aguardiente para compartir.', ingr: 'Aguardiente', marca: '' },
        { id: 'O02', nombre: 'Tequila con Sal y Limón', cat: 'otro', precio: 12000, stock: 30, stockMin: 8, disp: 1, imagen: 'img/bebidas/tequila.png',
          desc: 'Shot de tequila con su ritual de sal y limón.', ingr: 'Tequila, sal, limón', marca: '' },
        { id: 'O03', nombre: 'Gin Tonic', cat: 'otro', precio: 22000, stock: 20, stockMin: 6, disp: 1, imagen: 'img/bebidas/gin-tonic.png',
          desc: 'Copa balón con ginebra, tónica, pepino y limón.', ingr: 'Ginebra, agua tónica, pepino, limón, hielo', marca: '' },
        { id: 'O04', nombre: 'Vodka Naranja', cat: 'otro', precio: 18000, stock: 22, stockMin: 6, disp: 0, imagen: 'img/bebidas/vodka-naranja.png',
          desc: 'Vodka con jugo de naranja natural.', ingr: 'Vodka, jugo de naranja, hielo', marca: '' }
    ];

    var INGREDIENTES_INICIALES = [
        ['Hierbabuena', 'manojo', 6, 5, 2500], ['Limón', 'unidad', 80, 30, 400], ['Crema de coco', 'lata', 3, 4, 9500],
        ['Jugo de piña', 'litro', 8, 4, 6000], ['Maracuyá', 'unidad', 20, 10, 800], ['Fresa', 'kg', 2, 3, 9000],
        ['Curaçao azul', 'botella', 3, 2, 42000], ['Granadina', 'botella', 4, 2, 15000], ['Tequila', 'botella', 6, 3, 85000],
        ['Ron blanco', 'botella', 10, 4, 48000], ['Hielo', 'bolsa 5 kg', 12, 6, 7000], ['Soda', 'unidad', 48, 24, 2200],
        ['Gaseosa cola', 'unidad', 30, 24, 2500]
    ].map(function (r, i) {
        return { id: 'ING-' + String(i + 1).padStart(3, '0'), nombre: r[0], unidad: r[1], stock: r[2], stockMin: r[3], costo: r[4], proveedor: '', activo: true };
    });

    /** Usuarios de demostración (uno por rol). Contraseña = usuario + "2026". */
    var USUARIOS_DEMO = [
        { usuario: 'gerente',   nombre: 'Andrea',    apellido: 'Rojas',  rol: 'gerente',   principal: true },
        { usuario: 'mesero',    nombre: 'Carlos',    apellido: 'Muñoz',  rol: 'mesero' },
        { usuario: 'bartender', nombre: 'Valentina', apellido: 'Ortiz',  rol: 'bartender' },
        { usuario: 'cajero',    nombre: 'Jhon',      apellido: 'Bravo',  rol: 'cajero' }
    ];

    var CONFIG_INICIAL = {
        nombre: 'Caribe After Dark', nit: '', direccion: 'Avenida Colombia, Local 101, Mocoa, Putumayo',
        telefono: '320*****41', mensajeRecibo: '¡Gracias por visitarnos! El calor del Caribe, después del atardecer.',
        apertura: '17:00', cierre: '00:00', impoconsumo: 8, propina: 10, impoAuto: true, propinaVoluntaria: true,
        metodos: { efectivo: true, tarjeta: true, nequi: true, daviplata: true, transfiya: true, mixto: true },
        mesas: 10, maxCantidad: 100
    };

    // ------------------------------------------------------------------ SHA-256
    // Implementación propia (sin dependencias) para no guardar contraseñas en claro.
    // Nota: al ser un sitio estático, esto es una protección básica de demostración,
    // no reemplaza la autenticación de un servidor.
    function sha256(texto) {
        var bytes = unescape(encodeURIComponent(texto)).split('').map(function (c) { return c.charCodeAt(0); });
        var K = [], H = [], primos = [], n = 2;
        while (primos.length < 64) {
            var esPrimo = true;
            for (var d = 2; d * d <= n; d++) { if (n % d === 0) { esPrimo = false; break; } }
            if (esPrimo) primos.push(n);
            n++;
        }
        primos.forEach(function (p, i) {
            if (i < 8) H[i] = (Math.pow(p, 1 / 2) * 4294967296) | 0;
            K[i] = (Math.pow(p, 1 / 3) * 4294967296) | 0;
        });
        var l = bytes.length * 8;
        bytes.push(0x80);
        while ((bytes.length % 64) !== 56) bytes.push(0);
        for (var s = 56; s >= 0; s -= 8) bytes.push(s >= 32 ? 0 : (l >>> s) & 0xff);
        function rotr(x, k) { return (x >>> k) | (x << (32 - k)); }
        for (var off = 0; off < bytes.length; off += 64) {
            var w = [];
            for (var t = 0; t < 64; t++) {
                if (t < 16) {
                    w[t] = (bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3];
                } else {
                    var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
                    var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
                    w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
                }
            }
            var a = H[0], b = H[1], c = H[2], e = H[4], f = H[5], g = H[6], h = H[7], dd = H[3];
            for (t = 0; t < 64; t++) {
                var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                var ch = (e & f) ^ (~e & g);
                var t1 = (h + S1 + ch + K[t] + w[t]) | 0;
                var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                var maj = (a & b) ^ (a & c) ^ (b & c);
                var t2 = (S0 + maj) | 0;
                h = g; g = f; f = e; e = (dd + t1) | 0; dd = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + dd) | 0;
            H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
        }
        return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
    }

    function hashClave(clave) { return sha256('afterdark::' + clave); }

    // ------------------------------------------------------------------ utilidades
    function idAleatorio(prefijo, largo) {
        var hex = '';
        var n = largo || 8;
        if (global.crypto && global.crypto.getRandomValues) {
            var arr = new Uint8Array(n);
            global.crypto.getRandomValues(arr);
            for (var i = 0; i < n; i++) hex += (arr[i] % 16).toString(16);
        } else {
            for (var j = 0; j < n; j++) hex += Math.floor(Math.random() * 16).toString(16);
        }
        return prefijo + hex.toUpperCase();
    }

    function fechaLocal(iso) {
        var d = new Date(iso);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function clonar(obj) { return JSON.parse(JSON.stringify(obj)); }

    // ------------------------------------------------------------------ historial de demostración
    /** Genera ventas pagadas de los últimos 7 días y algunos pedidos activos,
     *  para que los paneles muestren datos calculados (no cifras inventadas a mano). */
    function sembrarHistorial(db) {
        var semilla = 20260517;
        function azar() { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; }
        function elegir(lista) { return lista[Math.floor(azar() * lista.length)]; }

        var mesero = db.usuarios.find(function (u) { return u.usuario === 'mesero'; });
        var bartender = db.usuarios.find(function (u) { return u.usuario === 'bartender'; });
        var cajero = db.usuarios.find(function (u) { return u.usuario === 'cajero'; });
        var nombres = ['Laura', 'Andrés', 'Camila', 'Juan', 'Daniela', 'Felipe', 'Sofía', 'Mateo', 'Paula', 'Sebastián'];
        var apellidos = ['Gómez', 'Pérez', 'Castro', 'Muñoz', 'Rivera', 'Salazar', 'Ortega', 'Jiménez'];
        var metodos = ['efectivo', 'efectivo', 'tarjeta', 'nequi', 'nequi', 'daviplata', 'transfiya'];
        var vendibles = db.productos.filter(function (p) { return p.disp; });
        var impo = db.config.impoconsumo / 100;
        var hoy = new Date();

        function crear(diasAtras, hora, estadoFinal) {
            var t = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - diasAtras, hora, Math.floor(azar() * 60));
            if (diasAtras === 0 && t > hoy) t = new Date(hoy.getTime() - (5 + azar() * 40) * 60000);
            var items = [], usados = {};
            var nItems = 1 + Math.floor(azar() * 3);
            for (var i = 0; i < nItems; i++) {
                var p = elegir(vendibles);
                if (usados[p.id]) continue;
                usados[p.id] = true;
                var cant = 1 + Math.floor(azar() * 3);
                items.push({ id_producto: p.id, nombre: p.nombre, cantidad: cant, precio_unitario: p.precio, subtotal: p.precio * cant, imagen: p.imagen });
            }
            var total = items.reduce(function (a, it) { return a + it.subtotal; }, 0);
            var idPed = idAleatorio('PED-');
            var ts = t.toISOString();
            var cliente = { id_cliente: idAleatorio('CLI-'), nombre: elegir(nombres), apellido: elegir(apellidos), correo: '' };
            var mesa = 1 + Math.floor(azar() * db.config.mesas);
            var hist = [{ estado: 'PENDIENTE', actor: mesero.nombre + ' ' + mesero.apellido, timestamp: ts }];
            var pedido = {
                id_pedido: idPed, id_mesero: mesero.id_usuario, nombre_mesero: mesero.nombre + ' ' + mesero.apellido,
                cliente: cliente, mesa_numero: mesa, notas: '', estado: estadoFinal, items: items, total_cop: total,
                timestamp_creacion: ts, timestamp_actualizacion: ts, historial_estados: hist, demo: true
            };
            var impoV = db.config.impoAuto ? Math.round(total * impo) : 0;
            var recibo = {
                id_recibo: 'REC-' + idPed.replace('PED-', ''), id_pedido: idPed, subtotal: total, impoconsumo: impoV, propina: 0,
                total_cop: total + impoV, estado_pago: 'PENDIENTE', metodo_pago: null, correo_enviado: false,
                fecha_emision: ts, fecha_pago: null, cliente: cliente, mesa_numero: mesa,
                mesero: pedido.nombre_mesero, items: items, cajero: '', cambio: 0
            };
            if (estadoFinal === 'LISTO' || estadoFinal === 'ENTREGADO' || estadoFinal === 'PAGADO') {
                var prep = 90 + Math.floor(azar() * 420);
                var tIni = new Date(t.getTime() + 60000).toISOString();
                var tFin = new Date(t.getTime() + 60000 + prep * 1000).toISOString();
                hist.push({ estado: 'EN_PREPARACION', actor: bartender.nombre + ' ' + bartender.apellido, timestamp: tIni });
                hist.push({ estado: 'LISTO', actor: bartender.nombre + ' ' + bartender.apellido, timestamp: tFin });
                db.historialBartender.push({
                    id: idAleatorio('HBAR-'), id_pedido: idPed, id_bartender: bartender.id_usuario,
                    nombre_bartender: bartender.nombre + ' ' + bartender.apellido, mesa_numero: mesa,
                    cliente_nombre: cliente.nombre + ' ' + cliente.apellido, items: items, total_cop: total,
                    estado_final: 'LISTO', tiempo_prep_seg: prep, timestamp_inicio: tIni, timestamp_fin: tFin
                });
            }
            if (estadoFinal === 'PAGADO') {
                var conPropina = azar() < 0.4;
                var propina = conPropina ? Math.round(total * db.config.propina / 100) : 0;
                var tPago = new Date(t.getTime() + 40 * 60000).toISOString();
                recibo.propina = propina;
                recibo.total_cop = total + impoV + propina;
                recibo.estado_pago = 'PAGADO';
                recibo.metodo_pago = elegir(metodos);
                recibo.fecha_pago = tPago;
                recibo.cajero = cajero.nombre + ' ' + cajero.apellido;
                hist.push({ estado: 'ENTREGADO', actor: pedido.nombre_mesero, timestamp: tPago });
                hist.push({ estado: 'PAGADO', actor: recibo.cajero, timestamp: tPago });
            }
            pedido.estado = estadoFinal;
            db.pedidos.push(pedido);
            db.recibos.push(recibo);
        }

        for (var dia = 7; dia >= 1; dia--) {
            var n = 3 + Math.floor(azar() * 5);
            for (var k = 0; k < n; k++) crear(dia, 17 + Math.floor(azar() * 7), 'PAGADO');
        }
        crear(0, 17, 'PAGADO');
        crear(0, 18, 'PAGADO');
        crear(0, 19, 'LISTO');
        crear(0, 20, 'PENDIENTE');
    }

    // ------------------------------------------------------------------ base de datos
    function dbVacia() {
        return {
            version: VERSION_DB, creada: new Date().toISOString(),
            usuarios: [], productos: [], ingredientes: [], pedidos: [], recibos: [],
            movimientos: [], movIngredientes: [], historialBartender: [], config: clonar(CONFIG_INICIAL)
        };
    }

    function crearDbInicial(conHistorial) {
        var db = dbVacia();
        db.usuarios = USUARIOS_DEMO.map(function (u) {
            return {
                id_usuario: idAleatorio('USR-'), usuario: u.usuario, nombre: u.nombre, apellido: u.apellido,
                rol: u.rol, correo: u.usuario + '@afterdark.co', cedula: '', activo: true,
                principal: !!u.principal, hash_contrasena: hashClave(u.usuario + '2026'),
                fecha_registro: new Date().toISOString(), ultimo_acceso: null
            };
        });
        db.productos = clonar(PRODUCTOS_INICIALES);
        db.ingredientes = clonar(INGREDIENTES_INICIALES);
        if (conHistorial !== false) sembrarHistorial(db);
        return db;
    }

    function leer() {
        var raw = null;
        try { raw = global.localStorage.getItem(CLAVE_DB); } catch (e) { /* almacenamiento bloqueado */ }
        if (raw) {
            try {
                var db = JSON.parse(raw);
                if (db && db.version === VERSION_DB) {
                    db.config = Object.assign(clonar(CONFIG_INICIAL), db.config || {});
                    return db;
                }
            } catch (e) { /* datos corruptos: se regeneran */ }
        }
        var nueva = crearDbInicial(true);
        guardar(nueva);
        return nueva;
    }

    function guardar(db) {
        try {
            global.localStorage.setItem(CLAVE_DB, JSON.stringify(db));
            return true;
        } catch (e) {
            // Normalmente: cuota llena por imágenes subidas muy pesadas.
            return false;
        }
    }

    /** Ejecuta un cambio leyendo y guardando en un solo paso. */
    function transaccion(fn) {
        var db = leer();
        var r = fn(db);
        if (!guardar(db)) {
            return { ok: false, error: 'No se pudo guardar: el almacenamiento del navegador está lleno.' };
        }
        return r;
    }

    function restablecer(conHistorial) {
        guardar(crearDbInicial(conHistorial));
    }

    /** Ruta de imagen de una bebida, relativa a la página que la muestra. */
    function rutaImagen(producto, prefijo) {
        var img = producto && producto.imagen;
        if (!img) return (prefijo || '') + IMAGEN_GENERICA;
        if (/^(data:|https?:|blob:)/.test(img)) return img;
        return (prefijo || '') + img;
    }

    global.AD_DATOS = {
        CLAVE_DB: CLAVE_DB,
        CATEGORIAS: CATEGORIAS,
        GALERIA_IMAGENES: GALERIA_IMAGENES,
        IMAGEN_GENERICA: IMAGEN_GENERICA,
        leer: leer,
        guardar: guardar,
        transaccion: transaccion,
        restablecer: restablecer,
        hashClave: hashClave,
        sha256: sha256,
        idAleatorio: idAleatorio,
        fechaLocal: fechaLocal,
        rutaImagen: rutaImagen,
        clonar: clonar
    };
})(window);
