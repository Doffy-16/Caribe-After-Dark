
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
