// Pantallas del laberinto. Usa crear() y mostrar() de inicio.js.
let partida = null;
let ataqueElegido = null;

const ARTE = 'img/minotauro';

// Fondos de combate: se usan al azar los que existan (el pasillo de las puertas también sirve).
const fondosCombate = [];
['fondo-combate', 'fondo-puertas', 'fondo-combate2', 'fondo-combate3', 'fondo-combate4', 'fondo-combate5'].forEach((nombre) => {
  const img = new Image();
  img.onload = () => fondosCombate.push(nombre);
  img.src = `${ARTE}/${nombre}.jpg`;
});
let fondoActual = 'fondo-combate';
let combateVisto = null;

// Uno distinto por combate, sin repetir el anterior.
function fondoDeCombate(enemigos) {
  if (combateVisto !== enemigos) {
    combateVisto = enemigos;
    const otros = fondosCombate.filter((f) => f !== fondoActual);
    if (otros.length) fondoActual = otros[Math.floor(Math.random() * otros.length)];
  }
  return fondoActual;
}

// Muestra el dibujo si existe; si no, un icono provisional.
function dibujo(src, icono, texto) {
  const caja = crear('div', 'arte');
  const img = new Image();
  img.alt = texto;
  img.onerror = () => caja.replaceChildren(crear('span', 'icono', icono));
  img.src = src;
  caja.append(img);
  return caja;
}

function iniciarMazmorra(heroes) {
  partida = Mazmorra.crearPartida(heroes);
  ataqueElegido = null;
  mostrar('pantalla-mazmorra');
  pintar();
}

function barraVida(u) {
  const barra = crear('div', 'vida');
  const relleno = crear('div');
  relleno.style.width = `${(u.vida / u.max) * 100}%`;
  barra.append(relleno);
  return barra;
}

function luchador(u, enemigo) {
  const actor = partida.turno ? Mazmorra.unidad(partida, partida.turno) : null;
  const marcable = ataqueElegido !== null && actor
    && Mazmorra.objetivos(partida, actor.ataques[ataqueElegido]).includes(u.id);

  const el = crear('button', 'luchador');
  if (u.id === partida.turno) el.classList.add('en-turno');
  if (marcable) el.classList.add('objetivo');
  if (u.vida <= 0) el.classList.add('caido');
  if (u.jefe) el.classList.add('jefe');
  el.disabled = !marcable && !enemigo;
  el.onclick = () => { if (marcable) atacar(u.id); };

  const arte = enemigo
    ? dibujo(`${ARTE}/${u.tipo}.png`, u.icono, u.nombre)
    : dibujo(`img/heroes/${u.id}.png`, u.nombre[0], u.nombre);

  const estados = [];
  if (u.veneno) estados.push('sangrando');
  if (u.aturdido) estados.push('aturdido');
  if (u.marca) estados.push('marcado');
  if (u.ciego) estados.push('cegado');
  if (u.escudo) estados.push('escudo');
  if (u.protege) estados.push('protegido');
  if (u.trampa) estados.push('red lista');
  if (u.mejoras && u.mejoras.length) estados.push('potenciado');

  const placa = crear('div', 'placa');
  placa.append(crear('strong', '', u.nombre), barraVida(u),
    crear('small', '', u.vida > 0 ? `${u.vida}/${u.max} · puesto ${Mazmorra.puesto(partida, u)}` : 'caído'),
    crear('small', 'estados', estados.join(' · ')));
  if (enemigo) {
    const info = u.ataques.map((a) => `${a.nombre}: desde ${a.desde.join(',')} · golpea puestos ${a.alcanza.join(',')} · ${a.dmg.join('–')}`);
    el.title = info.join('\n');
    placa.append(crear('small', 'amenaza', `golpea puesto ${[...new Set(u.ataques.flatMap((a) => a.alcanza))].sort().join(' ')}`));
  }
  el.append(arte, placa);
  return el;
}

// Cuatro puntos: los llenos son los puestos incluidos.
const puntos = (lista) => [1, 2, 3, 4].map((n) => (lista.includes(n) ? '●' : '○')).join('');

function textoAlcance(a) {
  // "Desde" se lee 4-3-2-1, igual que tu grupo en pantalla; "Alcanza", 1-2-3-4, como los enemigos.
  const desde = `Desde ${[...puntos(a.desde)].reverse().join('')}`;
  return a.alcanza ? `${desde} · Alcanza ${puntos(a.alcanza)}` : desde;
}

