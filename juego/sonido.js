// Sonido generado con Web Audio: no hay archivos que cargar ni licencias que revisar.
// Rutas: efectos -> bus sfx; música -> bus musica (con "ducking"); todo pasa por un limitador.
const Sonido = (() => {
  let ctx = null;
  let sfx;
  let musica;
  let duck;
  let ruidoBuf;
  let reloj = null;
  let ambiente = null; // 'calma' | 'combate' | 'jefe' | 'lobby' | null
  let compas = 0;
  const volumen = { sfx: 0.8, musica: 0.5 };

  function iniciar(propio) {
    if (ctx) { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); return; }
    const Clase = window.AudioContext || window.webkitAudioContext;
    if (!propio && !Clase) return;
    ctx = propio || new Clase();
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -8;
    limite.ratio.value = 12;
    const salida = ctx.createGain();
    salida.gain.value = 0.9;
    limite.connect(salida).connect(ctx.destination);
    sfx = ctx.createGain();
    musica = ctx.createGain();
    duck = ctx.createGain();
    sfx.connect(limite);
    musica.connect(duck).connect(limite);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const datos = ruidoBuf.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
    ajustar();
    if (!propio) reloj = setInterval(pulso, 500);
  }

  // El cuadrado reparte mejor el recorrido del control de volumen.
  function ajustar(nuevo) {
    Object.assign(volumen, nuevo);
    if (!ctx) return;
    sfx.gain.value = volumen.sfx ** 2;
    musica.gain.value = volumen.musica ** 2;
  }

  function envolvente(t, pico, ataque, dura, destino) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    g.connect(destino);
    return g;
  }

  function tono({ t, f, fin, dura, pico = 0.3, tipo = 'sine', ataque = 0.005, destino = sfx, filtro }) {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + dura);
    let salida = envolvente(t, pico, ataque, dura, destino);
    if (filtro) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = filtro;
      lp.connect(salida);
      salida = lp;
    }
    o.connect(salida);
    o.start(t);
    o.stop(t + dura + 0.05);
    return o;
  }

  function ruido({ t, dura, pico = 0.3, tipo = 'lowpass', f = 1000, fin, q = 1, ataque = 0.005, destino = sfx }) {
    const s = ctx.createBufferSource();
    s.buffer = ruidoBuf;
    const filtro = ctx.createBiquadFilter();
    filtro.type = tipo;
    filtro.Q.value = q;
    filtro.frequency.setValueAtTime(f, t);
    if (fin) filtro.frequency.exponentialRampToValueAtTime(fin, t + dura);
    s.connect(filtro).connect(envolvente(t, pico, ataque, dura, destino));
    s.start(t, Math.random());
    s.stop(t + dura + 0.05);
  }

  // Cada efecto recibe el momento y un factor de tono para que no suene siempre igual.
  const EFECTOS = {
    clic: (t, k) => tono({ t, f: 520 * k, fin: 260, dura: 0.07, pico: 0.2, tipo: 'triangle' }),
    roce: (t, k) => ruido({ t, dura: 0.05, pico: 0.08, tipo: 'highpass', f: 3000 * k }),
    tajo: (t, k) => ruido({ t, dura: 0.2, pico: 0.5, tipo: 'bandpass', f: 900 * k, fin: 5200, q: 2, ataque: 0.04 }),
    golpe: (t, k) => {
      tono({ t, f: 150 * k, fin: 45, dura: 0.18, pico: 0.7 });
      ruido({ t, dura: 0.09, pico: 0.5, f: 1800 * k, fin: 300 });
    },
    golpeFuerte: (t, k) => {
      tono({ t, f: 110 * k, fin: 28, dura: 0.5, pico: 0.9 });
      ruido({ t, dura: 0.3, pico: 0.7, f: 2400 * k, fin: 120 });
      tono({ t, f: 320 * k, fin: 80, dura: 0.12, pico: 0.25, tipo: 'square', filtro: 1200 });
    },
    laser: (t, k) => {
      tono({ t, f: 1500 * k, fin: 220, dura: 0.22, pico: 0.28, tipo: 'sawtooth', filtro: 3500 });
      tono({ t, f: 1520 * k, fin: 230, dura: 0.22, pico: 0.15, tipo: 'square', filtro: 2500 });
    },
    disparo: (t, k) => {
      ruido({ t, dura: 0.25, pico: 0.8, f: 4000 * k, fin: 200 });
      tono({ t, f: 200 * k, fin: 40, dura: 0.2, pico: 0.5 });
    },
    magia: (t, k) => [220, 277, 331].forEach((f, i) => {
      tono({ t: t + i * 0.05, f: f * k, fin: f * 2.2 * k, dura: 0.45, pico: 0.18, ataque: 0.1 });
      tono({ t: t + i * 0.05, f: f * k * 1.015, fin: f * 2.25 * k, dura: 0.45, pico: 0.12, ataque: 0.1, tipo: 'triangle' });
    }),
    fuego: (t, k) => ruido({ t, dura: 0.55, pico: 0.55, f: 300 * k, fin: 2200, q: 3, ataque: 0.12 }),
    metal: (t, k) => [740, 1180, 1640, 2310].forEach((f, i) => tono({ t, f: f * k, dura: 0.5 - i * 0.08, pico: 0.14, tipo: 'triangle' })),
    cura: (t, k) => [523, 659, 784, 1047].forEach((f, i) => tono({ t: t + i * 0.08, f: f * k, dura: 0.45, pico: 0.2, ataque: 0.02 })),
    fallo: (t, k) => ruido({ t, dura: 0.22, pico: 0.4, tipo: 'bandpass', f: 2000 * k, fin: 500, q: 1, ataque: 0.08 }),
    mordida: (t, k) => [0, 0.07].forEach((d) => ruido({ t: t + d, dura: 0.07, pico: 1, tipo: 'bandpass', f: 2600 * k, q: 4 })),
    muerte: (t, k) => {
      tono({ t, f: 260 * k, fin: 40, dura: 0.7, pico: 0.35, tipo: 'sawtooth', filtro: 900 });
      ruido({ t: t + 0.1, dura: 0.5, pico: 0.3, f: 700, fin: 80 });
    },
    puerta: (t, k) => {
      ruido({ t, dura: 0.9, pico: 0.55, f: 220 * k, fin: 90, q: 6, ataque: 0.15 });
      tono({ t: t + 0.05, f: 90 * k, fin: 130, dura: 0.7, pico: 0.12, tipo: 'sawtooth', filtro: 500, ataque: 0.2 });
      tono({ t: t + 0.75, f: 80, fin: 35, dura: 0.3, pico: 0.5 });
    },
    tesoro: (t, k) => Array.from({ length: 9 }, (_, i) => tono({ t: t + i * 0.055, f: (1400 + Math.random() * 1500) * k, dura: 0.16, pico: 0.14, tipo: 'triangle' })),
    bendicion: (t, k) => [392, 523, 659, 988].forEach((f, i) => tono({ t: t + i * 0.12, f: f * k, dura: 1, pico: 0.16, ataque: 0.15 })),
    maldicion: (t, k) => [220, 233, 311].forEach((f) => tono({ t, f: f * k, fin: f * 0.55, dura: 1.1, pico: 0.14, tipo: 'sawtooth', filtro: 800, ataque: 0.1 })),
    fuente: (t, k) => {
      ruido({ t, dura: 1.1, pico: 0.16, tipo: 'bandpass', f: 1600 * k, q: 1, ataque: 0.2 });
      for (let i = 0; i < 12; i++) tono({ t: t + Math.random() * 0.9, f: 500 + Math.random() * 600, fin: 1400, dura: 0.07, pico: 0.1 });
    },
    mugido: (t, k) => {
      [1, 1.007, 0.5].forEach((m) => {
        const o = tono({ t, f: 105 * k * m, dura: 1.5, pico: 0.3, tipo: 'sawtooth', filtro: 650, ataque: 0.12 });
        o.frequency.linearRampToValueAtTime(150 * k * m, t + 0.35);
        o.frequency.exponentialRampToValueAtTime(70 * k * m, t + 1.5);
      });
      ruido({ t, dura: 1.3, pico: 0.22, f: 500, fin: 150, q: 4, ataque: 0.2 });
    },
    // Aullido de lobo: sube con vibrato, se sostiene y cae despacio; con un soplo de aire y una voz grave debajo.
    aullido: (t, k) => {
      [[1, 0.22], [1.012, 0.16], [0.5, 0.1]].forEach(([m, pico]) => {
        const o = tono({ t, f: 240 * k * m, dura: 2.6, pico, tipo: 'sawtooth', filtro: 1200, ataque: 0.3 });
        o.frequency.setValueAtTime(240 * k * m, t);
        o.frequency.exponentialRampToValueAtTime(560 * k * m, t + 0.8);
        o.frequency.setValueAtTime(560 * k * m, t + 1.3);
        o.frequency.exponentialRampToValueAtTime(300 * k * m, t + 2.6);
        const lfo = ctx.createOscillator();
        const prof = ctx.createGain();
        lfo.frequency.value = 5.5;
        prof.gain.value = 9 * k * m;
        lfo.connect(prof).connect(o.frequency);
        lfo.start(t + 0.8);
        lfo.stop(t + 2.7);
      });
      ruido({ t, dura: 2.2, pico: 0.07, f: 1500, fin: 700, q: 2, ataque: 0.4 });
    },
    victoria: (t) => [[392, 0], [523, 0.18], [659, 0.36], [784, 0.54], [1047, 0.8]].forEach(([f, d]) => {
      tono({ t: t + d, f, dura: 0.8, pico: 0.2, tipo: 'triangle' });
      tono({ t: t + d, f: f / 2, dura: 0.8, pico: 0.14 });
    }),
    derrota: (t) => [[294, 0], [262, 0.4], [233, 0.8], [175, 1.25]].forEach(([f, d]) => {
      tono({ t: t + d, f, dura: 1.1, pico: 0.2, tipo: 'sawtooth', filtro: 700, ataque: 0.08 });
    }),
  };

  // La música baja un momento bajo los impactos grandes.
  const FUERTES = ['golpeFuerte', 'mugido', 'aullido', 'muerte', 'victoria', 'derrota'];

  function tocar(nombre, retraso = 0) {
    if (!ctx || !EFECTOS[nombre]) return;
    const t = ctx.currentTime + retraso + 0.01;
    EFECTOS[nombre](t, 0.92 + Math.random() * 0.16);
    if (FUERTES.includes(nombre)) {
      duck.gain.cancelScheduledValues(t);
      duck.gain.setValueAtTime(0.35, t);
      duck.gain.linearRampToValueAtTime(1, t + 1.2);
    }
  }

  // Música por capas: un zumbido de fondo, notas sueltas y, al pelear, tambores.
  const ESCALA = [146.8, 155.6, 174.6, 196, 220, 233.1, 261.6, 293.7];

  // Cada mazmorra tiene su propio paisaje sonoro: 'laberinto' (por defecto) o 'atlantida'.
  let paisaje = 'laberinto';

  // Atlántida: marea grave, campanas de cristal con eco, burbujas y un latido sordo, como bajo el agua.
  const ESCALA_MAR = [164.8, 196, 220, 246.9, 293.7, 329.6]; // mi menor pentatónica
  function pulsoMarino() {
    const t = ctx.currentTime + 0.05;
    const jefe = ambiente === 'jefe';
    if (compas % 8 === 0) {
      [55, 82.4, jefe ? 77.8 : 110].forEach((f) => tono({ t, f, dura: 5.4, pico: 0.1, ataque: 2, filtro: 420, destino: musica }));
    }
    if (compas % 4 === 2 && Math.random() < 0.75) {
      const f = ESCALA_MAR[Math.floor(Math.random() * ESCALA_MAR.length)] * 2;
      [0, 0.55, 1.1].forEach((d, i) => tono({ t: t + d, f, dura: 3, pico: 0.09 / (i + 1), ataque: 0.03, destino: musica }));
    }
    if (Math.random() < 0.25) {
      const f = 500 + Math.random() * 700;
      tono({ t: t + Math.random() * 0.4, f, fin: f * 1.6, dura: 0.14, pico: 0.04, destino: musica });
    }
    if (ambiente !== 'calma') {
      tono({ t, f: compas % 4 === 0 ? 70 : 55, fin: 32, dura: 0.4, pico: compas % 2 ? 0.16 : 0.3, filtro: 220, destino: musica });
      if (jefe && compas % 8 === 4) tono({ t, f: 880, dura: 2.4, pico: 0.06, ataque: 0.01, destino: musica }); // sonar
    }
    compas += 1;
  }

  // Lobby: una melodía cálida y tranquila de taberna antes de bajar a la mazmorra (La, Fa, Do, Sol; 4 s cada acorde).
  const ACORDES_LOBBY = [
    { bajo: 110, notas: [220, 261.6, 329.6, 440] },
    { bajo: 87.3, notas: [174.6, 220, 261.6, 349.2] },
    { bajo: 130.8, notas: [196, 261.6, 329.6, 392] },
    { bajo: 98, notas: [196, 246.9, 293.7, 392] },
  ];
  const ARPEGIO_LOBBY = [0, 1, 2, 1, 3, 2, 1, 2];
  function pulsoLobby() {
    const t = ctx.currentTime + 0.05;
    const acorde = ACORDES_LOBBY[Math.floor(compas / 8) % ACORDES_LOBBY.length];
    if (compas % 8 === 0) {
      tono({ t, f: acorde.bajo, dura: 4.2, pico: 0.12, ataque: 0.6, filtro: 500, destino: musica });
      tono({ t, f: acorde.bajo * 2, dura: 4.2, pico: 0.05, ataque: 0.9, destino: musica });
    }
    const f = acorde.notas[ARPEGIO_LOBBY[compas % 8]];
    tono({ t, f, dura: 1.4, pico: 0.1, tipo: 'triangle', ataque: 0.01, destino: musica });
    if (compas % 8 === 4 && Math.random() < 0.6) tono({ t: t + 0.25, f: f * 2, dura: 2, pico: 0.04, ataque: 0.01, destino: musica });
    if (compas % 4 === 0) tono({ t, f: 90, fin: 55, dura: 0.3, pico: 0.1, destino: musica });
    compas += 1;
  }

  function pulso() {
    if (!ctx || !ambiente || ctx.state !== 'running' || !volumen.musica) return;
    if (paisaje === 'lobby') { pulsoLobby(); return; }
    if (paisaje === 'atlantida') { pulsoMarino(); return; }
    const t = ctx.currentTime + 0.05;
    const jefe = ambiente === 'jefe';
    if (compas % 8 === 0) {
      [73.4, 73.9, 110].forEach((f) => tono({ t, f: jefe ? f * 0.89 : f, dura: 4.6, pico: 0.09, tipo: 'sawtooth', filtro: jefe ? 520 : 330, ataque: 1.4, destino: musica }));
    }
    if (compas % 4 === 2 && Math.random() < 0.7) {
      tono({ t, f: ESCALA[Math.floor(Math.random() * ESCALA.length)] * 2, dura: 2.2, pico: 0.09, tipo: 'triangle', ataque: 0.05, destino: musica });
    }
    if (ambiente !== 'calma') {
      const golpes = jefe ? [0, 0.17, 0.33] : [0];
      golpes.forEach((d, i) => {
        if (i && compas % 2) return;
        tono({ t: t + d, f: compas % 4 === 0 ? 85 : 65, fin: 38, dura: 0.28, pico: compas % 2 ? 0.2 : 0.38, destino: musica });
      });
      if (compas % 2) ruido({ t: t + 0.25, dura: 0.08, pico: 0.08, tipo: 'highpass', f: 5000, destino: musica });
    }
    compas += 1;
  }

  function ambientar(modo) { ambiente = modo; }
  function lugar(id) { paisaje = id === 'atlantida' || id === 'lobby' ? id : 'laberinto'; }

  return { iniciar, ajustar, tocar, ambientar, lugar, volumen, nombres: Object.keys(EFECTOS) };
})();
