/**
 * Caribe After Dark — Conversión de imágenes al estilo pixel art de la carta
 * Archivo: js/sistema/pixelarte.js
 *
 * Cuando el gerente sube una imagen para una bebida nueva, se reduce a una
 * rejilla de 40×36 píxeles, se quita el fondo liso, se limita la paleta y se
 * coloca sobre el mismo fondo nocturno con marco neón violeta que usan las
 * ilustraciones de img/bebidas/. El resultado es un PNG (data URL) liviano.
 * Expone `PIXELARTE.convertir(archivo) → Promise<string>`.
 */
(function (global) {
    'use strict';

    var REJ_W = 40, REJ_H = 36, ESCALA = 6, FINAL_W = 264, FINAL_H = 240;

    function cargarImagen(archivo) {
        return new Promise(function (resolver, rechazar) {
            if (!archivo || !/^image\//.test(archivo.type)) { rechazar(new Error('El archivo no es una imagen.')); return; }
            if (archivo.size > 8 * 1024 * 1024) { rechazar(new Error('La imagen supera 8 MB.')); return; }
            var lector = new FileReader();
            lector.onload = function () {
                var img = new Image();
                img.onload = function () { resolver(img); };
                img.onerror = function () { rechazar(new Error('No se pudo leer la imagen.')); };
                img.src = lector.result;
            };
            lector.onerror = function () { rechazar(new Error('No se pudo leer el archivo.')); };
            lector.readAsDataURL(archivo);
        });
    }

    /** Elimina el fondo liso: relleno por inundación desde los bordes con colores parecidos
     *  a las esquinas de la foto (rect = zona donde se dibujó la imagen dentro de la rejilla). */
    function quitarFondo(datos, rect) {
        var d = datos.data, w = datos.width, h = datos.height;
        function px(x, y) { var i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }
        var x1 = rect.x + rect.w - 1, y1 = rect.y + rect.h - 1;
        var esquinas = [px(rect.x, rect.y), px(x1, rect.y), px(rect.x, y1), px(x1, y1)];
        var ref = [0, 1, 2].map(function (c) { return esquinas.reduce(function (a, e) { return a + e[c]; }, 0) / 4; });
        var visto = new Uint8Array(w * h);
        var pila = [];
        for (var x = 0; x < w; x++) { pila.push([x, 0], [x, h - 1]); }
        for (var y = 0; y < h; y++) { pila.push([0, y], [w - 1, y]); }
        while (pila.length) {
            var p = pila.pop(), cx = p[0], cy = p[1];
            if (cx < 0 || cy < 0 || cx >= w || cy >= h || visto[cy * w + cx]) continue;
            visto[cy * w + cx] = 1;
            var c = px(cx, cy);
            var dist = Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]);
            // Los píxeles ya transparentes (margen) dejan pasar el relleno.
            if (c[3] > 0 && dist > 90) continue;
            d[(cy * w + cx) * 4 + 3] = 0;
            pila.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
        }
    }

    /** Limita la paleta y aviva los colores para el acabado neón. */
    function posterizar(datos) {
        var d = datos.data;
        for (var i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 128) { d[i + 3] = 0; continue; }
            d[i + 3] = 255;
            var r = d[i], g = d[i + 1], b = d[i + 2];
            var gris = (r + g + b) / 3;
            r = gris + (r - gris) * 1.35; g = gris + (g - gris) * 1.35; b = gris + (b - gris) * 1.35;
            d[i] = Math.max(0, Math.min(255, Math.round(r / 36) * 36));
            d[i + 1] = Math.max(0, Math.min(255, Math.round(g / 36) * 36));
            d[i + 2] = Math.max(0, Math.min(255, Math.round(b / 36) * 36));
        }
    }

    /** Fondo azul noche con resplandor central y marco redondeado neón (igual a las ilustraciones del sitio). */
    function dibujarMarco(ctx) {
        ctx.fillStyle = '#060426';
        ctx.fillRect(0, 0, FINAL_W, FINAL_H);
        var g = ctx.createRadialGradient(FINAL_W / 2, FINAL_H / 2, 10, FINAL_W / 2, FINAL_H / 2, FINAL_W / 2);
        g.addColorStop(0, 'rgba(20,14,70,.9)');
        g.addColorStop(1, 'rgba(6,4,38,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, FINAL_W, FINAL_H);
        ctx.save();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#a85ce2';
        ctx.shadowColor = '#b040e0';
        ctx.shadowBlur = 12;
        var x = 6, y = 6, w = FINAL_W - 13, h = FINAL_H - 13, r = 26;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }

    function convertir(archivo) {
        return cargarImagen(archivo).then(function (img) {
            // 1) Reducción a la rejilla pixel art, conservando proporciones.
            var peq = document.createElement('canvas');
            peq.width = REJ_W; peq.height = REJ_H;
            var c1 = peq.getContext('2d');
            var margen = 2;
            var k = Math.min((REJ_W - margen * 2) / img.width, (REJ_H - margen * 2) / img.height);
            var w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
            c1.imageSmoothingEnabled = true;
            var rect = { x: Math.round((REJ_W - w) / 2), y: Math.round((REJ_H - h) / 2), w: w, h: h };
            c1.drawImage(img, rect.x, rect.y, w, h);
            var datos = c1.getImageData(0, 0, REJ_W, REJ_H);
            quitarFondo(datos, rect);
            posterizar(datos);
            c1.putImageData(datos, 0, 0);
            // 2) Ampliación sin suavizado sobre el marco del sitio.
            var fin = document.createElement('canvas');
            fin.width = FINAL_W; fin.height = FINAL_H;
            var c2 = fin.getContext('2d');
            dibujarMarco(c2);
            c2.imageSmoothingEnabled = false;
            c2.drawImage(peq, (FINAL_W - REJ_W * ESCALA) / 2, (FINAL_H - REJ_H * ESCALA) / 2, REJ_W * ESCALA, REJ_H * ESCALA);
            return fin.toDataURL('image/png');
        });
    }

    global.PIXELARTE = { convertir: convertir, dibujarMarco: dibujarMarco };
})(window);
