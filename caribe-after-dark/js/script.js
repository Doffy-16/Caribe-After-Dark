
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
