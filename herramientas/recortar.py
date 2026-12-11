"""Quita el fondo blanco de héroes, enemigos y objetos, y el marco de los fondos.
Uso, desde la carpeta del proyecto:  python herramientas/recortar.py
Lee los .jpeg de juego/img/ y escribe los .png / .jpg que usa el juego."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

IMG = Path(__file__).resolve().parent.parent / 'juego' / 'img'
MARCA = 128

def recortar(origen, destino, espejo=False):
    original = Image.open(origen).convert('RGB')
    if espejo:  # el dibujo llegó mirando hacia el lado contrario
        original = original.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    # 255 = casi blanco, 0 = dibujo
    claro = original.convert('L').point(lambda v: 255 if v >= 244 else 0)
    ancho, alto = claro.size
    # Fondo exterior: lo blanco conectado con los bordes.
    for x, y in [(0, 0), (ancho - 1, 0), (0, alto - 1), (ancho - 1, alto - 1)]:
        if claro.getpixel((x, y)) == 255:
            ImageDraw.floodfill(claro, (x, y), MARCA)
    # Huecos encerrados (entre brazos y piernas): zonas grandes de blanco puro.
    gris = original.convert('L')
    for y in range(0, alto, 6):
        for x in range(0, ancho, 6):
            if claro.getpixel((x, y)) == 255:
                prueba = claro.copy()
                ImageDraw.floodfill(prueba, (x, y), 64)
                zona = prueba.point(lambda v: 255 if v == 64 else 0)
                h = gris.histogram(zona)
                area = sum(h)
                es_hueco = area > 300 and sum(h[253:]) / area > 0.9
                ImageDraw.floodfill(claro, (x, y), MARCA if es_hueco else 200)
    alfa = claro.point(lambda v: 0 if v == MARCA else 255)
    alfa = alfa.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    salida = original.convert('RGBA')
    salida.putalpha(alfa)
    salida = salida.crop(alfa.point(lambda v: 255 if v > 20 else 0).getbbox())
    salida.thumbnail((600, 700))
    salida.save(destino, optimize=True)
    print(destino.name, salida.size)


import sys

# Uso: python herramientas/recortar.py [heroes] [minotauro] [atlantida]   (sin argumentos: todo)
SECCIONES = set(sys.argv[1:]) or {'heroes', 'minotauro', 'atlantida', 'jardin'}


def nombre_limpio(origen, renombres=()):
    """Acepta nombres con espacios, mayúsculas o "ñ"; los originales no se tocan."""
    nombre = origen.stem.lower().replace('ñ', 'n').replace(' ', '-')
    for antes, despues in renombres:
        nombre = nombre.replace(antes, despues)
    return nombre


def procesar(carpeta, renombres=()):
    """Fondos (apaisados) -> <nombre>.jpg sin marco y a 1600 px. Lo demás -> <nombre>.png sin fondo blanco."""
    for origen in sorted(carpeta.glob('*.jpeg')):
        nombre = nombre_limpio(origen, renombres)
        imagen = Image.open(origen)
        if imagen.width > imagen.height:
            w, h = imagen.size
            # Recorta un poco los bordes por si Gemini dibujó un marco.
            recorte = imagen.convert('RGB').crop((int(w * .018), int(h * .028), int(w * .982), int(h * .972)))
            recorte.thumbnail((1600, 1600))
            recorte.save(carpeta / f'{nombre}.jpg', quality=85, optimize=True)
            print(nombre + '.jpg')
        else:
            recortar(origen, carpeta / f'{nombre}.png')


# Héroes del selector: <Nombre>-<clase>.jpeg -> img/heroes/<nombre>.png (solo si siguen los originales)
HEROES = ['wilsiton-Paladin', 'suazini-Ladron', 'zukoht-nigromante', 'david-clerigo', 'Roble-trampero', 'Sunred-Guerrero', 'Rodrigo-Mago', 'Hallergen-Bardo']
if 'heroes' in SECCIONES:
    (IMG / 'heroes').mkdir(exist_ok=True)
    for archivo in HEROES:
        origen = next((c for c in (IMG / f'{archivo}.jpeg', IMG / 'heroes' / f'{archivo}.jpeg') if c.exists()), None)
        if origen:
            recortar(origen, IMG / 'heroes' / f"{archivo.split('-')[0].lower()}.png")
    boticario = IMG / 'heroes' / 'Boticario oscuro-georgie boy.jpeg'
    if boticario.exists():
        recortar(boticario, IMG / 'heroes' / 'georgie.png', espejo=True)
    princesa = IMG / 'heroes' / 'Princesa pradera-mar.jpeg'
    if princesa.exists():
        recortar(princesa, IMG / 'heroes' / 'mar.png')

if 'minotauro' in SECCIONES:
    procesar(IMG / 'minotauro', [('fondo-puerta', 'fondo-puertas'), ('fondo-puertass', 'fondo-puertas'),
                                 ('gobling', 'goblin'), ('arana-madre', 'madre-arana'), ('vergugo', 'verdugo')])

if 'jardin' in SECCIONES:
    procesar(IMG / 'jardin')

# Atlántida: enemigo-<nombre>.jpeg -> <nombre>.png
if 'atlantida' in SECCIONES:
    procesar(IMG / 'atlantida', [('enemigo-', ''), ('rey-triton', 'rey-triton'), ('puerta-columna', 'puerta-columnas')])

# Restos de blanco encerrados que el recorte automático no alcanza a quitar.
import runpy
runpy.run_path(str(Path(__file__).with_name('limpiar-huecos.py')))
