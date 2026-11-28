(function () {
    var elementos = document.querySelectorAll('.revelar');
    if (!('IntersectionObserver' in window)) {
        elementos.forEach(function (el) { el.classList.add('visible'); });
        return;
    }
    var observador = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
            if (e.isIntersecting) {
                e.target.classList.add('visible');
                observador.unobserve(e.target);
            }
        });
    }, { threshold: 0.12 });
    elementos.forEach(function (el) { observador.observe(el); });
})();

// Formulario de acceso (maqueta): valida campos; la autenticación real
// se implementará en la etapa de desarrollo del sistema.
(function () {
    var form = document.getElementById('formLogin');
    if (!form) return;
    var aviso = document.getElementById('avisoLogin');
    form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var usuario = document.getElementById('usuario').value.trim();
        var clave = document.getElementById('clave').value;
        var rol = form.querySelector('input[name="rol"]:checked').value;
        aviso.classList.add('visible');
        if (!usuario || !clave) {
            aviso.textContent = 'Escribe tu usuario y contraseña para continuar.';
            return;
        }
        aviso.textContent = 'Módulo de ' + rol + ': la autenticación se activará cuando se desarrolle el sistema.';
    });
})();

// Clima actual en Mocoa (contacto.html) con la API gratuita de Open-Meteo: no requiere clave.
// La última consulta se guarda 15 minutos en localStorage para no repetir peticiones.
(function () {
    var cuerpo = document.getElementById('climaCuerpo');
    if (!cuerpo) return;
    var URL_CLIMA = 'https://api.open-meteo.com/v1/forecast?latitude=1.1516&longitude=-76.6468' +
        '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day' +
        '&timezone=America%2FBogota';
    var CLAVE = 'afterdark_clima';
    var DURACION = 15 * 60 * 1000;

    // Códigos meteorológicos WMO que devuelve Open-Meteo.
    function describir(c) {
        if (c === 0) return ['Despejado', 'bi-brightness-high'];
        if (c <= 2) return ['Parcialmente nublado', 'bi-cloud-sun'];
        if (c === 3) return ['Nublado', 'bi-clouds'];
        if (c <= 48) return ['Niebla', 'bi-cloud-fog'];
        if (c <= 57) return ['Llovizna', 'bi-cloud-drizzle'];
        if (c <= 67) return ['Lluvia', 'bi-cloud-rain'];
        if (c <= 77) return ['Nieve', 'bi-snow'];
        if (c <= 82) return ['Chubascos', 'bi-cloud-rain-heavy'];
        if (c <= 86) return ['Chubascos de nieve', 'bi-cloud-snow'];
        return ['Tormenta eléctrica', 'bi-cloud-lightning-rain'];
    }
    function hora(ms) { return new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }); }

    function pintar(d, momento) {
        var info = describir(d.weather_code);
        var icono = d.is_day === 0 && d.weather_code <= 2 ? 'bi-moon-stars' : info[1];
        cuerpo.innerHTML =
            '<div class="clima-principal"><i class="bi ' + icono + '"></i>' +
            '<span class="clima-temp">' + Math.round(d.temperature_2m) + '°C</span>' +
            '<span class="clima-desc">' + info[0] + '<br><small>Sensación ' + Math.round(d.apparent_temperature) + '°C</small></span></div>' +
            '<ul class="clima-datos"><li><i class="bi bi-droplet"></i> Humedad ' + d.relative_humidity_2m + '%</li>' +
            '<li><i class="bi bi-wind"></i> Viento ' + Math.round(d.wind_speed_10m) + ' km/h</li></ul>' +
            '<p class="clima-fuente">Actualizado ' + hora(momento) + ' · Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>';
    }

    function mostrarError() {
        cuerpo.innerHTML = '<p class="mb-2">No fue posible consultar el clima en este momento.</p>' +
            '<button type="button" class="btn-neon" id="climaReintentar">Reintentar</button>';
        document.getElementById('climaReintentar').addEventListener('click', consultar);
    }

    function consultar() {
        cuerpo.textContent = 'Consultando el clima...';
        fetch(URL_CLIMA)
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (json) {
                var registro = { momento: Date.now(), datos: json.current };
                try { localStorage.setItem(CLAVE, JSON.stringify(registro)); } catch (e) { /* sin almacenamiento */ }
                pintar(registro.datos, registro.momento);
            })
            .catch(mostrarError);
    }

    var guardado = null;
    try { guardado = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { guardado = null; }
    if (guardado && guardado.datos && Date.now() - guardado.momento < DURACION) pintar(guardado.datos, guardado.momento);
    else consultar();
})();