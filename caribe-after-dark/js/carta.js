/**
 * Caribe After Dark — Carta digital ampliada
 * Archivo: js/carta.js  (requiere js/sistema/datos.js)
 *
 * Al seleccionar una categoría se despliegan sus bebidas en tarjetas con
 * ilustración pixel art, nombre, descripción y precio. Los datos salen de la
 * misma carta que administra el gerente, así que una bebida nueva (con su
 * imagen) aparece aquí automáticamente. La última categoría vista se recuerda
 * en localStorage como preferencia del visitante.
 */
(function () {
    'use strict';

    var cont = document.getElementById('cartaBebidas');
    if (!cont || !window.AD_DATOS) return;

    var D = window.AD_DATOS;
    var CLAVE_PREF = 'afterdark_pref_categoria';
    var botones = Array.prototype.slice.call(document.querySelectorAll('.categoria[data-cat]'));
    var actual = null;

    function esc(v) {
        return String(v === null || v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function precio(n) {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);
    }
    function leerPreferencia() { try { return localStorage.getItem(CLAVE_PREF); } catch (e) { return null; } }
    function guardarPreferencia(c) { try { localStorage.setItem(CLAVE_PREF, c); } catch (e) { /* sin almacenamiento */ } }
    function agotado(p) { return p.cat !== 'coctel' && p.stock <= 0; }

    function bebidasDe(cat) {
        return D.leer().productos.filter(function (p) { return p.disp && p.cat === cat; })
            .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    }

    function pintar(cat) {
        var info = D.CATEGORIAS[cat];
        var lista = bebidasDe(cat);
        var tarjetas = lista.length ? lista.map(function (p) {
            return '<div class="col-6 col-md-4 col-xl-3"><article class="bebida-card' + (agotado(p) ? ' agotada' : '') + '">' +
                (agotado(p) ? '<span class="etiqueta-agotada">Agotada</span>' : '') +
                '<img class="pixel" src="' + esc(D.rutaImagen(p, '')) + '" alt="Ilustración de ' + esc(p.nombre) + '" loading="lazy" width="264" height="240">' +
                '<div class="cuerpo"><h4>' + esc(p.nombre) + '</h4><p class="desc">' + esc(p.desc || 'Pregunta a tu mesero por esta bebida.') + '</p>' +
                '<div class="pie"><span class="precio">' + precio(p.precio) + '</span>' +
                '<button type="button" class="btn-ver" data-detalle="' + esc(p.id) + '" aria-label="Ver detalle de ' + esc(p.nombre) + '"><i class="bi bi-eye"></i> Ver</button></div></div>' +
                '</article></div>';
        }).join('') : '<div class="col-12"><p class="text-center sin-bebidas"><i class="bi bi-cup"></i> Por ahora no hay bebidas disponibles en esta categoría.</p></div>';
        cont.innerHTML = '<div class="carta-panel">' +
            '<div class="carta-cab"><h3><i class="bi ' + info.bi + '"></i> ' + esc(info.nombre) + '</h3><span>' + lista.length + ' bebida(s)</span></div>' +
            '<div class="row g-3 g-md-4">' + tarjetas + '</div></div>';
    }

    function seleccionar(cat, desplazar) {
        if (!D.CATEGORIAS[cat]) cat = 'coctel';
        // Volver a tocar la categoría abierta la pliega.
        if (cat === actual && desplazar) { plegar(); return; }
        actual = cat;
        botones.forEach(function (b) {
            var activo = b.getAttribute('data-cat') === cat;
            b.classList.toggle('activa', activo);
            b.setAttribute('aria-pressed', activo ? 'true' : 'false');
        });
        pintar(cat);
        cont.classList.add('abierta');
        guardarPreferencia(cat);
        if (desplazar) cont.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function plegar() {
        actual = null;
        cont.classList.remove('abierta');
        cont.innerHTML = '';
        botones.forEach(function (b) { b.classList.remove('activa'); b.setAttribute('aria-pressed', 'false'); });
    }

    function verDetalle(id) {
        var p = D.leer().productos.find(function (x) { return x.id === id; });
        if (!p) return;
        document.getElementById('modalBebidaTitulo').textContent = p.nombre;
        document.getElementById('modalBebidaCuerpo').innerHTML =
            '<img class="pixel detalle-img" src="' + esc(D.rutaImagen(p, '')) + '" alt="Ilustración de ' + esc(p.nombre) + '">' +
            '<p class="mt-3">' + esc(p.desc || '') + '</p>' +
            (p.ingr ? '<p class="detalle-ingr"><i class="bi bi-list-ul"></i> <strong>Ingredientes:</strong> ' + esc(p.ingr) + '</p>' : '') +
            '<div class="d-flex justify-content-between align-items-center"><span class="etiqueta-rol m-0">' + esc(D.CATEGORIAS[p.cat] ? D.CATEGORIAS[p.cat].nombre : '') + '</span>' +
            '<span class="precio">' + precio(p.precio) + '</span></div>' +
            (agotado(p) ? '<p class="mt-3 mb-0 sin-bebidas">Agotada por hoy. Pregunta por otra opción.</p>' : '');
        if (window.bootstrap && window.bootstrap.Modal) window.bootstrap.Modal.getOrCreateInstance(document.getElementById('modalBebida')).show();
    }

    botones.forEach(function (b) {
        b.addEventListener('click', function () { seleccionar(b.getAttribute('data-cat'), true); });
    });
    cont.addEventListener('click', function (e) {
        var b = e.target.closest('[data-detalle]');
        if (b) verDetalle(b.getAttribute('data-detalle'));
    });
    // Si el gerente cambia la carta en otra pestaña, se actualiza sola.
    window.addEventListener('storage', function (e) { if (e.key === D.CLAVE_DB && actual) pintar(actual); });

    var params = new URLSearchParams(window.location.search);
    seleccionar(params.get('cat') || leerPreferencia() || 'coctel', false);
})();
