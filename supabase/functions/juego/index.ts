// Servidor del juego (Supabase Edge Function). Las reglas están en logica.mjs.
// Despliegue: node herramientas/preparar-servidor.js && supabase functions deploy juego --no-verify-jwt
import { crearManejador } from './logica.mjs';
import { crearManejadorDuelo } from './logica-duelo.mjs';
import Mazmorra from './motor.mjs';
import HEROES from './heroes.mjs';
import Duelo from './duelo-motor.mjs';
import { crearColeccion } from './logica-coleccion.mjs';
import COLECCION from './coleccion-datos.mjs';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const CLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ORIGENES = ['https://ceniza-garra.onrender.com', 'http://localhost:8090', 'http://127.0.0.1:8090', 'http://localhost:8765'];

// Las claves nuevas (sb_secret_…) no son JWT: van solo en apikey. Las antiguas también en Authorization.
const cabeceras: Record<string, string> = { apikey: CLAVE, 'Content-Type': 'application/json' };
if (!CLAVE.startsWith('sb_')) cabeceras.Authorization = `Bearer ${CLAVE}`;
const rest = (ruta: string, opciones: RequestInit = {}) => fetch(`${URL_BASE}/rest/v1/${ruta}`, { ...opciones, headers: { ...cabeceras, ...(opciones.headers || {}) } });

// La fecha de última modificación sirve de versión: si cambió, otra petición se adelantó.
const aFila = (f: any) => (f ? { ...f, version: f.actualizado } : null);

const almacen = {
  async crear(fila: any) {
    const r = await rest('partidas', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(fila) });
    if (!r.ok) throw new Error(`crear ${r.status}`);
    return (await r.json())[0];
  },
  async leer(id: string) {
    const r = await rest(`partidas?id=eq.${id}&select=*`);
    if (!r.ok) throw new Error(`leer ${r.status}`);
    return aFila((await r.json())[0]);
  },
  async actualizar(id: string, version: string, cambios: any) {
    const r = await rest(`partidas?id=eq.${id}&actualizado=eq.${encodeURIComponent(version)}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(cambios),
    });
    if (!r.ok) throw new Error(`actualizar ${r.status}`);
    return (await r.json()).length === 1;
  },
  async asignar(id: string, usuario: string) {
    const r = await rest(`partidas?id=eq.${id}&usuario=is.null`, { method: 'PATCH', body: JSON.stringify({ usuario }) });
    if (!r.ok) throw new Error(`asignar ${r.status}`);
  },
  async ultimaDe(usuario: string) {
    const r = await rest(`partidas?usuario=eq.${encodeURIComponent(usuario)}&terminada=eq.false&order=actualizado.desc&limit=1&select=*`);
    if (!r.ok) throw new Error(`ultima ${r.status}`);
    return aFila((await r.json())[0]);
  },
  async contarRecientes(ip: string) {
    const desde = new Date(Date.now() - 3600_000).toISOString();
    const r = await rest(`partidas?ip=eq.${encodeURIComponent(ip)}&creado=gte.${encodeURIComponent(desde)}&select=id`);
    if (!r.ok) throw new Error(`contar ${r.status}`);
    return (await r.json()).length;
  },
  async contarTerminadasRecientes(ip: string) {
    const desde = new Date(Date.now() - 3600_000).toISOString();
    const r = await rest(`partidas?ip=eq.${encodeURIComponent(ip)}&terminada=eq.true&estado->>fase=neq.abandonada&actualizado=gte.${encodeURIComponent(desde)}&select=id`);
    if (!r.ok) throw new Error(`terminadas ${r.status}`);
    return (await r.json()).length;
  },
  async mejorDe(usuario: string, mazmorra: string) {
    const r = await rest(`ranking?mazmorra=eq.${mazmorra}&usuario=eq.${encodeURIComponent(usuario)}&select=id,total&order=total.desc&limit=1`);
    if (!r.ok) throw new Error(`mejor ${r.status}`);
    return (await r.json())[0] ?? null;
  },
  async gano(usuario: string, mazmorra: string) {
    const r = await rest(`partidas?usuario=eq.${encodeURIComponent(usuario)}&mazmorra=eq.${mazmorra}&terminada=eq.true&estado->>fase=eq.victoria&limit=1&select=id`);
    if (!r.ok) throw new Error(`gano ${r.status}`);
    return (await r.json()).length === 1;
  },
  async partidasDe(usuario: string) {
    const r = await rest(`partidas?usuario=eq.${encodeURIComponent(usuario)}&terminada=eq.true&order=actualizado.desc&limit=200&select=mazmorra,estado,actualizado`);
    if (!r.ok) throw new Error(`partidas ${r.status}`);
    return await r.json();
  },
  async duelosDe(usuario: string) {
    const u = encodeURIComponent(usuario);
    const r = await rest(`duelos?or=(usuario_a.eq.${u},usuario_b.eq.${u})&fase=eq.terminado&order=actualizado.desc&limit=200&select=usuario_a,nombre_a,nombre_b,ganador,actualizado`);
    if (!r.ok) throw new Error(`duelos ${r.status}`);
    return await r.json();
  },
  async sinCuentaDe(nombre: string, mazmorra: string) {
    const patron = nombre.replace(/[\\*%_]/g, (c) => `\\${c}`); // escapa los comodines de ilike
    const r = await rest(`ranking?mazmorra=eq.${mazmorra}&usuario=is.null&nombre=ilike.${encodeURIComponent(patron)}&select=id,total&order=total.desc&limit=1`);
    if (!r.ok) throw new Error(`mejor ${r.status}`);
    return (await r.json())[0] ?? null;
  },
  async mejorarPuntaje(id: number, fila: any) {
    const r = await rest(`ranking?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(fila) });
    if (!r.ok) throw new Error(`mejorar ${r.status}`);
  },
  async registrarPuntaje(fila: any) {
    const r = await rest('ranking', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(fila) });
    if (!r.ok) throw new Error(`ranking ${r.status}`);
    return (await r.json())[0]?.id ?? null;
  },
};