function lineaDeTiempo() {
  const { ahora, despues } = Mazmorra.linea(partida);
  const ficha = (u, actual) => {
    const enemigo = !u.base;
    const el = crear('div', `turno ${enemigo ? 'rival' : 'propio'}${actual ? ' actual' : ''}`);
    el.title = `${u.nombre} (puesto ${Mazmorra.puesto(partida, u)})`;
    el.append(
      enemigo ? dibujo(`${ARTE}/${u.tipo}.png`, u.icono, u.nombre) : dibujo(`img/heroes/${u.id}.png`, u.nombre[0], u.nombre),
      crear('small', '', `${u.aturdido ? '💫 ' : ''}${u.nombre.replace(/^El /, '').split(' ')[0]}`),
    );
    return el;
  };
  $('linea').replaceChildren(
    crear('span', 'rotulo', 'Turnos'),
    ...ahora.map((u, i) => ficha(u, i === 0)),
    crear('span', 'rotulo', '│ Ronda siguiente'),
    ...despues.map((u) => ficha(u, false)),
  );
}

function puestoVacio(numero, caido) {
  const el = crear('div', caido ? 'vacio con-caido' : 'vacio');
  el.title = caido ? `Puesto ${numero}: ${caido.nombre} cayó` : `Puesto ${numero} libre`;
  el.append(crear('div', 'orbe', caido ? '✝' : String(numero)),
    crear('small', '', caido ? `${caido.nombre} caído` : 'libre'));
  return el;
}

function atacar(objetivoId) {
  Mazmorra.usar(partida, ataqueElegido, objetivoId);
  ataqueElegido = null;
  pintar();
}

function panelCombate() {
  const actor = Mazmorra.unidad(partida, partida.turno);
  const titulo = crear('h3', '', ataqueElegido === null
    ? `Turno de ${actor.nombre}`
    : `Elige el objetivo de ${actor.ataques[ataqueElegido].nombre}`);
  const lista = crear('div', 'botones');
  actor.ataques.forEach((a, i) => {
    const motivo = Mazmorra.bloqueo(partida, a);
    const boton = crear('button', 'ataque');
    if (ataqueElegido === i) boton.classList.add('elegido');
    boton.disabled = Boolean(motivo);
    boton.append(crear('strong', '', a.nombre), crear('em', '', motivo || a.dato),
      crear('span', 'alcance', textoAlcance(a)), crear('small', '', a.texto));
    boton.onclick = () => {
      if (Mazmorra.sinObjetivo(a)) { ataqueElegido = i; atacar(); return; }
      ataqueElegido = ataqueElegido === i ? null : i;
      pintar();
    };
    lista.append(boton);
  });

  const puesto = Mazmorra.puesto(partida, actor);
  const enPie = partida.heroes.filter((h) => h.vida > 0).length;
  const accion = (texto, posible, hacer) => {
    const b = crear('button', 'accion', texto);
    b.disabled = !posible;
    b.onclick = () => { ataqueElegido = null; hacer(); pintar(); };
    return b;
  };
  const cabecera = crear('div', 'cabecera');
  cabecera.append(titulo,
    accion('◀ Retroceder', puesto < enPie, () => Mazmorra.mover(partida, actor.id, 1)),
    accion('Avanzar ▶', puesto > 1, () => Mazmorra.mover(partida, actor.id, -1)),
    accion('Esperar', true, () => Mazmorra.pasar(partida)));
  return [cabecera, lista];
}

function boton(texto, alPulsar) {
  const b = crear('button', 'principal', texto);
  b.onclick = alPulsar;
  return b;
}

function escenaPuertas() {
  return partida.puertas.map((p, i) => {
    const el = crear('button', 'puerta');
    el.append(dibujo(`${ARTE}/${p.arte}.png`, '🚪', p.nombre), crear('strong', '', p.nombre), crear('small', '', p.susurro));
    el.onclick = () => { Mazmorra.entrar(partida, i); pintar(); };
    return el;
  });
}

