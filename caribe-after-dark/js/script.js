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

// Formulario de acceso: valida los campos, autentica con js/sistema/api.js
// y lleva a cada usuario al módulo de su rol (carpeta sistema/).
(function () {
    var form = document.getElementById('formLogin');
    if (!form) return;
    var aviso = document.getElementById('avisoLogin');
    var ROLES = { Gerente: 'gerente', Mesero: 'mesero', Barman: 'bartender', Cajero: 'cajero' };

    // Permite llegar con el rol preseleccionado: login.html?rol=Mesero
    var rolUrl = new URLSearchParams(window.location.search).get('rol');
    var radio = rolUrl && form.querySelector('input[name="rol"][value="' + rolUrl.replace(/[^A-Za-z]/g, '') + '"]');
    if (radio) radio.checked = true;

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
        if (!window.API) {
            aviso.textContent = 'No se pudo cargar el sistema. Recarga la página.';
            return;
        }
        aviso.textContent = 'Verificando...';
        window.API.login(usuario, clave, ROLES[rol]).then(function (r) {
            if (!r.ok) {
                aviso.textContent = r.error;
                return;
            }
            aviso.textContent = 'Bienvenido, ' + r.usuario.nombre.split(' ')[0] + '. Abriendo el módulo...';
            window.location.href = r.usuario.modulo;
        });
    });
})();