const rpc = async (funcion: string, datos: unknown = {}) => {
  const r = await rest(`rpc/${funcion}`, { method: 'POST', body: JSON.stringify(datos) });
  if (!r.ok) throw new Error(`${funcion} ${r.status}`);
  return await r.json();
};

const almacenColeccion = {
  sumarBajas: (usuario: string, bajas: Record<string, number>) => rpc('sumar_bajas', { p_usuario: usuario, p_bajas: bajas }),
  bajasTotales: async () => Number(await rpc('bajas_totales')),
  async darPieza(usuario: string, pieza: string) {
    const r = await rest('coleccion?on_conflict=usuario,pieza', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ usuario, pieza }),
    });
    if (!r.ok) throw new Error(`pieza ${r.status}`);
    return (await r.json()).length === 1;
  },
  async coleccionDe(usuario: string) {
    const u = encodeURIComponent(usuario);
    const [p, b] = await Promise.all([rest(`coleccion?usuario=eq.${u}&select=pieza,creado`), rest(`bajas?usuario=eq.${u}&select=tipo,total`)]);
    if (!p.ok || !b.ok) throw new Error(`coleccion ${p.status} ${b.status}`);
    return {
      piezas: Object.fromEntries((await p.json()).map((f: any) => [f.pieza, f.creado])),
      bajas: Object.fromEntries((await b.json()).map((f: any) => [f.tipo, f.total])),
    };
  },
};
const coleccion = crearColeccion({
  COLECCION, almacen: almacenColeccion,
  azar: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
});

const filtrosDuelos = (ip: string, desde: string) => `or=(ip_a.eq.${encodeURIComponent(ip)},ip_b.eq.${encodeURIComponent(ip)})&creado=gte.${encodeURIComponent(desde)}`;

const almacenDuelos = {
  async crear(fila: any) {
    const r = await rest('duelos', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(fila) });
    if (!r.ok) throw new Error(`duelo crear ${r.status}`);
    return (await r.json())[0];
  },
  async leer(id: string) {
    const r = await rest(`duelos?id=eq.${id}&select=*`);
    if (!r.ok) throw new Error(`duelo leer ${r.status}`);
    return aFila((await r.json())[0]);
  },
  async actualizar(id: string, version: string, cambios: any) {
    const r = await rest(`duelos?id=eq.${id}&actualizado=eq.${encodeURIComponent(version)}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(cambios),
    });
    if (!r.ok) throw new Error(`duelo actualizar ${r.status}`);
    return (await r.json()).length === 1;
  },
  async listarEsperando(desdeMs: number) {
    const r = await rest(`duelos?fase=eq.esperando&creado=gte.${encodeURIComponent(new Date(desdeMs).toISOString())}&order=creado.desc&limit=30&select=id,nombre_a,creado`);
    if (!r.ok) throw new Error(`duelo salas ${r.status}`);
    return await r.json();
  },
  async contarSalasRecientes(ip: string) {
    const r = await rest(`duelos?${filtrosDuelos(ip, new Date(Date.now() - 3600_000).toISOString())}&select=id`);
    if (!r.ok) throw new Error(`duelo contar ${r.status}`);
    return (await r.json()).length;
  },
};

const manejarDuelo = crearManejadorDuelo({
  Duelo, HEROES, almacen: almacenDuelos, usuarioDe, alJugar: coleccion.fundador,
  semilla: () => crypto.getRandomValues(new Uint32Array(1))[0],
  token: () => crypto.randomUUID() + crypto.randomUUID(),
});

// Pregunta a Supabase Auth de quién es el token. Solo cuentas de Google.
async function usuarioDe(token: string) {
  const r = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: CLAVE, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u?.app_metadata?.providers?.includes('google') ? u.id : null;
}

const manejar = crearManejador({
  Mazmorra, HEROES, almacen, usuarioDe, coleccion,
  semilla: () => crypto.getRandomValues(new Uint32Array(1))[0],
});

Deno.serve(async (req) => {
  const origen = req.headers.get('origin') || '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405, headers: cors });
  let cuerpo = null;
  try { cuerpo = await req.json(); } catch { /* cuerpo inválido */ }
  const ip = (req.headers.get('x-forwarded-for') || 'desconocida').split(',')[0].trim();
  try {
    const esDuelo = typeof cuerpo?.accion === 'string' && cuerpo.accion.startsWith('duelo-');
    const { estado, cuerpo: salida } = await (esDuelo ? manejarDuelo : manejar)(cuerpo, ip);
    return new Response(JSON.stringify(salida), { status: estado, headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: 'Error del servidor.' }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
});
