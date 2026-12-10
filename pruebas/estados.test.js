const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const D = require('../juego/duelo-motor.js');
const HEROES = require('../juego/heroes.js');

const heroe = (id) => HEROES.find((h) => h.id === id);
const equipo = ['roble', 'zukoht', 'sunred', 'david'].map(heroe);
const habilidad = (u, nombre) => u.ataques.findIndex((a) => a.nombre === nombre);

// Hace que el atacante use una habilidad sobre el primer rival del otro bando.
function lanzar(e, atacante, nombre, blanco) {
  e.turno = atacante.id;
  D.usar(e, habilidad(atacante, nombre), blanco.id);
}

test('veneno y sangrado conviven; repetir uno lo renueva sin sumar', () => {
  const e = D.crearDuelo({ a: equipo, b: equipo }, 7);
  const [roble, zukoht] = e.lados.a;
  const blanco = e.lados.b[1];
  Object.assign(blanco, { vida: 500, max: 500 });
  lanzar(e, zukoht, 'Marchitar', blanco);
  blanco.males.push({ clase: 'sangrado', dano: 1, turnos: 1 });
  const antes = blanco.males.map((m) => m.clase).sort();
  assert.deepStrictEqual(antes, ['maldicion', 'sangrado']);
  roble.cordura = 0;
  lanzar(e, roble, 'Cepo de hierro', e.lados.b[0]);
  assert.deepStrictEqual(e.lados.b[0].males, [{ clase: 'sangrado', dano: 2, turnos: 3 }]);
});

test('una partida guardada con el estado antiguo se convierte al cargarla', () => {
  const d = D.crearDuelo({ a: equipo, b: equipo }, 3);
  const guardado = D.exportar(d);
  delete guardado.lados.a[0].males;
  guardado.lados.a[0].veneno = { clase: 'quemadura', dano: 4, turnos: 2 };
  const cargado = D.importar(guardado);
  assert.deepStrictEqual(cargado.lados.a[0].males, [{ clase: 'quemadura', dano: 4, turnos: 2 }]);
  assert.strictEqual('veneno' in cargado.lados.a[0], false);

  const p = M.exportar(M.crearPartida(equipo, () => 0.5, 'minotauro'));
  delete p.heroes[0].males;
  p.heroes[0].veneno = null;
  assert.deepStrictEqual(M.importar(p).heroes[0].males, []);
});
