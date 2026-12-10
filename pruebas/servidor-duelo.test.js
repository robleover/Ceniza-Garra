// Ejecutar: node --test pruebas/servidor-duelo.test.js   (antes: node herramientas/preparar-servidor.js)
const test = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');

function crearReloj() {
  let t = Date.parse('2026-01-01T00:00:00Z');
  return { ahora: () => t, avanzar: (ms) => { t += ms; } };
}

// Almacén en memoria con la misma interfaz que el de Supabase.
function almacenFalso(reloj) {
  const filas = new Map();
  const iso = () => new Date(reloj.ahora()).toISOString();
  return {
    filas,
    async crear(f) { const fila = { id: randomUUID(), ...f, creado: iso(), actualizado: iso() }; filas.set(fila.id, fila); return { id: fila.id }; },
    async leer(id) { const f = filas.get(id); return f ? { ...structuredClone(f), version: f.actualizado } : null; },
    async actualizar(id, version, cambios) {
      const f = filas.get(id);
      if (!f || f.actualizado !== version) return false;
      Object.assign(f, structuredClone(cambios));
      return true;
    },
    async listarEsperando(desde) { return [...filas.values()].filter((f) => f.fase === 'esperando' && Date.parse(f.creado) >= desde); },
    async contarSalasRecientes(ip) { return [...filas.values()].filter((f) => f.ip_a === ip || f.ip_b === ip).length; },
  };
}

async function preparar() {
  const { crearManejadorDuelo } = await import('../supabase/functions/juego/logica-duelo.mjs');
  const { default: Duelo } = await import('../supabase/functions/juego/duelo-motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  const reloj = crearReloj();
  const almacen = almacenFalso(reloj);
  let semilla = 100;
  const m = crearManejadorDuelo({ Duelo, HEROES, almacen, semilla: () => ++semilla, token: () => randomUUID(), ahora: reloj.ahora, usuarioDe: async (t) => (t.startsWith('cuenta') ? `u-${t}` : null) });
  // Quien juega en las pruebas tiene cuenta, salvo que la prueba mande otra "sesion".
  // Crear usa una cuenta y unirse otra: nadie juega contra sí mismo.
  const manejar = async (cuerpo, ip = 'ip') => { reloj.avanzar(1000); return m({ sesion: cuerpo.accion === 'duelo-unirse' ? 'cuenta-b' : 'cuenta-a', ...cuerpo }, ip); };
  return { manejar, almacen, reloj, Duelo };
}

const EQ_A = ['wilsiton', 'sunred', 'david', 'zukoht'];
const EQ_B = ['chelito', 'chelito', 'roble', 'suazini'];

// Deja dos jugadores con el duelo en marcha.
async function duelo(ctx) {
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Ana' }, 'ipA')).cuerpo;
  const b = (await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Beto' }, 'ipB')).cuerpo;
  await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: a.token, heroes: EQ_A });
  const r = await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: b.token, heroes: EQ_B });
  return { id: a.id, a: a.token, b: b.token, vista: r.cuerpo };
}

test('la sala se crea, aparece en la lista y desaparece al entrar el rival', async () => {
  const ctx = await preparar();
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: ' Ana<> ' })).cuerpo;
  assert.strictEqual(a.lado, 'a');
  let lista = (await ctx.manejar({ accion: 'duelo-salas' })).cuerpo.salas;
  assert.deepStrictEqual(lista.map((s) => [s.id, s.nombre]), [[a.id, 'Ana']]);
  assert.ok(!JSON.stringify(lista).includes(a.token), 'la lista no muestra tokens');
  const b = await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Beto' });
  assert.strictEqual(b.estado, 200);
  assert.strictEqual(b.cuerpo.lado, 'b');
  lista = (await ctx.manejar({ accion: 'duelo-salas' })).cuerpo.salas;
  assert.strictEqual(lista.length, 0);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Otro' })).estado, 409, 'sala ocupada');
});

