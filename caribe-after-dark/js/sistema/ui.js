/**
 * Caribe After Dark — Utilidades de interfaz compartidas por los módulos
 * Archivo: js/sistema/ui.js  (requiere datos.js y api.js)
 *
 * Avisos (toasts), ventanas modales, confirmaciones, pestañas, cabecera con
 * usuario y reloj, escape de HTML y actualización automática entre pestañas.
 * Expone el objeto global `UI`.
 */
(function (global) {
    'use strict';

    var doc = global.document;

    /** Escapa texto antes de insertarlo como HTML (evita inyección de código). */
    function esc(v) {
        return String(v === null || v === undefined ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function $(sel, raiz) { return (raiz || doc).querySelector(sel); }
    function $$(sel, raiz) { return Array.prototype.slice.call((raiz || doc).querySelectorAll(sel)); }

    // ------------------------------------------------------------ avisos
    function toast(msg, tipo) {
        var cont = $('#avisos');
        if (!cont) {
            cont = doc.createElement('div');
            cont.id = 'avisos';
            cont.className = 'avisos';
            cont.setAttribute('aria-live', 'polite');
            doc.body.appendChild(cont);
        }
        var iconos = { ok: 'bi-check-circle', error: 'bi-exclamation-octagon', info: 'bi-info-circle' };
        var el = doc.createElement('div');
        el.className = 'aviso-t ' + (tipo || 'info');
        el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        el.innerHTML = '<i class="bi ' + (iconos[tipo] || iconos.info) + '"></i><span>' + esc(msg) + '</span>';
        cont.appendChild(el);
        setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 300); }, 3800);
    }

    // ------------------------------------------------------------ modales
    var ultimoFoco = null;
    function abrirModal(id) {
        var m = doc.getElementById(id);
        if (!m) return;
        ultimoFoco = doc.activeElement;
        m.classList.add('abierta');
        m.setAttribute('aria-hidden', 'false');
        var foco = m.querySelector('[autofocus], input, select, textarea, button.btn-neon-fill, button');
        if (foco) setTimeout(function () { foco.focus(); }, 50);
    }
    function cerrarModal(id) {
        var m = doc.getElementById(id);
        if (!m) return;
        m.classList.remove('abierta');
        m.setAttribute('aria-hidden', 'true');
        if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
    }
    function initModales() {
        $$('.capa-modal').forEach(function (capa) {
            capa.setAttribute('aria-hidden', 'true');
            capa.addEventListener('click', function (e) { if (e.target === capa) cerrarModal(capa.id); });
        });
        doc.addEventListener('click', function (e) {
            var b = e.target.closest('[data-cerrar]');
            if (b) cerrarModal(b.getAttribute('data-cerrar'));
        });
        doc.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') $$('.capa-modal.abierta').forEach(function (m) { cerrarModal(m.id); });
        });
    }

    /** Confirmación con el estilo del sitio. Devuelve una promesa booleana. */
    function confirmar(mensaje, textoAceptar) {
        return new Promise(function (resolver) {
            var capa = doc.getElementById('modalConfirmar');
            if (!capa) {
                capa = doc.createElement('div');
                capa.id = 'modalConfirmar';
                capa.className = 'capa-modal';
                capa.setAttribute('role', 'dialog');
                capa.setAttribute('aria-modal', 'true');
                capa.innerHTML = '<div class="ventana angosta"><div class="v-cab"><h2>Confirmar</h2></div>' +
                    '<div class="v-cuerpo"><p class="mb-0" id="confirmarTexto"></p></div>' +
                    '<div class="v-pie"><button class="btn-neon btn-sm" id="confirmarNo">Cancelar</button>' +
                    '<button class="btn-neon-fill btn-sm" id="confirmarSi">Aceptar</button></div></div>';
                doc.body.appendChild(capa);
            }
            $('#confirmarTexto', capa).textContent = mensaje;
            $('#confirmarSi', capa).textContent = textoAceptar || 'Aceptar';
            function fin(v) {
                cerrarModal('modalConfirmar');
                $('#confirmarSi', capa).onclick = null;
                $('#confirmarNo', capa).onclick = null;
                resolver(v);
            }
            $('#confirmarSi', capa).onclick = function () { fin(true); };
            $('#confirmarNo', capa).onclick = function () { fin(false); };
            capa.onclick = function (e) { if (e.target === capa) fin(false); };
            abrirModal('modalConfirmar');
        });
    }

    // ------------------------------------------------------------ pestañas
    /**
     * Activa la navegación por pestañas: botones .pestana[data-sec] y secciones #sec-<id>.
     * Recuerda la sección en la URL (#id) para que recargar mantenga la vista.
     */
    function initPestanas(alCambiar) {
        var actual = null;
        function ir(id, sinHash) {
            var seccion = doc.getElementById('sec-' + id);
            if (!seccion) return;
            $$('.pestana').forEach(function (b) {
                var activa = b.getAttribute('data-sec') === id;
                b.classList.toggle('activa', activa);
                b.setAttribute('aria-selected', activa ? 'true' : 'false');
            });
            $$('.seccion-modulo').forEach(function (s) { s.classList.toggle('activa', s === seccion); });
            actual = id;
            if (!sinHash && global.history && global.history.replaceState) global.history.replaceState(null, '', '#' + id);
            if (alCambiar) alCambiar(id);
        }
        $$('.pestana').forEach(function (b) {
            b.setAttribute('role', 'tab');
            b.addEventListener('click', function () { ir(b.getAttribute('data-sec')); });
        });
        var inicial = (global.location.hash || '').replace('#', '');
        var primera = $('.pestana') ? $('.pestana').getAttribute('data-sec') : null;
        ir(doc.getElementById('sec-' + inicial) ? inicial : primera, true);
        return { ir: ir, actual: function () { return actual; } };
    }

    // ------------------------------------------------------------ cabecera
    function iniciarCabecera(sesion) {
        var primerNombre = (sesion.nombre || '').split(' ')[0] || sesion.usuario;
        if ($('#nombreUsuario')) $('#nombreUsuario').textContent = primerNombre;
        if ($('#avatarUsuario')) $('#avatarUsuario').textContent = primerNombre.charAt(0).toUpperCase();
        var salir = $('#btnSalir');
        if (salir) salir.addEventListener('click', function () { global.API.cerrarSesion(); });
        var reloj = $('#horaActual');
        if (reloj) {
            var tic = function () { reloj.textContent = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }); };
            tic();
            setInterval(tic, 15000);
        }
    }

    /** Ejecuta fn cuando otro módulo (en otra pestaña) cambia los datos, y cada `ms` milisegundos. */
    function alCambiarDatos(fn, ms) {
        global.addEventListener('storage', function (e) { if (e.key === global.AD_DATOS.CLAVE_DB) fn(); });
        if (ms) setInterval(fn, ms);
    }

    function estado(e) {
        var t = { PENDIENTE: 'Pendiente', EN_PREPARACION: 'Preparando', LISTO: 'Listo', ENTREGADO: 'Entregado', PAGADO: 'Pagado' };
        return '<span class="estado estado-' + esc(e) + '">' + (t[e] || esc(e)) + '</span>';
    }

    /** Ruta de imagen de un producto/ítem vista desde /sistema/. */
    function img(item) { return esc(global.AD_DATOS.rutaImagen(item, '../')); }

    function vacio(icono, titulo, texto) {
        return '<div class="vacio"><i class="bi ' + icono + '"></i><h3>' + esc(titulo) + '</h3><p class="mb-0">' + esc(texto) + '</p></div>';
    }

    global.UI = {
        esc: esc, $: $, $$: $$, toast: toast, abrirModal: abrirModal, cerrarModal: cerrarModal, initModales: initModales,
        confirmar: confirmar, initPestanas: initPestanas, iniciarCabecera: iniciarCabecera, alCambiarDatos: alCambiarDatos,
        estado: estado, img: img, vacio: vacio
    };
})(window);
