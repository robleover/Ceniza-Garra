// Ejecutar: node --test pruebas/servidor.test.js   (antes: node herramientas/preparar-servidor.js)
const test = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');

// Reloj controlable y almacén en memoria con la misma interfaz que el de Supabase.
function crearReloj() {
  let t = Date.parse('2026-01-01T00:00:00Z');
  return { ahora: () => t, avanzar: (ms) => { t += ms; } };
}

function almacenFalso(reloj) {
  const filas = new Map();
  const ranking = [];
  const iso = () => new Date(reloj.ahora()).toISOString();
  return {
    ranking,
    filas,
    async crear(f) { const fila = { id: randomUUID(), ...f, creado: iso(), actualizado: iso() }; filas.set(fila.id, fila); return { id: fila.id }; },
    async leer(id) { const f = filas.get(id); return f ? { ...structuredClone(f), version: f.actualizado } : null; },
    async actualizar(id, version, cambios) {
      const f = filas.get(id);
      if (!f || f.actualizado !== version) return false;
      Object.assign(f, structuredClone(cambios));
      return true;
    },
    async asignar(id, usuario) { const f = filas.get(id); if (f && !f.usuario) f.usuario = usuario; },
    async ultimaDe(usuario) { const f = [...filas.values()].filter((x) => x.usuario === usuario && !x.terminada).pop(); return f ? { ...structuredClone(f), version: f.actualizado } : null; },
    async contarRecientes(ip) { return [...filas.values()].filter((f) => f.ip === ip).length; },
    async contarTerminadasRecientes(ip) { return [...filas.values()].filter((f) => f.ip === ip && f.terminada).length; },
    async mejorDe(usuario, mazmorra) { return ranking.find((r) => r.mazmorra === mazmorra && r.usuario === usuario) || null; },
    async sinCuentaDe(nombre, mazmorra) { return ranking.find((r) => r.mazmorra === mazmorra && !r.usuario && r.nombre.toLowerCase() === nombre.toLowerCase()) || null; },
    async gano(usuario, mazmorra) { return [...filas.values()].some((f) => f.usuario === usuario && f.mazmorra === mazmorra && f.terminada && f.estado.fase === 'victoria'); },
    async partidasDe(usuario) { return [...filas.values()].filter((f) => f.usuario === usuario && f.terminada).map((f) => structuredClone(f)).reverse(); },
    async duelosDe(usuario) { return (this.duelos || []).filter((d) => d.usuario_a === usuario || d.usuario_b === usuario); },
    async registrarPuntaje(f) { const fila = { id: ranking.length + 1, ...f }; ranking.push(fila); return fila.id; },
    async mejorarPuntaje(id, f) { Object.assign(ranking.find((r) => r.id === id), f); },
  };
}