test('rechaza nombres vacíos, salas inexistentes y equipos inválidos', async () => {
  const ctx = await preparar();
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-crear', nombre: '' })).estado, 400);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: randomUUID(), nombre: 'X' })).estado, 404);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: 'basura', nombre: 'X' })).estado, 404);
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Ana' })).cuerpo;
  const b = (await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Beto' })).cuerpo;
  for (const heroes of [[], ['david'], [...EQ_A, 'david'], ['david', 'david', 'david', 'inventado'], 'david']) {
    assert.strictEqual((await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: a.token, heroes })).estado, 400, JSON.stringify(heroes));
  }
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: 'token-falso', heroes: EQ_A })).estado, 403);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: b.token, heroes: ['david', 'david', 'david', 'david'] })).estado, 200, 'repetidos permitidos');
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: b.token, heroes: EQ_A })).estado, 409, 'no se cambia el equipo');
});

test('la elección es a ciegas: no se ve el equipo rival hasta que ambos eligen', async () => {
  const ctx = await preparar();
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Ana' })).cuerpo;
  const b = (await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Beto' })).cuerpo;
  await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: a.token, heroes: EQ_A });
  const vistaB = (await ctx.manejar({ accion: 'duelo-ver', id: a.id, token: b.token })).cuerpo;
  assert.strictEqual(vistaB.fase, 'eligiendo');
  assert.strictEqual(vistaB.rivalElegido, true);
  assert.strictEqual(vistaB.estado, null, 'no hay partida ni equipos a la vista');
  assert.ok(!JSON.stringify(vistaB).includes('wilsiton'));
  await ctx.manejar({ accion: 'duelo-equipo', id: a.id, token: b.token, heroes: EQ_B });
  const jugando = (await ctx.manejar({ accion: 'duelo-ver', id: a.id, token: b.token })).cuerpo;
  assert.strictEqual(jugando.fase, 'jugando');
  assert.strictEqual('rng' in jugando.estado, false, 'sin estado del azar');
  assert.ok(!JSON.stringify(jugando).includes(a.token) && !JSON.stringify(jugando).includes(b.token));
});

test('solo juega quien tiene el turno, y solo con su token', async () => {
  const ctx = await preparar();
  const d = await duelo(ctx);
  const e = d.vista.estado;
  const turnoDe = e.lados.a.concat(e.lados.b).find((u) => u.id === e.turno).lado;
  const [quien, otro] = turnoDe === 'a' ? [d.a, d.b] : [d.b, d.a];
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: otro, tipo: 'pasar' })).estado, 409, 'no es su turno');
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: 'falso', tipo: 'pasar' })).estado, 403);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: quien, tipo: 'regalar' })).estado, 400);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: quien, tipo: 'usar', indice: 99 })).estado, 400);
  const ok = await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: quien, tipo: 'pasar' });
  assert.strictEqual(ok.estado, 200);
});

test('un turno que se pasa de 1 minuto se pierde y tres faltas seguidas dan la derrota', async () => {
  const ctx = await preparar();
  const d = await duelo(ctx);
  const turno = (v) => v.estado.lados.a.concat(v.estado.lados.b).find((u) => u.id === v.estado.turno).lado;
  const antes = turno(d.vista);
  ctx.reloj.avanzar(61_000);
  const v = (await ctx.manejar({ accion: 'duelo-ver', id: d.id, token: d.a })).cuerpo;
  assert.ok(v.estado.registro.some((t) => /se quedó sin tiempo/.test(t)));
  assert.ok(v.estado.faltas[antes] >= 1);
  // Si nadie vuelve, los turnos vencidos se resuelven y alguien pierde por inactividad.
  ctx.reloj.avanzar(60_000 * 40);
  const fin = (await ctx.manejar({ accion: 'duelo-ver', id: d.id, token: d.a })).cuerpo;
  assert.strictEqual(fin.fase, 'terminado');
  assert.ok(fin.ganador === 'a' || fin.ganador === 'b');
});

test('rendirse da la victoria al rival; una sala sin rival se cierra sola', async () => {
  const ctx = await preparar();
  const d = await duelo(ctx);
  const r = (await ctx.manejar({ accion: 'duelo-abandonar', id: d.id, token: d.a })).cuerpo;
  assert.strictEqual(r.fase, 'terminado');
  assert.strictEqual(r.ganador, 'b');
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token: d.b, tipo: 'pasar' })).estado, 409, 'ya terminó');

  const sala = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Sola' })).cuerpo;
  ctx.reloj.avanzar(6 * 60_000);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-salas' })).cuerpo.salas.length, 0);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: sala.id, nombre: 'Tarde' })).estado, 409);
});

