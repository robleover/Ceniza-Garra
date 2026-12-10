
## 2026-12-09 · Efectos de supremos y especiales de jefe

- Archivos: `juego/efectos.js` (tabla `FX`, `intro`, `efectoSupremo`, `especialJefe`, ajuste `destellos`), `juego/mazmorra.js` (los dispara desde `resolver`), `juego/mazmorra.css` (clases `fx-*`, `titulo-supremo`).
- Constantes (`Efectos.FX`): introMs 1600, introQuietoMs 800, oscuro 0.62, sacudidaIntro 1, sacudidaImpacto 0.9, destello 0.5, cortes 3, almas 4, lluvia 5, llamas 26, estelas 4.
- Interruptores: `Efectos.ajustes.movimiento` / `temblor` / `destellos` (los tres siguen a `prefers-reduced-motion`). Con "reducir movimiento" solo se ve el cartel con el nombre, 0,8 s, sin oscurecer, temblar ni destellar.
- Destellos: uno en la intro y otro al impactar, separados más de 1 s (máx. 3 por segundo).
- Reglas intactas: los efectos se lanzan justo antes de aplicar la jugada y no cambian ningún número; la pausa de la intro solo retrasa el turno.
- Cómo revertir: en `resolver` (mazmorra.js) quitar los bloques `supremo` / `especial`, o poner los tres ajustes en `false`.

## 2026-12-10 · Piezas vivas en el salón de trofeos
- Archivos: `juego/coleccion-vida.js` (nuevo), `juego/coleccion.css`, `juego/coleccion.js`, `juego/index.html`.
- Cada pieza conseguida tiene gesto, partículas y color propios; reflejo desde Épico y halo giratorio en Legendario y Mítico.
- Constantes: `AJUSTES` en `coleccion-vida.js` (motas por rareza 3–10, variación 0,3).
- Interruptor: "Animaciones" en ⚙ (`body.quieto`). Fuera de la vista se pausan.
- Revertir: apagar el interruptor, o quitar `Vida.animar` en `tarjetaPieza` (dejando `img`).

## 2026-12-10 · Auras de héroes en el selector
- Archivos: `juego/heroes-aura.js` y `juego/heroes-aura.css` (nuevos), `juego/inicio.js`, `juego/index.html`.
- Brillos, partículas y líneas de luz sobre armas y manos de los 8 héroes; más intensos al pasar el cursor o elegirlos.
- Constantes: `HEROES_AURA` en `heroes-aura.js` (posición, tamaño, color y cantidad de cada punto).
- Interruptor: "Animaciones" en ⚙ (queda un brillo suave y quieto).
- Revertir: en `crearCartas`, usar `retrato(h)` sin `AuraHeroe.vestir`.

## 2026-12-10 · Jefes animados y furia con ataque
- Archivos: `juego/heroes-aura.js`, `juego/heroes-aura.css`, `juego/mazmorra.js`.
- Minotauro y Rey Tritón respiran y llevan aura; el Minotauro enfurecido arde más.
- Constantes: `HEROES_AURA` (puntos de cada jefe), `PAUSA_FURIA` = 1500 ms en `mazmorra.js`.
- Interruptor: "Animaciones" en ⚙.
- Regla de juego (no es solo visual): la Furia ya no gasta el turno del Minotauro (`mazmorra-motor.js`).
