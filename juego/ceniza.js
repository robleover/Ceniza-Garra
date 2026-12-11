// Cenizas y brasas flotando sobre la portada. Solo es presentación: se detiene con "Animaciones" apagadas,
// con "reducir movimiento" y cuando la pantalla de inicio no se ve.
(() => {
  const pantalla = document.getElementById('pantalla-nombre');
  if (!pantalla) return;
  const lienzo = document.createElement('canvas');
  lienzo.id = 'ceniza';
  pantalla.prepend(lienzo);
  const c = lienzo.getContext('2d');

  // Una brasa se dibuja una vez en un lienzo pequeño y se estampa; así no se paga el brillo en cada cuadro.
  const brillo = document.createElement('canvas');
  brillo.width = brillo.height = 32;
  const b = brillo.getContext('2d');
  const g = b.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255, 240, 200, 1)');
  g.addColorStop(0.25, 'rgba(255, 150, 50, .85)');
  g.addColorStop(1, 'rgba(255, 70, 20, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, 32, 32);

  const azar = (a, z) => a + Math.random() * (z - a);
  let ancho = 0;
  let alto = 0;
  let particulas = [];

  function nueva(inicio) {
    const brasa = Math.random() < 0.28;
    return {
      brasa,
      x: azar(0, ancho),
      y: inicio ? azar(0, alto) : brasa ? alto + 20 : -20,
      r: brasa ? azar(1.6, 3.6) : azar(1.2, 3.4),
      vy: brasa ? -azar(18, 46) : azar(10, 34),
      vx: azar(-8, 8),
      fase: azar(0, 6.28),
      vuelo: azar(0.4, 1.3),
      giro: azar(0, 6.28),
      gv: azar(-1.2, 1.2),
      tono: brasa ? 0 : Math.floor(azar(150, 215)),
    };
  }

  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = pantalla.clientWidth;
    alto = pantalla.clientHeight;
    lienzo.width = ancho * dpr;
    lienzo.height = alto * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cuantas = Math.round(Math.min(110, Math.max(40, ancho * alto / 14000)));
    particulas = Array.from({ length: cuantas }, () => nueva(true));
  }
  new ResizeObserver(medir).observe(pantalla);

  let antes = 0;
  function cuadro(t) {
    requestAnimationFrame(cuadro);
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || (typeof Efectos !== 'undefined' && !Efectos.ajustes.movimiento);
    if (pantalla.hidden || document.hidden || quieto) { c.clearRect(0, 0, ancho, alto); antes = 0; return; }
    const dt = Math.min(0.05, antes ? (t - antes) / 1000 : 0.016);
    antes = t;
    c.clearRect(0, 0, ancho, alto);
    for (let i = 0; i < particulas.length; i++) {
      const p = particulas[i];
      p.fase += dt * p.vuelo;
      p.x += (p.vx + Math.sin(p.fase) * 16) * dt;
      p.y += p.vy * dt;
      p.giro += p.gv * dt;
      if (p.y < -30 || p.y > alto + 30 || p.x < -30 || p.x > ancho + 30) { particulas[i] = nueva(false); continue; }
      if (p.brasa) {
        const parpadeo = 0.55 + 0.45 * Math.sin(p.fase * 3.1);
        // Se apagan al subir: más arriba, menos brillo.
        const vida = Math.max(0, Math.min(1, p.y / alto + 0.15));
        c.globalAlpha = parpadeo * vida;
        const d = p.r * 7;
        c.drawImage(brillo, p.x - d / 2, p.y - d / 2, d, d);
      } else {
        c.globalAlpha = 0.32 + 0.22 * Math.sin(p.fase * 1.7);
        c.fillStyle = `rgb(${p.tono}, ${p.tono - 6}, ${p.tono - 14})`;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.giro);
        c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.fase)));
        c.beginPath();
        c.ellipse(0, 0, p.r * 1.5, p.r, 0, 0, 6.283);
        c.fill();
        c.restore();
      }
    }
    c.globalAlpha = 1;
  }
  requestAnimationFrame(cuadro);
})();
