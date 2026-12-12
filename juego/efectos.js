// Animaciones con GSAP. Solo cambian lo que se ve: las reglas viven en mazmorra-motor.js.
const Efectos = (() => {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ajustes = { temblor: !quieto, movimiento: !quieto, destellos: !quieto };
  let trauma = 0;

  const capa = document.createElement('div');
  capa.id = 'fx';
  document.body.append(capa);

  const centro = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  };
  const arte = (el) => el.querySelector('.arte');

  function pieza(clase, x, y, texto) {
    const d = document.createElement('div');
    d.className = clase;
    if (texto) d.textContent = texto;
    capa.append(d);
    gsap.set(d, { x, y, xPercent: -50, yPercent: -50 });
    return d;
  }
  const quitar = (el) => () => el.remove();

  // Temblor de la escena según el "trauma" acumulado, que decae solo.
  gsap.ticker.add((tiempo, delta) => {
    const escena = document.getElementById('escena-mazmorra');
    if (!escena || trauma <= 0) return;
    trauma = Math.max(0, trauma - delta / 650);
    const f = ajustes.temblor ? trauma * trauma : 0;
    gsap.set(escena, { x: 22 * f * Math.sin(tiempo * 51), y: 14 * f * Math.sin(tiempo * 67), rotation: 0.8 * f * Math.sin(tiempo * 43) });
    if (trauma === 0) gsap.set(escena, { clearProps: 'transform' });
  });
  const sacudir = (cuanto) => { trauma = Math.min(1, trauma + cuanto); };

  // Antes de resolver: embestida o proyectil. Devuelve cuántos ms esperar hasta el impacto.
  function preparar(actor, blancos, estilo, color, haciaDerecha, sonido, extra) {
    ultimoGolpe = { tiempo: performance.now(), estilo, sonido, color, extra };
    if (!actor || !ajustes.movimiento) return 0;
    const lado = haciaDerecha ? 1 : -1;
    const cuerpo = arte(actor);
    if (estilo === 'cuerpo') {
      const lejos = blancos[0] ? centro(blancos[0]).x - centro(actor).x - lado * actor.offsetWidth * 0.8 : lado * 90;
      gsap.timeline()
        .to(cuerpo, { x: -lado * 22, scaleX: 0.94, scaleY: 1.04, duration: 0.14, ease: 'power1.in' })
        .to(cuerpo, { x: lejos, scaleX: 1.12, scaleY: 0.95, duration: 0.16, ease: 'power3.in' })
        .to(cuerpo, { x: 0, scaleX: 1, scaleY: 1, duration: 0.3, ease: 'power2.out' }, '+=0.1');
      return 310;
    }
    gsap.timeline()
      .to(cuerpo, { y: -14, scale: 1.07, transformOrigin: '50% 100%', duration: 0.18, ease: 'back.out(2)' })
      .to(cuerpo, { y: 0, scale: 1, duration: 0.25 }, '+=0.15');
    const origen = centro(actor);
    if (estilo === 'apoyo') {
      anillo(origen, color);
      // Un círculo rúnico gira bajo quien recibe el apoyo (o bajo el autor si es para sí mismo).
      (blancos.length ? blancos : [actor]).forEach((b) => {
        const c = centro(b);
        const s = sprite('circulo-runico', { x: c.x, y: c.y + 90 }, { color, ancho: 260, alto: 120, de: 0.4, a: 1.05, dur: 0.9, retardo: 0.1 });
        if (s) gsap.to(s, { rotation: 25, duration: 0.9 });
        if (sonido === 'bendicion') sprite('bendicion', { x: c.x, y: c.y - 20 }, { color, ancho: 150, alto: 360, de: 0.5, a: 1, dur: 0.9, retardo: 0.2 });
      });
      return 220;
    }
    blancos.forEach((b) => {
      const destino = centro(b);
      const angulo = Math.atan2(destino.y - origen.y, destino.x - origen.x);
      if (estilo === 'orbe') {
        // Cometa de energía que viaja hasta el blanco (la cabeza de la imagen mira a la derecha).
        const cometa = sprite('estela-orbe', origen, { color, ancho: 260, alto: 130, giro: angulo * 180 / Math.PI, de: 1, a: 1, dur: 0.5, retardo: 0.14 });
        if (cometa) gsap.to(cometa, { x: destino.x, y: destino.y, duration: 0.24, delay: 0.14, ease: 'power1.in' });
        return;
      }
      if (estilo === 'rayo') {
        // Haz que cruza de un lado al otro, estirado entre el autor y el blanco.
        const largo = Math.hypot(destino.x - origen.x, destino.y - origen.y);
        sprite('rayo', { x: (origen.x + destino.x) / 2, y: (origen.y + destino.y) / 2 }, { color, ancho: largo, alto: 150, giro: angulo * 180 / Math.PI, de: 1, a: 1, dur: 0.4, retardo: 0.14 });
        return;
      }
      const bala = pieza(`proyectil ${estilo}`, origen.x, origen.y);
      bala.style.setProperty('--color', color);
      bala.style.rotate = `${Math.atan2(destino.y - origen.y, destino.x - origen.x)}rad`;
      gsap.to(bala, { x: destino.x, y: destino.y, duration: 0.24, delay: 0.14, ease: 'power1.in', onComplete: quitar(bala) });
    });
    return 380;
  }

  function chispas({ x, y }, color, cuantas) {
    if (!ajustes.movimiento) return;
    for (let i = 0; i < cuantas; i++) {
      const p = pieza('chispa', x, y);
      p.style.background = color;
      const angulo = Math.random() * Math.PI * 2;
      const largo = 40 + Math.random() * 110;
      gsap.to(p, { x: x + Math.cos(angulo) * largo, y: y + Math.sin(angulo) * largo + 40, scale: 0, duration: 0.45 + Math.random() * 0.3, ease: 'power2.out', onComplete: quitar(p) });
    }
  }

  function anillo({ x, y }, color) {
    const a = pieza('anillo', x, y);
    a.style.borderColor = color;
    gsap.fromTo(a, { scale: 0.2, opacity: 1 }, { scale: 2.6, opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: quitar(a) });
  }

  // ---- Imágenes de efectos (img/fx): fondo negro, se funden con la escena y se tiñen del color del autor ----
  const IMAGENES_FX = ['tajo-1', 'tajo-2', 'tajo-3', 'impacto', 'orbe', 'estela-orbe', 'rayo', 'descarga', 'onda', 'explosion',
    'circulo-runico', 'llamas', 'bendicion', 'agua', 'mordida', 'humo-veneno', 'salpicadura', 'telarana'];
  IMAGENES_FX.forEach((n) => { new Image().src = `img/fx/${n}.png`; });
  const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];

  // Una imagen que aparece, crece y se desvanece. Devuelve el nodo por si hay que animarlo aparte.
  function sprite(nombre, { x, y }, { color, ancho = 220, alto = ancho, giro = 0, de = 0.4, a = 1.15, dur = 0.5, retardo = 0, espejo = false } = {}) {
    if (!ajustes.movimiento) return null;
    const s = pieza('fx-sprite', x, y);
    const url = `img/fx/${nombre}.png`;
    // Capa de color (la imagen sirve de máscara) y encima la imagen original, que aporta el núcleo claro.
    if (color) { const t = document.createElement('div'); t.className = 'tinte'; t.style.background = color; t.style.maskImage = t.style.webkitMaskImage = `url(${url})`; s.append(t); }
    const img = new Image();
    img.src = url;
    if (color) img.style.opacity = '0.38';
    s.append(img);
    Object.assign(s.style, { width: `${ancho}px`, height: `${alto}px` });
    gsap.set(s, { rotation: giro, scaleX: espejo ? -de : de, scaleY: de, opacity: 0 });
    gsap.timeline({ delay: retardo, onComplete: quitar(s) })
      .to(s, { opacity: 1, scaleX: espejo ? -a : a, scaleY: a, duration: dur * 0.35, ease: 'power3.out' })
      .to(s, { opacity: 0, scaleX: espejo ? -a * 1.12 : a * 1.12, scaleY: a * 1.12, duration: dur * 0.65, ease: 'power1.in' });
    return s;
  }

  // Qué imagen deja cada tipo de golpe en el blanco.
  let ultimoGolpe = { tiempo: 0 };
  function marcaDelGolpe(blanco, grande) {
    const g = performance.now() - ultimoGolpe.tiempo < 1800 ? ultimoGolpe : null;
    const c = centro(blanco);
    const color = g && g.color;
    if (!g) { if (grande) sprite('impacto', c, { color, ancho: 260, dur: 0.5 }); return; }
    const { estilo, sonido } = g;
    const giro = azar(-30, 30);
    if (estilo === 'cuerpo') {
      if (sonido === 'tajo') sprite(alAzar(['tajo-1', 'tajo-1', 'tajo-2']), c, { color, ancho: 270, giro: giro - 10, espejo: Math.random() < 0.5, dur: 0.45 });
      else if (sonido === 'mordida') sprite('mordida', c, { ancho: 230, giro: giro / 2, dur: 0.55 });
      else if (sonido === 'fallo') sprite('tajo-3', c, { color, ancho: 230, giro, dur: 0.45 });
      else sprite('impacto', c, { color, ancho: grande ? 300 : 230, giro, dur: 0.5 });
    } else if (estilo === 'orbe') {
      if (sonido === 'fuego') sprite('llamas', { x: c.x, y: c.y - 30 }, { color: '#ff7a2a', ancho: 240, de: 0.4, a: 1.1, dur: 0.8 });
      if (sonido === 'maldicion') sprite('humo-veneno', c, { ancho: 260, de: 0.5, a: 1.15, dur: 0.9 });
      sprite('explosion', c, { color, ancho: grande ? 300 : 220, dur: 0.55 });
    } else if (estilo === 'rayo') {
      sprite('descarga', c, { color, ancho: 230, alto: 300, giro: azar(-12, 12), dur: 0.45 });
    }
    if (grande && estilo !== 'orbe') sprite('onda', c, { color, ancho: 240, de: 0.3, a: 1.3, dur: 0.6 });
    if (g.extra === 'agua') sprite('agua', { x: c.x, y: c.y + 30 }, { color: '#7fd8ff', ancho: 260, de: 0.4, a: 1.1, dur: 0.7 });
    else if (g.extra === 'veneno') sprite('humo-veneno', c, { ancho: 260, de: 0.5, a: 1.15, dur: 0.9 });
    else if (g.extra === 'sangre') sprite('salpicadura', c, { ancho: 230, giro: azar(-40, 40), de: 0.5, a: 1.05, dur: 0.7 });
    else if (g.extra === 'telarana') sprite('telarana', c, { ancho: 270, de: 0.6, a: 1, dur: 1.3 });
  }

  function numero({ x, y }, texto, clase, grande) {
    const n = pieza(`numero ${clase}`, x, y - 30, texto);
    gsap.timeline({ onComplete: quitar(n) })
      .fromTo(n, { scale: 0.3 }, { scale: grande ? 1.5 : 1, duration: 0.25, ease: 'back.out(3)' })
      .to(n, { y: y - 110, duration: 1, ease: 'power1.out' }, '+=0.2')
      .to(n, { opacity: 0, duration: 0.35 }, '-=0.35');
  }

  function destello(color) {
    if (!ajustes.movimiento) return;
    const d = pieza('destello', 0, 0);
    gsap.set(d, { xPercent: 0, yPercent: 0 });
    d.style.background = color;
    gsap.fromTo(d, { opacity: 0.35 }, { opacity: 0, duration: 0.4, onComplete: quitar(d) });
  }

  function herir(el, dano, grande) {
    marcaDelGolpe(el, grande);
    numero(centro(el), String(dano), 'dano', grande);
    chispas(centro(el), grande ? '#ffb23d' : '#ff5a4d', grande ? 26 : 10);
    sacudir(grande ? 0.8 : 0.42);
    if (grande) destello('#fff0d0');
    if (!ajustes.movimiento) return;
    const cuerpo = arte(el);
    const rojo = 'brightness(1.8) sepia(1) saturate(7) hue-rotate(-40deg)';
    // La pausa inicial "congela" el golpe antes del retroceso.
    gsap.timeline()
      .set(cuerpo, { filter: rojo, scaleX: 1.12, scaleY: 0.9, transformOrigin: '50% 100%' })
      .to(cuerpo, { x: grande ? 22 : 12, duration: 0.05, yoyo: true, repeat: 5 }, grande ? '+=0.12' : '+=0.05')
      .to(cuerpo, { x: 0, scaleX: 1, scaleY: 1, filter: 'brightness(1) sepia(0) saturate(1) hue-rotate(0deg)', duration: 0.3, ease: 'back.out(2)' })
      .set(cuerpo, { clearProps: 'filter,transform' });
  }

  // Un héroe cambió de puesto por una habilidad: se desliza desde su lugar anterior y una etiqueta dice por qué.
  function movido(el, { desde, a, texto }, izquierdaAntes) {
    if (!el) return;
    const etiqueta = document.createElement('div');
    etiqueta.className = `etiqueta-movido ${a < desde ? 'al-frente' : 'al-fondo'}`;
    etiqueta.textContent = `${a < desde ? '➜' : '⬅'} ${texto.split(':')[0]}`; // la causa completa queda en el cartel y el registro
    el.append(etiqueta);
    setTimeout(() => etiqueta.remove(), 3200);
    if (!ajustes.movimiento || izquierdaAntes === undefined) return;
    const dx = izquierdaAntes - el.getBoundingClientRect().left;
    if (dx) gsap.from(el, { x: dx, duration: 0.55, ease: 'power3.out', clearProps: 'transform' });
  }

  function sanar(el, cantidad) {
    numero(centro(el), `+${cantidad}`, 'cura');
    sprite('onda', centro(el), { color: '#5dff9a', ancho: 230, de: 0.3, a: 1.2, dur: 0.7 });
    sprite('bendicion', { x: centro(el).x, y: centro(el).y - 20 }, { color: '#5dff9a', ancho: 140, alto: 340, de: 0.5, a: 1, dur: 0.9 });
    anillo(centro(el), '#5dff9a');
    chispas(centro(el), '#7dffb0', 14);
  }

  // Foto de una figura para animar su caída cuando la pantalla ya la quitó.
  function foto(el) {
    const img = el.querySelector('.arte img');
    return img ? { src: img.src, caja: img.getBoundingClientRect() } : null;
  }

  function caer(datos) {
    if (!datos) return;
    const f = new Image();
    f.src = datos.src;
    f.className = 'fantasma';
    const { left, top, width, height } = datos.caja;
    Object.assign(f.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    capa.append(f);
    gsap.timeline({ onComplete: quitar(f) })
      .to(f, { filter: 'grayscale(1) brightness(2)', duration: 0.1 })
      .to(f, { rotation: ajustes.movimiento ? 14 : 0, y: ajustes.movimiento ? 60 : 0, opacity: 0, filter: 'grayscale(1) brightness(0)', duration: 0.9, ease: 'power2.in' }, '+=0.15');
    chispas({ x: left + width / 2, y: top + height * 0.6 }, '#b9b0a4', 24); // ceniza
  }

  // Cartel grande para momentos clave.
  function titulo(texto) {
    const t = pieza('titulazo', window.innerWidth / 2, window.innerHeight * 0.42, texto);
    gsap.timeline({ onComplete: quitar(t) })
      .fromTo(t, { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'power3.in' })
      .call(sacudir, [0.9])
      .to(t, { opacity: 0, scale: 1.08, duration: 0.5 }, '+=1.1');
  }

  function aparecer(elementos) {
    if (ajustes.movimiento && elementos.length) gsap.from(elementos, { y: 50, opacity: 0, duration: 0.4, stagger: 0.09, ease: 'back.out(1.6)', clearProps: 'all' });
  }

  // La puerta elegida se acerca y la pantalla se oscurece.
  function cruzar(puerta, alTerminar) {
    if (!ajustes.movimiento) { alTerminar(); return; }
    const negro = pieza('destello', 0, 0);
    gsap.set(negro, { xPercent: 0, yPercent: 0, opacity: 0 });
    negro.style.background = '#000';
    gsap.to(puerta, { scale: 1.35, y: -20, duration: 0.55, ease: 'power2.in' });
    gsap.to(negro, { opacity: 1, duration: 0.5, delay: 0.1 });
    setTimeout(() => {
      alTerminar();
      gsap.to(negro, { opacity: 0, duration: 0.45, onComplete: quitar(negro) });
    }, 620);
  }

  // ---- Supremos y especiales de jefe ---------------------------------------------------
  // Solo es presentación: las reglas ya se resolvieron en el motor. Todo respeta "reducir movimiento".
  const FX = Object.freeze({
    introMs: 1600,        // pausa con la pantalla oscurecida y el nombre en grande
    introQuietoMs: 800,   // con "reducir movimiento": solo el cartel, sin temblor ni destellos
    oscuro: 0.62,         // opacidad de la pantalla oscurecida
    sacudidaIntro: 1,     // trauma al caer el nombre
    sacudidaImpacto: 0.9, // trauma del golpe final de un supremo
    destello: 0.5,        // opacidad del destello (uno por intro y uno por efecto, a más de 1 s entre ellos)
    cortes: 3,            // tajos de Mil cortes por enemigo
    almas: 4,             // almas de Legión de almas por enemigo
    lluvia: 5,            // disparos de Cacería total por enemigo
    runas: 5,             // runas de Cataclismo arcano por enemigo
    llamas: 26,           // chispas de Inferno
    estelas: 4,           // imágenes residuales de Furia sin freno
  });

  function flash(color, opacidad = FX.destello) {
    if (!ajustes.destellos) return;
    const d = pieza('destello', 0, 0);
    gsap.set(d, { xPercent: 0, yPercent: 0 });
    d.style.background = color;
    gsap.fromTo(d, { opacity: opacidad }, { opacity: 0, duration: 0.35, onComplete: quitar(d) });
  }

  // Cartel de un supremo o de un especial de jefe. Devuelve cuántos ms esperar antes de resolver.
  function intro(nombre, color) {
    const t = pieza('titulo-supremo', window.innerWidth / 2, window.innerHeight * 0.42, nombre);
    t.style.setProperty('--color', color);
    if (!ajustes.movimiento) {
      gsap.timeline({ onComplete: quitar(t) }).fromTo(t, { opacity: 0 }, { opacity: 1, duration: 0.2 }).to(t, { opacity: 0, duration: 0.3 }, '+=0.3');
      return FX.introQuietoMs;
    }
    const negro = pieza('destello', 0, 0);
    gsap.set(negro, { xPercent: 0, yPercent: 0, opacity: 0 });
    negro.style.background = '#000';
    gsap.timeline({ onComplete: () => { t.remove(); negro.remove(); } })
      .to(negro, { opacity: FX.oscuro, duration: 0.25 })
      .fromTo(t, { scale: 3.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'power3.in' }, 0.15)
      .call(() => { sacudir(FX.sacudidaIntro); flash(color); })
      .to(t, { scale: 1.07, duration: 0.8, ease: 'none' })
      .to([t, negro], { opacity: 0, duration: 0.3 });
    return FX.introMs;
  }

  const azar = (a, b) => a + Math.random() * (b - a);
  const barra = (x, y, ancho, alto, fondo, angulo = 0) => {
    const b = pieza('fx-barra', x, y);
    Object.assign(b.style, { width: `${ancho}px`, height: `${alto}px`, background: fondo });
    gsap.set(b, { rotation: angulo });
    return b;
  };

  const EFECTOS_SUPREMOS = {
    'Baluarte sagrado': ({ actor, aliados, color }) => {
      const ola = pieza('fx-onda', centro(actor).x, centro(actor).y);
      ola.style.setProperty('--color', color);
      gsap.fromTo(ola, { scale: 0.3, opacity: 0.9 }, { scale: 16, opacity: 0, duration: 1.2, ease: 'power2.out', onComplete: quitar(ola) });
      sprite('onda', centro(actor), { color, ancho: 420, de: 0.2, a: 1.5, dur: 1 });
      aliados.map(centro).forEach((c, i) => gsap.delayedCall(0.15 + i * 0.12, () => { anillo(c, color); chispas(c, color, 12); sprite('onda', c, { color, ancho: 200, de: 0.3, a: 1.2, dur: 0.6 }); }));
    },
    // Transformación del hombre lobo: el cuerpo se sacude, brilla en ámbar y estalla en chispas.
    'Luna de sangre': ({ actor, color }) => {
      if (!actor) return;
      const c = centro(actor);
      const cuerpo = arte(actor);
      gsap.timeline({ onComplete: () => gsap.set(cuerpo, { clearProps: 'filter,transform' }) })
        .to(cuerpo, { filter: 'brightness(2) sepia(1) saturate(6)', duration: 0.2 })
        .to(cuerpo, { scale: 1.15, transformOrigin: '50% 100%', duration: 0.12, yoyo: true, repeat: 5 })
        .to(cuerpo, { filter: 'brightness(1) sepia(0) saturate(1)', duration: 0.3 });
      for (let i = 0; i < 3; i++) gsap.delayedCall(i * 0.2, () => anillo(c, color));
      chispas(c, color, 30);
      sprite('tajo-2', c, { color, ancho: 330, giro: -10, dur: 0.8, retardo: 0.3 });
      sprite('explosion', c, { color, ancho: 380, dur: 0.8, retardo: 0.5 });
      sacudir(FX.sacudidaImpacto);
      flash(color, 0.35);
    },
    'Mil cortes': ({ enemigos, color }) => {
      enemigos.forEach((en, i) => {
        const c = centro(en);
        for (let k = 0; k < FX.cortes; k++) {
          sprite(k % 2 ? 'tajo-1' : 'tajo-3', { x: c.x + azar(-25, 25), y: c.y + azar(-30, 30) }, { color, ancho: 250, giro: azar(-40, 40), espejo: k % 2 === 1, dur: 0.4, retardo: i * 0.05 + k * 0.09 });
          const tajo = barra(c.x + azar(-30, 30), c.y + azar(-40, 40), 280, 5, `linear-gradient(90deg, transparent, #fff, ${color}, transparent)`, (k % 2 ? 1 : -1) * azar(20, 55));
          gsap.timeline({ delay: i * 0.05 + k * 0.09, onComplete: quitar(tajo) })
            .fromTo(tajo, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.08, ease: 'power2.out' })
            .call(() => chispas(c, color, 5))
            .to(tajo, { opacity: 0, duration: 0.25 });
        }
      });
    },
    'Legión de almas': ({ enemigos, color }) => {
      enemigos.forEach((en, i) => {
        const c = centro(en);
        for (let k = 0; k < FX.almas; k++) {
          const alma = pieza('fx-alma', c.x + azar(-220, 220), window.innerHeight + 30);
          alma.style.setProperty('--color', color);
          const medio = { x: c.x + azar(-90, 90), y: (window.innerHeight + c.y) / 2 };
          gsap.timeline({ delay: i * 0.08 + k * 0.1, onComplete: quitar(alma) })
            .to(alma, { x: medio.x, y: medio.y, duration: 0.45, ease: 'sine.out' })
            .to(alma, { x: c.x, y: c.y, scale: 1.5, duration: 0.35, ease: 'power2.in' })
            .call(() => { chispas(c, color, 6); if (k === 0) sprite('explosion', c, { color, ancho: 200, dur: 0.5 }); })
            .to(alma, { opacity: 0, duration: 0.15 });
        }
      });
    },
    'Milagro': ({ aliados, color }) => {
      aliados.forEach((a, i) => {
        const c = centro(a);
        const haz = pieza('fx-haz', c.x, 0);
        haz.style.setProperty('--color', color);
        gsap.set(haz, { yPercent: 0, height: c.y + 60 });
        gsap.timeline({ delay: i * 0.15, onComplete: quitar(haz) })
          .fromTo(haz, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.25, ease: 'power2.out' })
          .call(() => { anillo(c, color); chispas(c, color, 14); sprite('onda', c, { color, ancho: 220, de: 0.3, a: 1.2, dur: 0.7 }); })
          .to(haz, { opacity: 0, duration: 0.6 }, '+=0.25');
      });
    },
    'Cacería total': ({ enemigos, color }) => {
      enemigos.forEach((en, i) => {
        const c = centro(en);
        for (let k = 0; k < FX.lluvia; k++) {
          const tiro = barra(c.x + azar(-170, -60), -50, 70, 4, `linear-gradient(90deg, transparent, ${color}, #fff)`, 62);
          const meta = { x: c.x + azar(-40, 40), y: c.y + azar(-30, 30) };
          gsap.timeline({ delay: i * 0.06 + k * 0.07, onComplete: quitar(tiro) })
            .to(tiro, { x: meta.x, y: meta.y, duration: 0.22, ease: 'power1.in' })
            .call(() => chispas(meta, color, 3))
            .to(tiro, { opacity: 0, duration: 0.05 });
        }
        sprite('impacto', c, { color, ancho: 200, dur: 0.4, retardo: 0.45 + i * 0.06 });
        const mira = pieza('fx-mira', c.x, c.y, '✛');
        mira.style.color = color;
        gsap.timeline({ delay: 0.3 + i * 0.06, onComplete: quitar(mira) })
          .fromTo(mira, { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: 'power3.in' })
          .to(mira, { opacity: 0, duration: 0.4 }, '+=0.5');
      });
    },
    // Maestro y discípula: una onda violeta nace de Rodrigo y cae una lluvia de runas sobre cada enemigo.
    'Cataclismo arcano': ({ actor, enemigos, color }) => {
      if (actor) {
        const o = pieza('fx-onda', centro(actor).x, centro(actor).y);
        o.style.setProperty('--color', color);
        gsap.fromTo(o, { scale: 0.3, opacity: 0.9 }, { scale: 14, opacity: 0, duration: 1, ease: 'power2.out', onComplete: quitar(o) });
        sprite('onda', centro(actor), { color, ancho: 420, de: 0.2, a: 1.5, dur: 1 });
        sprite('circulo-runico', { x: centro(actor).x, y: centro(actor).y + 100 }, { color, ancho: 340, alto: 150, de: 0.4, a: 1.1, dur: 1.2 });
      }
      enemigos.forEach((en, i) => {
        const c = centro(en);
        for (let k = 0; k < FX.runas; k++) {
          const runa = pieza('fx-alma', c.x + azar(-120, 120), -40);
          runa.style.setProperty('--color', color);
          gsap.timeline({ delay: 0.25 + i * 0.07 + k * 0.08, onComplete: quitar(runa) })
            .to(runa, { x: c.x, y: c.y, scale: 1.4, duration: 0.3, ease: 'power2.in' })
            .call(() => chispas(c, color, 6))
            .to(runa, { opacity: 0, duration: 0.12 });
        }
        const e = pieza('fx-onda', c.x, c.y);
        e.style.setProperty('--color', color);
        gsap.fromTo(e, { scale: 0.2, opacity: 1 }, { scale: 3.2, opacity: 0, duration: 0.6, delay: 0.55 + i * 0.07, ease: 'power2.out', onComplete: quitar(e) });
        sprite('explosion', c, { color, ancho: 300, dur: 0.7, retardo: 0.55 + i * 0.07 });
      });
      gsap.delayedCall(0.55, () => { sacudir(FX.sacudidaImpacto); flash(color, 0.4); });
    },
    // El alambique revienta: nube turquesa sobre los enemigos y vapor que sube por cada aliado.
    'Gran destilado': ({ actor, aliados, enemigos, color }) => {
      if (actor) sprite('explosion', centro(actor), { color, ancho: 320, dur: 0.7 });
      enemigos.forEach((en, i) => {
        const c = centro(en);
        sprite('humo-veneno', c, { color, ancho: 300, de: 0.4, a: 1.3, dur: 1.1, retardo: 0.2 + i * 0.1 });
        gsap.delayedCall(0.35 + i * 0.1, () => { chispas(c, color, 14); anillo(c, color); });
      });
      aliados.forEach((a, i) => {
        const c = centro(a);
        sprite('bendicion', { x: c.x, y: c.y - 20 }, { color, ancho: 140, alto: 340, de: 0.5, a: 1, dur: 0.9, retardo: 0.7 + i * 0.1 });
      });
      gsap.delayedCall(0.4, () => { sacudir(FX.sacudidaImpacto); flash(color, 0.35); });
    },
    // La pradera despierta: nube de polen desde Mar y una boca de planta que se cierra sobre cada enemigo.
    'Jardín devorador': ({ actor, enemigos, color }) => {
      if (actor) {
        sprite('onda', centro(actor), { color, ancho: 420, de: 0.2, a: 1.5, dur: 1 });
        chispas(centro(actor), color, 24);
      }
      enemigos.forEach((en, i) => {
        const c = centro(en);
        const retardo = 0.25 + i * 0.12;
        sprite('humo-veneno', c, { color, ancho: 290, de: 0.4, a: 1.25, dur: 1.1, retardo });
        sprite('mordida', c, { color: '#8fd45a', ancho: 300, de: 1.4, a: 0.9, dur: 0.7, retardo: retardo + 0.25 });
        gsap.delayedCall(retardo + 0.35, () => { chispas(c, color, 12); chispas(c, '#8fd45a', 10); anillo(c, color); });
      });
      gsap.delayedCall(0.6, () => { sacudir(FX.sacudidaImpacto); flash(color, 0.35); });
    },
    'Inferno': ({ enemigos, color }) => {
      enemigos.forEach((en) => {
        const c = centro(en);
        const bola = pieza('fx-llama', c.x, c.y);
        gsap.fromTo(bola, { scale: 0.3, opacity: 1 }, { scale: 3.4, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: quitar(bola) });
        sprite('explosion', c, { color: '#ff7a2a', ancho: 380, dur: 0.8 });
        sprite('llamas', { x: c.x, y: c.y - 40 }, { color: '#ff7a2a', ancho: 320, de: 0.4, a: 1.15, dur: 1, retardo: 0.15 });
        chispas(c, '#ffb23d', FX.llamas);
        chispas(c, color, FX.llamas);
      });
      sacudir(FX.sacudidaImpacto);
      flash('#ffb347');
    },
    'Furia sin freno': ({ actor, enemigos, color }) => {
      const origen = centro(actor);
      const f = foto(actor);
      enemigos.forEach((en) => {
        const c = centro(en);
        sprite('tajo-3', c, { color, ancho: 260, giro: azar(-20, 20), dur: 0.5, retardo: 0.14 });
        const dx = c.x - origen.x;
        const dy = c.y - origen.y;
        const estela = barra(origen.x, origen.y, Math.hypot(dx, dy), 22, `linear-gradient(90deg, transparent, ${color})`, Math.atan2(dy, dx) * 180 / Math.PI);
        gsap.set(estela, { xPercent: 0, transformOrigin: '0% 50%' });
        gsap.timeline({ onComplete: quitar(estela) })
          .fromTo(estela, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.14, ease: 'power3.out' })
          .call(() => chispas(c, color, 12))
          .to(estela, { opacity: 0, duration: 0.35 });
        if (f) {
          for (let k = 1; k <= FX.estelas; k++) {
            const img = new Image();
            img.src = f.src;
            img.className = 'fantasma';
            Object.assign(img.style, { left: `${f.caja.left}px`, top: `${f.caja.top}px`, width: `${f.caja.width}px`, height: `${f.caja.height}px`, filter: 'sepia(1) saturate(8) hue-rotate(-30deg)', opacity: 0 });
            capa.append(img);
            gsap.timeline({ delay: k * 0.03, onComplete: quitar(img) })
              .to(img, { opacity: 0.45, x: dx * (k / (FX.estelas + 1)), y: dy * (k / (FX.estelas + 1)) * 0.6, duration: 0.1 })
              .to(img, { opacity: 0, duration: 0.3 });
          }
        }
      });
      sacudir(FX.sacudidaImpacto * 0.8);
    },
  };

  // Efecto propio de cada supremo; si no hay uno, no pasa nada (el golpe normal ya se ve).
  function efectoSupremo(nombre, datos) {
    if (!ajustes.movimiento) return;
    const hacer = EFECTOS_SUPREMOS[nombre];
    if (hacer) hacer(datos);
  }

  // La Mirada de la Gorgona: su cara asoma detrás de los enemigos. Vive dentro de la escena (no sobre ella),
  // así que la pantalla la conserva al repintar: la pide con caraGorgona().
  let cara = null;
  const caraGorgona = () => cara;
  // Lo que el jugador debe ver cada vez que el primero se juega la Mirada: el dado, y si salta, qué pasó y por qué.
  // datos: { nombre, dado, activa, huye }
  function avisoMirada({ nombre, dado, activa, huye }) {
    const el = document.createElement('div');
    el.className = `aviso-mirada ${activa ? 'activa' : 'segura'}`;
    el.setAttribute('role', 'status');
    const linea = (clase, texto) => { const p = document.createElement('p'); p.className = clase; p.textContent = texto; el.append(p); };
    if (!activa) {
      linea('dado', `🎲 Mirada de la Gorgona: ${dado}`);
      linea('motivo', `${nombre} se salva (salta con 5, 10, 15 o 20)`);
    } else {
      linea('titulo', '👁 ¡LA MIRADA DE LA GORGONA!');
      linea('dado', `🎲 Dado de 20: ${dado} (salta con 5, 10, 15 o 20)`);
      linea('motivo', huye ? `${nombre} huye al último puesto y sigue jugando` : `${nombre} no puede huir: queda PETRIFICADO y es arrojado al fondo por 3 turnos`);
    }
    document.getElementById('escena-mazmorra').append(el);
    const dura = activa ? 3.4 : 1.8;
    if (!ajustes.movimiento) { setTimeout(() => el.remove(), dura * 1000); return; }
    gsap.timeline({ onComplete: () => el.remove() })
      .fromTo(el, { opacity: 0, scale: activa ? 1.5 : 0.9, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'back.out(1.5)' })
      .to(el, { opacity: 0, y: -10, duration: 0.4 }, `+=${dura}`);
  }

  function mirada(grande = false) {
    if (!ajustes.movimiento) return;
    cara?.remove();
    const nueva = document.createElement('div');
    nueva.className = grande ? 'cara-gorgona grande' : 'cara-gorgona';
    nueva.setAttribute('aria-hidden', 'true');
    nueva.append(dibujo('img/jardin/mirada-gorgona.png', '👁', ''));
    cara = nueva;
    document.getElementById('escena-mazmorra').prepend(nueva);
    gsap.timeline({ onComplete: () => { nueva.remove(); if (cara === nueva) cara = null; } })
      .fromTo(nueva, { opacity: 0, scale: 0.6, yPercent: 25 }, { opacity: 1, scale: 1, yPercent: 0, duration: 0.45, ease: 'back.out(1.6)' })
      .to(nueva, { scale: 1.08, duration: grande ? 1.6 : 2.2, ease: 'sine.inOut' })
      .to(nueva, { opacity: 0, scale: 1.15, duration: 0.5, ease: 'power1.in' });
    flash('#3ee08f', 0.3);
  }

  // Especiales de jefe: Furia (el Minotauro), Maremoto (el Rey Tritón) y Gran Mirada (la Gorgona).
  function especialJefe(tipo, jefe, heroes) {
    if (!jefe || !ajustes.movimiento) return;
    const c = centro(jefe);
    if (tipo === 'granMirada') {
      mirada(true);
      heroes.slice(0, 2).map(centro).forEach((p, i) => gsap.delayedCall(0.35 + i * 0.12, () => { anillo(p, '#3ee08f'); chispas(p, '#b9c7bd', 16); }));
      sacudir(FX.sacudidaImpacto);
    } else if (tipo === 'furia') {
      const cuerpo = arte(jefe);
      gsap.timeline({ onComplete: () => gsap.set(cuerpo, { clearProps: 'filter,transform' }) })
        .to(cuerpo, { filter: 'brightness(1.5) sepia(1) saturate(7) hue-rotate(-40deg)', duration: 0.25 })
        .to(cuerpo, { scale: 1.12, transformOrigin: '50% 100%', duration: 0.2, yoyo: true, repeat: 3 })
        .to(cuerpo, { filter: 'brightness(1) sepia(0) saturate(1) hue-rotate(0deg)', duration: 0.4 });
      for (let i = 0; i < 3; i++) gsap.delayedCall(i * 0.22, () => anillo(c, '#ff3b2f'));
      chispas(c, '#ff3b2f', 34);
      sacudir(FX.sacudidaImpacto);
      flash('#ff3b2f', 0.4);
    } else {
      const marea = pieza('fx-marea', 0, 0);
      gsap.set(marea, { xPercent: 0, yPercent: 0, y: window.innerHeight * 0.6, opacity: 1 });
      gsap.timeline({ onComplete: quitar(marea) })
        .to(marea, { y: 0, duration: 0.55, ease: 'power2.out' })
        .to(marea, { x: 30, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, '<')
        .to(marea, { y: window.innerHeight * 0.6, opacity: 0, duration: 0.7, ease: 'power1.in' }, '+=0.2');
      heroes.map(centro).forEach((p, i) => gsap.delayedCall(0.4 + i * 0.08, () => chispas(p, '#7fd8ff', 12)));
      sacudir(FX.sacudidaImpacto);
      flash('#7fd8ff', 0.4);
    }
  }

  return { ajustes, FX, preparar, intro, efectoSupremo, especialJefe, mirada, avisoMirada, caraGorgona, herir, sanar, anillo, centro, sacudir, foto, caer, titulo, aparecer, cruzar, movido };
})();
