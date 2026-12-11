// Ejecutar: node --test pruebas/coleccion.test.js   (antes: node herramientas/preparar-servidor.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const COLECCION = require('../juego/coleccion-datos.js');

const todas = [...COLECCION.TROFEOS, ...COLECCION.RELIQUIAS, ...COLECCION.HAZANAS];

function almacenFalso() {
  const piezas = new Map();
  const bajas = new Map();
  const de = (m, u) => { if (!m.has(u)) m.set(u, {}); return m.get(u); };
  return {
    piezas, bajas,
    async sumarBajas(u, n) { const t = de(bajas, u); Object.entries(n).forEach(([k, v]) => { t[k] = (t[k] || 0) + v; }); return { ...t }; },
    async bajasTotales() { return [...bajas.values()].flatMap(Object.values).reduce((a, b) => a + b, 0); },
    async darPieza(u, p) { const t = de(piezas, u); if (t[p]) return false; t[p] = 'hoy'; return true; },
    async coleccionDe(u) { return { piezas: { ...de(piezas, u) }, bajas: { ...de(bajas, u) } }; },
  };
}

async function preparar({ azar = Math.random, fecha = '2026-12-10T12:00:00Z' } = {}) {
  const { crearColeccion } = await import('../supabase/functions/juego/logica-coleccion.mjs');
  const almacen = almacenFalso();
  const coleccion = crearColeccion({ COLECCION, almacen, azar, ahora: () => Date.parse(fecha) });
  return { coleccion, almacen };
}

test('el catálogo tiene 73 piezas distintas y todas con imagen', () => {
  assert.strictEqual(todas.length, 94);
  assert.strictEqual(new Set(todas.map((p) => p.id)).size, 94);
  for (const p of todas) {
    assert.ok(COLECCION.RAREZAS[p.rareza], p.id);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'juego', 'img', 'coleccion', `${p.id}.webp`)), p.id);
  }
});

test('el trofeo llega justo a las 100 bajas y una sola vez', async () => {
  const { coleccion } = await preparar();
  await coleccion.bajas('ana', Array(99).fill('goblin'));
  assert.deepStrictEqual(await coleccion.bajas('ana', ['goblin']), ['trofeo-goblin']);
  assert.deepStrictEqual(await coleccion.bajas('ana', ['goblin']), []);
});

test('al abrir el salón se entregan los trofeos que la cuenta ya cumplía', async () => {
  const { coleccion, almacen } = await preparar();
  almacen.bajas.set('ana', { goblin: 100, arpia: 99 });
  const vista = await coleccion.ver('ana');
  assert.ok(vista.piezas['trofeo-goblin']);
  assert.ok(!vista.piezas['trofeo-arpia']);
  assert.ok(almacen.piezas.get('ana')['trofeo-goblin']);
});

test('las reliquias no se repiten y respetan la mazmorra', async () => {
  const { coleccion, almacen } = await preparar({ azar: () => 0.01 });
  const posibles = COLECCION.RELIQUIAS.filter((r) => !r.mazmorra || r.mazmorra === 'minotauro');
  const mochila = [];
  for (let i = 0; i < posibles.length + 5; i++) mochila.push(...await coleccion.reliquia('ana', 'minotauro', mochila));
  assert.deepStrictEqual(Object.keys(almacen.piezas.get('ana') || {}), [], 'encontrar no es conservar');
  await coleccion.conservar('ana', mochila);
  assert.deepStrictEqual(Object.keys(almacen.piezas.get('ana')).sort(), posibles.map((r) => r.id).sort());
});

test('sin suerte no hay reliquia', async () => {
  const { coleccion } = await preparar({ azar: () => 0.08 });
  assert.deepStrictEqual(await coleccion.reliquia('ana', 'minotauro'), []);
});

test('la pieza de fundador vence el 1 de enero de 2027, hora de Chile', async () => {
  const antes = await preparar({ fecha: '2027-01-02T02:59:00Z' });
  assert.deepStrictEqual(await antes.coleccion.fundador('ana'), ['haz-fundador']);
  const despues = await preparar({ fecha: '2027-01-02T03:00:00Z' });
  assert.deepStrictEqual(await despues.coleccion.fundador('ana'), []);
});

