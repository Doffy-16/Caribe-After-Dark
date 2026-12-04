# Manual de usuario — Caribe After Dark

Este manual explica cómo usar el sitio web y el sistema de pedidos de Caribe After Dark.

## 1. Sitio público (clientes y visitantes)

### Navegación

El menú superior está en todas las páginas: **Inicio, El proyecto, Módulos, Carta, Contacto** e
**Iniciar sesión**. En el celular, el menú se abre con el botón de tres líneas. El logo lleva siempre
a Inicio.

### Carta digital

1. Entra a **Carta** (también puedes tocar una categoría en la sección *Carta digital* de Inicio: te
   lleva a la carta con esa categoría ya abierta).
2. Toca una categoría (**Cócteles, Ron, Cerveza, Whisky** u **Otros tragos**).
3. Debajo se despliegan las bebidas con su ilustración, descripción y precio. Las que no tienen
   existencias muestran la etiqueta **Agotada**.
4. Toca **Ver** para abrir el detalle con los ingredientes.
5. Para plegar la lista, toca otra vez la categoría abierta.

La página recuerda la última categoría que viste. La carta se actualiza sola cuando el gerente
agrega, edita o retira bebidas.

### Módulos

En **Módulos** se describe qué hace cada rol. El botón **Entrar al módulo** de cada tarjeta abre el
inicio de sesión con ese rol ya seleccionado. Al final de la página, las **Preguntas frecuentes**
funcionan como acordeón: toca una pregunta para ver la respuesta (solo una abierta a la vez).

### Galería

En **Inicio**, sección **Galería**, filtra por *Todo*, *Ambiente* o *Bebidas*. Toca una imagen para
verla en grande y usa las flechas (o el teclado, o desliza en el celular) para recorrer la galería.
Cierra con la **X** o la tecla *Esc*.

### Contacto

En **Contacto** encontrarás la dirección, el horario, el teléfono y el **clima actual en Mocoa**
(se actualiza cada 15 minutos; si no carga, toca **Reintentar**).

Para escribirnos, completa el formulario **Escríbenos**:

- **Nombre** (mínimo 3 letras, sin números) y **correo** (formato válido), obligatorios.
- **Celular** (opcional): 10 dígitos, empezando por 3.
- **Asunto**: reserva de mesa, evento privado, sugerencia o trabajo.
- **Mensaje**: entre 20 y 500 caracteres (hay un contador).
- **Autorización de datos**: marca la casilla para poder enviar.

Los campos con error se marcan en rojo con una explicación. Al enviar correctamente verás un mensaje
de confirmación y el formulario se limpia.

### Preferencias

El botón redondo de la esquina inferior izquierda abre **Preferencias**: *Texto más grande* y
*Reducir animaciones*. Se guardan en tu navegador y se aplican en todas las páginas públicas.

## 2. Ingreso del personal

1. Toca **Iniciar sesión**.
2. Elige tu rol: **Gerente, Mesero, Barman** o **Cajero**.
3. Escribe tu usuario y contraseña y toca **Ingresar**.
4. El sistema abre tu módulo. Para salir, usa **Salir** en la barra superior. El logo de la barra
   te lleva al sitio público sin cerrar tu sesión.

Si el rol elegido no es el tuyo o el usuario está inactivo, verás un aviso. Si olvidaste tu
contraseña, pídele al gerente que la restablezca. La sesión es por pestaña: si cierras la pestaña,
debes ingresar de nuevo.

Cuentas de demostración (usuario / contraseña): `gerente / gerente2026`, `mesero / mesero2026`,
`bartender / bartender2026`, `cajero / cajero2026`.

## 3. Módulo Mesero

- **Tomar pedido:**
  1. Completa los datos del cliente: **nombre, apellido y mesa** son obligatorios; el correo (para el
     recibo), el número de personas y las notas especiales son opcionales.
  2. Busca o filtra por categoría y toca las bebidas para seleccionarlas. Ajusta la cantidad con
     **−** y **+**.
  3. Revisa el total en la barra inferior, toca **Enviar pedido** y luego **Confirmar y enviar**.
     El pedido llega al mismo tiempo al bartender y a la caja.
- **Mis pedidos:** sigue el estado de cada pedido (en cola, preparando, listo, entregado). Cuando el
  bartender lo marca como listo recibirás un aviso; toca **Marcar entregado** (o **Recoger**) al
  llevarlo a la mesa.
- **Historial:** pedidos ya pagados.

