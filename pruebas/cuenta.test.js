// Cuenta con Google: canje del código (PKCE), renovación y cierre de sesión, con un navegador simulado.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const codigo = fs.readFileSync(`${__dirname}/../juego/cuenta.js`, 'utf8').split('// ---- Botón de la portada')[0];
const almacen = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

function navegador({ search = '', respuesta, local = almacen(), temporal = almacen() }) {
  const pedidos = [];
  const location = { search, origin: 'https://juego.test', pathname: '/', ido: null, assign(u) { this.ido = u; } };
  const contexto = {
    localStorage: local, sessionStorage: temporal, location, history: { replaceState() {} },
    crypto: webcrypto, TextEncoder, URLSearchParams, btoa,
    fetch: async (url, op) => { pedidos.push({ url, cuerpo: JSON.parse(op.body) }); const r = respuesta(url); return { ok: r.estado === 200, status: r.estado, json: async () => r.datos }; },
  };
  vm.createContext(contexto);
  vm.runInContext(`${codigo}; this.Cuenta = Cuenta;`, contexto);
  return { Cuenta: contexto.Cuenta, pedidos, location, local, temporal };
}
const sesionDe = (expira) => ({ estado: 200, datos: { access_token: 'a1', refresh_token: 'r1', expires_in: expira, user: { id: 'u1', email: 'ana@x.cl', user_metadata: { full_name: 'Ana Pérez' } } } });

test('entrar pide a Google con la huella y guarda el verificador', async () => {
  const n = navegador({ respuesta: () => ({}) });
  await n.Cuenta.entrar();
  const url = new URL(n.location.ido);
  assert.strictEqual(url.searchParams.get('provider'), 'google');
  assert.strictEqual(url.searchParams.get('code_challenge_method'), 's256');
  assert.ok(n.temporal.getItem('ceniza-garra:pkce'));
  assert.ok(!n.location.ido.includes(n.temporal.getItem('ceniza-garra:pkce')), 'el verificador no viaja en la URL');
});

test('al volver con el código se abre la sesión; salir la borra', async () => {
  const temporal = almacen();
  temporal.setItem('ceniza-garra:pkce', 'v');
  const n = navegador({ search: '?code=abc', temporal, respuesta: () => sesionDe(3600) });
  assert.strictEqual(await n.Cuenta.volverDeGoogle(), null);
  assert.deepStrictEqual(n.pedidos[0].cuerpo, { auth_code: 'abc', code_verifier: 'v' });
  assert.strictEqual(n.Cuenta.usuario().nombre, 'Ana Pérez');
  assert.strictEqual(await n.Cuenta.token(), 'a1');
  await n.Cuenta.salir();
  assert.strictEqual(n.Cuenta.usuario(), null);
  assert.strictEqual(n.local.getItem('ceniza-garra:sesion'), null);
});

test('un enlace ajeno con ?code= no abre sesión', async () => {
  const n = navegador({ search: '?code=ajeno', respuesta: () => sesionDe(3600) });
  await n.Cuenta.volverDeGoogle();
  assert.strictEqual(n.Cuenta.usuario(), null);
  assert.strictEqual(n.pedidos.length, 0);
});

test('una sesión vencida que el servidor rechaza se descarta', async () => {
  const local = almacen();
  local.setItem('ceniza-garra:sesion', JSON.stringify({ acceso: 'viejo', renovacion: 'r', vence: 0, usuario: { nombre: 'Ana' } }));
  const n = navegador({ local, respuesta: () => ({ estado: 400, datos: {} }) });
  assert.strictEqual(await n.Cuenta.token(), null);
  assert.strictEqual(n.Cuenta.usuario(), null);
});
