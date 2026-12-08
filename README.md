# Ceniza & Garra

Juego por turnos en el navegador, estilo roguelike, con estética de tinta tipo cómic.
Elige hasta 4 héroes y atraviesa el laberinto del Minotauro: puertas al azar, 7 eventos y el jefe final.

## Jugar

Con Docker Desktop abierto:

```
docker compose up -d
```

y entra a http://localhost:8090. También se puede abrir `juego/index.html` directamente.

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

La fuente New Rocker se distribuye con licencia OFL (`juego/fuentes/NewRocker-OFL.txt`).
