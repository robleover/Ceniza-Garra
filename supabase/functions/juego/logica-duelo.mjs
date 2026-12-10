// Salas y duelos entre dos jugadores. Igual que la lógica de la mazmorra: quien juega solo manda decisiones,
// el servidor aplica las reglas, controla los turnos y el reloj. No depende de Deno: se prueba con Node.
//
// "almacen": crear(fila) -> {id}, leer(id) -> fila (con "version"), actualizar(id, version, cambios) -> bool,
// listarEsperando(desdeMs) -> filas, contarSalasRecientes(ip) -> número.

const SALA_VIVA_MS = 5 * 60_000;        // una sala sin rival se cierra sola pasado este tiempo
const ELECCION_MS = 2 * 60_000;         // tiempo para elegir los 4 héroes
const TURNO_MS = 60_000;                // tiempo por turno
const MIN_MS_ENTRE_ACCIONES = 300;
const LIMITE_SALAS_POR_HORA = 30;
const MAX_SALAS_LISTADAS = 30;
const MAX_TURNOS_ATRASADOS = 12;        // turnos vencidos que se resuelven de una vez al volver a consultar

const error = (estado, mensaje) => ({ estado, cuerpo: { error: mensaje } });
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function limpiarNombre(texto) {
  if (typeof texto !== 'string') return '';
  return texto.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
}

