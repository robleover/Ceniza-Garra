// Ejecutar: node --test pruebas/mar.test.js
const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

const grupo = () => ['wilsiton', 'sunred', 'mar', 'david'].map((id) => HEROES.find((h) => h.id === id));

// Deja a Mar con el turno en un combate recién empezado.
function turnoDeMar(azar) {
  const e = M.crearPartida(grupo(), () => azar);
  M.entrar(e, 0);
  e.pausas = true;
  e.turno = 'mar';
  e.cola = [e.enemigos[0].id];
  return { e, mar: M.unidad(e, 'mar') };
}

test('Mar existe, es Princesa Pradera y su dibujo está en el juego', () => {
  const m = HEROES.find((h) => h.id === 'mar');
  assert.strictEqual(m.clase, 'Princesa Pradera');
  assert.strictEqual(m.ataques.filter((a) => a.super).length, 1);
  assert.ok(require('fs').existsSync(require('path').join(__dirname, '../juego/img/heroes/mar.png')));
});

test('Polen embriagador confunde a los enemigos y espera su recarga', () => {
  const { e, mar } = turnoDeMar(0.1);
  const i = mar.ataques.findIndex((a) => a.nombre === 'Polen embriagador');
  assert.ok(M.usar(e, i));
  assert.ok(e.enemigos.every((x) => x.ciego > 0));
  e.turno = 'mar';
  assert.ok(!M.usar(e, i), 'la recarga impide repetirlo enseguida');
});

test('Jardín devorador hiere y envenena a todos los enemigos', () => {
  const { e, mar } = turnoDeMar(0.5);
  mar.super = 100;
  const vidas = e.enemigos.map((x) => x.vida);
  assert.ok(M.usar(e, mar.ataques.findIndex((a) => a.super)));
  assert.ok(e.enemigos.every((x, k) => x.vida < vidas[k]));
  assert.ok(e.enemigos.filter((x) => x.vida > 0).every((x) => x.males.some((m) => m.clase === 'veneno')));
});
