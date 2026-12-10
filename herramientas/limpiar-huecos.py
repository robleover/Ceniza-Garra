"""Borra los restos de fondo blanco que quedan encerrados entre brazos, armas o colas.
Uso, desde la carpeta del proyecto:  python herramientas/limpiar-huecos.py
recortar.py lo ejecuta solo al terminar. Se puede repetir sin dañar nada.

Los huecos se marcan a mano, con un punto dentro de cada uno, porque un brillo del metal
o de unos anteojos es igual de blanco que el fondo y un filtro automático lo perforaría."""
from collections import deque
from pathlib import Path
from PIL import Image

IMG = Path(__file__).resolve().parent.parent / 'juego' / 'img'
BLANCO = 244   # desde este valor un píxel es parte del hueco
BORDE = 215    # halo claro que rodea el hueco
ANCHO_BORDE = 2

# Puntos (x, y) sobre el .png ya recortado.
HUECOS = {
    'heroes/wilsiton.png': [(98, 274)],
    'heroes/sunred.png': [(108, 270), (267, 342)],
    'heroes/suazini.png': [(44, 429), (31, 311), (57, 306)],
    'heroes/chelito.png': [(109, 282), (386, 241), (370, 208)],
    'heroes/david.png': [(100, 272)],
    'heroes/roble.png': [(291, 205), (81, 455), (85, 416), (297, 304), (355, 265), (24, 274), (29, 201), (53, 346),
                         (58, 170), (295, 231), (18, 233), (67, 514), (54, 478), (52, 512), (69, 482), (372, 237), (88, 439)],
    'heroes/zukoht.png': [(316, 301), (341, 285), (130, 268), (365, 271), (385, 239), (366, 255), (307, 288), (283, 280), (348, 269)],
    'heroes/enojano.png': [(82, 467)],
    'heroes/enojano-lobo.png': [(84, 461), (329, 322)],
    'minotauro/minotauro.png': [(109, 358), (315, 334), (258, 514), (275, 122), (18, 423), (143, 499)],
    'atlantida/rey-triton.png': [(140, 352), (330, 329), (103, 589), (274, 534), (322, 609), (70, 116), (53, 193),
                                 (82, 187), (305, 115), (80, 126), (134, 438), (357, 536)],
}


def limpiar(ruta, semillas):
    imagen = Image.open(ruta).convert('RGBA')
    ancho, alto = imagen.size
    px = imagen.load()

    def claro(x, y, minimo):
        r, g, b, a = px[x, y]
        return a > 0 and min(r, g, b) >= minimo

    def vecinos(x, y):
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < ancho and 0 <= b < alto:
                yield a, b

    hueco = {s for s in semillas if claro(*s, BLANCO)}
    cola = deque(hueco)
    while cola:
        for v in vecinos(*cola.popleft()):
            if v not in hueco and claro(*v, BLANCO):
                hueco.add(v)
                cola.append(v)
    frente = set(hueco)
    for _ in range(ANCHO_BORDE):
        frente = {v for p in frente for v in vecinos(*p) if v not in hueco and claro(*v, BORDE)}
        hueco |= frente
    if not hueco:
        return 0
    for p in hueco:
        px[p] = px[p][:3] + (0,)
    imagen.save(ruta, optimize=True)
    return len(hueco)


for archivo, semillas in HUECOS.items():
    ruta = IMG / archivo
    if ruta.exists():
        print(f'{archivo}: {limpiar(ruta, semillas)} píxeles borrados')
