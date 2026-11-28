# Caribe After Dark

Sitio web del proyecto **Caribe After Dark**: aplicación web de gestión de pedidos y comanda
electrónica para un bar de Mocoa, Putumayo. Proyecto académico de *Programación Orientada a la Web*
(Tecnología en Desarrollo de Software, Institución Universitaria del Putumayo).

## Tecnologías utilizadas

- HTML5 semántico (`header`, `nav`, `main`, `section`, `article`, `footer`)
- CSS3 propio con variables, animaciones (`@keyframes`) y diseño responsivo *mobile-first*
- Bootstrap 5.3.3 y Bootstrap Icons 1.11.3 (CDN jsDelivr)
- JavaScript sin frameworks (validación, galería, preferencias, carta y módulos del sistema)
- Chart.js 4.5.1 (gráficas de los módulos Cajero y Gerente)
- API de clima Open-Meteo (gratuita, sin clave)
- localStorage / sessionStorage del navegador como almacenamiento
- Formspree (opcional, plan gratuito) para recibir por correo el formulario de contacto

## Páginas del sitio

- `index.html` — Inicio (portada, carta digital, resumen del sistema, flujo del pedido y galería interactiva)
- `proyecto.html` — El proyecto (problemática, objetivos, justificación, boceto)
- `modulos.html` — Módulos por rol, modelo de datos y preguntas frecuentes (acordeón)
- `carta.html` — Carta digital: al elegir una categoría se despliegan sus bebidas con ilustración, descripción y precio
- `login.html` — Acceso del personal con autenticación por rol
- `contacto.html` — Dirección, horario, teléfono, clima actual (API) y formulario de contacto con validación
- `sistema/mesero.html`, `sistema/bartender.html`, `sistema/cajero.html`, `sistema/gerente.html` — Módulos del sistema de pedidos

## Descripción

Un solo canal que conecta al mesero, al barman y al cajero: el mesero toma el pedido, el barman lo
prepara desde una cola FIFO y la caja cobra, con seguimiento de estado, responsable y tiempo.

## Estructura del proyecto

```
After-Dark/
├── index.html, proyecto.html, modulos.html, carta.html, login.html, contacto.html
├── css/
│   ├── estilos.css        ← estilos del sitio (variables de color, componentes)
│   ├── carta.css          ← tarjetas y despliegue de la carta
│   └── sistema.css        ← estilos de los módulos del sistema
├── js/
│   ├── script.js          ← animación de entrada, login, contacto, clima, galería, preferencias
│   ├── carta.js           ← carta digital ampliada
│   └── sistema/
│       ├── datos.js       ← almacenamiento local, carta inicial y usuarios de demostración
│       ├── api.js         ← reglas de negocio (pedidos, FIFO, recibos, pagos, inventario, reportes)
│       ├── ui.js          ← avisos, ventanas modales, pestañas
│       ├── graficas.js    ← gráficas con Chart.js
│       ├── pixelarte.js   ← convierte imágenes subidas al estilo pixel art
│       └── mesero.js, bartender.js, cajero.js, gerente.js
├── sistema/               ← páginas de los cuatro módulos
├── img/                   ← logo, fotos de ambiente, iconos y img/bebidas/ (ilustraciones pixel art)
└── docs/MANUAL_DE_USUARIO.md
```

## Arquitectura y almacenamiento

El sitio es estático (se puede publicar en GitHub Pages). Los módulos usan `js/sistema/api.js`, que
expone funciones como `API.crearPedido()` o `API.procesarPago()` y guarda la información en
`localStorage` con la clave `afterdark_db`. La sesión de cada pestaña se guarda en `sessionStorage`,
de modo que en un mismo navegador se pueden abrir varios roles a la vez (por ejemplo, mesero en una
pestaña y bartender en otra) y los cambios se sincronizan entre pestañas.

Ciclo de un pedido: `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO → PAGADO`. Al crearse, el pedido
entra a la cola FIFO del bartender y genera el recibo anticipado en caja (subtotal + impoconsumo 8 %).
Las bebidas directas (cerveza, ron, whisky, otros) descuentan inventario; los cócteles se preparan con
ingredientes.

Claves de almacenamiento: `afterdark_db` (datos del sistema), `afterdark_sesion` (sesión, en
sessionStorage), `afterdark_pref_categoria` (última categoría vista en la carta),
`afterdark_preferencias` (texto y animaciones), `afterdark_clima` (última consulta del clima) y
`afterdark_mensajes` (mensajes de contacto cuando no se configura Formspree).

## Cuentas de demostración

| Rol | Usuario | Contraseña |
|-----|---------|------------|
| Gerente | `gerente` | `gerente2026` |
| Mesero | `mesero` | `mesero2026` |
| Barman (bartender) | `bartender` | `bartender2026` |
| Cajero | `cajero` | `cajero2026` |

El gerente puede restablecer los datos de demostración desde **Configuración → Datos de demostración**.

## Ejecución local

Abre la carpeta en Visual Studio Code y usa la extensión *Live Server* (clic derecho sobre
`index.html` → *Open with Live Server*), o ejecuta `python -m http.server 8000` en la carpeta y
visita `http://localhost:8000`. Se necesita conexión a internet para Bootstrap, los íconos, las
fuentes, Chart.js y la API del clima.

## Despliegue

Publicado con GitHub Pages desde la rama `main` (carpeta raíz):
`https://USUARIO.github.io/REPOSITORIO/` ← reemplazar por la URL real del equipo.

## Limitaciones conocidas

- Al ser un sitio estático, los datos viven en el navegador de cada equipo: no se comparten entre
  dispositivos. Para uso real se necesita un servidor con base de datos.
- Las contraseñas se guardan con hash SHA-256, pero la validación ocurre en el navegador; es una
  protección de demostración, no un sistema de seguridad de producción.
- El envío de recibos por correo abre el programa de correo del equipo (enlace `mailto:`).

## Documentación adicional

- Manual de usuario: [`docs/MANUAL_DE_USUARIO.md`](docs/MANUAL_DE_USUARIO.md)