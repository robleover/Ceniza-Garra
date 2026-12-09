// Ejecutar: node --test pruebas/duelo.test.js
const test = require('node:test');
const assert = require('node:assert');
const D = require('../juego/duelo-motor.js');
const HEROES = require('../juego/heroes.js');

const porId = (ids) => ids.map((id) => HEROES.find((h) => h.id === id));
const EQUIPO_A = porId(['wilsiton', 'sunred', 'david', 'zukoht']);
const EQUIPO_B = porId(['chelito', 'suazini', 'roble', 'david']);
const nuevo = (semilla = 1, a = EQUIPO_A, b = EQUIPO_B) => D.crearDuelo({ a, b }, semilla, { a: 'Ana', b: 'Beto' });
const lado = (e) => D.unidad(e, e.turno).lado;
// Pasa turnos hasta que le toque a alguien con un ataque hostil posible; devuelve su índice.
function hastaAtacante(e) {
  for (let k = 0; k < 30; k++) {
    const actor = D.unidad(e, e.turno);
    const i = actor.ataques.findIndex((a) => a.fx.t === 'enemigo' && !D.bloqueo(e, a));
    if (i >= 0) return i;
    D.pasar(e);
  }
  throw new Error('nadie puede atacar');
}

test('un sorteo decide quién parte y los lados se alternan en cada ronda', () => {
  const comienzan = new Set();
  for (let s = 1; s <= 40; s++) {
    const e = nuevo(s);
    comienzan.add(lado(e));
    assert.strictEqual(lado(e), e.primero);
    // La cola de la ronda alterna los lados mientras haya de ambos.
    const orden = [e.turno, ...e.cola].map((id) => D.unidad(e, id).lado);
    assert.deepStrictEqual(orden, ['a', 'b', 'a', 'b', 'a', 'b', 'a', 'b'].map((l) => (e.primero === 'a' ? l : l === 'a' ? 'b' : 'a')));
  }
  assert.deepStrictEqual([...comienzan].sort(), ['a', 'b'], 'ambos lados pueden partir');
});

test('se pueden repetir héroes, también contra el rival, y los ids no chocan', () => {
  const e = nuevo(3, porId(['david', 'david', 'david', 'david']), porId(['david', 'david', 'david', 'david']));
  const ids = [...e.lados.a, ...e.lados.b].map((u) => u.id);
  assert.strictEqual(new Set(ids).size, 8);
});

test('solo se puede apuntar al bando contrario, dentro del alcance', () => {
  const e = nuevo(5);
  const actor = D.unidad(e, e.turno);
  const rival = actor.lado === 'a' ? 'b' : 'a';
  actor.ataques.forEach((a) => {
    D.objetivos(e, a).forEach((id) => {
      const u = D.unidad(e, id);
      if (a.fx.t === 'enemigo' || a.fx.t === 'enemigos') {
        assert.strictEqual(u.lado, rival);
        if (a.alcanza) assert.ok(a.alcanza.includes(D.puesto(e, u)));
      } else assert.strictEqual(u.lado, actor.lado);
    });
  });
});

test('el daño usa la defensa del rival y un golpe hace al menos 1', () => {
  const e = nuevo(7);
  const i = hastaAtacante(e);
  const actor = D.unidad(e, e.turno);
  const objetivo = D.unidad(e, D.objetivos(e, actor.ataques[i])[0]);
  const antes = objetivo.vida;
  assert.ok(D.usar(e, i, objetivo.id));
  assert.ok(objetivo.vida < antes || e.registro.some((t) => /falla|escudo/.test(t)));
  assert.ok(antes - objetivo.vida >= 1);
});

test('escudo de luz absorbe un golpe y el muro de fe lo desvía al protector', () => {
  const e = nuevo(9);
  const rival = e.turno && D.unidad(e, e.turno).lado === 'a' ? 'b' : 'a';
  const actor = D.unidad(e, e.turno);
  const blanco = e.lados[rival][0];
  blanco.escudo = 1;
  const i = actor.ataques.findIndex((a) => a.fx.t === 'enemigo' && !D.bloqueo(e, a) && D.objetivos(e, a).includes(blanco.id));
  if (i >= 0) {
    const antes = blanco.vida;
    D.usar(e, i, blanco.id);
    assert.strictEqual(blanco.vida, antes);
    assert.strictEqual(blanco.escudo, 0);
  }
  const f = nuevo(11);
  const act = D.unidad(f, f.turno);
  const r2 = act.lado === 'a' ? 'b' : 'a';
  const protegido = f.lados[r2][0];
  const protector = f.lados[r2][1];
  protegido.protector = protector.id;
  protegido.protege = 2;
  const j = act.ataques.findIndex((a) => a.fx.t === 'enemigo' && !D.bloqueo(f, a) && D.objetivos(f, a).includes(protegido.id));
  if (j >= 0) {
    const vidaProtector = protector.vida;
    const vidaProtegido = protegido.vida;
    D.usar(f, j, protegido.id);
    assert.strictEqual(protegido.vida, vidaProtegido);
    assert.ok(protector.vida < vidaProtector);
  }
});