// Formulario de contacto (contacto.html): validación en el navegador y envío.
// Si se configura un formulario gratuito de Formspree en FORMSPREE_URL, el mensaje
// llega por correo; si se deja vacío, se guarda en este navegador como demostración.
(function () {
    var form = document.getElementById('formContacto');
    if (!form) return;
    var FORMSPREE_URL = ''; // Ejemplo: 'https://formspree.io/f/abcdwxyz'
    var aviso = document.getElementById('avisoContacto');
    var contador = document.getElementById('contContador');
    var reglas = {
        contNombre: function (el) { return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]{3,60}$/.test(el.value.trim()); },
        contCorreo: function (el) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()); },
        contTelefono: function (el) { return el.value.trim() === '' || /^3\d{9}$/.test(el.value.trim()); },
        contAsunto: function (el) { return el.value !== ''; },
        contMensaje: function (el) { var n = el.value.trim().length; return n >= 20 && n <= 500; },
        contAcepto: function (el) { return el.checked; }
    };

    function validar(id) {
        var el = document.getElementById(id);
        var valido = reglas[id](el);
        el.classList.toggle('is-invalid', !valido);
        el.classList.toggle('is-valid', valido && el.type !== 'checkbox' && el.value.trim() !== '');
        return valido;
    }

    Object.keys(reglas).forEach(function (id) {
        var el = document.getElementById(id);
        el.addEventListener('blur', function () { validar(id); });
        el.addEventListener('change', function () { validar(id); });
        el.addEventListener('input', function () { if (el.classList.contains('is-invalid')) validar(id); });
    });
    document.getElementById('contMensaje').addEventListener('input', function () {
        contador.textContent = this.value.trim().length + '/500';
    });

    form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var invalidos = Object.keys(reglas).filter(function (id) { return !validar(id); });
        aviso.classList.add('visible');
        if (invalidos.length) {
            aviso.textContent = 'Revisa los campos marcados en rojo.';
            document.getElementById(invalidos[0]).focus();
            return;
        }
        var nombre = form.nombre.value.trim();
        var correo = form.correo.value.trim();
        var boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;
        aviso.textContent = 'Enviando...';
        var envio;
        if (FORMSPREE_URL) {
            envio = fetch(FORMSPREE_URL, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
                .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
        } else {
            envio = new Promise(function (resolver) {
                var guardados = [];
                try { guardados = JSON.parse(localStorage.getItem('afterdark_mensajes')) || []; } catch (e) { guardados = []; }
                guardados.push({ nombre: nombre, correo: correo, telefono: form.telefono.value.trim(), asunto: form.asunto.value,
                                 mensaje: form.mensaje.value.trim(), fecha: new Date().toISOString() });
                try { localStorage.setItem('afterdark_mensajes', JSON.stringify(guardados)); } catch (e) { /* sin almacenamiento */ }
                setTimeout(resolver, 400);
            });
        }
        envio.then(function () {
            aviso.textContent = '¡Gracias, ' + nombre.split(' ')[0] + '! Recibimos tu mensaje y te responderemos a ' + correo + '.';
            form.reset();
            contador.textContent = '0/500';
            Array.prototype.forEach.call(form.querySelectorAll('.is-valid'), function (el) { el.classList.remove('is-valid'); });
        }).catch(function () {
            aviso.textContent = 'No se pudo enviar el mensaje. Inténtalo de nuevo o llámanos.';
        }).then(function () {
            boton.disabled = false;
        });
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

// Galería interactiva (index.html): filtros por grupo y visor ampliado con
// modal y carrusel de Bootstrap. Las diapositivas se generan desde la cuadrícula.
(function () {
    var galeria = document.getElementById('galeria');
    if (!galeria || !window.bootstrap) return;
    var items = Array.prototype.slice.call(galeria.querySelectorAll('.galeria-item'));
    var interior = document.getElementById('carruselGaleriaInterior');
    interior.innerHTML = items.map(function (it, i) {
        var img = it.querySelector('img');
        return '<div class="carousel-item' + (i === 0 ? ' active' : '') + '">' +
            '<img src="' + img.getAttribute('src') + '" class="d-block w-100' + (img.classList.contains('pixel') ? ' pixel' : '') + '" alt="' + img.getAttribute('alt') + '">' +
            '<div class="carousel-caption"><p>' + it.querySelector('figcaption').textContent + '</p></div></div>';
    }).join('');
    var diapositivas = interior.querySelectorAll('.carousel-item');
    var modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalGaleria'));
    var carrusel = document.getElementById('carruselGaleria');
    bootstrap.Carousel.getOrCreateInstance(carrusel, { interval: false, touch: true });
    // Al abrir el visor, el foco pasa al carrusel para que funcionen las flechas del teclado.
    carrusel.setAttribute('tabindex', '-1');
    document.getElementById('modalGaleria').addEventListener('shown.bs.modal', function () { carrusel.focus(); });

    items.forEach(function (it, i) {
        it.querySelector('button').addEventListener('click', function () {
            Array.prototype.forEach.call(diapositivas, function (d, j) { d.classList.toggle('active', j === i); });
            modal.show();
        });
    });

    var filtros = Array.prototype.slice.call(document.querySelectorAll('.galeria-filtro'));
    filtros.forEach(function (boton) {
        boton.addEventListener('click', function () {
            var grupo = boton.getAttribute('data-grupo');
            filtros.forEach(function (x) {
                x.classList.toggle('activo', x === boton);
                x.setAttribute('aria-pressed', x === boton ? 'true' : 'false');
            });
            items.forEach(function (it) { it.hidden = grupo !== 'todo' && it.getAttribute('data-grupo') !== grupo; });
        });
    });
})();

// Preferencias del visitante guardadas en localStorage: texto más grande y menos animaciones.
// Se aplican en todas las páginas públicas porque todas cargan este archivo.
(function () {
    var CLAVE = 'afterdark_preferencias';
    var raiz = document.documentElement;
    var prefs = { textoGrande: false, sinAnimaciones: false };
    try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch (e) { /* sin almacenamiento */ }

    function aplicar() {
        raiz.classList.toggle('pref-texto-grande', !!prefs.textoGrande);
        raiz.classList.toggle('pref-sin-animaciones', !!prefs.sinAnimaciones);
    }
    function guardar() {
        try { localStorage.setItem(CLAVE, JSON.stringify(prefs)); } catch (e) { /* sin almacenamiento */ }
        aplicar();
    }
    aplicar();

    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn-preferencias';
    boton.setAttribute('aria-label', 'Preferencias de visualización');
    boton.setAttribute('aria-expanded', 'false');
    boton.setAttribute('aria-controls', 'panelPreferencias');
    boton.innerHTML = '<i class="bi bi-sliders"></i>';

    var panel = document.createElement('div');
    panel.className = 'panel-preferencias';
    panel.id = 'panelPreferencias';
    panel.hidden = true;
    panel.innerHTML =
        '<h2>Preferencias</h2>' +
        '<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="prefTexto">' +
        '<label class="form-check-label" for="prefTexto">Texto más grande</label></div>' +
        '<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="prefAnimaciones">' +
        '<label class="form-check-label" for="prefAnimaciones">Reducir animaciones</label></div>' +
        '<p>Se guardan en este navegador.</p>';

    document.body.appendChild(boton);
    document.body.appendChild(panel);
    var chkTexto = document.getElementById('prefTexto');
    var chkAnim = document.getElementById('prefAnimaciones');
    chkTexto.checked = !!prefs.textoGrande;
    chkAnim.checked = !!prefs.sinAnimaciones;

    function cerrar() { panel.hidden = true; boton.setAttribute('aria-expanded', 'false'); }
    boton.addEventListener('click', function () {
        panel.hidden = !panel.hidden;
        boton.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    });
    chkTexto.addEventListener('change', function () { prefs.textoGrande = chkTexto.checked; guardar(); });
    chkAnim.addEventListener('change', function () { prefs.sinAnimaciones = chkAnim.checked; guardar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { cerrar(); boton.focus(); } });
})();
