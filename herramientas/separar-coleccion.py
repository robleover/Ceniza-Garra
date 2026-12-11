"""Separa las láminas de coleccionables en una imagen por pieza, sin fondo blanco.

Uso: python herramientas/separar-coleccion.py
Las láminas traen las piezas en el orden de los prompts, de izquierda a derecha
y de arriba abajo. Salida: juego/img/coleccion/<id>.webp
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

IMG = Path(__file__).resolve().parent.parent / 'juego' / 'img'
SALIDA = IMG / 'coleccion'

# (lámina, piezas por fila, ids en orden)
LAMINAS = [
    ('coleccionables 1.jpeg', [3, 3, 3], '''trofeo-esqueleto trofeo-arana trofeo-goblin trofeo-arpia
        trofeo-golem trofeo-sectario trofeo-jefe-goblin trofeo-chaman-goblin trofeo-madre-arana'''),
    ('coleccionables 2.jpeg', [2, 3, 2], '''trofeo-sepulturero trofeo-minotauro trofeo-triton
        trofeo-sirena trofeo-naga trofeo-medusa trofeo-pulpo'''),
    ('coleccionables 3.jpeg', [3, 3, 3], '''trofeo-tiburon trofeo-anguila trofeo-cangrejo
        trofeo-rastreador trofeo-pez-linterna trofeo-rey-triton rel-moneda-barquero
        rel-antorcha-consumida rel-tablilla-rota'''),
    ('coleccionable 4.jpeg', [5, 5], '''rel-dado-hueso rel-llave-oxidada rel-concha-susurro
        rel-anfora-sellada rel-racion-vieja rel-hilo-ariadna rel-brujula-loca rel-audifono-antiguo
        rel-reloj-arena rel-perla-negra'''),
    ('coleccionables 5.jpeg', [4, 4, 4], '''rel-diario-perdido rel-espejo-roto rel-ala-icaro
        rel-astrolabio rel-caja-musica rel-dado-dioses rel-hacha-labris rel-mascara-agamenon
        rel-corazon-maquina rel-lampara-promesa rel-caja-pandora rel-vellocino'''),
    ('coleccionable 6.jpeg', [4, 4, 4], '''rel-cetro-atlante rel-garra-ceniza rel-huevo-dragon
        haz-solitario haz-un-punto haz-sin-bajas haz-locura haz-maldito haz-lobo haz-trampa
        haz-milagro haz-sin-supremo'''),
    ('coleccionable 7.jpeg', [4, 4], '''haz-terco haz-luna haz-trece haz-bestiario haz-comunidad
        haz-duelista haz-remontada haz-fundador'''),
    ('coleccion/coleccionables 8.jpeg', [3, 3], '''trofeo-carcelero trofeo-verdugo trofeo-tamborilero
        trofeo-buzo trofeo-morena trofeo-sacerdotisa'''),
]

# Láminas del Jardín: traen título y rótulos de texto, así que cada pieza se recorta con un recuadro
# (x0, y0, x1, y1) medido sobre la lámina reducida a 700 px de ancho. Uso: python herramientas/separar-coleccion.py jardin
LAMINAS_JARDIN = [
    ('coleccion/Gemini_Generated_Image_oy54choy54choy54.jpeg', [
        ('trofeo-estatua-hoplita', (30, 100, 340, 325)), ('trofeo-basilisco', (355, 100, 675, 325)),
        ('trofeo-vibora-coral', (30, 365, 340, 598)), ('trofeo-jardinera', (355, 365, 675, 598)),
        ('trofeo-escultor', (30, 645, 340, 878)), ('trofeo-raiz-espinosa', (355, 645, 675, 878))]),
    ('coleccion/Gemini_Generated_Image_oy54choy54choy54 (1).jpeg', [
        ('trofeo-gargola', (25, 95, 345, 257)), ('trofeo-cerbero', (352, 95, 675, 257)),
        ('trofeo-centauro', (25, 300, 345, 462)), ('trofeo-driade', (352, 300, 675, 462)),
        ('trofeo-satiro', (25, 510, 345, 668)), ('trofeo-planidera', (352, 510, 675, 668)),
        ('trofeo-hidra', (25, 715, 345, 872)), ('trofeo-gorgona', (352, 715, 675, 872))]),
    ('coleccion/Gemini_Generated_Image_oy54choy54choy54 (2).jpeg', [
        ('rel-maceta-piedra', (25, 110, 345, 315)), ('rel-sandalia-piedra', (355, 110, 675, 315)),
        ('rel-laurel-marmol', (25, 385, 345, 572)), ('rel-reloj-sol', (355, 385, 675, 572)),
        ('rel-lira-sin-cuerdas', (25, 640, 235, 860)), ('rel-hoz-heroe', (247, 640, 453, 860)),
        ('rel-manzana-hesperides', (467, 640, 675, 860))]),
]

# Piezas con blanco encerrado que en realidad es fondo (aros, cordones, rejas).
HUECOS = {
    'trofeo-chaman-goblin', 'trofeo-sirena', 'trofeo-triton', 'trofeo-tiburon',
    'trofeo-pez-linterna', 'trofeo-pulpo', 'trofeo-rastreador', 'trofeo-rey-triton',
    'trofeo-minotauro', 'rel-anfora-sellada', 'rel-brujula-loca', 'rel-reloj-arena',
    'rel-lampara-promesa', 'rel-cetro-atlante', 'rel-vellocino', 'rel-ala-icaro',
    'rel-racion-vieja', 'haz-sin-bajas', 'haz-trampa', 'haz-luna', 'haz-remontada',
    'haz-un-punto', 'haz-milagro', 'haz-fundador',
    'trofeo-carcelero', 'trofeo-tamborilero', 'trofeo-morena', 'trofeo-sacerdotisa', 'trofeo-verdugo', 'trofeo-buzo',
    'trofeo-gargola', 'trofeo-cerbero', 'trofeo-satiro', 'trofeo-gorgona', 'trofeo-jardinera', 'trofeo-raiz-espinosa',
    'rel-sandalia-piedra', 'rel-lira-sin-cuerdas', 'rel-laurel-marmol', 'trofeo-hidra'}

# Piezas cuyos huecos de fondo son diminutos.
HUECOS_CHICOS = {'trofeo-verdugo', 'trofeo-buzo'}

# Piezas con resplandor: el halo se vuelve translúcido en vez de recortarse en blanco.
HALOS = {'trofeo-jardinera', 'trofeo-satiro', 'trofeo-gargola', 'rel-hilo-ariadna', 'trofeo-sepulturero', 'trofeo-pez-linterna', 'rel-dado-dioses',
         'rel-vellocino', 'trofeo-anguila'}

ESCALA = 4          # las manchas se buscan en una copia reducida
LADO = 440          # lado mayor de cada pieza al guardar


def manchas(mascara):
    """Etiqueta las zonas conectadas (8 vecinos) de una máscara."""
    alto, ancho = mascara.shape
    etiquetas = np.zeros((alto, ancho), dtype=np.int32)
    n = 0
    for y0, x0 in zip(*np.nonzero(mascara)):
        if etiquetas[y0, x0]:
            continue
        n += 1
        etiquetas[y0, x0] = n
        cola = deque([(y0, x0)])
        while cola:
            y, x = cola.popleft()
            for j in range(max(0, y - 1), min(alto, y + 2)):
                for i in range(max(0, x - 1), min(ancho, x + 2)):
                    if mascara[j, i] and not etiquetas[j, i]:
                        etiquetas[j, i] = n
                        cola.append((j, i))
    return etiquetas, n


def propagar(semilla, permitido):
    zona = semilla & permitido
    while True:
        n = zona.copy()
        n[1:, :] |= zona[:-1, :]
        n[:-1, :] |= zona[1:, :]
        n[:, 1:] |= zona[:, :-1]
        n[:, :-1] |= zona[:, 1:]
        n &= permitido
        if (n == zona).all():
            return zona
        zona = n


def separar(archivo, filas, ids):
    rgb = np.array(Image.open(IMG / archivo).convert('RGB'))
    alto, ancho = rgb.shape[:2]
    blanco = rgb.min(axis=2) >= 232

    borde = np.zeros_like(blanco)
    borde[0, :] = borde[-1, :] = borde[:, 0] = borde[:, -1] = True
    # La copia reducida acelera: un bloque es fondo si es entero blanco.
    h, w = alto // ESCALA, ancho // ESCALA
    figura = (~blanco[:h * ESCALA, :w * ESCALA]).reshape(h, ESCALA, w, ESCALA).any(axis=(1, 3))
    etiquetas, n = manchas(figura)
    areas = np.bincount(etiquetas.ravel(), minlength=n + 1)

    # Las manchas grandes son las piezas; se ordenan por filas y columnas.
    centros = {}
    for k in range(1, n + 1):
        ys, xs = np.nonzero(etiquetas == k)
        centros[k] = (ys.mean(), xs.mean())
    total = sum(filas)
    grandes = sorted(range(1, n + 1), key=lambda k: -areas[k])[:total]
    por_alto = sorted(grandes, key=lambda k: centros[k][0])
    orden, i = [], 0
    for cuantas in filas:
        orden += sorted(por_alto[i:i + cuantas], key=lambda k: centros[k][1])
        i += cuantas

    # Cada trozo suelto (gotas, chispas, hilos) va con la pieza más cercana.
    puntos = {k: np.argwhere(etiquetas == k)[::7] for k in orden}
    duenio = {k: p for p, k in enumerate(orden)}
    for k in range(1, n + 1):
        if k in duenio or areas[k] < 6:
            continue
        c = np.array(centros[k])
        duenio[k] = min(range(total), key=lambda p: ((puntos[orden[p]] - c) ** 2).sum(axis=1).min())

    mapa = np.full(n + 1, -1)
    for k, p in duenio.items():
        mapa[k] = p
    pieza_de = mapa[etiquetas]

    for p, nombre in enumerate(ids):
        mia = np.kron(pieza_de == p, np.ones((ESCALA, ESCALA), dtype=bool))
        ys, xs = np.nonzero(mia)
        y0, y1 = max(0, ys.min() - 8), min(alto, ys.max() + 9)
        x0, x1 = max(0, xs.min() - 8), min(ancho, xs.max() + 9)
        trozo = rgb[y0:y1, x0:x1]
        # Solo se borra lo que es de otra pieza: los brillos blancos propios se quedan.
        todas = np.kron(pieza_de >= 0, np.ones((ESCALA, ESCALA), dtype=bool))
        ajena = (todas & ~mia[:todas.shape[0], :todas.shape[1]])
        ajena = np.pad(ajena, ((0, alto - ajena.shape[0]), (0, ancho - ajena.shape[1])))[y0:y1, x0:x1]
        claro = blanco[y0:y1, x0:x1] | ajena
        orilla = np.zeros_like(claro)
        orilla[0, :] = orilla[-1, :] = orilla[:, 0] = orilla[:, -1] = True
        fondo = propagar(orilla, claro)
        if nombre in HUECOS:
            puro = (trozo.min(axis=2) >= 246) & ~fondo
            zonas, m = manchas(puro)
            tam = np.bincount(zonas.ravel(), minlength=m + 1)
            grandes_huecos = np.isin(zonas, [k for k in range(1, m + 1) if tam[k] > (150 if nombre in HUECOS_CHICOS else 700)])
            fondo |= propagar(grandes_huecos, claro)
        opacidad = np.where(fondo | ajena, 0.0, 1.0)
        if nombre in HALOS:
            minimo = trozo.min(axis=2).astype(float)
            halo = propagar(fondo, minimo >= 150) & ~ajena
            suave = np.clip((248 - minimo) / 98, 0, 1)
            opacidad[halo] = suave[halo]
            a = np.maximum(suave, 0.05)[..., None]
            limpio = np.clip((trozo - 255 * (1 - a)) / a, 0, 255).astype(np.uint8)
            trozo = np.where(halo[..., None], limpio, trozo)
        alfa = Image.fromarray((opacidad * 255).astype(np.uint8))
        alfa = alfa.filter(ImageFilter.GaussianBlur(0.8))
        img = Image.fromarray(np.dstack([trozo, np.array(alfa)]), 'RGBA')
        img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
        img.thumbnail((LADO, LADO), Image.LANCZOS)
        img.save(SALIDA / f'{nombre}.webp', quality=90, method=6)


def separar_jardin():
    """Recorta cada pieza de las láminas del Jardín con su recuadro y la pasa por el mismo recorte de fondo."""
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        for archivo, piezas in LAMINAS_JARDIN:
            lamina = Image.open(IMG / archivo).convert('RGB')
            k = lamina.width / 700
            for nombre, (x0, y0, x1, y1) in piezas:
                recorte = tmp + f'/{nombre}.png'
                lamina.crop((round(x0 * k), round(y0 * k), round(x1 * k), round(y1 * k))).save(recorte)
                separar(recorte, [1], [nombre])  # una ruta absoluta reemplaza a IMG
            print(archivo, len(piezas))


def main():
    SALIDA.mkdir(exist_ok=True)
    if 'jardin' in sys.argv[1:]:
        separar_jardin()
        return
    for archivo, filas, texto in LAMINAS:
        ids = texto.split()
        assert len(ids) == sum(filas), archivo
        separar(archivo, filas, ids)
        print(archivo, len(ids))
    fondo = Image.open(IMG / 'salon de trofeos.jpeg').convert('RGB')
    fondo.thumbnail((1920, 1080), Image.LANCZOS)
    fondo.save(SALIDA / 'fondo-galeria.jpg', quality=82, optimize=True, progressive=True)


if __name__ == '__main__':
    main()