export function crearManejadorDuelo({ Duelo, HEROES, almacen, semilla, token, ahora = Date.now, usuarioDe = async () => null, alJugar = async () => {} }) {
  // El PvP es solo para cuentas: crear o entrar a una sala exige una sesión válida. Desde ahí manda el token de la sala.
  const cuentaDe = async (cuerpo) => (typeof cuerpo.sesion === 'string' && cuerpo.sesion.length < 4000 ? usuarioDe(cuerpo.sesion) : null);
  const SIN_CUENTA = 'El Duelo PvP necesita que ingreses con Google.';
  const heroePorId = new Map(HEROES.map((h) => [h.id, h]));
  const iso = (ms) => new Date(ms).toISOString();
  const ladoDe = (fila, t) => (typeof t === 'string' && t && t === fila.token_a ? 'a' : typeof t === 'string' && t && t === fila.token_b ? 'b' : null);

  // Lo que ve cada jugador: nunca los tokens, el estado del azar ni el equipo rival antes de tiempo.
  function vista(fila, lado) {
    const e = fila.estado ? Duelo.exportar(Duelo.importar(fila.estado), true) : null;
    const equipoPropio = lado === 'a' ? fila.equipo_a : fila.equipo_b;
    const equipoRival = lado === 'a' ? fila.equipo_b : fila.equipo_a;
    return {
      id: fila.id, fase: fila.fase, lado,
      nombres: { a: fila.nombre_a, b: fila.nombre_b || null },
      equipoElegido: Boolean(equipoPropio), rivalElegido: Boolean(equipoRival),
      estado: e, ganador: fila.ganador || null,
      turnoHasta: fila.fase === 'jugando' ? Date.parse(fila.turno_desde) + TURNO_MS : fila.fase === 'eligiendo' ? Date.parse(fila.turno_desde) + ELECCION_MS : null,
      ahora: ahora(),
    };
  }

  // Cierra lo que venció mientras nadie miraba. Devuelve los cambios a guardar, o null si no hay.
  function vencimientos(fila) {
    const t = ahora();
    if (fila.fase === 'esperando' && t - Date.parse(fila.creado) > SALA_VIVA_MS) return { fase: 'cancelado' };
    if (fila.fase === 'eligiendo' && t - Date.parse(fila.turno_desde) > ELECCION_MS) return { fase: 'cancelado' };
    if (fila.fase === 'jugando') {
      const e = Duelo.importar(fila.estado);
      let desde = Date.parse(fila.turno_desde);
      let cambio = false;
      for (let i = 0; i < MAX_TURNOS_ATRASADOS && e.fase === 'combate' && t - desde > TURNO_MS; i++) {
        e.movidos.length = 0;
        Duelo.agotarTurno(e);
        desde += TURNO_MS;
        cambio = true;
      }
      if (!cambio) return null;
      return { estado: Duelo.exportar(e), turno_desde: iso(Math.min(desde, t)), ...(e.fase === 'fin' ? { fase: 'terminado', ganador: e.ganador } : {}) };
    }
    return null;
  }

  // Lee la fila, aplica vencimientos y la devuelve ya actualizada.
  async function cargar(id) {
    if (typeof id !== 'string' || !ID_VALIDO.test(id)) return null;
    let fila = await almacen.leer(id);
    if (!fila) return null;
    const cambios = vencimientos(fila);
    if (cambios) {
      // Si otra petición se adelantó y ya lo cerró, no importa: se vuelve a leer lo que quedó guardado.
      await almacen.actualizar(fila.id, fila.version, { ...cambios, actualizado: iso(ahora()) });
      fila = await almacen.leer(id);
    }
    return fila;
  }

  async function salas() {
    const filas = await almacen.listarEsperando(ahora() - SALA_VIVA_MS);
    return { estado: 200, cuerpo: { salas: filas.slice(0, MAX_SALAS_LISTADAS).map((f) => ({ id: f.id, nombre: f.nombre_a, hace: Math.max(0, Math.round((ahora() - Date.parse(f.creado)) / 1000)) })) } };
  }

  async function crear(cuerpo, ip) {
    const usuario = await cuentaDe(cuerpo);
    if (!usuario) return error(401, SIN_CUENTA);
    await alJugar(usuario).catch((err) => console.error('coleccion', err));
    const nombre = limpiarNombre(cuerpo.nombre);
    if (!nombre) return error(400, 'Falta el nombre.');
    if (await almacen.contarSalasRecientes(ip) >= LIMITE_SALAS_POR_HORA) return error(429, 'Demasiadas salas seguidas. Espera un rato.');
    const t = token();
    const fila = await almacen.crear({ fase: 'esperando', nombre_a: nombre, token_a: t, ip_a: ip, usuario_a: usuario, turno_desde: iso(ahora()), acciones: 0 });
    return { estado: 200, cuerpo: { id: fila.id, token: t, lado: 'a' } };
  }

  async function unirse(cuerpo, ip) {
    const usuario = await cuentaDe(cuerpo);
    if (!usuario) return error(401, SIN_CUENTA);
    await alJugar(usuario).catch((err) => console.error('coleccion', err));
    const nombre = limpiarNombre(cuerpo.nombre);
    if (!nombre) return error(400, 'Falta el nombre.');
    const fila = await cargar(cuerpo.id);
    if (!fila) return error(404, 'No existe esa sala.');
    if (fila.fase !== 'esperando') return error(409, 'Esa sala ya no está disponible.');
    if (fila.usuario_a === usuario) return error(409, 'No puedes unirte a tu propia sala.');
    if (await almacen.contarSalasRecientes(ip) >= LIMITE_SALAS_POR_HORA) return error(429, 'Demasiadas salas seguidas. Espera un rato.');
    const t = token();
    const ok = await almacen.actualizar(fila.id, fila.version, { fase: 'eligiendo', nombre_b: nombre, token_b: t, ip_b: ip, usuario_b: usuario, turno_desde: iso(ahora()), actualizado: iso(ahora()) });
    if (!ok) return error(409, 'Alguien más entró primero.');
    return { estado: 200, cuerpo: { id: fila.id, token: t, lado: 'b' } };
  }

  async function equipo(cuerpo) {
    const fila = await cargar(cuerpo.id);
    if (!fila) return error(404, 'No existe esa sala.');
    const lado = ladoDe(fila, cuerpo.token);
    if (!lado) return error(403, 'No eres parte de esta sala.');
    if (fila.fase !== 'eligiendo') return error(409, 'Ahora no se puede elegir equipo.');
    const ids = cuerpo.heroes;
    if (!Array.isArray(ids) || ids.length !== Duelo.TAMANO_EQUIPO || !ids.every((id) => heroePorId.has(id))) return error(400, `Elige ${Duelo.TAMANO_EQUIPO} héroes.`);
    if (lado === 'a' ? fila.equipo_a : fila.equipo_b) return error(409, 'Ya elegiste tu equipo.');

    const cambios = { [`equipo_${lado}`]: ids, actualizado: iso(ahora()) };
    const a = lado === 'a' ? ids : fila.equipo_a;
    const b = lado === 'b' ? ids : fila.equipo_b;
    if (a && b) {
      const e = Duelo.crearDuelo({ a: a.map((id) => heroePorId.get(id)), b: b.map((id) => heroePorId.get(id)) }, semilla(), { a: fila.nombre_a, b: fila.nombre_b });
      Object.assign(cambios, { fase: 'jugando', estado: Duelo.exportar(e), turno_desde: iso(ahora()) });
    }
    if (!await almacen.actualizar(fila.id, fila.version, cambios)) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    return { estado: 200, cuerpo: vista(await almacen.leer(fila.id), lado) };
  }

  async function ver(cuerpo) {
    const fila = await cargar(cuerpo.id);
    if (!fila) return error(404, 'No existe esa sala.');
    const lado = ladoDe(fila, cuerpo.token);
    if (!lado) return error(403, 'No eres parte de esta sala.');
    return { estado: 200, cuerpo: vista(fila, lado) };
  }

  function aplicar(e, a) {
    switch (a.tipo) {
      case 'usar':
        if (!entero(a.indice, 0, 4)) return false;
        if (a.objetivo !== null && a.objetivo !== undefined && typeof a.objetivo !== 'string') return false;
        return Duelo.usar(e, a.indice, a.objetivo ?? undefined);
      case 'mover': return (a.paso === 1 || a.paso === -1) && Duelo.mover(e, a.paso);
      case 'pasar': return Duelo.pasar(e);
      default: return false;
    }
  }

  async function jugar(cuerpo) {
    const fila = await cargar(cuerpo.id);
    if (!fila) return error(404, 'No existe esa sala.');
    const lado = ladoDe(fila, cuerpo.token);
    if (!lado) return error(403, 'No eres parte de esta sala.');
    if (fila.fase !== 'jugando') return error(409, 'El duelo no está en curso.');
    const e = Duelo.importar(fila.estado);
    if (!e.turno || Duelo.unidad(e, e.turno).lado !== lado) return error(409, 'No es tu turno.');
    if (ahora() - Date.parse(fila.actualizado) < MIN_MS_ENTRE_ACCIONES) return error(429, 'Vas demasiado rápido.');
    e.movidos.length = 0;
    if (!aplicar(e, cuerpo)) return error(400, 'Acción no permitida ahora.');
    const cambios = { estado: Duelo.exportar(e), acciones: fila.acciones + 1, turno_desde: iso(ahora()), actualizado: iso(ahora()) };
    if (e.fase === 'fin') Object.assign(cambios, { fase: 'terminado', ganador: e.ganador });
    if (!await almacen.actualizar(fila.id, fila.version, cambios)) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    return { estado: 200, cuerpo: vista(await almacen.leer(fila.id), lado) };
  }

  async function abandonar(cuerpo) {
    const fila = await cargar(cuerpo.id);
    if (!fila) return error(404, 'No existe esa sala.');
    const lado = ladoDe(fila, cuerpo.token);
    if (!lado) return error(403, 'No eres parte de esta sala.');
    let cambios;
    if (fila.fase === 'esperando' || fila.fase === 'eligiendo') cambios = { fase: 'cancelado' };
    else if (fila.fase === 'jugando') {
      const e = Duelo.importar(fila.estado);
      e.movidos.length = 0;
      Duelo.rendirse(e, lado);
      cambios = { estado: Duelo.exportar(e), fase: 'terminado', ganador: e.ganador };
    } else return { estado: 200, cuerpo: vista(fila, lado) };
    if (!await almacen.actualizar(fila.id, fila.version, { ...cambios, actualizado: iso(ahora()) })) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    return { estado: 200, cuerpo: vista(await almacen.leer(fila.id), lado) };
  }

  return async function manejar(cuerpo, ip) {
    if (!cuerpo || typeof cuerpo !== 'object') return error(400, 'Petición inválida.');
    switch (cuerpo.accion) {
      case 'duelo-salas': return salas();
      case 'duelo-crear': return crear(cuerpo, ip);
      case 'duelo-unirse': return unirse(cuerpo, ip);
      case 'duelo-equipo': return equipo(cuerpo);
      case 'duelo-ver': return ver(cuerpo);
      case 'duelo-jugar': return jugar(cuerpo);
      case 'duelo-abandonar': return abandonar(cuerpo);
      default: return error(400, 'Acción desconocida.');
    }
  };
}
