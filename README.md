# El Último Faro

Videojuego de supervivencia por oleadas hecho con Claude Code para el canal IA en Serio.

Eres **Nela, la farera** de una pequeña isla. Cada noche, las criaturas del abismo salen del mar para apagar el último faro de la costa. Muévete, recoge cristales de marea, elige mejoras y aguanta hasta que, a los 5 minutos, emerja **Abisal, el Devorador de Luz**. Si lo derrotas, amanece y ganas la partida.

## Cómo se juega

| Acción | Ordenador | Móvil |
| --- | --- | --- |
| Moverse | WASD o flechas | Arrastrar el dedo por la pantalla (joystick) |
| Atacar | Automático | Automático |
| Elegir mejora | Clic o teclas 1, 2, 3 | Tocar la carta |
| Pausa | P o Esc (o el botón) | Botón de pausa |
| Silenciar | M (o el botón) | Botón de sonido |

- Pierdes si la farera se queda sin vida **o** si las medusas apagan el faro.
- El récord (mejor tiempo aguantado) y el número de amaneceres se guardan en el navegador.
- En el inicio y en la pausa puedes activar o quitar por separado la **música** y los **efectos de sonido**, y activar **menos destellos y temblores** (se activa solo si el móvil o el ordenador tiene puesta la opción de reducir movimiento).

### Criaturas

- **Cangrejo de ceniza**: el enemigo básico; te persigue.
- **Anguila sombría**: rápida y frágil; avanza haciendo eses.
- **Medusa apagaluces**: ignora a la farera y va directa a apagar el faro.
- **Ermitaño de coral**: lento y muy resistente.
- **Abisal, el Devorador de Luz** (jefe): lanza tinta en círculo, embiste (avisa con una franja roja) e invoca anguilas. Se enfurece a mitad de vida.

### Armas y mejoras

Cinco armas con cinco niveles cada una (Destello del candil, Arpón ballenero, Gaviotas guardianas, Haz del faro y Campana de niebla) y siete mejoras pasivas. Todos los números están en `js/datos.js` por si quieres ajustar la dificultad.

## Probarlo en tu ordenador

Basta con abrir `index.html` en el navegador. Si algo no carga bien, sirve la carpeta con un servidor local, por ejemplo:

```bash
python3 -m http.server 8000
```

y abre `http://localhost:8000`.

**Truco para grabar el vídeo:** añade `?saltar=285` a la dirección (por ejemplo `http://localhost:8000/?saltar=285`) para empezar en el minuto 4:45, con mejoras ya elegidas, y llegar enseguida al jefe final. Estas partidas de demostración no cuentan para el récord.

## Publicarlo gratis con GitHub Pages

1. En GitHub, entra en el repositorio y ve a **Settings → Pages**.
2. En **Build and deployment**, elige **Source: Deploy from a branch**.
3. Selecciona la rama (por ejemplo `main`) y la carpeta `/ (root)`, y pulsa **Save**.
4. En uno o dos minutos el juego estará en `https://TU-USUARIO.github.io/juego-claude/`.

## Cómo está hecho

- HTML, CSS y JavaScript puros: sin librerías, sin servidor y sin archivos externos.
- **Gráficos**: todo se dibuja con código en un `<canvas>` (`js/graficos.js`). Los personajes se «hornean» una vez en imágenes pequeñas y se reutilizan para que vaya fluido en el móvil.
- **Sonido y música**: sintetizados en tiempo real con la Web Audio API (`js/audio.js`): olas, sirena de niebla, campana, música de noche y música del jefe.
- **Archivos**:
  - `index.html`: estructura y pantallas (inicio, pausa, mejoras, final).
  - `css/estilo.css`: aspecto de los menús.
  - `js/datos.js`: criaturas, armas y mejoras (los números del equilibrio).
  - `js/audio.js`: efectos de sonido y música.
  - `js/graficos.js`: dibujos de personajes, decorados e iconos.
  - `js/juego.js`: lógica del juego, controles, dibujado e interfaz.
