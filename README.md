# Ceniza & Garra

Juego por turnos en el navegador, estilo roguelike, con estética de tinta tipo cómic.
Elige hasta 4 héroes y atraviesa el laberinto del Minotauro: puertas al azar, 10 eventos y el jefe final.

## Jugar

Con Docker Desktop abierto:

```
docker compose up -d
```

y entra a http://localhost:8090. También se puede abrir `juego/index.html` directamente.

## Puntaje

100 por evento, 50 por enemigo (80 el gólem). Al vencer: 1000 del Minotauro, 200 por héroe en pie, 3 por punto de vida y hasta 500 por rapidez.
Logros: Sin bajas (500), Intocable (150), Maldito y vencedor (400) y Matadioses (300, golpe final de 12 o más).
Multiplicador por riesgo: 4 héroes ×1, 3 ×1,3, 2 ×1,8 y 1 ×3. La tabla se guarda en el navegador.

## Estructura

| Ruta | Contenido |
|---|---|
| `juego/heroes.js` | Héroes: textos, stats, ataques y alcances |
| `juego/mazmorra-motor.js` | Reglas: puertas, eventos, combate y enemigos |
| `juego/mazmorra.js`, `juego/inicio.js` | Pantallas |
| `juego/img/` | Arte (`.jpeg` originales y recortes) |
| `prompts-minotauro.md` | Descripciones para generar más imágenes |

Después de cambiar una imagen: `python herramientas/recortar.py` (requiere Pillow).

Pruebas: `node --test pruebas/mazmorra.test.js`

Las animaciones usan [GSAP](https://gsap.com/standard-license) (`juego/lib/`). El sonido se genera por código (`juego/sonido.js`).

La fuente New Rocker se distribuye con licencia OFL (`juego/fuentes/NewRocker-OFL.txt`).
