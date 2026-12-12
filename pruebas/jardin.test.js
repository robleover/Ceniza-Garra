const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

const grupo = ['wilsiton', 'sunred', 'suazini', 'zukoht'].map((id) => HEROES.find((h) => h.id === id));
const enemigo = (tipo, id, mas = {}) => ({ ...M.ENEMIGOS[tipo], id, tipo, vida: 90, max: 90, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0, danoMult: 1, especial: null, ...mas });

// El dado de 20 sale de azar: 0.45 es un 10, 0.99 un 20 y 0.1 un 3.
function combate(enemigos, azar, mazmorra = 'jardin') {
  const e = M.crearPartida(grupo, () => azar, mazmorra);
  Object.assign(e, { fase: 'combate', enemigos, cola: [], ronda: 1, turno: null, pendiente: enemigos[0].id, pausas: true });
  e.cola = [enemigos[0].id, e.heroes[0].id];
  return e;
}
// Termina el turno de otro héroe para que empiece el de quien va delante.
function turnoDelPrimero(e) {
  const primero = e.heroes[0];
  Object.assign(e, { pendiente: null, turno: e.heroes[1].id, cola: [primero.id] });
  M.pasar(e);
}
const lineas = (e, trozo) => e.registro.filter((l) => l.includes(trozo)).length;

test('la Mirada de la Gorgona espanta al primero al último puesto, y conserva su turno', () => {
  for (const azar of [0.2, 0.45, 0.7, 0.99]) { // dados 5, 10, 15 y 20
    const e = combate([enemigo('estatua-hoplita', 'h')], azar);
    const primero = e.heroes[0];
    turnoDelPrimero(e);
    assert.strictEqual(e.heroes.at(-1).id, primero.id);
    assert.strictEqual(e.turno, primero.id);
    assert.strictEqual(primero.petrificado, false);
    assert.strictEqual(lineas(e, 'huye para no volverse piedra'), 1);
  }
});

test('con cualquier otra tirada, o en otra mazmorra, no pasa nada', () => {
  for (const [azar, mazmorra] of [[0.1, 'jardin'], [0.8, 'jardin'], [0.45, 'minotauro']]) {
    const e = combate([enemigo('estatua-hoplita', 'h')], azar, mazmorra);
    const primero = e.heroes[0];
    turnoDelPrimero(e);
    assert.strictEqual(e.heroes[0].id, primero.id);
    assert.strictEqual(lineas(e, 'Mirada de la Gorgona'), 0);
    assert.strictEqual(lineas(e, 'Dado de la Mirada'), mazmorra === 'jardin' ? 1 : 0, 'el dado se anota solo en el Jardín');
  }
});

test('atrapado no puede huir: queda petrificado, pierde ese turno y se libra en el siguiente', () => {
  const e = combate([enemigo('estatua-hoplita', 'h')], 0.45);
  const primero = e.heroes[0];
  primero.atrapado = 2;
  Object.assign(e, { pendiente: null, turno: e.heroes[3].id, cola: [primero.id, e.heroes[1].id] });
  M.pasar(e);
  assert.strictEqual(primero.petrificado, true);
  assert.strictEqual(e.heroes[0].id, primero.id);
  assert.strictEqual(e.turno, e.heroes[1].id);
  assert.strictEqual(M.valor(primero, 'defensa'), primero.base.defensa + 9);

  e.azar = () => 0.1;
  turnoDelPrimero(e);
  assert.strictEqual(primero.petrificado, false);
  assert.strictEqual(e.turno, primero.id);
  assert.strictEqual(M.valor(primero, 'defensa'), primero.base.defensa);
});

test('la Gran Mirada petrifica a los dos del frente, que pierden su próximo turno', () => {
  const e = combate([enemigo('gorgona', 'g', { especial: 100 })], 0.1);
  const vidas = e.heroes.map((h) => h.vida);
  M.turnoRival(e);
  assert.deepStrictEqual(e.especiales.map((x) => x.tipo), ['granMirada']);
  assert.deepStrictEqual(e.heroes.map((h) => h.petrificado), [true, true, false, false]);
  assert.deepStrictEqual(e.heroes.map((h) => h.vida), vidas); // es la acción del turno: no hay además un golpe
  assert.strictEqual(lineas(e, 'sigue de piedra y pierde el turno'), 1); // al primero ya le tocaba
});

