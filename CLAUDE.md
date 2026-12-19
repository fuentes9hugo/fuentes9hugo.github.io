# Expedición Asturias '26

Web de una sola página para hacer hype del viaje a Asturias de Hugo, Roge y Oscar. El vuelo sale el
dom 13/12/2026 a las 09:05. Lidia no viaja por un esguince y sale tachada en toda la web. Todo el
contenido va en español y en tono de broma entre amigos.
Después del viaje se actualizará con las citas de "después", los resultados de las apuestas y las fotos/vídeos.

## Estructura
- `index.html`: el esqueleto con todas las secciones (hero, tripulación, stats, citas, juego, apuestas, galería). El hero y la tarjeta de embarque están escritos aquí directamente.
- `js/data.js`: **todo el contenido editable** en `window.TRIP`. No tiene lógica.
- `js/main.js`: pinta las secciones a partir de `TRIP`, más la cuenta atrás, la nieve del hero, las apuestas, la galería y el lightbox.
- `js/game.js`: el minijuego "Huye del oso" en canvas. Las ventajas y pegas de cada personaje, sus frases y los mensajes de muerte están en `CHARS`, dentro de este archivo (no en data.js).
- `casa.html` + `css/casa.css` + `js/casa/`: segundo juego, "La casa de la montaña" (terror con humor en primera persona, Three.js 0.170 desde CDN con importmap). Se entra desde el menú y desde la tarjeta de la sección Juego.
  - `juego.js`: controles, textos y guion (`acto1()`..`acto4()`). `mundo.js`: la casa con cajas, colisiones, luces y personajes. `audio.js`: motor de sonido 3D (HRTF); cada sonido se lanza con su posición en el mundo.
  - `audio/casa/`: grabaciones CC0 de freesound (origen en `CREDITOS.md`). Solo añadir sonidos CC0 y apuntarlos ahí.
  - `casa.html?acto=3` empieza en ese acto; `&vel=8` acelera el reloj y expone `window.CASA` para pruebas.
- `css/styles.css`: los estilos. Las variables de color y fuente están en `:root`.
- `img/`: las fotos originales que trajo Hugo, muy pesadas. **La web no las usa.**
- `img/web/`: las versiones optimizadas que sí se usan, más `face-*.jpg`, que son las caras recortadas a 256px para los avatares y la cabeza del personaje del juego.

## Editar contenido (siempre en js/data.js)
- Tripulación y motes: `members[]`. Con `out: true` el miembro sale tachado y en blanco y negro (Lidia). `focus` es el `object-position` de la foto.
- Stats: `stats.people`. Una clave dentro de `overflow` hace que su barra parpadee con "ERROR".
- Citas: `quotes.before` y `quotes.after`. Mientras `after` esté vacío, se muestran tarjetas bloqueadas.
- Apuestas: `bets[]`. Al terminar el viaje se pone `result: true/false`, y así se marcan las apuestas y se resuelven los boletos que la gente tenga guardados.
- Galería: `gallery[]`. Las entradas `type: 'placeholder'` se cambian por `{ type: 'img'|'video', src, caption, span? }`. Al pasar las fotos reales, quitar `teaser: true`.

## Imágenes nuevas
Optimizarlas antes de subirlas a `img/web/`, sin enlazar las originales:
`magick in.jpg -auto-orient -resize 2000x2000\> -strip -quality 78 -interlace JPEG img/web/out.jpg`
Para fotos de personas basta con 1000px. Las caras se recortan en cuadrado centradas en la cara y se dejan a 256px.

## Publicación
GitHub Pages (`fuentes9hugo.github.io`), publicado desde la rama `main` en la raíz. No hay build: HTML, CSS y JS a pelo.
Después de cada cambio: commit y `git push` a `main`. `.nojekyll` existe para que Pages sirva los archivos tal cual.
Para probar en local: `python3 -m http.server`.

## Rarezas / decisiones
- En `casa.html` las esperas del guion usan el reloj del juego (`esperar`, `hasta`, `animar`), nunca `setTimeout`, para que la pausa lo pare todo.
- La casa del juego sigue las fotos de `img/Ricao/` (originales, la web no las usa); las texturas recortadas están en `img/web/casa/`. Arriba hay un rellano cuadrado: enfrente al subir, el baño común y la B (verde, de donde sale la cama); en la pared opuesta a la escalera, la A (salmón, donde duermen los tres); a la izquierda, la C (azul, la de Oscar, sin baño).
- Marcos de la casa: casi todos son paisajes fijos a propósito (Hugo lo prefiere sutil). Solo 3 cambian a una foto vuestra, y cuando el jugador no los mira: `marco()` en `mundo.js` y `COMENTARIOS` en `juego.js`. Fotos en `img/web/casa/marcos/` (448x336 o 336x448).
- Se juega con Hugo, Roge u Oscar (`TU`, `otro` y `compi` en `juego.js`). Oscar tiene escenas propias: `pasosOscar()` y `enLaCama()`. Al tocar una frase, comprobar que cuadra con los tres.
- Lidia aparece al final con la escayola en el pie derecho a propósito: la de verdad la lleva en el izquierdo.
- Al final de `crearMundo()` todas las cajas quietas de la escena se funden en una malla por material. Si una caja suelta tiene que moverse u ocultarse, hay que excluirla ahí o meterla en un grupo.
- En el juego se mira también con las flechas: en portátiles, el sistema suele apagar el touchpad mientras hay una tecla pulsada, y desde la web no se puede evitar.
- Los personajes son caricaturas dibujadas por código (`persona()` en `mundo.js`), no fotos.
- La fecha de salida lleva el offset `+01:00` (hora peninsular en invierno). No quitarlo.
- Las bandas con foto de fondo usan `style="background-image:url('img/web/...')"` en línea. Va así porque un `url()` dentro de una variable CSS resuelve las rutas de forma poco fiable.
- El canvas del juego cambia de tamaño lógico según el ancho: 960x420 en escritorio y 600x640 en móvil (<640px). Además, en móvil el juego va al 80% de velocidad (`SS`). Todo lo que se dibuja se coloca en relación a `GROUND`, `W` y `H`, nunca con coordenadas fijas.
- No hay backend. Los boletos (`ast26-tickets`) y los récords (`ast26-best-<id>`) se guardan en el localStorage de cada navegador, y por eso se comparten por WhatsApp.
- En fondo claro, los motes usan `color-mix` para oscurecer el color de cada miembro. Si no, el amarillo de Hugo no se lee.
- Fuentes de Google Fonts: Fraunces (títulos), Space Grotesk (texto) y Permanent Marker (motes).
