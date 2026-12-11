// Sonido: música y la mayoría de los efectos se generan con Web Audio; los golpes, la interfaz y las puertas
// usan muestras cortas de Kenney (CC0, carpeta sonidos/). Si una muestra no carga, suena el efecto generado.
// La portada, los selectores de héroes y mazmorra y la entrada a la mazmorra tienen grabaciones propias.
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
    if (!propio) { reloj = setInterval(pulso, 500); cargarMuestras(); }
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

  // ---- Muestras (Kenney, CC0) -----------------------------------------------------------------------
  // "reemplaza": suena la muestra en vez del efecto generado; si no, se suma como capa.
  // "vol" es el nivel de la muestra (ya vienen normalizadas a -6 dB); "extras" son capas con su retraso.
  // Para que nada se tape: máximo de voces a la vez y menos volumen si el mismo sonido se repite enseguida.
  const MUESTRAS = {
    clic: { archivos: ['clic-1', 'clic-2', 'clic-3'], vol: 0.5, reemplaza: true },
    roce: { archivos: ['roce-1', 'roce-2'], vol: 0.22, reemplaza: true },
    elegir: { archivos: ['elegir-1'], vol: 0.55, reemplaza: true },
    atras: { archivos: ['atras-1'], vol: 0.5, reemplaza: true },
    error: { archivos: ['error-1'], vol: 0.5, reemplaza: true },
    libro: { archivos: ['libro-1', 'libro-2'], vol: 0.45, reemplaza: true },
    libroAbrir: { archivos: ['libro-abrir'], vol: 0.5, reemplaza: true },
    libroCerrar: { archivos: ['libro-cerrar'], vol: 0.45, reemplaza: true },
    tajo: { archivos: ['tajo-1', 'tajo-2'], vol: 0.7, reemplaza: true },
    golpe: { archivos: ['golpe-1', 'golpe-2', 'golpe-3'], vol: 0.85, reemplaza: true },
    golpeFuerte: { archivos: ['fuerte-1', 'fuerte-2', 'fuerte-3'], vol: 0.8 }, // además del golpe grave generado
    metal: { archivos: ['metal-1', 'metal-2', 'metal-3'], vol: 0.55, reemplaza: true },
    fallo: { archivos: ['fallo-1', 'fallo-2'], vol: 0.6, reemplaza: true },
    puerta: {
      archivos: ['puerta-1', 'puerta-2'], vol: 0.75, reemplaza: true,
      extras: [{ archivos: ['crujido-1', 'crujido-2'], vol: 0.35, retraso: 0.15 }, { archivos: ['paso-1', 'paso-2'], vol: 0.35, retraso: 1.1 }, { archivos: ['paso-2', 'paso-1'], vol: 0.3, retraso: 1.45 }],
    },
    tesoro: { archivos: ['monedas-1'], vol: 0.6, reemplaza: true, extras: [{ archivos: ['monedas-2'], vol: 0.45, retraso: 0.18 }] },
    muerte: { archivos: ['cuerpo-1', 'cuerpo-2'], vol: 0.7, retraso: 0.3 },
    arcano: { archivos: ['explosion-1', 'explosion-2'], vol: 0.5, retraso: 0.1 },
    escudo: { archivos: ['escudo-1'], vol: 0.35, reemplaza: true },
    // Transformación de Enojano. La grabación viene más fuerte que las demás, por eso va baja.
    aullido: { archivos: ['lobo-aullido'], vol: 0.4, reemplaza: true },
  };
  EFECTOS.arcano = (t, k) => EFECTOS.magia(t, k);
  EFECTOS.escudo = (t, k) => EFECTOS.metal(t, k);
  const MAX_VOCES = 6;
  const buffers = {};
  const ultima = {};
  const reciente = {};
  let voces = 0;

  async function cargarMuestras() {
    const nombres = new Set();
    Object.values(MUESTRAS).forEach((m) => [m.archivos, ...(m.extras || []).map((x) => x.archivos)].forEach((l) => l.forEach((n) => nombres.add(n))));
    Object.values(PROPIOS).forEach((n) => nombres.add(n));
    await Promise.all([...nombres].map(async (n) => {
      try {
        const r = await fetch(`sonidos/${n}.mp3`);
        buffers[n] = await ctx.decodeAudioData(await r.arrayBuffer());
      } catch { /* sin esa muestra: suena el efecto generado */ }
    }));
  }

  function elegirMuestra(lista, clave) {
    const listas = lista.filter((n) => buffers[n]);
    if (!listas.length) return null;
    const otras = listas.length > 1 ? listas.filter((n) => n !== ultima[clave]) : listas;
    const n = otras[Math.floor(Math.random() * otras.length)];
    ultima[clave] = n;
    return buffers[n];
  }

  // Devuelve null si la muestra no está disponible (suena el efecto generado) y true si se atendió.
  function muestra(lista, clave, t, vol) {
    const buf = elegirMuestra(lista, clave);
    if (!buf) return null;
    if (voces >= MAX_VOCES) return true;
    const seguido = t - (reciente[clave] || -9) < 0.06;
    reciente[clave] = t;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buf;
    fuente.playbackRate.value = 0.94 + Math.random() * 0.12;
    const g = ctx.createGain();
    g.gain.value = vol * (seguido ? 0.6 : 1);
    fuente.connect(g).connect(sfx);
    voces += 1;
    fuente.onended = () => { voces -= 1; };
    fuente.start(t);
    return true;
  }

  function conMuestras(nombre, t) {
    const m = MUESTRAS[nombre];
    if (!m) return false;
    const ok = muestra(m.archivos, nombre, t + (m.retraso || 0), m.vol);
    (m.extras || []).forEach((x) => muestra(x.archivos, `${nombre}+${x.retraso}`, t + x.retraso, x.vol));
    return !!(ok && m.reemplaza);
  }

  // ---- Sonidos propios del juego -----------------------------------------------------------------------
  const PROPIOS = { rugido: 'dragon-rugido', fuego: 'fuego-portada', entrada: 'entrada-mazmorra', taberna: 'taberna', timbales: 'timbales', mapa: 'selector-mazmorra' };

  // Fondos grabados: uno continuo por lugar, cada vuelta fundida con la siguiente. En la portada arde un fuego
  // y, de vez en cuando, por encima se oye al dragón o retumban unos timbales.
  const FONDOS = Object.freeze({ portada: 'fuego', taberna: 'taberna', mapa: 'mapa' });
  const SOBRE_FONDO = Object.freeze({ portada: ['rugido', 'timbales'] }); // se turnan
  const PAUSA = Object.freeze({ primera: 6, min: 14, max: 24 }); // segundos hasta el primero y entre uno y otro
  const NIVEL = Object.freeze({ fuego: 0.5, rugido: 0.6, timbales: 0.5, taberna: 2, mapa: 0.3 });
  const FUNDIDO = 1.2; // segundos de cruce entre una vuelta y la siguiente
  const sonando = new Set();
  let siguiente = 0; // cuándo termina la vuelta actual del fondo
  let proximo = null; // cuándo toca el siguiente sonido suelto
  let turno = 0;

  // Devuelve cuánto dura, o 0 si la grabación aún está cargando.
  function grabacion(nombre, t, fundido) {
    const buf = buffers[PROPIOS[nombre]];
    if (!buf) return 0;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(NIVEL[nombre], t + fundido);
    g.gain.setValueAtTime(NIVEL[nombre], t + buf.duration - fundido);
    g.gain.linearRampToValueAtTime(0.0001, t + buf.duration);
    fuente.connect(g).connect(musica);
    const voz = { fuente, g };
    sonando.add(voz);
    fuente.onended = () => sonando.delete(voz);
    fuente.start(t);
    return buf.duration;
  }

  function pulsoFondo() {
    const t = ctx.currentTime + 0.05;
    if (t >= siguiente - FUNDIDO) {
      const dura = grabacion(FONDOS[paisaje], t, FUNDIDO);
      if (dura) siguiente = t + dura;
    }
    const sueltos = SOBRE_FONDO[paisaje];
    if (!sueltos) return;
    if (proximo === null) proximo = t + PAUSA.primera;
    if (t < proximo) return;
    const dura = grabacion(sueltos[turno % sueltos.length], t, 0.05); // los golpes entran sin fundido
    if (!dura) return;
    turno += 1;
    proximo = t + dura + PAUSA.min + Math.random() * (PAUSA.max - PAUSA.min);
  }

  // Al cambiar de lugar, lo que esté sonando se apaga en medio segundo.
  function callarFondo() {
    if (!ctx) return;
    const t = ctx.currentTime;
    sonando.forEach(({ fuente, g }) => {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.5);
      fuente.stop(t + 0.55);
    });
    sonando.clear();
    siguiente = 0;
    proximo = null;
    turno = 0;
  }

  // Al elegir mazmorra. Va entero, sin variar el tono, y la música baja mientras suena.
  function entrada() {
    const buf = ctx && buffers[PROPIOS.entrada];
    if (!buf) { tocar('puerta'); return; }
    const t = ctx.currentTime + 0.01;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    fuente.connect(g).connect(sfx);
    fuente.start(t);
    duck.gain.cancelScheduledValues(t);
    duck.gain.setValueAtTime(0.3, t);
    duck.gain.setValueAtTime(0.3, t + buf.duration - 3);
    duck.gain.linearRampToValueAtTime(1, t + buf.duration);
  }

  // La música baja un momento bajo los impactos grandes.
  const FUERTES = ['golpeFuerte', 'mugido', 'aullido', 'muerte', 'victoria', 'derrota', 'arcano'];

  function tocar(nombre, retraso = 0) {
    if (!ctx || (!EFECTOS[nombre] && !MUESTRAS[nombre])) return;
    const t = ctx.currentTime + retraso + 0.01;
    if (!conMuestras(nombre, t) && EFECTOS[nombre]) EFECTOS[nombre](t, 0.92 + Math.random() * 0.16);
    if (FUERTES.includes(nombre)) {
      duck.gain.cancelScheduledValues(t);
      duck.gain.setValueAtTime(0.35, t);
      duck.gain.linearRampToValueAtTime(1, t + (nombre === 'aullido' ? 4 : 1.2));
    }
  }

  // Música por capas: un zumbido de fondo, notas sueltas y, al pelear, tambores.
  const ESCALA = [146.8, 155.6, 174.6, 196, 220, 233.1, 261.6, 293.7];

  // Cada mazmorra tiene su propio paisaje sonoro: 'laberinto' (por defecto), 'atlantida' o 'jardin'.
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

  // El Jardín Petrificado: modo frigio sobre Re (la segunda menor da el aire de peligro griego), una lira que
  // pulsa notas, un bordón que roza dos notas pegadas y el siseo de las serpientes. Al pelear la lira arpegia y
  // late un timbal sordo; con la jefa el bordón baja y los siseos se juntan.
  const ESCALA_JARDIN = [293.7, 311.1, 349.2, 392, 440, 466.2, 523.3]; // Re frigio
  // Cuatro acordes de fondo (Re menor, Mi bemol, Do, Si bemol) que giran cada 8 pulsos; el arpegio sube o baja con ellos.
  const ACORDES_JARDIN = [
    { bajo: 73.4, quinta: 110, grado: 0 },
    { bajo: 77.8, quinta: 116.5, grado: 1 },
    { bajo: 65.4, quinta: 98, grado: -1 },
    { bajo: 58.3, quinta: 87.3, grado: -2 },
  ];
  // Varios dibujos de arpegio (grados de la escala): cambian cada frase para que no se repita siempre el mismo.
  const ARPEGIOS_JARDIN = [
    [0, 2, 4, 2, 1, 3, 5, 3],
    [0, 4, 2, 5, 4, 2, 1, 2],
    [4, 2, 0, 2, 5, 3, 1, 3],
    [0, 1, 2, 4, 5, 4, 2, 1],
    [2, 4, 6, 4, 3, 1, 3, 0],
  ];
  const notaJardin = (grado, octava = 0) => ESCALA_JARDIN[((grado % 7) + 7) % 7] * 2 ** (Math.floor(grado / 7) + octava);
  function pulsoJardin() {
    const t = ctx.currentTime + 0.05;
    const jefe = ambiente === 'jefe';
    const lucha = ambiente !== 'calma';
    const frase = Math.floor(compas / 8);
    const acorde = ACORDES_JARDIN[frase % ACORDES_JARDIN.length];
    if (compas % 8 === 0) {
      [acorde.bajo, acorde.quinta, jefe ? acorde.bajo * 0.94 : acorde.bajo * 1.06].forEach((f, i) => tono({ t, f, dura: 5.2, pico: i === 2 ? 0.05 : 0.08, tipo: i ? 'triangle' : 'sawtooth', filtro: jefe ? 380 : 460, ataque: 1.6, destino: musica }));
    }
    // La lira: arpegio al pelear, con dibujo distinto cada frase, algún silencio y de vez en cuando una octava arriba; notas sueltas, a veces dobles, en calma.
    const lira = (f, pico) => {
      tono({ t, f, dura: 1.5, pico, tipo: 'triangle', ataque: 0.004, destino: musica });
      tono({ t, f: f * 2, dura: 0.7, pico: pico * 0.35, ataque: 0.003, destino: musica });
    };
    if (lucha) {
      const dibujo = ARPEGIOS_JARDIN[(frase * 3 + (frase >> 2)) % ARPEGIOS_JARDIN.length];
      const salto = Math.random() < 0.18 ? 1 : 0;
      if (Math.random() > 0.14) lira(notaJardin(dibujo[compas % 8] + acorde.grado, salto - (jefe && compas % 8 > 3 ? 1 : 0)), 0.085);
      // Cada cuatro frases, la lira responde con dos notas lentas, como una pregunta y su eco.
      if (frase % 4 === 3 && compas % 8 === 6) {
        tono({ t: t + 0.2, f: notaJardin(acorde.grado + 4, 1), dura: 2.2, pico: 0.06, tipo: 'triangle', ataque: 0.01, destino: musica });
        tono({ t: t + 0.9, f: notaJardin(acorde.grado + 2, 1), dura: 2.6, pico: 0.05, tipo: 'triangle', ataque: 0.01, destino: musica });
      }
    } else if (compas % 2 === 0 && Math.random() < 0.6) {
      const f = notaJardin(Math.floor(Math.random() * 7) + acorde.grado);
      lira(f, 0.09);
      if (Math.random() < 0.3) tono({ t: t + 0.3, f: f * 1.5, dura: 1.2, pico: 0.05, tipo: 'triangle', ataque: 0.004, destino: musica });
    }
    // El siseo de las serpientes: ruido agudo que sube y se apaga.
    if (compas % (jefe ? 4 : 8) === 5 || (!lucha && Math.random() < 0.08)) {
      ruido({ t, dura: 1.6, pico: jefe ? 0.07 : 0.045, tipo: 'bandpass', f: 4200, fin: 7200, q: 3, ataque: 0.7, destino: musica });
    }
    // El latido grave: a veces se salta un pulso o se adelanta, para que no marque siempre igual.
    if (lucha && (compas % 4 === 0 ? Math.random() < 0.9 : (compas % 8 === 7 && Math.random() < 0.4))) tono({ t, f: jefe ? 70 : 58, fin: 34, dura: 0.36, pico: jefe ? 0.34 : 0.22, filtro: 240, destino: musica });
    if (jefe && compas % 2) tono({ t, f: 52, fin: 36, dura: 0.2, pico: 0.14, filtro: 200, destino: musica });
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
    if (FONDOS[paisaje]) { pulsoFondo(); return; }
    if (paisaje === 'lobby') { pulsoLobby(); return; }
    if (paisaje === 'atlantida') { pulsoMarino(); return; }
    if (paisaje === 'jardin') { pulsoJardin(); return; }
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
  function lugar(id) {
    const nuevo = id === 'atlantida' || id === 'jardin' || id === 'lobby' || FONDOS[id] ? id : 'laberinto';
    if (nuevo !== paisaje && FONDOS[paisaje]) callarFondo();
    paisaje = nuevo;
  }

  return { iniciar, ajustar, tocar, entrada, ambientar, lugar, volumen, nombres: Object.keys(EFECTOS) };
})();