test('el basilisco entumece sin acumular, y el escultor aprovecha: busca a ese y pega más', () => {
  const e = combate([enemigo('basilisco', 'b')], 0.1);
  M.turnoRival(e);
  const lento = e.heroes.find((h) => h.mejoras.some((m) => m.entumece));
  assert.ok(lento);
  assert.strictEqual(M.valor(lento, 'velocidad'), lento.base.velocidad - 2);

  const otro = combate([enemigo('escultor', 's')], 0.1);
  const ultimoDelante = otro.heroes[1];
  ultimoDelante.mejoras.push({ cambio: { velocidad: -2 }, dura: 2, nueva: false, entumece: true });
  const antes = ultimoDelante.vida;
  M.turnoRival(otro);
  assert.ok(ultimoDelante.vida < antes);
  assert.strictEqual(lineas(otro, 'Obra maestra'), 1);
});

test('la víbora envenena seguro a quien está entumecido', () => {
  const e = combate([enemigo('vibora-coral', 'v')], 0.9);
  const blanco = e.heroes[2];
  blanco.mejoras.push({ cambio: { velocidad: -2 }, dura: 2, nueva: false, entumece: true });
  M.turnoRival(e);
  assert.ok(blanco.males.length);
  assert.strictEqual(lineas(e, 'Presa lenta'), 1);
});

test('al hoplita petrificado no le entran venenos', () => {
  const veneno = HEROES.flatMap((h) => h.ataques.map((a) => [h, a])).find(([, a]) => a.fx.veneno && a.fx.t === 'enemigo' && !a.super && a.desde.includes(1) && a.alcanza.includes(1));
  const [heroe, ataque] = veneno;
  const e = M.crearPartida([heroe], () => 0.1, 'jardin');
  const actor = e.heroes[0];
  actor.super = 100;
  const rival = enemigo('estatua-hoplita', 'h');
  Object.assign(e, { fase: 'combate', enemigos: [rival, enemigo('estatua-hoplita', 'x')], cola: [], ronda: 1, turno: actor.id, pendiente: null, pausas: true });
  const i = actor.ataques.indexOf(ataque);
  assert.ok(M.usar(e, i, M.objetivos(e, ataque)[0]), 'el ataque se puede usar');
  assert.deepStrictEqual(rival.males, []);
  assert.ok(lineas(e, 'Piel de mármol') >= 1);
});

test('las serpientes de la Gorgona envenenan a todos y su Coletazo golpea a todo el grupo', () => {
  const e = combate([enemigo('gorgona', 'g', { turnos: 3 })], 0.1);
  M.turnoRival(e);
  assert.ok(e.heroes.every((h) => h.males.length || h.vida < h.max));
  assert.strictEqual(lineas(e, 'Cabellera sibilante'), 1);

  const otro = combate([enemigo('gorgona', 'g', { turnos: 2 })], 0.1);
  M.turnoRival(otro);
  assert.strictEqual(lineas(otro, 'Coletazo'), 1);
});

test('el Jardín se puede jugar entero sin atascarse', () => {
  let semilla = 7;
  const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647;
  for (let n = 1; n <= 150; n++) {
    const e = M.crearPartida(grupo, n * 7919, 'jardin');
    let pasos = 0;
    for (; pasos < 4000 && !['victoria', 'derrota'].includes(e.fase); pasos++) {
      if (e.fase === 'puertas') M.entrar(e, 0);
      else if (e.fase === 'hallazgo') M.continuar(e);
      else if (e.pendiente) M.turnoRival(e);
      else {
        const actor = M.unidad(e, e.turno);
        const libres = actor.ataques.map((a, i) => [a, i]).filter(([a]) => !M.bloqueo(e, a));
        if (!libres.length) { M.pasar(e); continue; }
        const [a, i] = libres[Math.floor(azar() * libres.length)];
        const obj = M.objetivos(e, a);
        if (!M.usar(e, i, obj[Math.floor(azar() * obj.length)])) M.pasar(e);
      }
    }
    assert.ok(pasos < 4000, `partida ${n} atascada en ${e.fase}`);
  }
});

test('el cerbero muerde tres veces seguidas a un mismo héroe', () => {
  const e = combate([enemigo('cerbero', 'c')], 0.1);
  M.turnoRival(e);
  assert.strictEqual(lineas(e, 'usa Tres mordiscos'), 3);
});

