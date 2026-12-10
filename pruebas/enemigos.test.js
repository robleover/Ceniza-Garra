const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

const grupo = ['wilsiton', 'sunred', 'suazini', 'zukoht'].map((id) => HEROES.find((h) => h.id === id));
const enemigo = (tipo, id, mas = {}) => ({ ...M.ENEMIGOS[tipo], id, tipo, vida: 90, max: 90, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0, danoMult: 1, especial: null, ...mas });

// Un combate en el que ya le toca jugar al primer enemigo, con el azar fijo.
function combate(enemigos, azar) {
  const e = M.crearPartida(grupo, () => azar, 'minotauro');
  Object.assign(e, { fase: 'combate', enemigos, cola: [], ronda: 1, turno: null, pendiente: enemigos[0].id, pausas: true });
  e.cola = [enemigos[0].id, e.heroes[0].id];
  return e;
}

test('el sectario solo se sacrifica y deja una cuadrilla, sin contar como baja del grupo', () => {
  const e = combate([enemigo('sectario', 's')], 0);
  M.turnoRival(e);
  const sectario = e.enemigos.find((x) => x.id === 's');
  assert.strictEqual(sectario.vida, 0);
  assert.strictEqual(sectario.sacrificado, true);
  assert.deepStrictEqual(e.enemigos.filter((x) => x.vida > 0).map((x) => x.tipo), ['goblin', 'goblin', 'jefe-goblin']); // el jefe se queda detrás
  assert.strictEqual(e.marcas.enemigos, 0);
  assert.strictEqual(e.fase, 'combate');
});

test('con compañeros en pie no se sacrifica, y su rezo limpia los estados', () => {
  const e = combate([enemigo('sectario', 's'), enemigo('golem', 'g', { vida: 40, males: [{ clase: 'veneno', dano: 3, turnos: 2 }], marca: 3 })], 0);
  M.turnoRival(e);
  const golem = e.enemigos.find((x) => x.id === 'g');
  assert.strictEqual(e.enemigos[0].vida, 90);
  assert.strictEqual(golem.vida, 46);
  assert.deepStrictEqual(golem.males, []);
  assert.strictEqual(golem.marca, 0);
});

test('el desafío del gólem obliga a apuntarle y se acaba si cae', () => {
  const e = combate([enemigo('golem', 'g'), enemigo('goblin', 'b')], 0);
  M.turnoRival(e);
  const heroe = e.heroes.find((h) => h.retado > 0);
  assert.ok(heroe, 'alguien quedó provocado');
  assert.strictEqual(heroe.retador, 'g');
  const golpe = { fx: { t: 'enemigo' }, alcanza: [1, 2] };
  e.turno = heroe.id;
  assert.deepStrictEqual(M.objetivos(e, golpe), ['g']);
  // Lo que no lo alcanza se usa con normalidad.
  assert.deepStrictEqual(M.objetivos(e, { fx: { t: 'enemigo' }, alcanza: [2] }), ['b']);
  e.enemigos[0].vida = 0;
  M.pasar(e);
  assert.strictEqual(heroe.retado, 0);
});

test('los grupos salen de una táctica y los recién llegados se ponen delante de quien apoya', () => {
  const tacticas = M.MAZMORRAS.minotauro.cuadrillas;
  for (let semilla = 1; semilla <= 300; semilla++) {
    const e = M.crearPartida(grupo, semilla, 'minotauro');
    e.pausas = true;
    e.evento = 6;
    M.entrar(e, 0);
    if (e.fase !== 'combate' || !e.cuadrilla || e.enemigos.some((x) => x.tipo === 'chaman-goblin')) continue;
    const tactica = tacticas.find((c) => c.nombre === e.cuadrilla);
    assert.deepStrictEqual(e.enemigos.map((x) => x.tipo).sort(), tactica.tipos.slice(0, e.enemigos.length).sort());
  }

  const e = combate([enemigo('sepulturero', 's', { turnos: 0 })], 0.9);
  M.turnoRival(e);
  assert.deepStrictEqual(e.enemigos.map((x) => x.tipo), ['esqueleto', 'sepulturero']);
});
