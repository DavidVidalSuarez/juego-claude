# El Último Faro: normas del proyecto

Juego de supervivencia por oleadas para el navegador, publicado con GitHub Pages. El autor no programa: explícale los cambios en lenguaje sencillo.

## Normas

1. **Español de España** en todo lo que vea el jugador (textos, menús, mensajes) y también en el README, los comentarios y los mensajes de commit.
2. **Sin servidor ni librerías externas.** Solo HTML, CSS y JavaScript puros. Nada de frameworks, CDN, fuentes, imágenes ni sonidos descargados de internet: los gráficos se dibujan con código (`js/graficos.js`) y el sonido se sintetiza con Web Audio (`js/audio.js`). Debe seguir funcionando al abrir `index.html` directamente.
3. **Comprobar siempre en tamaño móvil** (por ejemplo, Pixel 5 o iPhone 13 emulados con Playwright) además de en ordenador: controles táctiles, que la interfaz se lea y quepa, y que vaya fluido.
4. **No cambiar el nombre del juego ni de los personajes** (El Último Faro, Nela la farera, Abisal el Devorador de Luz, las criaturas, armas y mejoras) sin que el autor lo pida.
5. **Nada llega a `main` sin permiso.** Trabaja en otra rama. Antes de fusionar o subir cualquier cosa a `main`, enseña al autor qué ha cambiado y espera a que diga que sí.

## Estructura

- `index.html`: pantallas (inicio, pausa, mejoras y final).
- `css/estilo.css`: aspecto de los menús.
- `js/datos.js`: criaturas, armas y mejoras (los números del equilibrio).
- `js/audio.js`: efectos de sonido y música.
- `js/graficos.js`: dibujos de personajes, decorados e iconos.
- `js/juego.js`: lógica, controles, dibujado e interfaz.

## Pruebas

- Sirve la carpeta con `python3 -m http.server` y prueba con Playwright.
- `?saltar=285` empieza en el minuto 4:45 para llegar rápido al jefe.
- `window.__faro` permite automatizar partidas (por ejemplo, con un bot que juegue solo) para comprobar el equilibrio.
