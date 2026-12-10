// Auras de los héroes en el selector: brillos y partículas en sus armas y manos. Solo es presentación.
// Las posiciones van en % del dibujo (x desde la izquierda, y desde arriba) y los tamaños en % de su alto.
// Los movimientos están en heroes-aura.css y se apagan con el ajuste "Animaciones".
const AuraHeroe = (() => {
  const foco = (x, y, tam, color, motas, cuantas = 5) => ({ tipo: 'foco', x, y, tam, color, motas, cuantas });
  // Línea de luz entre dos puntos: el filo de un arma o un rayo láser.
  const linea = (x1, y1, x2, y2, grosor, color, estilo = 'filo') => ({ tipo: 'linea', x1, y1, x2, y2, grosor, color, estilo });

  const HEROES_AURA = {
    wilsiton: { ancho: 374, puntos: [
      linea(32, 57, 97, 85, 4.5, '#ffc93c'),
      foco(33, 57, 9, '#ffc93c', 'destellos', 4),
      foco(75, 78, 10, '#ffd96b', 'destellos', 5),
      foco(87, 41, 11, '#ffc93c', 'motas', 4),
    ] },
    suazini: { ancho: 317, puntos: [
      linea(73, 43, 90, 47, 1.3, '#2dff74', 'laser'),
      foco(73, 43, 8, '#2dff74', 'chispas', 5),
      foco(90, 47, 7, '#2dff74', 'chispas', 4),
      foco(57, 39, 6, '#2dff74', null),
    ] },
    zukoht: { ancho: 407, puntos: [
      foco(90, 30, 20, '#1fe876', 'llamas', 9),
      foco(61, 67, 22, '#1fe876', 'llamas', 10),
      foco(61, 28, 7, '#1fe876', 'motas', 3),
    ] },
    david: { ancho: 348, puntos: [
      foco(60, 67, 22, '#ffb81f', 'motas', 9),
      foco(93, 43, 13, '#ffc93c', 'destellos', 4),
      foco(62, 33, 8, '#ffc93c', 'destellos', 3),
    ] },
    roble: { ancho: 389, puntos: [
      foco(85, 31, 15, '#ff7a1a', 'chispas', 8),
      linea(65, 24, 83, 30, 0.8, '#ff8a2a', 'laser'),
      linea(58, 33, 82, 32, 0.8, '#ff8a2a', 'laser'),
      foco(24, 56, 8, '#ff9a3d', 'destellos', 3),
    ] },
    sunred: { ancho: 364, puntos: [
      linea(35, 58, 76, 72, 3.5, '#ff4a1f'),
      foco(25, 52, 11, '#ff4a1f', 'brasas', 5),
      foco(68, 77, 16, '#ff4a1f', 'brasas', 8),
      foco(84, 67, 9, '#ff6a2a', 'brasas', 4),
      foco(90, 43, 9, '#ff4a1f', null),
    ] },
    chelito: { ancho: 508, ensanche: 1.35, puntos: [
      foco(80, 34, 22, '#e3242b', 'brasas', 9),
      foco(21, 55, 11, '#e3242b', 'humo', 4),
      foco(64, 37, 11, '#e3242b', 'humo', 4),
      linea(70, 22, 62, 43, 1.6, '#ff5a4d'),
    ] },
    enojano: { ancho: 350, puntos: [
      foco(62, 9.6, 2, '#ffb300', null),
      foco(70, 9.4, 2, '#ffb300', null),
      foco(46, 56, 12, '#9a6bff', 'humo', 5),
      foco(94, 54, 12, '#9a6bff', 'humo', 5),
    ] },
  };

  const alAzar = (min, max) => min + Math.random() * (max - min);
  const poner = (el, datos) => Object.entries(datos).forEach(([k, v]) => el.style.setProperty(k, v));

  function dibujarFoco(p) {
    const el = crear('span', `foco motas-heroe-${p.motas || 'ninguna'}`);
    poner(el, { left: `${p.x}%`, top: `${p.y}%`, '--tam': `${p.tam}cqh`, '--tono': p.color, '--fase': `${-alAzar(0, 3).toFixed(2)}s` });
    el.append(crear('b'));
    for (let i = 0; p.motas && i < p.cuantas; i++) {
      const mota = crear('i');
      poner(mota, {
        '--x': `${alAzar(-0.35, 0.35).toFixed(2)}`, '--y': `${alAzar(-0.35, 0.35).toFixed(2)}`, '--lado': `${alAzar(-0.45, 0.45).toFixed(2)}`,
        '--dura': `${alAzar(1.1, 2.6).toFixed(2)}s`, '--espera': `${-alAzar(0, 3).toFixed(2)}s`,
      });
      el.append(mota);
    }
    return el;
  }

  function dibujarLinea(p, proporcion) {
    const dx = (p.x2 - p.x1) * proporcion;
    const dy = p.y2 - p.y1;
    const el = crear('span', `trazo ${p.estilo}`);
    poner(el, {
      left: `${p.x1}%`, top: `${p.y1}%`, width: `${Math.hypot(dx, dy).toFixed(1)}cqh`, height: `${p.grosor}cqh`,
      rotate: `${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1)}deg`, '--tono': p.color, '--fase': `${-alAzar(0, 2).toFixed(2)}s`,
    });
    return el;
  }

  // Envuelve el retrato en un lienzo con su misma proporción, para que las auras caigan sobre el dibujo.
  function vestir(img, id) {
    const datos = HEROES_AURA[id];
    if (!datos) return img;
    const proporcion = datos.ancho / 700;
    const figura = crear('span', 'figura');
    const lienzo = crear('span', 'lienzo');
    poner(lienzo, { '--proporcion': proporcion.toFixed(4), '--ensanche': datos.ensanche || 1 });
    lienzo.append(img, ...datos.puntos.map((p) => (p.tipo === 'foco' ? dibujarFoco(p) : dibujarLinea(p, proporcion))));
    figura.append(lienzo);
    return figura;
  }

  return { vestir };
})();
