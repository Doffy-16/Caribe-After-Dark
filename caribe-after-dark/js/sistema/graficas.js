/**
 * Caribe After Dark — Gráficas con Chart.js en la paleta del sitio
 * Archivo: js/sistema/graficas.js  (usa Chart.js 4 desde CDN si está disponible)
 * Expone el objeto global `GRAFICAS`. Si Chart.js no carga (sin conexión), muestra
 * un aviso en lugar de romper el módulo.
 */
(function (global) {
    'use strict';

    var PALETA = ['#e83fd0', '#22d3ee', '#f6c88a', '#7c3aed', '#34d399', '#fb7185'];
    var instancias = {};

    function preparar(id, sinValores) {
        var canvas = document.getElementById(id);
        if (!canvas) return null;
        var cont = canvas.parentElement;
        var previo = cont.querySelector('.grafica-vacia');
        if (previo) previo.remove();
        if (typeof global.Chart === 'undefined') {
            cont.insertAdjacentHTML('beforeend', '<div class="grafica-vacia">Gráfica no disponible: no se pudo cargar Chart.js.</div>');
            return null;
        }
        if (sinValores) cont.insertAdjacentHTML('beforeend', '<div class="grafica-vacia">Sin datos para este período.</div>');
        if (instancias[id]) instancias[id].destroy();
        global.Chart.defaults.color = '#b4abd9';
        global.Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
        return canvas;
    }

    function ejes(formatoY) {
        return {
            x: { grid: { color: 'rgba(232,63,208,.10)' }, ticks: { color: '#b4abd9' } },
            y: { beginAtZero: true, grid: { color: 'rgba(232,63,208,.10)' }, ticks: { color: '#b4abd9', callback: formatoY || undefined } }
        };
    }

    function tooltip(formato) {
        return {
            backgroundColor: '#1b1048', borderColor: 'rgba(232,63,208,.5)', borderWidth: 1, titleColor: '#f6c88a', bodyColor: '#ece8ff',
            callbacks: formato ? { label: function (ctx) { return ' ' + formato(ctx.raw); } } : {}
        };
    }

    function vacio(valores) { return !valores.length || valores.every(function (v) { return !v; }); }

    function barras(id, etiquetas, valores, opciones) {
        opciones = opciones || {};
        var canvas = preparar(id, vacio(valores));
        if (!canvas) return;
        instancias[id] = new global.Chart(canvas, {
            type: 'bar',
            data: { labels: etiquetas, datasets: [{ data: valores, borderRadius: 6, borderWidth: 1,
                backgroundColor: valores.map(function (_, i) { return i === valores.length - 1 && opciones.resaltarUltimo ? 'rgba(232,63,208,.85)' : 'rgba(124,58,237,.55)'; }),
                borderColor: 'rgba(232,63,208,.9)' }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: tooltip(opciones.formato) },
                scales: ejes(opciones.formatoEje) }
        });
    }

    function linea(id, etiquetas, valores, opciones) {
        opciones = opciones || {};
        var canvas = preparar(id, vacio(valores));
        if (!canvas) return;
        instancias[id] = new global.Chart(canvas, {
            type: 'line',
            data: { labels: etiquetas, datasets: [{ data: valores, borderColor: '#e83fd0', backgroundColor: 'rgba(232,63,208,.12)',
                fill: true, tension: .35, pointRadius: 4, pointBackgroundColor: '#22d3ee', borderWidth: 2 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: tooltip(opciones.formato) },
                scales: ejes(opciones.formatoEje) }
        });
    }

    function dona(id, etiquetas, valores, opciones) {
        opciones = opciones || {};
        var canvas = preparar(id, vacio(valores));
        if (!canvas) return;
        instancias[id] = new global.Chart(canvas, {
            type: 'doughnut',
            data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: PALETA, borderColor: '#1b1048', borderWidth: 3 }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: '64%',
                plugins: { legend: { position: 'bottom', labels: { color: '#b4abd9', boxWidth: 12, padding: 12 } }, tooltip: tooltip(opciones.formato) } }
        });
    }

    global.GRAFICAS = { barras: barras, linea: linea, dona: dona, PALETA: PALETA };
})(window);