test('gana quien deja sin héroes en pie al otro', () => {
  const e = nuevo(13);
  e.lados.b.forEach((u, i) => { if (i) u.vida = 0; });
  const objetivoFinal = e.lados.b[0];
  objetivoFinal.vida = 1;
  objetivoFinal.escudo = 0;
  // Se le da el turno al lado A y se golpea al último rival.
  const a = e.lados.a[0];
  e.turno = a.id;
  e.cola = [];
  const i = a.ataques.findIndex((x) => x.fx.t === 'enemigo' && !D.bloqueo(e, x) && D.objetivos(e, x).includes(objetivoFinal.id));
  assert.ok(i >= 0);
  assert.ok(D.usar(e, i, objetivoFinal.id));
  assert.strictEqual(e.fase, 'fin');
  assert.strictEqual(e.ganador, 'a');
  assert.strictEqual(D.usar(e, 0), false, 'terminado: no se juega más');
});

test('el tiempo agotado pasa el turno y tres faltas seguidas hacen perder', () => {
  const e = nuevo(15);
  const infractor = lado(e);
  const faltas = () => e.faltas[infractor];
  D.agotarTurno(e);
  assert.strictEqual(faltas(), 1);
  assert.strictEqual(e.fase, 'combate');
  // Cada vez que le vuelva a tocar al mismo lado, se agota de nuevo.
  let guardia = 0;
  while (e.fase === 'combate' && guardia++ < 30) {
    if (lado(e) === infractor) D.agotarTurno(e); else D.pasar(e);
  }
  assert.strictEqual(e.fase, 'fin');
  assert.strictEqual(e.ganador, infractor === 'a' ? 'b' : 'a');
  assert.match(e.motivo, /inactividad/);
});

test('jugar con éxito reinicia las faltas y rendirse da la victoria al rival', () => {
  const e = nuevo(17);
  const l = lado(e);
  D.agotarTurno(e);
  e.faltas[l] = 2;
  const i = hastaAtacante(e);
  const actor = D.unidad(e, e.turno);
  e.faltas[actor.lado] = 2;
  D.usar(e, i, D.objetivos(e, actor.ataques[i])[0]);
  assert.strictEqual(e.faltas[actor.lado], 0);
  assert.ok(D.rendirse(e, 'a'));
  assert.strictEqual(e.ganador, 'b');
});

test('la cordura sube a la mitad de velocidad que contra monstruos', () => {
  assert.strictEqual(D.CORDURA.porTurno, 5);
  const e = nuevo(19);
  const actor = D.unidad(e, e.turno);
  D.pasar(e);
  assert.strictEqual(actor.cordura, 5);
});

test('un héroe enloquecido ataca solo y se calma después', () => {
  const e = nuevo(21);
  const actor = D.unidad(e, e.turno);
  // Se lo deja a punto de enloquecer y se cierra su turno.
  actor.cordura = 99;
  D.pasar(e);
  // Cuando le toque de nuevo, delira por su cuenta; el duelo sigue sin quedar esperándolo.
  let guardia = 0;
  while (e.fase === 'combate' && guardia++ < 20) {
    if (e.registro.some((t) => /enloquecido/.test(t))) break;
    D.pasar(e);
  }
  assert.ok(e.registro.some((t) => /enloquecido/.test(t)));
  assert.ok(e.registro.some((t) => /recupera el sentido/.test(t)));
  assert.ok(actor.cordura < 100);
});

test('Milagro solo se usa desde el último puesto', () => {
  const e = nuevo(23, porId(['david', 'wilsiton', 'sunred', 'zukoht']), EQUIPO_B);
  const david = e.lados.a[0];
  david.super = 100;
  e.turno = david.id;
  const milagro = david.ataques.find((a) => a.nombre === 'Milagro');
  assert.match(D.bloqueo(e, milagro), /último puesto/);
});

test('guardar y retomar a la mitad da exactamente lo mismo', () => {
  const jugarPasos = (e, n) => {
    for (let k = 0; k < n && e.fase === 'combate'; k++) {
      const actor = D.unidad(e, e.turno);
      const i = actor.ataques.findIndex((a) => !D.bloqueo(e, a) && a.fx.t === 'enemigo');
      if (i >= 0) D.usar(e, i, D.objetivos(e, actor.ataques[i])[0]); else D.pasar(e);
    }
    return e;
  };
  const medio = jugarPasos(nuevo(31), 8);
  const retomado = jugarPasos(D.importar(JSON.parse(JSON.stringify(D.exportar(medio)))), 20);
  assert.deepStrictEqual(D.exportar(retomado), D.exportar(jugarPasos(medio, 20)));
  assert.strictEqual('rng' in D.exportar(medio, true), false);
});

test('cualquier duelo termina con un ganador (muchas semillas y equipos repetidos)', () => {
  for (let s = 1; s <= 120; s++) {
    const azar = (n) => HEROES[(s * 7 + n * 3) % HEROES.length];
    const a = [0, 1, 2, 3].map((n) => azar(n));
    const b = [4, 5, 6, 7].map((n) => azar(n));
    const e = D.crearDuelo({ a, b }, s, { a: 'A', b: 'B' });
    let guardia = 0;
    while (e.fase === 'combate' && guardia++ < 2000) {
      const actor = D.unidad(e, e.turno);
      const usables = actor.ataques.map((x, i) => ({ x, i })).filter(({ x }) => !D.bloqueo(e, x));
      const elegido = usables[(s + guardia) % usables.length];
      if (!elegido) { D.pasar(e); continue; }
      const obj = D.sinObjetivo(elegido.x) ? undefined : D.objetivos(e, elegido.x)[(s + guardia) % D.objetivos(e, elegido.x).length];
      assert.ok(D.usar(e, elegido.i, obj), `semilla ${s}`);
    }
    assert.strictEqual(e.fase, 'fin', `semilla ${s}`);
    assert.ok(e.ganador === 'a' || e.ganador === 'b');
  }
});
