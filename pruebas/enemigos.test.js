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

test('el carcelero encadena y arrastra, y el verdugo remata al encadenado', () => {
  const e = combate([enemigo('carcelero', 'c'), enemigo('verdugo', 'v')], 0.2);
  e.enemigos.reverse(); // el verdugo delante: el carcelero lanza el gancho desde el puesto 2
  M.turnoRival(e);
  const presa = e.heroes.find((h) => h.atrapado > 0);
  assert.ok(presa, 'alguien quedó encadenado');
  assert.strictEqual(M.puesto(e, presa), 1);
  Object.assign(e, { pendiente: 'v', turno: null, cola: ['v', e.heroes[1].id] });
  M.turnoRival(e);
  assert.ok(e.registro.some((t) => t.includes('ejecuta al encadenado')));
});

test('el redoble sube el daño de los aliados y tiene tope', () => {
  const e = combate([enemigo('tamborilero', 't'), enemigo('golem', 'g')], 0.9);
  for (let i = 0; i < 12; i++) {
    Object.assign(e, { pendiente: 't', turno: null, cola: ['t', e.heroes[0].id] });
    M.turnoRival(e);
    e.heroes.forEach((h) => { h.vida = h.max; h.cordura = 0; });
  }
  assert.strictEqual(e.enemigos.find((x) => x.id === 't').ritmo, 3);
});

test('la morena muerde más a quien se ahoga y la tinta baja el daño sin acumularse', () => {
  const e = combate([enemigo('morena', 'm')], 0.5);
  const ahogado = e.heroes[2];
  ahogado.cordura = 60;
  M.turnoRival(e);
  assert.ok(e.registro.some((t) => t.includes('muerde a quien se ahoga')));
  const s = combate([enemigo('sacerdotisa', 's')], 0.9);
  for (let i = 0; i < 2; i++) {
    Object.assign(s, { pendiente: 's', turno: null, cola: ['s', s.heroes[0].id] });
    M.turnoRival(s);
  }
  assert.ok(s.heroes.every((h) => h.mejoras.filter((m) => m.tinta).length <= 1));
  assert.ok(s.heroes.some((h) => h.mejoras.some((m) => m.tinta)));
});

test('los seis enemigos nuevos tienen dibujo y aparecen en alguna táctica', () => {
  const fs = require('fs');
  const path = require('path');
  for (const [mz, tipos] of [['minotauro', ['carcelero', 'verdugo', 'tamborilero']], ['atlantida', ['buzo', 'morena', 'sacerdotisa']]]) {
    for (const t of tipos) {
      assert.ok(fs.existsSync(path.join(__dirname, `../juego/img/${mz}/${t}.png`)), t);
      assert.ok(M.MAZMORRAS[mz].cuadrillas.some((c) => c.tipos.includes(t)), t);
    }
  }
});

test('quienes invocan atacan y llaman a los suyos en el mismo turno, diciendo el nombre de la habilidad', () => {
  for (const [tipo, turnos, habilidad] of [['sepulturero', 0, 'Fosa abierta'], ['jefe-goblin', 0, 'Silbido del clan'], ['madre-arana', 2, 'Saco de huevos']]) {
    const e = combate([enemigo(tipo, 'invocador', { turnos })], 0.5);
    const vida = () => e.heroes.reduce((n, h) => n + h.vida, 0);
    const antes = vida();
    M.turnoRival(e);
    assert.ok(vida() < antes, `${tipo} ataca`);
    assert.strictEqual(e.enemigos.length, tipo === 'madre-arana' ? 3 : 2, `${tipo} invoca`);
    assert.ok(e.registro.some((t) => t.includes(`usa ${habilidad}`)), `${tipo} nombra su habilidad`);
  }
});

test('curas, redoble, bramido y marea se activan solos y el enemigo igual ataca', () => {
  const casos = [
    ['sectario', 0, 'Plegaria al toro'], ['sacerdotisa', 0, 'Tinta sagrada'], ['tamborilero', 0, 'Redoble de guerra'],
    ['minotauro', 3, 'Bramido'], ['rey-triton', 3, 'Marea alta'],
  ];
  for (const [tipo, turnos, habilidad] of casos) {
    const jefe = ['minotauro', 'rey-triton'].includes(tipo) ? { jefe: true, especial: 0 } : {};
    const usa = enemigo(tipo, 'uno', { turnos, ...jefe });
    const e = combate([usa, enemigo('golem', 'otro', { vida: 30 })], 0.5);
    const vida = () => e.heroes.reduce((n, h) => n + h.vida, 0);
    const antes = vida();
    M.turnoRival(e);
    assert.ok(e.registro.some((t) => t.includes(habilidad)), `${tipo} usa ${habilidad}`);
    assert.ok(vida() < antes, `${tipo} además ataca`);
  }
});