test('el centauro dispara desde atrás a los puestos 3 y 4 y entumece', () => {
  const e = combate([enemigo('estatua-hoplita', 'h'), enemigo('centauro', 'c')], 0.1);
  Object.assign(e, { pendiente: 'c', cola: ['c', e.heroes[0].id] });
  M.turnoRival(e);
  const entumecidos = e.heroes.filter((h) => h.mejoras.some((m) => m.entumece));
  assert.strictEqual(entumecidos.length, 1);
  assert.ok(M.puesto(e, entumecidos[0]) >= 3);
  assert.strictEqual(lineas(e, 'usa Flecha petrificante'), 1);
});

test('la dríade cura a otro y le limpia los estados; sola no se cura', () => {
  const e = combate([enemigo('driade', 'd', { turnos: 0 }), enemigo('estatua-hoplita', 'h', { vida: 30, max: 90, males: [{ clase: 'veneno', dano: 2, turnos: 2 }] })], 0.1);
  M.turnoRival(e);
  const hoplita = e.enemigos.find((x) => x.id === 'h');
  assert.strictEqual(hoplita.vida, 36);
  assert.deepStrictEqual(hoplita.males, []);
  assert.strictEqual(lineas(e, 'usa Savia viva'), 1);
});

test('la gárgola puede paralizar y la plañidera apaga el daño de todo el grupo', () => {
  const g = combate([enemigo('gargola', 'g')], 0.1);
  M.turnoRival(g);
  assert.ok(g.heroes.some((h) => h.aturdido));
  const p = combate([enemigo('planidera', 'p', { turnos: 2 })], 0.9);
  M.turnoRival(p);
  assert.ok(p.heroes.every((h) => M.valor(h, 'daño') === -2));
  assert.strictEqual(lineas(p, 'usa Lamento'), 1);
});

test('el sátiro sube la cordura de un héroe y la hidra echa una cabeza al recibir daño', () => {
  const s = combate([enemigo('satiro', 's', { turnos: 0 })], 0.1);
  M.turnoRival(s);
  assert.ok(s.heroes.some((h) => h.cordura >= 15));
  assert.strictEqual(lineas(s, 'usa Melodía embriagadora'), 1);

  const h = combate([enemigo('hidra', 'h')], 0.9);
  h.enemigos[0].vida = 60; // la herida llega antes de su turno
  M.turnoRival(h);
  assert.strictEqual(h.enemigos[0].fuerza, 1);
  assert.strictEqual(lineas(h, 'usa Cabezas nuevas'), 1);
});

test('si todos los héroes vivos están petrificados, la ronda se pierde y se dice por qué', () => {
  const e = combate([enemigo('estatua-hoplita', 'h')], 0.1);
  e.heroes.forEach((h) => { h.petrificado = true; h.porPerder = 1; });
  e.heroes[3].vida = 0; // un caído no cuenta: solo importan los que siguen vivos
  e.heroes[3].petrificado = false;
  Object.assign(e, { turno: e.heroes[0].id, pendiente: null, cola: [e.enemigos[0].id] });
  M.pasar(e);
  assert.strictEqual(e.fase, 'derrota');
  assert.match(e.motivoDerrota, /petrificados/);
  assert.ok(e.registro.some((l) => l.includes('petrificados')));
});

test('con un solo héroe sin petrificar el combate sigue', () => {
  const e = combate([enemigo('estatua-hoplita', 'h')], 0.1);
  e.heroes.slice(0, 3).forEach((h) => { h.petrificado = true; h.porPerder = 1; });
  Object.assign(e, { turno: e.heroes[0].id, pendiente: null, cola: [e.enemigos[0].id] });
  M.pasar(e);
  assert.notStrictEqual(e.fase, 'derrota');
  assert.strictEqual(e.motivoDerrota, undefined);
});

test('la regla no se aplica fuera del Jardín', () => {
  const e = combate([enemigo('goblin', 'g')], 0.1, 'minotauro');
  e.heroes.forEach((h) => { h.petrificado = true; });
  Object.assign(e, { turno: e.heroes[0].id, pendiente: null, cola: [e.enemigos[0].id] });
  M.pasar(e);
  assert.notStrictEqual(e.fase, 'derrota');
});
