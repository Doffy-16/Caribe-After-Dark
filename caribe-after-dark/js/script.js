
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