function pintar() {
  const e = partida;
  const jefe = e.enemigos.some((x) => x.jefe) && ['combate', 'victoria', 'derrota'].includes(e.fase);

  $('progreso').replaceChildren(...Array.from({ length: Mazmorra.EVENTOS + 1 }, (_, i) => {
    const punto = crear('span', 'punto', i === Mazmorra.EVENTOS ? '🐂' : String(i + 1));
    if (i < e.evento) punto.classList.add('hecho');
    if (i === e.evento) punto.classList.add('actual');
    return punto;
  }));

  const escena = $('escena-mazmorra');
  const panel = $('panel-mazmorra');
  let fondo = 'fondo-puertas';
  escena.className = e.fase;

  if (e.fase === 'puertas') {
    escena.replaceChildren(...escenaPuertas());
    panel.replaceChildren(crear('h3', '', `El laberinto se divide en ${e.puertas.length}. ¿Por dónde van?`), resumenGrupo());
  } else if (e.fase === 'hallazgo') {
    const h = e.hallazgo;
    const iconos = { tesoro: '💰', bendicion: '✨', maldicion: '☠', fuente: '⛲', triunfo: '⚔' };
    fondo = h.tipo === 'triunfo' ? fondoDeCombate(e.enemigos) : 'fondo-sala';
    const carta = crear('div', `hallazgo ${h.tipo}`);
    if (h.tipo !== 'triunfo') carta.append(dibujo(`${ARTE}/${h.tipo}.png`, iconos[h.tipo], h.titulo));
    carta.append(crear('h2', '', h.titulo), crear('p', '', h.texto));
    escena.replaceChildren(carta);
    panel.replaceChildren(boton('Seguir adelante', () => { Mazmorra.continuar(e); pintar(); }), resumenGrupo());
  } else {
    fondo = jefe ? 'fondo-minotauro' : fondoDeCombate(e.enemigos);
    // Cada bando muestra sus 4 puestos; los libres llevan un orbe.
    const bando = (lista, enemigo) => {
      const enPie = lista.filter((u) => u.vida > 0);
      const caidos = lista.filter((u) => u.vida <= 0);
      const grande = enPie.some((u) => u.jefe); // el jefe llena todos los puestos
      const puestos = enPie.map((u) => luchador(u, enemigo));
      for (let n = enPie.length + 1; !grande && n <= 4; n++) {
        puestos.push(puestoVacio(n, enemigo ? null : caidos[n - enPie.length - 1]));
      }
      const el = crear('div', 'bando');
      el.append(...(enemigo ? puestos : puestos.reverse()));
      return el;
    };
    escena.replaceChildren(bando(e.heroes, false), bando(e.enemigos, true));
    if (e.fase === 'combate') panel.replaceChildren(...panelCombate());
    else {
      panel.replaceChildren(
        crear('h2', '', e.fase === 'victoria' ? `¡${jugador}, has vencido al Minotauro!` : `${jugador}, tu grupo ha caído`),
        boton('Intentar de nuevo', () => iniciarMazmorra(elegidos)),
        boton('Cambiar héroes', () => mostrar('pantalla-heroes')),
      );
    }
  }
  escena.style.backgroundImage = `url("${ARTE}/${fondo}.jpg"), radial-gradient(ellipse at center, #4a4038, #17130f)`;

  $('linea').hidden = e.fase !== 'combate';
  if (e.fase === 'combate') lineaDeTiempo();

  const registro = $('registro-mazmorra');
  registro.replaceChildren(...e.registro.slice(-60).map((t) => crear('p', '', t)));
  registro.scrollTop = registro.scrollHeight;
}

// Formación fuera de combate: se puede reordenar gratis. El puesto 1 va a la derecha.
function resumenGrupo() {
  const fila = crear('div', 'resumen');
  const enPie = partida.heroes.filter((h) => h.vida > 0);
  const caidos = partida.heroes.filter((h) => h.vida <= 0);
  [...caidos, ...enPie.slice().reverse()].forEach((h) => {
    const v = (k) => Mazmorra.valor(h, k);
    const carta = crear('div', h.vida > 0 ? 'mini' : 'mini caido');
    const puesto = h.vida > 0 ? Mazmorra.puesto(partida, h) : 0;
    carta.append(crear('strong', '', puesto ? `${puesto}. ${h.nombre}` : h.nombre), barraVida(h),
      crear('small', '', h.vida > 0 ? `${h.vida}/${h.max}` : 'caído'),
      crear('small', '', `daño ${v('daño') >= 0 ? '+' : ''}${v('daño')} · def ${v('defensa')} · vel ${v('velocidad')}`));
    if (puesto) {
      const flechas = crear('div', 'flechas');
      [['◀', 1, puesto < enPie.length], ['▶', -1, puesto > 1]].forEach(([signo, paso, posible]) => {
        const b = crear('button', 'accion', signo);
        b.disabled = !posible;
        b.title = paso > 0 ? 'Mover atrás' : 'Mover al frente';
        b.onclick = () => { Mazmorra.mover(partida, h.id, paso); pintar(); };
        flechas.append(b);
      });
      carta.append(flechas);
    }
    fila.append(carta);
  });
  return fila;
}