test('Muro viviente: el gólem recibe menos solo si tiene aliados detrás', () => {
  const dano = (enemigos) => {
    const e = combate(enemigos, 0.5);
    Object.assign(e, { pendiente: null, turno: 'sunred' });
    const sunred = e.heroes.find((h) => h.id === 'sunred');
    const i = sunred.ataques.findIndex((a) => a.fx.dmg && !a.fx.perfora && !a.super && M.objetivos(e, a).includes('g'));
    assert.ok(M.usar(e, i, 'g'));
    return 90 - e.enemigos.find((x) => x.id === 'g').vida;
  };
  const solo = dano([enemigo('golem', 'g')]);
  const acompanado = dano([enemigo('golem', 'g'), enemigo('goblin', 'b')]);
  assert.ok(acompanado < solo, `${acompanado} < ${solo}`);
  assert.strictEqual(dano([enemigo('goblin', 'b'), enemigo('golem', 'g')]), solo, 'el último de la fila no protege a nadie');
});

test('Saco de huevos: nacen hasta 2 crías, según los puestos libres', () => {
  const crias = (companeros) => {
    const e = combate([enemigo('madre-arana', 'm', { turnos: 2 }), ...Array.from({ length: companeros }, (_, i) => enemigo('golem', `g${i}`))], 0.5);
    M.turnoRival(e);
    return e.enemigos.filter((x) => x.tipo === 'arana').length;
  };
  assert.strictEqual(crias(0), 2);
  assert.strictEqual(crias(2), 1);
  assert.strictEqual(crias(3), 0);
});

test('Presa para el verdugo: marca a quien sigue al frente en el siguiente turno del carcelero', () => {
  for (const sigueAlFrente of [true, false]) {
    const e = combate([enemigo('carcelero', 'c')], 0.5);
    const h = e.heroes[1];
    Object.assign(e.enemigos[0], { enganchado: h.id });
    if (sigueAlFrente) e.heroes.splice(0, 2, h, e.heroes[0]);
    M.turnoRival(e);
    assert.strictEqual(Boolean(h.presa), sigueAlFrente);
    if (sigueAlFrente) assert.ok(h.atrapado > 0, 'queda encadenado: Ejecución le pega más');
  }
});

test('Estela venenosa: la medusa envenena a quien la remata', () => {
  const e = combate([enemigo('medusa', 'm', { vida: 1 }), enemigo('golem', 'g')], 0.5);
  Object.assign(e, { pendiente: null, turno: 'sunred' });
  const sunred = e.heroes.find((h) => h.id === 'sunred');
  const i = sunred.ataques.findIndex((a) => a.fx.dmg && !a.super && M.objetivos(e, a).includes('m'));
  assert.ok(M.usar(e, i, 'm'));
  assert.ok(sunred.males.some((x) => x.clase === 'veneno'));
  assert.strictEqual(e.registro.filter((t) => t.startsWith('Estela venenosa')).length, 1);
});

test('Dar aviso: el rastreador que llega solo llama a cangrejo delante, pez linterna y sacerdotisa al fondo', () => {
  const e = M.crearPartida(grupo, () => 0.5, 'atlantida');
  e.pausas = true;
  Object.assign(e, { evento: 5, puertas: [{}] });
  const tiradas = [0.01, 0.9, 0.05]; // sala de combate y el vigía
  e.azar = () => (tiradas.length ? tiradas.shift() : 0.5);
  M.entrar(e, 0);
  assert.deepStrictEqual(e.enemigos.map((x) => x.tipo), ['cangrejo', 'rastreador', 'pez-linterna', 'sacerdotisa']);
  assert.strictEqual(M.linea(e).ahora[0].tipo, 'rastreador', 'actúa primero');
  assert.ok(e.registro.some((t) => t.includes('usa Dar aviso')));
});
