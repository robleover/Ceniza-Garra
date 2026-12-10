// Ejecutar: node --test pruebas/rodrigo.test.js
const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

const grupo = () => ['wilsiton', 'sunred', 'rodrigo', 'david'].map((id) => HEROES.find((h) => h.id === id));

test('Rodrigo existe, es mago y su dibujo está en el juego', () => {
  const r = HEROES.find((h) => h.id === 'rodrigo');
  assert.ok(r);
  assert.strictEqual(r.clase, 'Mago');
  assert.strictEqual(r.ataques.filter((a) => a.super).length, 1);
  assert.ok(require('fs').existsSync(require('path').join(__dirname, '../juego/img/heroes/rodrigo.png')));
});

test('Descarga arcana daña y la Tormenta de runas golpea a todos y espera su recarga', () => {
  const e = M.crearPartida(grupo(), () => 0.5);
  M.entrar(e, 0);
  e.pausas = true;
  const r = M.unidad(e, 'rodrigo');
  M.mover(e, 'rodrigo', 1); // atrás, lejos del combate
  e.turno = 'rodrigo';
  e.cola = [e.enemigos[0].id];
  const vidas = e.enemigos.map((x) => x.vida);
  const i = r.ataques.findIndex((a) => a.nombre === 'Tormenta de runas');
  assert.ok(M.usar(e, i));
  assert.ok(e.enemigos.every((x, k) => x.vida < vidas[k]));
  e.turno = 'rodrigo';
  assert.ok(!M.usar(e, i), 'la recarga impide repetirla enseguida');
});

test('Runa del discípulo potencia a un aliado', () => {
  const e = M.crearPartida(grupo(), () => 0.5);
  M.entrar(e, 0);
  e.pausas = true;
  e.turno = 'rodrigo';
  e.cola = [e.enemigos[0].id];
  const r = M.unidad(e, 'rodrigo');
  const i = r.ataques.findIndex((a) => a.nombre === 'Runa del discípulo');
  assert.ok(M.usar(e, i, 'sunred'));
  assert.ok(M.unidad(e, 'sunred').mejoras && M.unidad(e, 'sunred').mejoras.length);
});
