// El hombre lobo: provocación, rabia, carga doble del supremo y transformación (mazmorra y duelo).
const test = require('node:test');
const assert = require('node:assert/strict');
const HEROES = require('../juego/heroes.js');
const Mazmorra = require('../juego/mazmorra-motor.js');
const Duelo = require('../juego/duelo-motor.js');

const porId = (ids) => ids.map((id) => HEROES.find((h) => h.id === id));
const enCombate = () => {
  const e = Mazmorra.crearPartida(porId(['enojano', 'david']), 7);
  e.fase = 'combate'; e.evento = 0; e.ronda = 1;
  e.enemigos = [Mazmorra.ENEMIGOS.golem, Mazmorra.ENEMIGOS.goblin].map((b, i) => ({ ...b, id: `x${i}`, tipo: i ? 'goblin' : 'golem', max: b.vida, fuerza: 0, marca: 0, ciego: 0, aturdido: false, veneno: null, turnos: 0, danoMult: 1 }));
  e.cola = []; e.turno = 'enojano';
  return e;
};

test('Enojano existe con sus dos imágenes y un repertorio de lobo solo de daño que desangra', () => {
  const h = HEROES.find((x) => x.id === 'enojano');
  assert.ok(h && h.lobo && h.ataques.some((a) => a.super && a.transforma));
  h.lobo.ataques.forEach((a) => assert.ok(a.fx.dmg && a.fx.clase === 'sangrado', a.nombre));
});

test('Su daño sube mientras pierde vida', () => {
  const e = enCombate();
  const h = e.heroes[0];
  const sano = Mazmorra.valor(h, 'daño');
  h.vida = Math.ceil(h.max / 2);
  assert.ok(Mazmorra.valor(h, 'daño') > sano);
  h.vida = 1;
  assert.equal(Mazmorra.valor(h, 'daño'), sano + 5);
});

test('Recibir un golpe le carga el supremo el doble que a los demás', () => {
  const e = enCombate();
  const [eno, david] = e.heroes;
  eno.super = 0; david.super = 0;
  eno.provoca = 5; // todos los golpes van a él
  e.enemigos.splice(1); // solo el gólem
  e.enemigos[0].ataques = [{ nombre: 'Golpe', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [10, 10] }];
  e.turno = 'david'; e.cola = [e.enemigos[0].id];
  const vida = eno.vida;
  Mazmorra.pasar(e); // David espera; el gólem golpea a Enojano
  const dano = vida - eno.vida;
  assert.ok(dano > 0);
  assert.equal(eno.super, 2 * Math.ceil(dano * Mazmorra.SUPER.porDano));
});

test('Provocar obliga a los enemigos a golpearlo a él (mazmorra)', () => {
  const e = enCombate();
  assert.ok(Mazmorra.usar(e, 0));
  const h = e.heroes[0];
  assert.ok(h.provoca > 0);
  for (let i = 0; i < 20; i++) {
    const david = e.heroes[1];
    const antes = david.vida;
    h.provoca = 2;
    e.enemigos.forEach((en) => { en.ataques = [{ nombre: 'Golpe', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [3, 3] }]; });
    // el enemigo actúa
    e.turno = null; e.cola = [e.enemigos[0].id];
    Mazmorra.turnoRival(e);
    assert.equal(david.vida, antes);
  }
});

test('Luna de sangre transforma 3 turnos, cambia sus ataques y luego vuelve', () => {
  const e = enCombate();
  const h = e.heroes[0];
  const humanos = h.ataques.map((a) => a.nombre);
  h.super = 100; h.ataques.findIndex((a) => a.super);
  assert.ok(Mazmorra.usar(e, h.ataques.findIndex((a) => a.super)));
  assert.equal(h.forma, 'lobo');
  assert.ok(h.super < 20); // 0 más lo que cargue con los golpes que reciba después
  assert.ok(h.ataques.every((a) => a.fx.dmg && !a.super));
  for (let t = 1; t <= 3; t++) {
    assert.equal(h.forma, 'lobo', `turno ${t}`);
    e.turno = 'enojano'; e.cola = [];
    assert.ok(Mazmorra.pasar(e) || true);
  }
  assert.equal(h.forma, 'humano');
  assert.deepEqual(h.ataques.map((a) => a.nombre), humanos);
});

test('Duelo: provocar limita los objetivos y el supremo transforma', () => {
  const eq = { a: porId(['enojano', 'david', 'roble', 'sunred']), b: porId(['wilsiton', 'chelito', 'zukoht', 'suazini']) };
  const e = Duelo.crearDuelo(eq, 11);
  const enojano = Duelo.unidad(e, 'a0-enojano');
  // le damos el turno directamente
  e.turno = enojano.id;
  assert.ok(Duelo.usar(e, 0, undefined));
  assert.ok(enojano.provoca > 0);
  // un atacante del lado b solo puede apuntar a Enojano
  const atacante = Duelo.unidad(e, 'b1-chelito');
  e.turno = atacante.id;
  assert.deepEqual(Duelo.objetivos(e, atacante.ataques[0]), ['a0-enojano']);
  // transformación
  e.turno = enojano.id; enojano.super = 100;
  const i = enojano.ataques.findIndex((a) => a.super);
  assert.ok(Duelo.usar(e, i, undefined));
  assert.equal(enojano.forma, 'lobo');
  assert.ok(enojano.ataques.every((a) => a.fx.dmg));
});
