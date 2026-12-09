// Reglas del servidor: quien juega solo manda sus decisiones; el servidor aplica las reglas con su propio azar,
// guarda la partida y, al terminar, calcula y registra el puntaje. No depende de Deno: se prueba con Node.
//
// "almacen" es quien guarda: crear(fila), leer(id), actualizar(id, versionAnterior, cambios), contarRecientes(ip), registrarPuntaje(fila) -> id.

const LIMITE_PARTIDAS_POR_HORA = 40;
const LIMITE_ACCIONES = 5000;
const MAZMORRAS_VALIDAS = ['minotauro', 'atlantida'];
const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const error = (estado, mensaje) => ({ estado, cuerpo: { error: mensaje } });
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function limpiarNombre(texto) {
  if (typeof texto !== 'string') return '';
  return texto.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
}

export function crearManejador({ Mazmorra, HEROES, almacen, semilla }) {
  const heroePorId = new Map(HEROES.map((h) => [h.id, h]));

  async function iniciar(cuerpo, ip) {
    const nombre = limpiarNombre(cuerpo.nombre);
    if (!nombre) return error(400, 'Falta el nombre.');
    if (!MAZMORRAS_VALIDAS.includes(cuerpo.mazmorra)) return error(400, 'Mazmorra desconocida.');
    const ids = cuerpo.heroes;
    if (!Array.isArray(ids) || !entero(ids.length, 1, 4) || new Set(ids).size !== ids.length || !ids.every((id) => heroePorId.has(id))) {
      return error(400, 'Grupo de héroes inválido.');
    }
    if (await almacen.contarRecientes(ip) >= LIMITE_PARTIDAS_POR_HORA) return error(429, 'Demasiadas partidas seguidas. Espera un rato.');

    const e = Mazmorra.crearPartida(ids.map((id) => heroePorId.get(id)), semilla(), cuerpo.mazmorra);
    e.pausas = true;
    const fila = await almacen.crear({ nombre, mazmorra: cuerpo.mazmorra, ip, estado: Mazmorra.exportar(e), acciones: 0, terminada: false });
    return { estado: 200, cuerpo: { id: fila.id, estado: Mazmorra.exportar(e, true) } };
  }

  // Aplica una decisión. Devuelve false si no es válida en este momento.
  function aplicar(e, a) {
    switch (a.tipo) {
      case 'entrar': return entero(a.indice, 0, 3) && Mazmorra.entrar(e, a.indice);
      case 'continuar': return Mazmorra.continuar(e);
      case 'usar':
        if (!entero(a.indice, 0, 4)) return false;
        if (a.objetivo !== null && a.objetivo !== undefined && typeof a.objetivo !== 'string') return false;
        return Mazmorra.usar(e, a.indice, a.objetivo ?? undefined);
      case 'mover': return typeof a.heroe === 'string' && (a.paso === 1 || a.paso === -1) && Mazmorra.mover(e, a.heroe, a.paso);
      case 'pasar': return Mazmorra.pasar(e);
      case 'rival': return Mazmorra.turnoRival(e);
      default: return false;
    }
  }

  async function accion(cuerpo) {
    if (typeof cuerpo.id !== 'string' || !ID_VALIDO.test(cuerpo.id)) return error(400, 'Partida inválida.');
    const fila = await almacen.leer(cuerpo.id);
    if (!fila) return error(404, 'No existe esa partida.');
    if (fila.terminada) return error(409, 'La partida ya terminó.');
    if (fila.acciones >= LIMITE_ACCIONES) return error(429, 'Demasiadas acciones en esta partida.');

    const e = Mazmorra.importar(fila.estado);
    e.movidos.length = 0; // solo viajan al cliente los de esta acción
    e.especiales.length = 0;
    if (!aplicar(e, cuerpo)) return error(400, 'Acción no permitida ahora.');

    const termino = ['victoria', 'derrota'].includes(e.fase);
    let puntaje = null;
    if (termino) puntaje = Mazmorra.puntaje(e);
    const guardado = await almacen.actualizar(fila.id, fila.version, { estado: Mazmorra.exportar(e), acciones: fila.acciones + 1, terminada: termino });
    if (!guardado) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    let idRanking = null;
    if (termino) {
      idRanking = await almacen.registrarPuntaje({
        mazmorra: fila.mazmorra, nombre: fila.nombre, total: puntaje.total, gano: e.fase === 'victoria',
        evento: e.evento, heroes: e.heroes.map((h) => h.id), logros: puntaje.logros.map((l) => l.nombre),
      });
    }
    return { estado: 200, cuerpo: { id: fila.id, estado: Mazmorra.exportar(e, true), puntaje, idRanking } };
  }

  return async function manejar(cuerpo, ip) {
    if (!cuerpo || typeof cuerpo !== 'object') return error(400, 'Petición inválida.');
    if (cuerpo.accion === 'iniciar') return iniciar(cuerpo, ip);
    if (cuerpo.accion === 'jugar') return accion(cuerpo);
    return error(400, 'Acción desconocida.');
  };
}