test('límite de salas por IP y acciones demasiado rápidas', async () => {
  const ctx = await preparar();
  for (let i = 0; i < 30; i++) assert.strictEqual((await ctx.manejar({ accion: 'duelo-crear', nombre: 'S' }, 'spam')).estado, 200);
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-crear', nombre: 'S' }, 'spam')).estado, 429);

  const ctx2 = await preparar();
  const d = await duelo(ctx2);
  const e = d.vista.estado;
  const turnoDe = e.lados.a.concat(e.lados.b).find((u) => u.id === e.turno).lado;
  const quien = turnoDe === 'a' ? d.a : d.b;
  // Sin pausa entre jugadas (llamando directo al manejador, sin avanzar el reloj).
  const { crearManejadorDuelo } = await import('../supabase/functions/juego/logica-duelo.mjs');
  const { default: Duelo } = await import('../supabase/functions/juego/duelo-motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  const directo = crearManejadorDuelo({ Duelo, HEROES, almacen: ctx2.almacen, semilla: () => 1, token: () => randomUUID(), ahora: ctx2.reloj.ahora });
  ctx2.reloj.avanzar(1000);
  assert.strictEqual((await directo({ accion: 'duelo-jugar', id: d.id, token: quien, tipo: 'pasar' })).estado, 200);
  const sig = (await directo({ accion: 'duelo-ver', id: d.id, token: d.a })).cuerpo;
  const turnoSig = sig.estado.lados.a.concat(sig.estado.lados.b).find((u) => u.id === sig.estado.turno).lado;
  ctx2.reloj.avanzar(100);
  assert.strictEqual((await directo({ accion: 'duelo-jugar', id: d.id, token: turnoSig === 'a' ? d.a : d.b, tipo: 'pasar' })).estado, 429);
});

test('un duelo completo se juega por el servidor hasta que alguien gana', async () => {
  const ctx = await preparar();
  const d = await duelo(ctx);
  let v = d.vista;
  for (let paso = 0; paso < 600 && v.fase === 'jugando'; paso++) {
    const e = v.estado;
    const actor = e.lados.a.concat(e.lados.b).find((u) => u.id === e.turno);
    const token = actor.lado === 'a' ? d.a : d.b;
    let r = null;
    for (let i = 0; i < actor.ataques.length && !r; i++) {
      for (const objetivo of [undefined, ...e.lados.a.concat(e.lados.b).map((u) => u.id)]) {
        const t = await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token, tipo: 'usar', indice: i, objetivo });
        if (t.estado === 200) { r = t; break; }
      }
    }
    if (!r) r = await ctx.manejar({ accion: 'duelo-jugar', id: d.id, token, tipo: 'pasar' });
    assert.strictEqual(r.estado, 200, JSON.stringify(r.cuerpo));
    v = r.cuerpo;
  }
  assert.strictEqual(v.fase, 'terminado');
  assert.ok(['a', 'b'].includes(v.ganador));
});

test('un invitado no puede crear ni entrar a una sala', async () => {
  const ctx = await preparar();
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Ana' })).cuerpo;
  for (const sesion of [undefined, 'falsa']) {
    assert.strictEqual((await ctx.manejar({ accion: 'duelo-crear', nombre: 'Intruso', sesion })).estado, 401);
    assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Intruso', sesion })).estado, 401);
  }
  assert.strictEqual(ctx.almacen.filas.size, 1);
});

test('cada duelo guarda las dos cuentas, sin mostrarlas, y nadie entra a su propia sala', async () => {
  const ctx = await preparar();
  const a = (await ctx.manejar({ accion: 'duelo-crear', nombre: 'Ana' })).cuerpo;
  assert.strictEqual((await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Yo', sesion: 'cuenta-a' })).estado, 409);
  const b = (await ctx.manejar({ accion: 'duelo-unirse', id: a.id, nombre: 'Beto' })).cuerpo;
  const fila = ctx.almacen.filas.get(a.id);
  assert.deepStrictEqual([fila.usuario_a, fila.usuario_b], ['u-cuenta-a', 'u-cuenta-b']);
  const v = await ctx.manejar({ accion: 'duelo-ver', id: a.id, token: b.token });
  assert.ok(!JSON.stringify(v.cuerpo).includes('u-cuenta'));
});
