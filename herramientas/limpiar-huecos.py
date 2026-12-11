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
    'heroes/rodrigo.png': [(29, 96), (57, 102), (39, 151), (122, 280)],
    'heroes/georgie.png': [(95, 125), (88, 160), (72, 258), (66, 272), (122, 300), (127, 282)],
    'heroes/mar.png': [(300, 266), (289, 271), (57, 430), (315, 443), (295, 475), (298, 562), (272, 645)],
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
    'minotauro/esqueleto.png': [(191, 294), (317, 504), (197, 446), (99, 468), (260, 110), (308, 484), (211, 275), (325, 492),
                                (281, 132), (356, 235), (191, 322), (210, 262), (188, 146), (170, 312), (217, 302), (337, 495),
                                (342, 504), (335, 489)],
    'minotauro/arana.png': [(185, 196), (160, 245), (260, 123), (233, 185), (426, 239), (352, 322)],
    'minotauro/sectario.png': [(80, 129), (48, 165), (380, 414), (196, 364)],
    'minotauro/golem.png': [(356, 436)],
    'minotauro/goblin.png': [(230, 483), (325, 76)],
    'minotauro/jefe-goblin.png': [(141, 387), (219, 57), (459, 496), (202, 53)],
    'minotauro/chaman-goblin.png': [(59, 186), (107, 143), (113, 111), (97, 157), (76, 239)],
    'minotauro/sepulturero.png': [(385, 287), (107, 496), (308, 89), (191, 290)],
    'minotauro/madre-arana.png': [(168, 246), (434, 339), (422, 354), (150, 304), (488, 328), (213, 185), (77, 382), (439, 368),
                                  (456, 366), (404, 354), (498, 301), (78, 269), (334, 390), (482, 310)],
    'minotauro/arpia.png': [(325, 357), (98, 251), (78, 233), (212, 220), (358, 369)],
    'atlantida/triton.png': [(392, 289), (209, 294), (382, 317), (102, 413), (128, 424), (115, 437)],
    'atlantida/naga.png': [(285, 407), (273, 612), (81, 579), (286, 521), (318, 157), (161, 148), (272, 263), (305, 121)],
    'atlantida/medusa.png': [(333, 480), (131, 395), (386, 257), (402, 374), (340, 293), (206, 424), (367, 341), (109, 298),
                             (339, 252), (232, 499), (226, 367), (229, 449), (292, 543), (302, 449), (321, 204), (322, 226),
                             (119, 316), (288, 257), (345, 227), (187, 396), (160, 594), (152, 307), (176, 313), (333, 184),
                             (366, 450), (158, 286), (308, 426), (314, 446), (151, 270), (165, 332), (199, 527), (80, 591),
                             (138, 266)],
    'atlantida/cangrejo.png': [(277, 381), (118, 336), (174, 306), (149, 315), (461, 270)],
    'atlantida/sirena.png': [(276, 294), (187, 604), (157, 665), (216, 467), (275, 179), (276, 111), (77, 139), (76, 162),
                             (160, 33), (251, 79), (195, 482), (254, 247), (283, 167), (351, 387), (300, 674), (93, 183),
                             (280, 588), (260, 89)],
    'atlantida/anguila.png': [(187, 67), (401, 56), (406, 454), (145, 103), (461, 406), (452, 104), (87, 500), (226, 306),
                              (91, 559), (201, 540), (410, 26), (262, 366), (490, 169), (366, 284), (357, 257)],
    'atlantida/rastreador.png': [(325, 408)],
    'minotauro/carcelero.png': [(353, 63), (388, 266), (480, 332), (122, 310), (127, 394), (456, 436), (129, 538)],
    'minotauro/verdugo.png': [(319, 114), (185, 323), (97, 304), (414, 350)],
    'minotauro/tamborilero.png': [(182, 270), (347, 259)],
    'atlantida/buzo.png': [(330, 107), (193, 159), (346, 295), (350, 342), (147, 411)],
    'atlantida/morena.png': [(159, 62), (385, 114), (226, 259), (406, 304), (248, 298), (201, 329), (156, 337), (344, 396)],
    'atlantida/sacerdotisa.png': [(111, 89), (6, 93), (132, 130), (310, 124), (17, 133), (103, 132), (156, 134), (318, 161), (80, 165), (209, 182),
                                  (68, 265), (124, 324), (290, 317), (131, 384), (393, 579), (222, 578), (307, 611), (147, 652), (391, 627)],
    'atlantida/pulpo.png': [(417, 456), (462, 328), (196, 443), (260, 437), (318, 493), (327, 554), (74, 533), (39, 368),
                            (412, 396), (292, 559), (65, 459), (194, 563), (396, 237), (443, 220), (217, 551), (182, 399),
                            (267, 663), (339, 622), (73, 423), (294, 502), (303, 623), (230, 611), (254, 512), (480, 180),
                            (252, 648), (336, 414), (379, 389)],
    'atlantida/pez-linterna.png': [(134, 39), (307, 123), (79, 61), (226, 439), (412, 111)],
    'atlantida/tiburon.png': [(424, 556), (470, 190), (508, 266), (520, 329), (361, 487)],
    'jardin/escultor.png': [(333, 287), (297, 112), (396, 243), (432, 369), (396, 313), (379, 226), (145, 50), (340, 251)],
    'jardin/estatua-hoplita.png': [(167, 307)],
    'jardin/gorgona.png': [(359, 321), (274, 315), (286, 361), (269, 469), (112, 453), (229, 543), (290, 603), (87, 603), (360, 400), (102, 482),
                           (403, 315), (268, 292), (161, 68), (295, 94), (268, 277), (157, 184), (160, 159), (306, 161), (355, 365), (299, 180)],
    'jardin/jardinera.png': [(118, 471), (196, 332), (134, 349), (182, 358), (375, 253), (182, 380), (193, 399), (101, 418)],
    'jardin/mirada-gorgona.png': [(174, 90), (503, 498), (234, 527), (497, 287), (485, 235), (161, 513)],
    'jardin/puerta-estatuas.png': [(436, 363), (66, 364), (72, 335), (430, 335), (234, 91), (202, 102), (269, 92)],
    'jardin/puerta-reja.png': [(205, 342), (321, 343), (152, 559), (205, 528), (127, 362), (101, 501), (181, 551), (364, 550), (127, 520), (232, 347),
                               (385, 357), (321, 508), (406, 498), (101, 396), (385, 517), (406, 393), (231, 522), (340, 542), (302, 356), (76, 437),
                               (148, 331), (432, 513), (182, 341), (180, 303), (152, 398), (230, 599), (364, 309), (179, 271), (302, 504), (230, 263),
                               (364, 398), (340, 343), (341, 307), (432, 389), (235, 296), (175, 389), (404, 594), (235, 565), (342, 278), (205, 260),
                               (367, 141), (104, 600), (345, 390), (149, 474), (181, 607), (124, 606), (209, 606), (303, 576), (76, 564), (99, 565),
                               (302, 273), (341, 590), (104, 341), (410, 188), (205, 585), (366, 470), (173, 491), (386, 597), (97, 189), (408, 561),
                               (319, 586), (67, 126), (404, 343), (300, 305), (436, 120), (346, 485), (98, 326), (367, 367), (431, 296), (300, 545),
                               (129, 585), (138, 140), (238, 242), (407, 327), (108, 364), (185, 469), (321, 565), (214, 645), (120, 548), (171, 644),
                               (161, 645), (382, 577), (119, 645), (322, 114), (186, 417), (160, 523), (223, 644), (196, 655), (129, 75), (197, 224),
                               (145, 295), (29, 195), (182, 115), (224, 216), (160, 348), (239, 620), (93, 654), (144, 654), (188, 654), (110, 644),
                               (199, 620), (160, 324), (187, 225), (119, 329), (171, 549), (95, 620), (358, 351), (214, 214), (358, 328), (159, 409),
                               (411, 616), (337, 464), (357, 515), (134, 662), (146, 148), (109, 281), (214, 269), (208, 406), (349, 630), (207, 476),
                               (281, 562), (328, 236), (170, 244), (144, 268), (161, 244), (336, 417), (126, 439), (365, 647), (370, 273), (348, 538),
                               (390, 560), (478, 196), (403, 444), (490, 541), (118, 285), (358, 409), (133, 621), (298, 254), (104, 445), (234, 663)],
    'jardin/puerta-seto.png': [(286, 150), (347, 159), (228, 161), (417, 47), (171, 37), (541, 563), (157, 49), (241, 151)],
    'jardin/raiz-espinosa.png': [(367, 314), (184, 335), (83, 440), (205, 489), (378, 287), (345, 513), (272, 515), (189, 607), (345, 404), (398, 602),
                                 (449, 478), (74, 372), (139, 381), (347, 611), (451, 322), (339, 292), (183, 543), (347, 269), (152, 209), (372, 546),
                                 (449, 459), (389, 214), (179, 597), (111, 622), (446, 378), (450, 410), (230, 136), (194, 384), (404, 369), (322, 581),
                                 (328, 339)],
    'jardin/vibora-coral.png': [(355, 574), (112, 540), (346, 460), (276, 424)],
    'jardin/fuente.png': [(100, 326), (360, 340), (327, 314), (119, 222), (132, 302)],
    'jardin/gargola.png': [(216, 561), (301, 208), (335, 354)],
    'jardin/hidra.png': [(347, 577), (337, 467), (228, 242), (357, 324), (269, 432), (150, 250)],
    'jardin/satiro.png': [(255, 45), (149, 384)],
    'jardin/cerbero.png': [(136, 417), (390, 535)],
    'jardin/centauro.png': [(122, 197)],
    'jardin/driade.png': [(116, 640), (325, 622), (285, 153), (249, 453), (287, 589), (167, 597)],
}

