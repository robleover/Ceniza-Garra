// Animaciones con GSAP. Solo cambian lo que se ve: las reglas viven en mazmorra-motor.js.
const Efectos = (() => {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ajustes = { temblor: !quieto, movimiento: !quieto };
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
  function preparar(actor, blancos, estilo, color, haciaDerecha) {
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
      return 220;
    }
    blancos.forEach((b) => {
      const destino = centro(b);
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

  return { ajustes, preparar, herir, sanar, anillo, centro, sacudir, foto, caer, titulo, aparecer, cruzar, movido };
})();
