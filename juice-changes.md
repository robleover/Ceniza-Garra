
## 2026-12-09 · Efectos de supremos y especiales de jefe

- Archivos: `juego/efectos.js` (tabla `FX`, `intro`, `efectoSupremo`, `especialJefe`, ajuste `destellos`), `juego/mazmorra.js` (los dispara desde `resolver`), `juego/mazmorra.css` (clases `fx-*`, `titulo-supremo`).
- Constantes (`Efectos.FX`): introMs 1600, introQuietoMs 800, oscuro 0.62, sacudidaIntro 1, sacudidaImpacto 0.9, destello 0.5, cortes 3, almas 4, lluvia 5, llamas 26, estelas 4.
- Interruptores: `Efectos.ajustes.movimiento` / `temblor` / `destellos` (los tres siguen a `prefers-reduced-motion`). Con "reducir movimiento" solo se ve el cartel con el nombre, 0,8 s, sin oscurecer, temblar ni destellar.
- Destellos: uno en la intro y otro al impactar, separados más de 1 s (máx. 3 por segundo).
- Reglas intactas: los efectos se lanzan justo antes de aplicar la jugada y no cambian ningún número; la pausa de la intro solo retrasa el turno.
- Cómo revertir: en `resolver` (mazmorra.js) quitar los bloques `supremo` / `especial`, o poner los tres ajustes en `false`.
