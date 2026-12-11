// Ejecutar: node --test pruebas/georgie.test.js
const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const D = require('../juego/duelo-motor.js');
const HEROES = require('../juego/heroes.js');

const porId = (ids) => ids.map((id) => HEROES.find((h) => h.id === id));

test('Georgie Boy existe, es boticario y su dibujo está en el juego', () => {
  const g = HEROES.find((h) => h.id === 'georgie');
  assert.strictEqual(g.clase, 'Boticario Oscuro');
  assert.strictEqual(g.ataques.filter((a) => a.super).length, 1);
  assert.ok(require('fs').existsSync(require('path').join(__dirname, '../juego/img/heroes/georgie.png')));
});

test('Gran destilado hiere y maldice a los enemigos y cura al grupo en la mazmorra', () => {
  const e = M.crearPartida(porId(['wilsiton', 'sunred', 'georgie', 'david']), () => 0.5);
  M.entrar(e, 0);
  e.pausas = true;
  const g = M.unidad(e, 'georgie');
  g.super = 100;
  e.turno = 'georgie';
  e.cola = [e.enemigos[0].id];
  e.heroes.forEach((h) => { h.vida -= 15; });
  const aliados = e.heroes.map((h) => h.vida);
  const enemigos = e.enemigos.map((x) => x.vida);
  assert.ok(M.usar(e, g.ataques.findIndex((a) => a.super)));
  assert.ok(e.heroes.every((h, k) => h.vida > aliados[k]));
  assert.ok(e.enemigos.every((x, k) => x.vida < enemigos[k]));
  assert.ok(e.enemigos.filter((x) => x.vida > 0).every((x) => x.males.some((m) => m.clase === 'maldicion')));
});

test('Gran destilado cura solo al propio equipo en el duelo', () => {
  const e = D.crearDuelo({ a: porId(['wilsiton', 'sunred', 'georgie', 'david']), b: porId(['chelito', 'suazini', 'roble', 'zukoht']) }, 7);
  const g = D.unidad(e, 'a2-georgie');
  g.super = 100;
  e.turno = g.id;
  e.cola = [];
  [...e.lados.a, ...e.lados.b].forEach((h) => { h.vida -= 15; });
  const propios = e.lados.a.map((h) => h.vida);
  const rivales = e.lados.b.map((h) => h.vida);
  assert.ok(D.usar(e, g.ataques.findIndex((a) => a.super)));
  assert.ok(e.lados.a.every((h, k) => h.vida > propios[k]));
  assert.ok(e.lados.b.every((h, k) => h.vida < rivales[k]));
});