// Juega partidas enteras contra el manejador real, eligiendo la primera acción posible.
async function jugarPartidas({ sesion, cuantas, coleccionFalla = false, azar, final }) {
  const { crearManejador } = await import('../supabase/functions/juego/logica.mjs');
  const { default: Mazmorra } = await import('../supabase/functions/juego/motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  let t = Date.parse('2026-12-10T12:00:00Z');
  const { coleccion, almacen } = await preparar({ azar });
  if (coleccionFalla) almacen.sumarBajas = almacen.darPieza = async () => { throw new Error('sin tabla'); };
  const filas = new Map();
  const base = {
    async crear(f) { const fila = { id: randomUUID(), ...f, creado: new Date(t).toISOString(), actualizado: new Date(t).toISOString() }; filas.set(fila.id, fila); return fila; },
    async leer(id) { const f = filas.get(id); return f && { ...structuredClone(f), version: f.actualizado }; },
    async actualizar(id, version, c) { Object.assign(filas.get(id), structuredClone(c)); return true; },
    async contarRecientes() { return 0; },
    async contarTerminadasRecientes() { return 0; },
    async mejorDe() { return { id: 1, total: 1e9 }; },
  };
  let semilla = 7;
  const manejar = crearManejador({ Mazmorra, HEROES, almacen: base, coleccion, semilla: () => ++semilla, ahora: () => t, usuarioDe: async () => 'ana' });
  const vencidosEnPuntaje = [];
  const nuevas = [];
  const encontradas = [];
  for (let n = 0; n < cuantas; n++) {
    t += 1000;
    const r = await manejar({ accion: 'iniciar', nombre: 'Ana', mazmorra: 'minotauro', heroes: ['wilsiton', 'sunred', 'david', 'zukoht'], sesion }, 'ip');
    const { id } = r.cuerpo;
    nuevas.push(...r.cuerpo.nuevas);
    let estado = r.cuerpo.estado;
    for (let paso = 0; paso < 4000 && !['victoria', 'derrota'].includes(estado.fase); paso++) {
      const posibles = estado.fase === 'puertas' ? [{ tipo: 'entrar', indice: 0 }] : estado.fase === 'hallazgo' ? [{ tipo: 'continuar' }]
        : [...[0, 1, 2, 3, 4].flatMap((indice) => [null, ...estado.enemigos.map((x) => x.id), ...estado.heroes.map((x) => x.id)].map((objetivo) => ({ tipo: 'usar', indice, objetivo }))), { tipo: 'rival' }, { tipo: 'pasar' }];
      let hecho = null;
      // "final" fuerza el desenlace: se deja caer al grupo o al jefe justo antes de la siguiente acción.
      if (final && encontradas.length && estado.fase === 'combate') {
        const guardado = filas.get(id).estado;
        if (final === 'derrota') guardado.heroes.forEach((h) => { h.vida = 0; });
        else guardado.enemigos.forEach((x) => { x.vida = 0; x.jefe = true; });
      }
      for (const a of posibles) {
        t += 1000;
        const res = await manejar({ accion: 'jugar', id, ...a }, 'ip');
        if (res.estado === 200) { hecho = res.cuerpo; break; }
      }
      assert.ok(hecho, `sin acción posible en ${estado.fase}`);
      encontradas.push(...hecho.encontradas);
      estado = hecho.estado;
      nuevas.push(...hecho.nuevas);
    }
    assert.ok(['victoria', 'derrota'].includes(estado.fase));
    vencidosEnPuntaje.push(filas.get(id).estado);
  }
  return { almacen, nuevas, encontradas };
}

test('jugando con cuenta se cuentan las bajas y llega la pieza de fundador', async () => {
  const { almacen, nuevas } = await jugarPartidas({ sesion: 'x', cuantas: 3 });
  const total = await almacen.bajasTotales();
  assert.ok(total > 10, `bajas: ${total}`);
  const tipos = new Set(COLECCION.TROFEOS.map((x) => x.enemigo));
  assert.ok(Object.keys(almacen.bajas.get('ana')).every((k) => tipos.has(k)));
  assert.ok(nuevas.includes('haz-fundador'));
});

const relicasDe = (almacen) => Object.keys(almacen.piezas.get('ana') || {}).filter((id) => id.startsWith('rel-'));

test('si el grupo cae, las reliquias encontradas se pierden', async () => {
  const { almacen, encontradas } = await jugarPartidas({ sesion: 'x', cuantas: 1, azar: () => 0.01, final: 'derrota' });
  assert.ok(encontradas.length > 0);
  assert.deepStrictEqual(relicasDe(almacen), []);
});

test('si el grupo sale vivo, las reliquias pasan a la colección', async () => {
  const { almacen, encontradas } = await jugarPartidas({ sesion: 'x', cuantas: 1, azar: () => 0.01, final: 'victoria' });
  assert.ok(encontradas.length > 0);
  assert.deepStrictEqual(relicasDe(almacen).sort(), [...encontradas].sort());
});

test('si falla el guardado de la colección, la partida sigue', async () => {
  const silencio = console.error;
  console.error = () => {};
  try { await jugarPartidas({ sesion: 'x', cuantas: 1, coleccionFalla: true }); } finally { console.error = silencio; }
});
