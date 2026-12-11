// Ejecutar: node --test pruebas/mazmorra.test.js
const test = require('node:test');
const assert = require('node:assert');
const M = require('../juego/mazmorra-motor.js');
const HEROES = require('../juego/heroes.js');

function azarFijo(semilla) {
  let s = semilla % 2147483646 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Juega solo. Con "listo" cura a los heridos y ataca al enemigo más débil.
function jugar(grupo, azar, listo, mazmorra) {
  const e = M.crearPartida(grupo, azar, mazmorra);
  const uno = (l) => l[Math.floor(azar() * l.length)];
  let llegoAlJefe = false;
  for (let paso = 0; paso < 3000 && !['victoria', 'derrota'].includes(e.fase); paso++) {
    if (e.fase === 'puertas') {
      assert.ok(e.puertas.length >= 2 && e.puertas.length <= 4);
      M.entrar(e, 0);
    } else if (e.fase === 'hallazgo') M.continuar(e);
    else {
      llegoAlJefe = llegoAlJefe || e.enemigos.some((x) => x.jefe);
      const actor = M.unidad(e, e.turno);
      const opciones = actor.ataques.map((a, i) => ({ a, i })).filter(({ a }) => !M.bloqueo(e, a));
      // Sin ataque posible (o solo apoyo), cambia de puesto.
      if (!opciones.some(({ a }) => a.fx.dmg) && azar() < 0.7) {
        const alFrente = actor.ataques.some((a) => a.fx.dmg && a.desde.includes(1));
        if (M.mover(e, actor.id, alFrente ? -1 : 1)) continue;
      }
      if (!opciones.length) { M.pasar(e); continue; }
      let objetivo;
      let elegida;
      if (listo) {
        const herido = e.heroes.filter((h) => h.vida > 0 && h.vida < h.max * 0.5)[0];
        const cura = herido && opciones.find(({ a }) => a.fx.cura && a.fx.t === 'aliado');
        if (cura) { elegida = cura; objetivo = herido.id; }
        else {
          const danan = opciones.filter(({ a }) => a.fx.dmg).sort((x, y) => y.a.fx.dmg[1] - x.a.fx.dmg[1]);
          elegida = danan[0] || uno(opciones);
          objetivo = uno(M.objetivos(e, elegida.a));
        }
      } else {
        elegida = uno(opciones);
        objetivo = uno(M.objetivos(e, elegida.a));
      }
      assert.ok(M.usar(e, elegida.i, objetivo), `${actor.nombre} no pudo usar ${elegida.a.nombre}`);
    }
  }
  assert.ok(['victoria', 'derrota'].includes(e.fase), `partida atascada en ${e.fase}`);
  return { gano: e.fase === 'victoria', llegoAlJefe, evento: e.evento };
}

test('las partidas terminan y el jefe aparece tras 10 eventos', () => {
  for (const listo of [false, true]) {
    for (const tam of [1, 2, 3, 4]) {
      let gano = 0;
      let jefe = 0;
      const N = 600;
      for (let n = 1; n <= N; n++) {
        const azar = azarFijo(n * 7919 + tam);
        const grupo = HEROES.slice().sort(() => azar() - 0.5).slice(0, tam);
        const r = jugar(grupo, azar, listo);
        if (r.llegoAlJefe) { jefe++; assert.strictEqual(r.evento, M.EVENTOS); }
        if (r.gano) gano++;
      }
      console.log(`${listo ? 'con estrategia' : 'al azar'}, ${tam} héroes: llega al jefe ${Math.round(100 * jefe / N)}%, gana ${Math.round(100 * gano / N)}%`);
    }
  }
});

test('los alcances y los puestos se respetan', () => {
  const e = M.crearPartida(HEROES.filter((h) => ['wilsiton', 'sunred', 'david', 'zukoht'].includes(h.id)), () => 0.01);
  assert.deepStrictEqual(e.heroes.map((h) => h.id), ['wilsiton', 'sunred', 'david', 'zukoht']);
  assert.ok(M.mover(e, 'zukoht', -1)); // gratis frente a las puertas
  assert.strictEqual(M.puesto(e, M.unidad(e, 'zukoht')), 3);
  M.entrar(e, 0);
  const actor = M.unidad(e, e.turno);
  for (const a of actor.ataques) {
    if (!a.desde.includes(M.puesto(e, actor))) assert.ok(M.bloqueo(e, a));
    for (const id of M.objetivos(e, a)) {
      if (a.fx.t === 'enemigo') assert.ok(a.alcanza.includes(M.puesto(e, M.unidad(e, id))));
    }
  }
  assert.ok(M.linea(e).ahora.length > 0 && M.linea(e).ahora[0].id === e.turno);
});

test('con pausas, cada enemigo espera su turno', () => {
  const e = M.crearPartida(HEROES.slice(0, 4), azarFijo(11));
  e.pausas = true;
  let rivales = 0;
  for (let paso = 0; paso < 1000 && !['victoria', 'derrota'].includes(e.fase); paso++) {
    if (e.fase === 'puertas') M.entrar(e, 0);
    else if (e.fase === 'hallazgo') M.continuar(e);
    else if (e.pendiente) {
      assert.strictEqual(e.turno, null);
      assert.strictEqual(M.usar(e, 0), false);
      assert.strictEqual(M.linea(e).ahora[0].id, e.pendiente);
      assert.ok(M.turnoRival(e));
      rivales++;
    } else M.pasar(e);
  }
  assert.ok(rivales > 0);
  assert.strictEqual(e.fase, 'derrota'); // sin atacar nunca, el grupo cae
});

test('el puntaje suma eventos, jefe, logros y riesgo', () => {
  const e = M.crearPartida(HEROES.slice(0, 2), azarFijo(5));
  assert.strictEqual(M.puntaje(e).total, 0);
  Object.assign(e, { evento: 7, fase: 'victoria' });
  Object.assign(e.marcas, { enemigos: 10, golems: 1, turnosJefe: 10, golpeFinal: 14, maldiciones: 2 });
  const vida = e.heroes.reduce((s, h) => s + h.vida, 0);
  const base = 700 + 580 + 1000 + 400 + vida * 3 + 300 + 500 + 400 + 300;
  const r = M.puntaje(e);
  assert.strictEqual(r.total, Math.round(base * 1.8));
  assert.deepStrictEqual(r.logros.map((l) => l.nombre), ['Sin bajas', 'Maldito y vencedor', 'Matadioses']);
});

test('en lo profundo los esqueletos vuelven y las peleas largas traen refuerzos', () => {
  const e = M.crearPartida(HEROES.slice(0, 4), azarFijo(3));
  Object.assign(e, { evento: 6, puertas: [{}] });
  const azar = e.azar;
  e.azar = () => 0.01; // combate
  M.entrar(e, 0);
  e.azar = azar;
  // Sin invocadores: ocuparían los cuatro puestos y no quedaría sitio para el esqueleto.
  e.enemigos = e.enemigos.filter((x) => x.tipo !== 'jefe-goblin');
  const primero = e.enemigos.length;
  const hueso = e.enemigos[0];
  Object.assign(hueso, { tipo: 'esqueleto', vida: 0 });
  for (let i = 0; i < 80 && e.fase === 'combate'; i++) {
    e.heroes.forEach((h) => { h.vida = h.max; });
    M.pasar(e);
  }
  assert.ok(hueso.alzado && hueso.vida > 0);
  assert.ok(e.enemigos.length > primero || e.enemigos.filter((x) => x.vida > 0).length === 4);
});

test('la Nube pestilente envenena a todos y la vida se conserva entre fases', () => {
  const e = M.crearPartida(HEROES.filter((h) => ['zukoht', 'wilsiton'].includes(h.id)), () => 0.01);
  M.entrar(e, 0);
  const z = M.unidad(e, 'zukoht');
  e.turno = 'zukoht';
  e.pausas = true;
  e.cola = [e.enemigos[0].id]; // el enemigo queda esperando
  assert.ok(M.usar(e, z.ataques.findIndex((a) => a.nombre === 'Nube pestilente')));
  assert.ok(e.enemigos.every((x) => x.males.length));
  const w = M.unidad(e, 'wilsiton');
  w.vida = 5;
  e.enemigos.forEach((x) => { x.vida = 0; });
  e.turno = 'zukoht';
  M.pasar(e);
  assert.strictEqual(e.fase, 'hallazgo');
  assert.strictEqual(w.vida, 5);
});

test('los monstruos juegan en equipo', () => {
  // Se fuerza la secuencia de azar al cruzar la puerta.
  const combate = (tiradas, evento = 4) => {
    const e = M.crearPartida(HEROES.slice(0, 4), () => 0.5);
    e.pausas = true;
    e.evento = evento;
    e.azar = () => (tiradas.length ? tiradas.shift() : 0.5);
    M.entrar(e, 0);
    return e;
  };
  const chaman = combate([0.01, 0.9, 0.05]);
  assert.strictEqual(chaman.enemigos.length, 4);
  assert.strictEqual(chaman.enemigos[3].tipo, 'chaman-goblin');

  const clan = combate([0.01, 0.9, 0.9, 0.01], 3); // tres enemigos: queda un puesto libre
  const jefe = clan.enemigos.find((x) => x.tipo === 'jefe-goblin');
  assert.ok(jefe);
  const antes = clan.enemigos.length;
  clan.pendiente = jefe.id;
  clan.turno = null;
  clan.cola = [jefe.id, clan.heroes[0].id];
  M.turnoRival(clan);
  assert.strictEqual(clan.enemigos.length, antes + 1);
  jefe.vida = 0;
  clan.turno = clan.heroes[0].id;
  clan.pendiente = null;
  clan.cola = [clan.heroes[1].id];
  M.pasar(clan);
  assert.ok(clan.enemigos.some((x) => x.tipo === 'goblin' && x.aturdido));
});

test('la cordura sube con turnos y golpes, baja entre salas y enloquece a 100', () => {
  const e = M.crearPartida(HEROES.slice(0, 2), azarFijo(9));
  e.pausas = true;
  const azar = e.azar;
  e.azar = () => 0.01; // combate
  M.entrar(e, 0);
  e.azar = azar;
  while (e.fase === 'combate' && e.pendiente) M.turnoRival(e);
  if (e.fase !== 'combate') return assert.fail('se esperaba un combate');
  const h = M.unidad(e, e.turno);
  const antes = h.cordura;
  M.pasar(e);
  assert.strictEqual(h.cordura, antes + M.CORDURA.porTurno);
  // Al llenarse, ya no se le pide que elija: actúa solo.
  h.cordura = 100;
  for (let i = 0; i < 20 && e.fase === 'combate' && e.pendiente !== h.id; i++) {
    if (e.pendiente) M.turnoRival(e); else M.pasar(e);
  }
  assert.strictEqual(e.pendiente, h.id);
  const n = e.registro.length;
  M.turnoRival(e);
  assert.ok(e.registro.slice(n).some((t) => t.includes('enloquecido')));
  Object.assign(e, { fase: 'hallazgo' });
  h.cordura = 100;
  M.continuar(e);
  assert.strictEqual(h.cordura, 50);
});

test('no se puede alargar un combate sin fin', () => {
  const e = M.crearPartida(HEROES.slice(0, 4), azarFijo(21));
  M.entrar(e, 0);
  // Aunque nadie ataque y todos se curen, la cordura termina el combate.
  for (let i = 0; i < 600 && e.fase === 'combate'; i++) {
    e.enemigos.forEach((x) => { x.ataques = x.ataques.map((a) => ({ ...a, dmg: [0, 0] })); });
    M.pasar(e);
  }
  assert.notStrictEqual(e.fase, 'combate');
});

test('Atlántida: las partidas terminan y el Rey Tritón aparece tras 10 eventos', () => {
  let jefe = 0;
  for (const tam of [1, 2, 4]) {
    for (let n = 1; n <= 300; n++) {
      const azar = azarFijo(n * 104729 + tam);
      const grupo = HEROES.slice().sort(() => azar() - 0.5).slice(0, tam);
      const r = jugar(grupo, azar, n % 2 === 0, 'atlantida');
      if (r.llegoAlJefe) { jefe++; assert.strictEqual(r.evento, M.EVENTOS); }
    }
  }
  // Los grupos pequeños casi nunca llegan: basta con que alguno de todos lo logre.
  assert.ok(jefe > 0, 'nadie llegó al Rey Tritón');
});

test('Atlántida: enemigos propios y sin los del laberinto', () => {
  const e = M.crearPartida(HEROES.slice(0, 4), () => 0.01, 'atlantida');
  assert.strictEqual(e.mazmorra.id, 'atlantida');
  const propios = new Set(e.mazmorra.tipos.concat(e.mazmorra.jefe));
  for (const t of propios) assert.strictEqual(M.ENEMIGOS[t].mazmorra, 'atlantida', t);
  M.entrar(e, 0);
  assert.ok(e.enemigos.every((x) => propios.has(x.tipo)));
});

test('Atlántida: al llegar a 100 de oxígeno pierde 2 turnos y vuelve con 50', () => {
  const e = M.crearPartida(HEROES.slice(0, 4).map((h) => ({ ...h, stats: { ...h.stats, vida: 900 } })), () => 0.01, 'atlantida');
  M.entrar(e, 0);
  assert.strictEqual(e.fase, 'combate');
  const h = M.unidad(e, e.turno);
  h.cordura = 90;
  M.pasar(e); // +10 al cerrar el turno
  assert.strictEqual(h.respirando, 2);
  assert.ok(e.registro.some((t) => t.includes('se queda sin aire')));
  let vueltas = 0;
  while (e.turno !== h.id && e.fase === 'combate' && vueltas++ < 200) M.pasar(e);
  assert.strictEqual(e.turno, h.id, 'el héroe debe volver a jugar');
  assert.strictEqual(h.respirando, 0);
  assert.ok(h.cordura >= 50 && h.cordura <= 70, `volvió con ${h.cordura}`);
  assert.strictEqual(e.registro.filter((t) => t.includes('a tomar aire')).length, 1);
  assert.strictEqual(e.registro.filter((t) => t.includes('regresa a la lucha')).length, 1);
});

test('Atlántida: sinergias de la naga, el tritón, el cangrejo y la sirena', () => {
  const grupo = () => HEROES.slice(0, 2).map((h) => ({ ...h, stats: { ...h.stats, vida: 900, defensa: 0 } }));
  const prueba = (tipos) => {
    const e = M.crearPartida(grupo(), () => 0.5, 'atlantida');
    e.fase = 'combate';
    e.enemigos = tipos.map((t, i) => ({ ...M.ENEMIGOS[t], id: `${t}-${i}`, tipo: t, max: M.ENEMIGOS[t].vida, vida: M.ENEMIGOS[t].vida, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0 }));
    return e;
  };
  // Cangrejo: +1 de defensa a los demás mientras viva (no a sí mismo).
  let e = prueba(['cangrejo', 'naga']);
  const ataqueDe = (idx) => e.heroes[idx].ataques.findIndex((a) => a.fx.dmg && a.desde.includes(M.puesto(e, e.heroes[idx])));
  e.turno = e.heroes[0].id;
  const i = ataqueDe(0);
  const naga = e.enemigos[1];
  const antes = naga.vida;
  M.usar(e, i, naga.id);
  const conCoraza = antes - naga.vida;
  e = prueba(['naga']);
  e.turno = e.heroes[0].id;
  const solo = e.enemigos[0];
  const antes2 = solo.vida;
  M.usar(e, ataqueDe(0), solo.id);
  assert.strictEqual(antes2 - solo.vida, conCoraza + 1);
});

test('Atlántida: el pulpo atrapa, el pez linterna delata y el tiburón huele la sangre', () => {
  const grupo = HEROES.slice(0, 3).map((h) => ({ ...h, stats: { ...h.stats, vida: 900, defensa: 0 } }));
  const preparar = (tipos) => {
    const e = M.crearPartida(grupo, () => 0.1, 'atlantida'); // con 0.1 elige siempre el primer ataque y el primer blanco
    e.fase = 'combate';
    e.pausas = true;
    e.enemigos = tipos.map((t, i) => ({ ...M.ENEMIGOS[t], id: `${t}-${i}`, tipo: t, max: M.ENEMIGOS[t].vida, vida: M.ENEMIGOS[t].vida, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0 }));
    return e;
  };
  // Hace que el enemigo `indice` juegue su turno ahora.
  const turnoDe = (e, indice) => {
    const marca = e.registro.length;
    e.cola = [e.enemigos[indice].id];
    e.turno = null;
    e.pendiente = e.enemigos[indice].id;
    assert.ok(M.turnoRival(e));
    return e.registro.slice(marca).join(' ');
  };

  // Pulpo: atrapa, el atrapado no se mueve, pierde defensa y los siguientes golpes hacen +2.
  let e = preparar(['pulpo']);
  const victima = e.heroes[0];
  assert.match(turnoDe(e, 0), /queda atrapado/);
  assert.strictEqual(victima.atrapado, 2);
  assert.ok(M.valor(victima, 'defensa') <= -2);
  e.turno = victima.id;
  assert.strictEqual(M.mover(e, victima.id, 1), false, 'un atrapado no se mueve');
  assert.match(turnoDe(e, 0), /Presa fácil/);

  // Pez linterna: delata a un héroe y, mientras viva, el golpe contra él pega más.
  e = preparar(['pez-linterna', 'tiburon']);
  assert.match(turnoDe(e, 0), /queda deslumbrado/);
  assert.ok(e.heroes.some((h) => h.deslumbrado));
  assert.match(turnoDe(e, 1), /delata/);
  e.enemigos[0].vida = 0; // sin pez, la marca no sirve
  assert.doesNotMatch(turnoDe(e, 1), /delata/);

  // Tiburón: frenesí contra un héroe por debajo de la mitad de su vida.
  e = preparar(['tiburon']);
  e.heroes[0].vida = 100;
  assert.match(turnoDe(e, 0), /frenesí/);
});

test('los movimientos forzados por habilidades se anotan con su causa', () => {
  const grupo = HEROES.filter((h) => ['wilsiton', 'sunred', 'david', 'zukoht'].includes(h.id)).map((h) => ({ ...h, stats: { ...h.stats, vida: 900 } }));
  // Embestida de Sunred: avanza, y el que iba delante cede su puesto.
  let e = M.crearPartida(grupo, () => 0.1);
  M.entrar(e, 0);
  const sunred = M.unidad(e, 'sunred');
  e.turno = 'sunred';
  M.mover(e, 'sunred', 1); // lo manda al puesto 3 para poder embestir
  e.movidos.length = 0;
  e.turno = 'sunred';
  const i = sunred.ataques.findIndex((a) => a.fx.avanza);
  assert.strictEqual(M.bloqueo(e, sunred.ataques[i]), null);
  M.usar(e, i, M.objetivos(e, sunred.ataques[i])[0]);
  assert.ok(e.movidos.some((m) => m.id === 'sunred' && /avanza con Embestida/.test(m.texto)));
  assert.ok(e.movidos.some((m) => m.id !== 'sunred' && /cede su puesto/.test(m.texto)));
  assert.ok(e.registro.some((t) => /avanza con Embestida \(puesto \d → \d\)/.test(t)));

  // Arpía: arrastra al frente a su víctima y los demás retroceden.
  e = M.crearPartida(grupo, () => 0.1);
  e.fase = 'combate';
  e.pausas = true;
  const A = M.ENEMIGOS.arpia;
  e.enemigos = [{ ...A, id: 'a0', tipo: 'arpia', max: A.vida, vida: A.vida, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0 }];
  e.cola = ['a0'];
  e.turno = null;
  e.pendiente = 'a0';
  M.turnoRival(e);
  assert.ok(e.movidos.some((m) => m.a === 1 && /arrastrado al frente por Arpía/.test(m.texto)));
  assert.ok(e.registro.some((t) => /arrastrado al frente por Arpía \(Garras que arrastran\) \(puesto 3 → 1\)/.test(t)));
});

test('la sirena ahogada es no muerta: el Tajo consagrado le hace más daño', () => {
  const grupo = HEROES.filter((h) => h.id === 'wilsiton').map((h) => ({ ...h, stats: { ...h.stats, vida: 900 } }));
  const golpe = (tipo) => {
    const e = M.crearPartida(grupo, () => 0.5, 'atlantida');
    e.fase = 'combate';
    const base = M.ENEMIGOS[tipo];
    e.enemigos = [{ ...base, id: 'x', tipo, max: 999, vida: 999, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0 }];
    e.turno = 'wilsiton';
    assert.ok(M.usar(e, 0, 'x'));
    return { quitado: 999 - e.enemigos[0].vida, defensa: base.defensa };
  };
  const sirena = golpe('sirena');
  const naga = golpe('naga'); // mismo golpe, sin ser no muerta
  assert.strictEqual((sirena.quitado + sirena.defensa) - (naga.quitado + naga.defensa), 4);
});

test('el supremo se carga con turnos y golpes, se gasta al usarlo y Milagro levanta caídos', () => {
  const grupo = HEROES.filter((h) => ['david', 'sunred'].includes(h.id)).map((h) => ({ ...h, stats: { ...h.stats, vida: 900 } }));
  const e = M.crearPartida(grupo, () => 0.5);
  M.entrar(e, 0);
  assert.strictEqual(e.fase, 'combate');
  const actor = M.unidad(e, e.turno);
  const sup = actor.ataques.findIndex((a) => a.super);
  assert.ok(sup >= 0, 'cada héroe tiene un supremo');
  assert.match(M.bloqueo(e, actor.ataques[sup]), /^Carga \d+\/100$/);
  assert.ok(!M.usar(e, sup, M.objetivos(e, actor.ataques[sup])[0]), 'sin carga no se puede usar');
  const antes = actor.super;
  M.pasar(e);
  assert.ok(actor.super > antes || e.turno !== actor.id, 'pasar un turno carga');

  // Con la carga llena: se usa y se gasta.
  let h = M.unidad(e, e.turno);
  h.super = 100;
  const i = h.ataques.findIndex((a) => a.super);
  assert.strictEqual(M.bloqueo(e, h.ataques[i]), h.ataques[i].desde.includes(M.puesto(e, h)) ? (M.objetivos(e, h.ataques[i]).length || ['yo', 'grupo'].includes(h.ataques[i].fx.t) ? null : 'Nadie a su alcance') : `Solo desde el puesto ${h.ataques[i].desde.join(', ')}`);
  if (!M.bloqueo(e, h.ataques[i])) {
    assert.ok(M.usar(e, i, M.objetivos(e, h.ataques[i])[0]));
    assert.ok(h.super <= 15, `el supremo debe gastarse (quedó en ${h.super})`);
  }

  // Milagro: un caído se levanta.
  const e2 = M.crearPartida(grupo, () => 0.5);
  M.entrar(e2, 0);
  const david = e2.heroes.find((x) => x.id === 'david');
  const otro = e2.heroes.find((x) => x.id !== 'david');
  otro.vida = 0;
  david.super = 100;
  e2.turno = 'david';
  const milagro = david.ataques.findIndex((a) => a.nombre === 'Milagro');
  M.usar(e2, milagro);
  assert.ok(otro.vida > 0, 'Milagro levanta al caído');
  assert.strictEqual(david.super <= 15, true);

  // Milagro solo se usa desde el último puesto, al fondo.
  const e3 = M.crearPartida(grupo, () => 0.5);
  M.entrar(e3, 0);
  const d3 = e3.heroes.find((x) => x.id === 'david');
  d3.super = 100;
  e3.turno = 'david';
  const m3 = d3.ataques.find((a) => a.nombre === 'Milagro');
  const ultimo = e3.heroes.filter((h) => h.vida > 0).length;
  const listo = () => { d3.super = 100; e3.turno = 'david'; };
  while (M.puesto(e3, d3) > 1) { listo(); M.mover(e3, 'david', -1); } // al frente
  listo();
  assert.match(M.bloqueo(e3, m3), /último puesto/);
  while (M.puesto(e3, d3) < ultimo) { listo(); M.mover(e3, 'david', 1); }
  listo();
  assert.strictEqual(M.bloqueo(e3, m3), null);
});

test('el especial del jefe se carga al azar y se lanza al llenarse: furia del Minotauro y Maremoto', () => {
  const grupo = HEROES.slice(0, 4).map((h) => ({ ...h, stats: { ...h.stats, vida: 500 } }));
  const jefeEn = (mazmorra, tipo) => {
    const e = M.crearPartida(grupo, () => 0.1, mazmorra);
    e.fase = 'combate';
    e.enemigos = [{ ...M.ENEMIGOS[tipo], id: 'jefe', tipo, vida: 900, max: 900, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0, danoMult: 1, especial: 0 }];
    e.pausas = true;
    return e;
  };
  const turnosHasta = (e, suceso) => {
    let n = 0;
    while (!e.especiales.length && n < 20) { e.pendiente = 'jefe'; e.cola = ['jefe']; M.turnoRival(e); n += 1; }
    return n;
  };
  // Con el azar al mínimo tarda 9 turnos; con el máximo, 5. Nunca menos de 5 ni más de 9.
  let e = jefeEn('minotauro', 'minotauro');
  e.azar = () => 0.99;
  assert.strictEqual(turnosHasta(e), 5);
  e = jefeEn('minotauro', 'minotauro');
  e.azar = () => 0;
  assert.strictEqual(turnosHasta(e), 9);

  // Furia: +20 % de daño permanente, y se nota en los golpes.
  e = jefeEn('minotauro', 'minotauro');
  e.azar = () => 0.99;
  turnosHasta(e);
  assert.strictEqual(e.especiales[0].tipo, 'furia');
  assert.strictEqual(e.enemigos[0].danoMult, 1.2);
  assert.strictEqual(e.enemigos[0].especial, 0, 'la carga se reinicia');

  // En el mismo turno de la furia también ataca, y si toca bramar (cada 4 turnos) además brama.
  for (const turnos of [0, 2, 3]) {
    e = jefeEn('minotauro', 'minotauro');
    e.azar = () => 0.5;
    Object.assign(e.enemigos[0], { turnos, especial: 99 });
    const vidaAntes = e.heroes.reduce((t, h) => t + h.vida, 0);
    turnosHasta(e);
    assert.strictEqual(e.enemigos[0].danoMult, 1.2);
    assert.ok(e.heroes.reduce((t, h) => t + h.vida, 0) < vidaAntes, `sin golpe con ${turnos} turnos previos`);
    assert.strictEqual(e.enemigos[0].fuerza, turnos === 3 ? 1 : 0, 'el bramido se suma cada 4 turnos, sin quitarle el golpe');
  }

  // Maremoto: cada héroe pierde el 20 % de su vida actual.
  e = jefeEn('atlantida', 'rey-triton');
  e.heroes[0].vida = 300;
  e.azar = () => 0.99;
  e.enemigos[0].especial = 90; // a punto de llenarse
  turnosHasta(e);
  assert.strictEqual(e.especiales[0].tipo, 'maremoto');
  assert.strictEqual(e.heroes[0].vida, 240);
  assert.strictEqual(e.heroes[1].vida, 400);
  assert.ok(e.registro.some((t) => /Maremoto/.test(t)));
});

test('Grito de guerra manda a Chelito al frente y lo avisa', () => {
  const grupo = HEROES.filter((h) => ['wilsiton', 'sunred', 'david', 'chelito'].includes(h.id));
  const e = M.crearPartida(grupo, () => 0.5);
  M.entrar(e, 0);
  const c = e.heroes.find((h) => h.id === 'chelito');
  e.turno = 'chelito';
  e.movidos.length = 0;
  assert.ok(M.puesto(e, c) > 1);
  const i = c.ataques.findIndex((a) => a.nombre === 'Grito de guerra');
  assert.ok(M.usar(e, i));
  assert.strictEqual(M.puesto(e, c), 1);
  assert.ok(e.movidos.some((m) => m.id === 'chelito' && /al frente con Grito de guerra/.test(m.texto)));
});

// Juega N pasos automáticos y devuelve la partida.
function pasos(e, n) {
  for (let i = 0; i < n && !['victoria', 'derrota'].includes(e.fase); i++) {
    if (e.fase === 'puertas') M.entrar(e, 0);
    else if (e.fase === 'hallazgo') M.continuar(e);
    else {
      const a = M.unidad(e, e.turno);
      const k = a.ataques.findIndex((x) => !M.bloqueo(e, x) && x.fx.dmg);
      if (k < 0) { M.pasar(e); continue; }
      const ob = M.objetivos(e, a.ataques[k]);
      M.usar(e, k, ob[0]);
    }
  }
  return e;
}

test('con la misma semilla la partida es idéntica, y se puede guardar y retomar', () => {
  const grupo = HEROES.slice(0, 4);
  const a = pasos(M.crearPartida(grupo, 12345, 'atlantida'), 60);
  const b = pasos(M.crearPartida(grupo, 12345, 'atlantida'), 60);
  assert.deepStrictEqual(M.exportar(a), M.exportar(b));
  assert.notDeepStrictEqual(M.exportar(a), M.exportar(pasos(M.crearPartida(grupo, 999, 'atlantida'), 60)));

  // Guardar a la mitad y seguir da lo mismo que no haberse detenido.
  const medio = pasos(M.crearPartida(grupo, 777), 25);
  const retomada = pasos(M.importar(JSON.parse(JSON.stringify(M.exportar(medio)))), 40);
  assert.deepStrictEqual(M.exportar(retomada), M.exportar(pasos(medio, 40)));

  // La versión pública no deja ver el estado del azar.
  assert.strictEqual('rng' in M.exportar(medio, true), false);
  assert.strictEqual('rng' in M.exportar(medio), true);
});

test('las salas sin combate salen separadas y como máximo tres por partida', () => {
  for (let n = 1; n <= 500; n++) {
    const e = M.crearPartida(HEROES.slice(0, 4), n * 7919);
    const lista = [];
    while (lista.length < M.EVENTOS) {
      e.fase = 'puertas';
      e.puertas = [{}];
      M.entrar(e, 0);
      lista.push(e.fase === 'hallazgo');
      e.evento = lista.length;
    }
    assert.ok(lista.filter(Boolean).length <= 3, `semilla ${n}`);
    lista.forEach((especial, i) => { if (especial) assert.ok(!lista[i + 1] && !lista[i + 2], `semilla ${n}, sala ${i}`); });
  }
});