async function preparar() {
  const { crearManejador } = await import('../supabase/functions/juego/logica.mjs');
  const { default: Mazmorra } = await import('../supabase/functions/juego/motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  const reloj = crearReloj();
  const almacen = almacenFalso(reloj);
  let semilla = 1000;
  const manejar = crearManejador({ Mazmorra, HEROES, almacen, semilla: () => ++semilla, ahora: reloj.ahora, usuarioDe: async (t) => ({ 'token-ana': 'u-ana', 'token-beto': 'u-beto' })[t] || null });
  // Las pruebas juegan como una persona: cada acción llega un poco después de la anterior.
  const jugador = async (cuerpo, ip) => { reloj.avanzar(1500); return manejar(cuerpo, ip); };
  return { manejar: jugador, almacen, Mazmorra, reloj };
}

const grupo = ['wilsiton', 'sunred', 'david', 'zukoht'];
const inicio = (extra = {}) => ({ accion: 'iniciar', nombre: 'Ana', mazmorra: 'minotauro', heroes: grupo, ...extra });

test('el motor generado se carga como módulo y arranca una partida', async () => {
  const { manejar } = await preparar();
  const r = await manejar(inicio(), '1.1.1.1');
  assert.strictEqual(r.estado, 200);
  assert.ok(r.cuerpo.id);
  assert.strictEqual(r.cuerpo.estado.fase, 'puertas');
  assert.strictEqual('rng' in r.cuerpo.estado, false, 'el cliente no ve el estado del azar');
});

test('rechaza inicios inválidos', async () => {
  const { manejar } = await preparar();
  for (const malo of [
    inicio({ nombre: '' }), inicio({ nombre: '<>' }), inicio({ mazmorra: 'otra' }), inicio({ heroes: [] }),
    inicio({ heroes: ['wilsiton', 'wilsiton'] }), inicio({ heroes: ['inventado'] }), inicio({ heroes: [...grupo, 'chelito'] }), inicio({ heroes: 'wilsiton' }),
  ]) assert.strictEqual((await manejar(malo, 'x')).estado, 400, JSON.stringify(malo));
  assert.strictEqual((await manejar(null, 'x')).estado, 400);
  assert.strictEqual((await manejar({ accion: 'regalar-puntos' }, 'x')).estado, 400);
});

test('limita las partidas por IP', async () => {
  const { manejar } = await preparar();
  for (let i = 0; i < 40; i++) assert.strictEqual((await manejar(inicio(), 'spam')).estado, 200);
  assert.strictEqual((await manejar(inicio(), 'spam')).estado, 429);
  assert.strictEqual((await manejar(inicio(), 'otra-ip')).estado, 200);
});

test('Atlántida solo se abre a la cuenta que ya ganó el laberinto', async () => {
  const { manejar, almacen } = await preparar();
  const atlantida = (extra = {}) => manejar(inicio({ mazmorra: 'atlantida', ...extra }), 'atl');
  const abierta = async (sesion) => (await manejar({ accion: 'accesos', sesion }, 'atl')).cuerpo.atlantida;
  assert.strictEqual((await atlantida()).estado, 401, 'sin cuenta no entra');
  assert.strictEqual((await atlantida({ sesion: 'token-ana' })).estado, 403, 'sin victoria no entra');
  assert.strictEqual(await abierta('token-ana'), false);

  const { cuerpo } = await manejar(inicio({ sesion: 'token-ana' }), 'atl');
  Object.assign(almacen.filas.get(cuerpo.id), { terminada: true, estado: { ...almacen.filas.get(cuerpo.id).estado, fase: 'derrota' } });
  assert.strictEqual(await abierta('token-ana'), false, 'perder no abre');

  almacen.filas.get(cuerpo.id).estado.fase = 'victoria';
  assert.strictEqual(await abierta('token-ana'), true);
  assert.strictEqual((await atlantida({ sesion: 'token-ana' })).estado, 200);
  assert.strictEqual((await atlantida({ sesion: 'token-beto' })).estado, 403, 'la victoria es de cada cuenta');
  assert.strictEqual((await manejar({ accion: 'accesos' }, 'atl')).estado, 401);
});

test('rechaza acciones inválidas y ajenas', async () => {
  const { manejar } = await preparar();
  const { cuerpo } = await manejar(inicio(), 'a');
  const jugar = (extra) => manejar({ accion: 'jugar', id: cuerpo.id, ...extra }, 'a');
  assert.strictEqual((await jugar({ tipo: 'usar', indice: 0 })).estado, 400, 'no hay combate');
  assert.strictEqual((await jugar({ tipo: 'continuar' })).estado, 400);
  assert.strictEqual((await jugar({ tipo: 'rival' })).estado, 400);
  assert.strictEqual((await jugar({ tipo: 'entrar', indice: 99 })).estado, 400);
  assert.strictEqual((await jugar({ tipo: 'entrar', indice: '0' })).estado, 400);
  assert.strictEqual((await jugar({ tipo: 'puntaje', total: 999999 })).estado, 400);
  assert.strictEqual((await manejar({ accion: 'jugar', id: 'no-es-un-id', tipo: 'pasar' }, 'a')).estado, 400);
  assert.strictEqual((await manejar({ accion: 'jugar', id: randomUUID(), tipo: 'pasar' }, 'a')).estado, 404);
  assert.strictEqual((await jugar({ tipo: 'entrar', indice: 0 })).estado, 200);
});

test('una partida completa se juega solo con decisiones y el puntaje lo pone el servidor', async () => {
  const { manejar, almacen } = await preparar();
  const { cuerpo: ini } = await manejar(inicio({ nombre: '  Vero<b>  ', sesion: 'token-ana' }), 'a');
  let estado = ini.estado;
  let ultimo = null;
  for (let paso = 0; paso < 4000 && !['victoria', 'derrota'].includes(estado.fase); paso++) {
    let jugada;
    if (estado.fase === 'puertas') jugada = { tipo: 'entrar', indice: 0 };
    else if (estado.fase === 'hallazgo') jugada = { tipo: 'continuar' };
    else if (estado.pendiente) jugada = { tipo: 'rival' };
    else {
      const actor = estado.heroes.find((h) => h.id === estado.turno);
      let hecho = false;
      for (let i = 0; i < actor.ataques.length && !hecho; i++) {
        for (const objetivo of [undefined, ...estado.enemigos.map((x) => x.id)]) {
          const r = await manejar({ accion: 'jugar', id: ini.id, tipo: 'usar', indice: i, objetivo }, 'a');
          if (r.estado === 200) { estado = r.cuerpo.estado; ultimo = r.cuerpo; hecho = true; break; }
        }
      }
      if (!hecho) { const r = await manejar({ accion: 'jugar', id: ini.id, tipo: 'pasar' }, 'a'); estado = r.cuerpo.estado; ultimo = r.cuerpo; }
      continue;
    }
    const r = await manejar({ accion: 'jugar', id: ini.id, ...jugada }, 'a');
    assert.strictEqual(r.estado, 200, JSON.stringify(r.cuerpo));
    estado = r.cuerpo.estado;
    ultimo = r.cuerpo;
  }
  assert.ok(['victoria', 'derrota'].includes(estado.fase));
  assert.ok(ultimo.puntaje && ultimo.puntaje.total >= 0);
  assert.strictEqual(almacen.ranking.length, 1);
  assert.strictEqual(ultimo.idRanking, 1, 'el cliente recibe el id de su fila para ubicarse en la tabla');
  assert.strictEqual(almacen.ranking[0].total, ultimo.puntaje.total);
  assert.strictEqual(almacen.ranking[0].nombre, 'Verob', 'el nombre llega limpio');
  assert.ok(almacen.ranking[0].total <= 12000);
  // Una partida terminada no admite más jugadas ni vuelve a registrar.
  assert.strictEqual((await manejar({ accion: 'jugar', id: ini.id, tipo: 'pasar' }, 'a')).estado, 409);
  assert.strictEqual(almacen.ranking.length, 1);
});

test('dos peticiones simultáneas sobre la misma partida no se pisan', async () => {
  const { manejar, almacen } = await preparar();
  const { cuerpo } = await manejar(inicio(), 'a');
  // Simula que otra petición cambió la partida entre la lectura y la escritura.
  const leerOriginal = almacen.leer;
  almacen.leer = async (id) => { const f = await leerOriginal(id); almacen.filas.get(id).actualizado = 'cambiada'; return f; };
  assert.strictEqual((await manejar({ accion: 'jugar', id: cuerpo.id, tipo: 'entrar', indice: 0 }, 'a')).estado, 409);
});

test('el estado que vuelve al cliente solo trae los movimientos de la última acción', async () => {
  const { manejar, almacen } = await preparar();
  const { cuerpo } = await manejar(inicio(), 'a');
  almacen.filas.get(cuerpo.id).estado.movidos = [{ id: 'wilsiton', desde: 1, a: 2, texto: 'viejo' }];
  const r = await manejar({ accion: 'jugar', id: cuerpo.id, tipo: 'entrar', indice: 0 }, 'a');
  assert.deepStrictEqual(r.cuerpo.estado.movidos, []);
});

test('rechaza acciones demasiado rápidas para una persona', async () => {
  const { almacen, reloj } = await preparar();
  const { crearManejador } = await import('../supabase/functions/juego/logica.mjs');
  const { default: Mazmorra } = await import('../supabase/functions/juego/motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  const manejar = crearManejador({ Mazmorra, HEROES, almacen, semilla: () => 7, ahora: reloj.ahora });
  const { cuerpo } = await manejar(inicio(), 'a');
  reloj.avanzar(100);
  assert.strictEqual((await manejar({ accion: 'jugar', id: cuerpo.id, tipo: 'entrar', indice: 0 }, 'a')).estado, 429);
  reloj.avanzar(400);
  assert.strictEqual((await manejar({ accion: 'jugar', id: cuerpo.id, tipo: 'entrar', indice: 0 }, 'a')).estado, 200);
});

// Juega una partida entera como una persona; "ritmo" son los ms que pasan entre acciones.
async function terminarPartida(ctx, nombre, ip, ritmo, edad) {
  const { cuerpo: ini } = await ctx.manejar(inicio({ nombre, sesion: 'token-ana' }), ip);
  let estado = ini.estado;
  let ultimo = null;
  const mandar = async (extra) => {
    ctx.reloj.avanzar(ritmo);
    if (edad !== undefined) ctx.almacen.filas.get(ini.id).creado = new Date(ctx.reloj.ahora() - edad).toISOString(); // fuerza la edad de la partida
    return ctx.manejarSinReloj({ accion: 'jugar', id: ini.id, ...extra }, ip); };
  for (let paso = 0; paso < 4000 && !['victoria', 'derrota'].includes(estado.fase); paso++) {
    let r;
    if (estado.fase === 'puertas') r = await mandar({ tipo: 'entrar', indice: 0 });
    else if (estado.fase === 'hallazgo') r = await mandar({ tipo: 'continuar' });
    else if (estado.pendiente) r = await mandar({ tipo: 'rival' });
    else {
      const actor = estado.heroes.find((h) => h.id === estado.turno);
      r = null;
      for (let i = 0; i < actor.ataques.length && !r; i++) {
        for (const objetivo of [undefined, ...estado.enemigos.map((x) => x.id)]) {
          const t = await mandar({ tipo: 'usar', indice: i, objetivo });
          if (t.estado === 200) { r = t; break; }
        }
      }
      if (!r) r = await mandar({ tipo: 'pasar' });
    }
    estado = r.cuerpo.estado;
    ultimo = r.cuerpo;
  }
  return ultimo;
}

async function contexto() {
  const base = await preparar();
  const { crearManejador } = await import('../supabase/functions/juego/logica.mjs');
  const { default: Mazmorra } = await import('../supabase/functions/juego/motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  let semilla = 50;
  const manejarSinReloj = crearManejador({ Mazmorra, HEROES, almacen: base.almacen, semilla: () => ++semilla, ahora: base.reloj.ahora, usuarioDe: async () => 'u-ana' });
  return { manejar: manejarSinReloj, manejarSinReloj, almacen: base.almacen, reloj: base.reloj };
}

test('una partida demasiado corta no entra al ranking', async () => {
  const ctx = await contexto();
  const r = await terminarPartida(ctx, 'Rapido', 'ip1', 400, 30_000); // la partida dura solo 30 s
  assert.ok(['victoria', 'derrota'].includes(r.estado.fase));
  assert.strictEqual(r.idRanking, null);
  assert.strictEqual(ctx.almacen.ranking.length, 0);
});

test('cada cuenta conserva solo su mejor puntaje y se limitan las partidas terminadas por IP', async () => {
  const ctx = await contexto();
  const a = await terminarPartida(ctx, 'Maria', 'ip2', 2500);
  assert.strictEqual(ctx.almacen.ranking.length, 1);
  const b = await terminarPartida(ctx, 'maria', 'ip3', 2500); // mismo nombre, otra IP y otra semilla
  assert.strictEqual(ctx.almacen.ranking.length, 1, 'no duplica la cuenta');
  assert.strictEqual(b.idRanking, a.idRanking);
  assert.strictEqual(ctx.almacen.ranking[0].total, Math.max(a.puntaje.total, b.puntaje.total));

  // Límite de partidas terminadas por hora desde una misma IP.
  for (const f of ctx.almacen.filas.values()) { f.ip = 'ip-llena'; f.terminada = true; }
  for (let i = ctx.almacen.filas.size; i < 8; i++) await ctx.almacen.crear({ nombre: 'x', mazmorra: 'minotauro', ip: 'ip-llena', terminada: true });
  assert.strictEqual((await ctx.manejar(inicio(), 'ip-llena')).estado, 429);
});

test('ver devuelve la partida en curso sin el azar, sin modificarla, y rechaza ids falsos o terminadas', async () => {
  const { manejar, almacen } = await preparar();
  const r = await manejar(inicio(), '1.1.1.1');
  const antes = JSON.stringify(almacen.filas.get(r.cuerpo.id));
  const v = await manejar({ accion: 'ver', id: r.cuerpo.id }, '1.1.1.1');
  assert.strictEqual(v.estado, 200);
  assert.strictEqual(v.cuerpo.estado.fase, 'puertas');
  assert.strictEqual('rng' in v.cuerpo.estado, false);
  assert.strictEqual(JSON.stringify(almacen.filas.get(r.cuerpo.id)), antes, 'solo lee');
  assert.strictEqual((await manejar({ accion: 'ver', id: 'no-es-un-id' }, '1.1.1.1')).estado, 400);
  assert.strictEqual((await manejar({ accion: 'ver', id: '00000000-0000-4000-8000-000000000000' }, '1.1.1.1')).estado, 404);
  almacen.filas.get(r.cuerpo.id).terminada = true;
  assert.strictEqual((await manejar({ accion: 'ver', id: r.cuerpo.id }, '1.1.1.1')).estado, 409);
});

test('con cuenta, la partida queda guardada y solo su dueño la recupera', async () => {
  const { manejar } = await preparar();
  const mia = (sesion) => manejar({ accion: 'mia', sesion }, '2.2.2.2');
  const r = await manejar(inicio({ sesion: 'token-ana' }), '1.1.1.1');
  const v = await mia('token-ana');
  assert.strictEqual(v.estado, 200);
  assert.strictEqual(v.cuerpo.id, r.cuerpo.id);
  assert.deepStrictEqual([...v.cuerpo.heroes].sort(), [...grupo].sort());
  assert.strictEqual('rng' in v.cuerpo.estado, false);
  assert.strictEqual((await mia('token-beto')).estado, 404);
  assert.strictEqual((await mia('token-falso')).estado, 401);
  assert.strictEqual((await manejar({ accion: 'guardar', id: r.cuerpo.id, sesion: 'token-beto' }, '1.1.1.1')).estado, 403);
});

test('una partida empezada como invitado se puede ligar a la cuenta', async () => {
  const { manejar } = await preparar();
  const r = await manejar(inicio(), '1.1.1.1');
  assert.strictEqual((await manejar({ accion: 'guardar', id: r.cuerpo.id }, '1.1.1.1')).estado, 401);
  assert.strictEqual((await manejar({ accion: 'guardar', id: r.cuerpo.id, sesion: 'token-beto' }, '1.1.1.1')).estado, 200);
  assert.strictEqual((await manejar({ accion: 'mia', sesion: 'token-beto' }, '1.1.1.1')).cuerpo.id, r.cuerpo.id);
});

test('abandonar cierra la partida sin ranking y ya no se puede retomar', async () => {
  const { manejar, almacen, reloj } = await preparar();
  const r = await manejar(inicio({ sesion: 'token-ana' }), '1.1.1.1');
  reloj.avanzar(600000);
  assert.strictEqual((await manejar({ accion: 'abandonar', id: r.cuerpo.id }, '1.1.1.1')).estado, 200);
  assert.strictEqual(almacen.ranking.length, 0);
  assert.strictEqual((await manejar({ accion: 'ver', id: r.cuerpo.id }, '1.1.1.1')).estado, 409);
  assert.strictEqual((await manejar({ accion: 'mia', sesion: 'token-ana' }, '1.1.1.1')).estado, 404);
  assert.strictEqual((await manejar({ accion: 'jugar', id: r.cuerpo.id, tipo: 'entrar', indice: 0 }, '1.1.1.1')).estado, 409);
});

test('un invitado ve su puntaje pero no entra al ranking', async () => {
  const { manejar, almacen, reloj } = await preparar();
  const { cuerpo } = await manejar(inicio(), '1.1.1.1');
  const fila = almacen.filas.get(cuerpo.id);
  fila.estado.heroes.forEach((h) => { h.vida = 0; }); // derrota al siguiente movimiento
  Object.assign(fila.estado, { fase: 'hallazgo', hallazgo: { tipo: 'triunfo' }, evento: 9 });
  reloj.avanzar(600000);
  const r = await manejar({ accion: 'jugar', id: cuerpo.id, tipo: 'continuar' }, '1.1.1.1');
  assert.strictEqual(r.estado, 200);
  assert.strictEqual(almacen.ranking.length, 0);
});

test('el ranking es por cuenta: una fila antigua con el mismo nombre solo la toma quien la supera', async () => {
  const ctx = await contexto();
  ctx.almacen.ranking.push({ id: 1, mazmorra: 'minotauro', nombre: 'Maria', total: 999999 });
  await terminarPartida(ctx, 'Maria', 'ip5', 2500);
  assert.strictEqual(ctx.almacen.ranking.length, 2, 'no toca el récord antiguo mayor');
  assert.strictEqual(ctx.almacen.ranking[0].usuario, undefined);
  assert.strictEqual(ctx.almacen.ranking[1].usuario, 'u-ana');
});

test('el perfil resume las partidas y duelos de la cuenta, y solo de esa cuenta', async () => {
  const ctx = await contexto();
  const fin = await terminarPartida(ctx, 'Ana', 'ip6', 2500);
  ctx.almacen.duelos = [
    { usuario_a: 'u-ana', usuario_b: 'u-x', nombre_a: 'Ana', nombre_b: 'Beto', ganador: 'a', actualizado: '2026-01-01' },
    { usuario_a: 'u-x', usuario_b: 'u-ana', nombre_a: 'Beto', nombre_b: 'Ana', ganador: 'a', actualizado: '2026-01-02' },
  ];
  const { manejar } = await preparar();
  assert.strictEqual((await manejar({ accion: 'perfil' }, 'a')).estado, 401);
  const r = await ctx.manejar({ accion: 'perfil', sesion: 'x' }, 'ip6');
  assert.strictEqual(r.estado, 200);
  assert.strictEqual(r.cuerpo.historial.length, 1);
  assert.strictEqual(r.cuerpo.historial[0].total, fin.puntaje.total);
  assert.strictEqual(r.cuerpo.mazmorras.find((m) => m.id === 'minotauro').mejor, fin.puntaje.total);
  assert.deepStrictEqual([r.cuerpo.duelos.ganados, r.cuerpo.duelos.perdidos], [1, 1]);
  assert.strictEqual(r.cuerpo.duelos.ultimos[0].rival, 'Beto');
});

test('El Jardín Petrificado solo se abre a la cuenta que ya ganó Atlántida', async () => {
  const { manejar, almacen } = await preparar();
  const entrar = (mazmorra, extra = {}) => manejar(inicio({ mazmorra, ...extra }), 'jar');
  const acceso = async (sesion) => (await manejar({ accion: 'accesos', sesion }, 'jar')).cuerpo;
  const ganar = async (mazmorra, sesion) => {
    const { cuerpo } = await entrar(mazmorra, { sesion });
    Object.assign(almacen.filas.get(cuerpo.id), { terminada: true, estado: { ...almacen.filas.get(cuerpo.id).estado, fase: 'victoria' } });
  };
  assert.strictEqual((await entrar('jardin')).estado, 401, 'sin cuenta no entra');
  assert.strictEqual((await entrar('jardin', { sesion: 'token-ana' })).estado, 403);

  await ganar('minotauro', 'token-ana');
  assert.deepStrictEqual(await acceso('token-ana'), { atlantida: true, jardin: false }, 'el laberinto solo abre Atlántida');
  assert.strictEqual((await entrar('jardin', { sesion: 'token-ana' })).estado, 403);

  await ganar('atlantida', 'token-ana');
  assert.deepStrictEqual(await acceso('token-ana'), { atlantida: true, jardin: true });
  const { estado, cuerpo } = await entrar('jardin', { sesion: 'token-ana' });
  assert.strictEqual(estado, 200);
  assert.strictEqual(cuerpo.estado.mazmorra, 'jardin');
  assert.strictEqual((await entrar('jardin', { sesion: 'token-beto' })).estado, 403, 'la victoria es de cada cuenta');
});