# Resplandores y telarañas dibujados sobre blanco (x0, y0, x1, y1): el blanco se vuelve transparencia y queda solo su color.
RESPLANDORES = {
    'heroes/mar.png': [(232, 45, 444, 150)],
    'heroes/georgie.png': [(300, 78, 397, 185)],
    'minotauro/esqueleto.png': [(0, 0, 600, 700)],
    'atlantida/pez-linterna.png': [(0, 90, 140, 250)],
    'atlantida/triton.png': [(0, 420, 120, 570)],
    'atlantida/medusa.png': [(0, 375, 55, 470), (0, 475, 80, 575), (330, 545, 425, 640), (390, 180, 468, 280)],
}
PALIDO = 190


def aclarar(ruta, cajas):
    imagen = Image.open(ruta).convert('RGBA')
    ancho, alto = imagen.size
    px = imagen.load()
    total = 0
    for x0, y0, x1, y1 in cajas:
        caja = [(x, y) for x in range(max(0, x0), min(ancho, x1)) for y in range(max(0, y0), min(alto, y1))]
        # Solo lo pálido que toca el exterior: los brillos encerrados por el dibujo no se tocan.
        palidos = {p for p in caja if px[p][3] == 255 and min(px[p][:3]) >= PALIDO}
        borde = [p for p in caja if 0 < px[p][3] < 255 and min(px[p][:3]) >= PALIDO]  # el filo claro del recorte
        cola = deque(p for p in caja if px[p][3] < 255 and min(px[p][:3]) >= PALIDO)
        halo = set(borde)
        while cola:
            x, y = cola.popleft()
            for v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if v in palidos and v not in halo:
                    halo.add(v)
                    cola.append(v)
        for p in halo:
            r, g, b, opaco = px[p]
            a = max(1, 255 - min(r, g, b)) / 255
            color = tuple(max(0, min(255, round((c - 255 * (1 - a)) / a))) for c in (r, g, b))
            px[p] = color + (round(opaco * min(1, a * 1.6)),)
        total += len(halo)
    if total:
        imagen.save(ruta, optimize=True)
    return total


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

for archivo, cajas in RESPLANDORES.items():
    ruta = IMG / archivo
    if ruta.exists():
        print(f'{archivo}: resplandor aclarado en {aclarar(ruta, cajas)} píxeles')
