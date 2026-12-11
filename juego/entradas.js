// La taberna detrás del selector de héroes, con el fuego y las velas parpadeando.
(() => {
  const LUCES = [ // x, y y ancho en % del dibujo
    [23.5, 69, 24, '#ff8a2a'], [11.3, 22, 9, '#ffb347'], [44.6, 18, 5, '#ffc45e'], [47.3, 16, 5, '#ffc45e'],
    [53.9, 16, 5, '#ffc45e'], [56.5, 18, 5, '#ffc45e'], [52, 38, 9, '#ffb347'], [35.7, 41, 5, '#ffb347'],
    [67.5, 42, 5, '#ffb347'], [94.8, 30.5, 9, '#ffa62b'],
  ];
  const fondo = crear('div', 'fondo-taberna');
  fondo.setAttribute('aria-hidden', 'true');
  const lienzo = crear('div', 'lienzo-taberna');
  const dibujo = new Image();
  dibujo.src = 'img/fondo-taberna.jpg';
  dibujo.alt = '';
  lienzo.append(dibujo, ...LUCES.map(([x, y, tam, color]) => {
    const luz = crear('i', 'luz llama');
    Object.entries({ left: `${x}%`, top: `${y}%`, width: `${tam}%`, '--tono': color, '--espera': `${-(Math.random() * 2).toFixed(2)}s` })
      .forEach(([k, v]) => luz.style.setProperty(k, v));
    return luz;
  }));
  fondo.append(lienzo);
  document.getElementById('pantalla-heroes').prepend(fondo);
})();

// Brillos de las entradas en el selector de mazmorra: ojos, antorchas, runas y partículas. Solo es presentación.
// Las posiciones van en % del dibujo (x desde la izquierda, y desde arriba) y el tamaño en % de su ancho.
(() => {
  const ENTRADAS = {
    'entrar-minotauro': {
      color: '#ff5a2a', motas: 'brasas', cuantas: 26,
      focos: [
        [38, 24, 5, '#ff2a1a', 'ojo'], [43.2, 24, 5, '#ff2a1a', 'ojo'],
        [27.3, 55, 13, '#ff8a2a', 'llama'], [50, 59, 13, '#ff8a2a', 'llama'],
        [72, 18, 38, '#ff4a1f', 'cielo'],
      ],
    },
    'entrar-atlantida': {
      color: '#2fe6d8', motas: 'burbujas', cuantas: 22,
      focos: [
        [49.8, 21, 17, '#8ffff2', 'runa'], [30.4, 55, 10, '#2fe6d8', 'runa'], [69.7, 55, 10, '#2fe6d8', 'runa'],
        [40.8, 62, 7, '#2fe6d8', 'runa'], [59.4, 62, 7, '#2fe6d8', 'runa'], [50, 66, 20, '#12a79c', 'cielo'],
      ],
    },
    'entrar-jardin': {
      color: '#3ee08f', motas: 'esporas', cuantas: 20,
      focos: [
        [58.3, 13.2, 6, '#5dff9e', 'ojo'], [61.8, 13, 6, '#5dff9e', 'ojo'],
        [60, 15, 26, '#139a5a', 'cielo'], [60, 56, 20, '#0f7a48', 'cielo'],
      ],
    },
  };
  const azar = (min, max) => min + Math.random() * (max - min);
  const poner = (el, datos) => Object.entries(datos).forEach(([k, v]) => el.style.setProperty(k, v));

  Object.entries(ENTRADAS).forEach(([id, datos]) => {
    const boton = document.getElementById(id);
    const arte = boton.querySelector('.arte');
    boton.style.setProperty('--brillo', datos.color);
    // El lienzo tiene la proporción del dibujo, así los brillos no se corren cuando la tarjeta lo recorta.
    const lienzo = crear('span', 'lienzo-entrada');
    lienzo.append(arte.querySelector('img'));
    datos.focos.forEach(([x, y, tam, color, tipo]) => {
      const foco = crear('i', `luz ${tipo}`);
      poner(foco, { left: `${x}%`, top: `${y}%`, width: `${tam}%`, '--tono': color, '--espera': `${-azar(0, 4).toFixed(2)}s` });
      lienzo.append(foco);
    });
    const motas = crear('span', `particulas ${datos.motas}`);
    for (let i = 0; i < datos.cuantas; i++) {
      const mota = crear('i');
      poner(mota, {
        left: `${azar(2, 98).toFixed(1)}%`, '--tam': `${azar(2, 6).toFixed(1)}px`, '--lado': `${azar(-40, 40).toFixed(0)}px`,
        '--dura': `${azar(3, 7).toFixed(2)}s`, '--espera': `${-azar(0, 7).toFixed(2)}s`,
      });
      motas.append(mota);
    }
    arte.prepend(lienzo, motas, crear('span', 'destello-entrada'));
  });
})();