Las bebidas con poco inventario muestran una alerta con las unidades restantes; las no disponibles no
se pueden elegir. Si pides más unidades de las que hay, el sistema lo rechaza con un aviso.

## 4. Módulo Bartender (barman)

- **Cola FIFO:** los pedidos aparecen en tres columnas (*En cola*, *Preparando*, *Listos*), en orden
  de llegada y con un cronómetro (se pone ámbar a los 5 minutos y rojo a los 10). Toca **Iniciar**
  para prepararlo y **Listo** al terminar: el mesero recibe el aviso.
- **Completados:** historial con filtros por fecha y texto, paginado, y exportación a CSV.
- **Estadísticas:** pedidos completados, bebidas preparadas, tiempo promedio, valor de lo preparado y
  bebidas más pedidas.

Usa **Actualizar** para refrescar la vista actual.

## 5. Módulo Cajero

- **Cobros:** pedidos listos o entregados, que puedes filtrar por estado. Toca **Ver recibo** para
  revisarlo o **Cobrar**.
- **Cobrar:** elige el método de pago (efectivo, tarjeta, Nequi, Daviplata, Transfiya o mixto; el
  gerente puede deshabilitar métodos). En efectivo, escribe el valor recibido para calcular el
  cambio; si no alcanza, el sistema lo indica. Activa la **propina voluntaria** solo si el cliente la
  acepta. Confirma el pago.
- **Recibo:** imprímelo o guárdalo en PDF con **Imprimir / PDF**. Si el cliente dejó su correo, el
  botón **Enviar por correo** abre tu programa de correo con el recibo ya redactado.
- **Reporte del día:** ingresos, pagos procesados, ticket promedio, ingresos por hora, métodos de
  pago y bebidas más vendidas; exporta las ventas del día en CSV.
- **Historial:** todos los pagos confirmados, con acceso al recibo de cada uno.

## 6. Panel del Gerente

- **Resumen:** ventas, pedidos y ticket del día, alertas de stock crítico, ventas de los últimos 7
  días y por categoría, y últimos pedidos.
- **Análisis:** ingresos, horas pico, top 5 de bebidas y métodos de pago en 7, 15 o 30 días.
- **Personal:** crea empleados (mesero, bartender o cajero), edítalos, desactívalos, elimínalos o
  restablece su contraseña. El gerente principal no se puede eliminar ni desactivar.
- **Carta:** agrega, edita, deshabilita o elimina bebidas. Pasa el cursor (o toca) una tarjeta para
  ver su detalle y acciones. En **Ilustración de la bebida** elige una imagen del sitio o sube una
  foto con fondo liso: se convierte al estilo pixel art de la carta. Una bebida con pedidos en curso
  no se puede eliminar. Los cambios aparecen de inmediato en la carta pública.
- **Pedidos:** seguimiento de todos los pedidos con filtro por estado.
- **Inventario:** existencias de bebidas directas e ingredientes con niveles (OK, bajo, crítico);
  registra **entradas** de compra o **ajustes** y consulta los últimos movimientos.
- **Ventas:** historial de cobros con filtro de fechas y exportación a CSV.
- **Reportes:** descarga CSV de ventas, carta e inventario, ingredientes, empleados y preparación,
  además del resumen ejecutivo.
- **Configuración:** datos del negocio, impoconsumo (8 % por defecto), propina sugerida, número de
  mesas, máximo de unidades por bebida, métodos de pago, cambio de tu contraseña y restablecimiento
  de los datos de demostración.

## 7. Problemas frecuentes

| Situación | Solución |
|-----------|----------|
| No veo los pedidos de otro compañero | Los datos se guardan en el navegador: usen el mismo equipo y navegador (pestañas distintas, un rol por pestaña). |
| Me devuelve a Iniciar sesión | La sesión es por pestaña y se pierde al cerrarla; también ocurre si el gerente desactivó tu usuario. |
| Dice que mi rol es otro | Elige en el login el rol que tienes asignado. |
| El clima no aparece | Revisa la conexión a internet y toca **Reintentar**. |
| Las gráficas no se ven | Se necesita internet para cargar Chart.js. |
| No puedo subir la imagen de una bebida | Usa un archivo de imagen de hasta 8 MB; si el almacenamiento del navegador está lleno, elimina imágenes que no uses. |
| Quiero volver a los datos iniciales | Gerente → Configuración → **Restablecer con ejemplos** (o **Empezar sin ventas**). |
