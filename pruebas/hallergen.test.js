const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

const hall = HEROES.find((h) => h.id === 'hallergen');
const grupo = (orden) => orden.map((id) => HEROES.find((h) => h.id === id));
const idx = (n) => hall.ataques.findIndex((a) => a.nombre === n);

function combate(orden) {
  const e = M.crearPartida(grupo(orden), () => 0.5);
  const enemigo = { ...M.ENEMIGOS[Object.keys(M.ENEMIGOS)[0]], id: 'x', vida: 99, max: 99, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0, danoMult: 1, especial: null };
  Object.assign(e, { fase: 'combate', enemigos: [enemigo], cola: [], ronda: 1, turno: 'hallergen', pendiente: null });
  return e;
}

test('Hallergen está en el elenco con cinco habilidades con nombre', () => {
  assert.ok(hall);
  assert.strictEqual(hall.ataques.length, 5);
  hall.ataques.forEach((a) => assert.ok(a.nombre));
});

test('Balada de alivio cura a todos los vivos', () => {
  const e = combate(['wilsiton', 'sunred', 'hallergen', 'suazini']);
  e.heroes.forEach((h) => { h.vida = 1; });
  assert.ok(M.usar(e, idx('Balada de alivio')));
  e.heroes.forEach((h) => assert.ok(h.vida > 1));
});

test('Canto purificador limpia males y estados dañinos, pero no el aturdimiento', () => {
  const e = combate(['wilsiton', 'sunred', 'hallergen', 'suazini']);
  const a = e.heroes[0];
  a.males = [{ clase: 'veneno', dano: 2, turnos: 3 }];
  a.ciego = 2;
  a.aturdido = true;
  assert.ok(M.usar(e, idx('Canto purificador')));
  assert.strictEqual(a.males.length, 0);
  assert.strictEqual(a.ciego, 0);
  assert.strictEqual(a.aturdido, true);
});

test('Canto del alba: solo desde el último puesto, revive al 50% sin curar a los demás y potencia', () => {
  const e = combate(['wilsiton', 'sunred', 'suazini', 'hallergen']);
  const [a, b, c, h] = e.heroes;
  a.vida = 0; b.vida = 5; c.vida = 3;
  e.heroes = [b, h, c, a];
  const ia = idx('Canto del alba');
  h.super = M.SUPER.max;
  // Hallergen no está al fondo: no se puede
  assert.strictEqual(M.usar(e, ia), false);
  e.heroes = [a, b, c, h];
  assert.ok(M.usar(e, ia));
  assert.strictEqual(a.vida, Math.ceil(a.max * 0.5));
  assert.strictEqual(b.vida, 5, 'no cura a los vivos');
  [a, b, c, h].forEach((x) => assert.ok(x.mejoras && x.mejoras.length, 'recibe mejora'));
});
