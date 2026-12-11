// Las piezas conseguidas "viven": cada una tiene un gesto, partículas de su elemento y un color propio.
// Solo es presentación. Los movimientos están en coleccion.css y se apagan con el ajuste "Animaciones".
const Vida = (() => {
  // Motas y duración base según la rareza.
  const AJUSTES = {
    motas: { comun: 3, 'poco-comun': 4, raro: 5, epico: 6, legendario: 8, mitico: 10 },
    conBrillo: ['epico', 'legendario', 'mitico'],   // reflejo que recorre la pieza
    conRayos: ['legendario', 'mitico'],             // halo giratorio detrás
    variacion: 0.3,                                 // para que no se muevan todas a la vez
  };

  const COLORES = {
    verde: '#7dffa0', violeta: '#b779ff', ambar: '#ffb547', rojo: '#ff5a4d', turquesa: '#5fe8e0', celeste: '#a5dcff',
    magenta: '#ff6bd6', naranja: '#ff8a3d', amarillo: '#ffe85a', dorado: '#ffd36b', azul: '#6fb4ff', acero: '#c9d3e0',
  };

  // id: [gesto, partículas, color]
  const PIEZAS = {
    'trofeo-esqueleto': ['mira', 'animas', 'verde'],
    'trofeo-arana': ['respira', 'gotas', 'violeta'],
    'trofeo-goblin': ['salta', 'destellos', 'dorado'],
    'trofeo-arpia': ['planea', 'destellos', 'turquesa'],
    'trofeo-golem': ['late', 'brasas', 'ambar'],
    'trofeo-sectario': ['mira', 'brasas', 'ambar'],
    'trofeo-jefe-goblin': ['salta', 'destellos', 'rojo'],
    'trofeo-chaman-goblin': ['pendulo', 'animas', 'verde'],
    'trofeo-madre-arana': ['retuerce', 'animas', 'violeta'],
    'trofeo-sepulturero': ['parpadea', 'animas', 'amarillo'],
    'trofeo-carcelero': ['pendulo', 'destellos', 'acero'],
    'trofeo-verdugo': ['tiembla', 'gotas', 'rojo'],
    'trofeo-tamborilero': ['late', 'brasas', 'naranja'],
    'trofeo-buzo': ['flota', 'burbujas', 'ambar'],
    'trofeo-morena': ['muerde', 'burbujas', 'verde'],
    'trofeo-sacerdotisa': ['ondula', 'animas', 'violeta'],
    'trofeo-minotauro': ['bufa', 'humo', 'rojo'],
    'trofeo-triton': ['planea', 'burbujas', 'turquesa'],
    'trofeo-sirena': ['ondula', 'burbujas', 'celeste'],
    'trofeo-naga': ['respira', 'destellos', 'verde'],
    'trofeo-medusa': ['ondula', 'burbujas', 'magenta'],
    'trofeo-pulpo': ['retuerce', 'burbujas', 'naranja'],
    'trofeo-tiburon': ['muerde', 'chispas', 'rojo'],
    'trofeo-anguila': ['tiembla', 'chispas', 'amarillo'],
    'trofeo-cangrejo': ['muerde', 'burbujas', 'rojo'],
    'trofeo-rastreador': ['mira', 'chispas', 'rojo'],
    'trofeo-pez-linterna': ['parpadea', 'burbujas', 'turquesa'],
    'trofeo-rey-triton': ['flota', 'burbujas', 'dorado'],

    'rel-moneda-barquero': ['gira', 'destellos', 'acero'],
    'rel-antorcha-consumida': ['parpadea', 'brasas', 'naranja'],
    'rel-tablilla-rota': ['flota', 'humo', 'acero'],
    'rel-dado-hueso': ['salta', 'destellos', 'acero'],
    'rel-llave-oxidada': ['pendulo', 'destellos', 'acero'],
    'rel-concha-susurro': ['respira', 'burbujas', 'celeste'],
    'rel-anfora-sellada': ['tiembla', 'burbujas', 'acero'],
    'rel-racion-vieja': ['respira', 'humo', 'acero'],
    'rel-hilo-ariadna': ['rueda', 'animas', 'verde'],
    'rel-brujula-loca': ['mira', 'destellos', 'verde'],
    'rel-audifono-antiguo': ['late', 'animas', 'verde'],
    'rel-reloj-arena': ['flota', 'gotas', 'verde'],
    'rel-perla-negra': ['respira', 'burbujas', 'verde'],
    'rel-diario-perdido': ['tiembla', 'animas', 'verde'],
    'rel-espejo-roto': ['mira', 'destellos', 'azul'],
    'rel-ala-icaro': ['aletea', 'gotas', 'azul'],
    'rel-astrolabio': ['gira', 'chispas', 'azul'],
    'rel-caja-musica': ['pendulo', 'burbujas', 'azul'],
    'rel-dado-dioses': ['gira', 'animas', 'turquesa'],
    'rel-hacha-labris': ['planea', 'destellos', 'violeta'],
    'rel-mascara-agamenon': ['mira', 'animas', 'violeta'],
    'rel-corazon-maquina': ['late', 'chispas', 'violeta'],
    'rel-lampara-promesa': ['parpadea', 'brasas', 'violeta'],
    'rel-caja-pandora': ['tiembla', 'humo', 'dorado'],
    'rel-vellocino': ['pendulo', 'destellos', 'dorado'],
    'rel-cetro-atlante': ['flota', 'burbujas', 'dorado'],
    'rel-garra-ceniza': ['muerde', 'brasas', 'rojo'],
    'rel-huevo-dragon': ['eclosiona', 'brasas', 'rojo'],

    'haz-fundador': ['flota', 'brasas', 'rojo'],
    'haz-bestiario': ['respira', 'animas', 'violeta'],
    'haz-comunidad': ['ondea', 'destellos', 'dorado'],
    'haz-solitario': ['planea', 'destellos', 'violeta'],
    'haz-un-punto': ['tiembla', 'destellos', 'azul'],
    'haz-sin-bajas': ['late', 'destellos', 'azul'],
    'haz-locura': ['tiembla', 'gotas', 'azul'],
    'haz-maldito': ['mira', 'animas', 'violeta'],
    'haz-lobo': ['bufa', 'animas', 'violeta'],
    'haz-trampa': ['muerde', 'chispas', 'verde'],
    'haz-milagro': ['parpadea', 'brasas', 'violeta'],
    'haz-sin-supremo': ['bufa', 'destellos', 'violeta'],
    'haz-terco': ['salta', 'chispas', 'naranja'],
    'haz-luna': ['pendulo', 'animas', 'dorado'],
    'haz-trece': ['tiembla', 'humo', 'azul'],
    'haz-duelista': ['salta', 'destellos', 'verde'],
    'haz-remontada': ['pendulo', 'destellos', 'violeta'],
  };

  // Solo se mueve lo que está a la vista.
  let mirador = null;
  function reiniciar(contenedor) {
    mirador?.disconnect();
    mirador = new IntersectionObserver((vistas) => vistas.forEach((v) => v.target.classList.toggle('despierta', v.isIntersecting)), { root: contenedor });
  }

  const alAzar = (min, max) => min + Math.random() * (max - min);

  // Envuelve la imagen de una pieza conseguida y devuelve el escaparate animado.
  function animar(tarjeta, pieza, img) {
    const [gesto, tipo, color] = PIEZAS[pieza.id] || ['flota', 'destellos', 'acero'];
    const escaparate = crear('div', `viva gesto-${gesto} motas-${tipo}`);
    escaparate.style.setProperty('--tono', COLORES[color]);
    escaparate.style.setProperty('--ritmo', alAzar(1 - AJUSTES.variacion, 1 + AJUSTES.variacion).toFixed(2));
    escaparate.style.setProperty('--fase', `${-alAzar(0, 6).toFixed(2)}s`);

    if (AJUSTES.conRayos.includes(pieza.rareza)) escaparate.append(crear('span', 'rayos'));
    escaparate.append(crear('span', 'aura'));

    const cuerpo = crear('div', 'cuerpo');
    cuerpo.append(img);
    if (AJUSTES.conBrillo.includes(pieza.rareza)) {
      const brillo = crear('span', 'brillo');
      brillo.style.setProperty('--forma', `url("${img.getAttribute('src')}")`);
      cuerpo.append(brillo);
    }
    escaparate.append(cuerpo);

    for (let i = 0; i < AJUSTES.motas[pieza.rareza]; i++) {
      const mota = crear('i', 'mota');
      mota.style.setProperty('--x', `${alAzar(10, 90).toFixed(0)}%`);
      mota.style.setProperty('--y', `${alAzar(10, 85).toFixed(0)}%`);
      mota.style.setProperty('--lado', `${alAzar(-18, 18).toFixed(0)}px`);
      mota.style.setProperty('--dura', `${alAzar(1.8, 3.8).toFixed(2)}s`);
      mota.style.setProperty('--espera', `${-alAzar(0, 4).toFixed(2)}s`);
      escaparate.append(mota);
    }
    mirador?.observe(tarjeta);
    return escaparate;
  }

  return { animar, reiniciar, PIEZAS };
})();
