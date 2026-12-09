// Ejecutar: node --test pruebas/servidor.test.js   (antes: node herramientas/preparar-servidor.js)
const test = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');

// Almacén en memoria con la misma interfaz que el de Supabase.
function almacenFalso() {
  const filas = new Map();
  const ranking = [];
  let reloj = 0;
  return {
    ranking,
    filas,
    async crear(f) { const fila = { id: randomUUID(), ...f, actualizado: String(++reloj) }; filas.set(fila.id, fila); return { id: fila.id }; },
    async leer(id) { const f = filas.get(id); return f ? { ...structuredClone(f), version: f.actualizado } : null; },
    async actualizar(id, version, cambios) {
      const f = filas.get(id);
      if (!f || f.actualizado !== version) return false;
      Object.assign(f, structuredClone(cambios), { actualizado: String(++reloj) });
      return true;
    },
    async contarRecientes(ip) { return [...filas.values()].filter((f) => f.ip === ip).length; },
    async registrarPuntaje(f) { ranking.push(f); return ranking.length; },
  };
}

async function preparar() {
  const { crearManejador } = await import('../supabase/functions/juego/logica.mjs');
  const { default: Mazmorra } = await import('../supabase/functions/juego/motor.mjs');
  const { default: HEROES } = await import('../supabase/functions/juego/heroes.mjs');
  const almacen = almacenFalso();
  let semilla = 1000;
  const manejar = crearManejador({ Mazmorra, HEROES, almacen, semilla: () => ++semilla });
  return { manejar, almacen, Mazmorra };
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
  const { cuerpo: ini } = await manejar(inicio({ nombre: '  Vero<b>  ' }), 'a');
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
