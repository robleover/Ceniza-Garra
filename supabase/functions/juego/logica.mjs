// Reglas del servidor: quien juega solo manda sus decisiones; el servidor aplica las reglas con su propio azar,
// guarda la partida y, al terminar, calcula y registra el puntaje. No depende de Deno: se prueba con Node.
//
// "almacen" es quien guarda: crear(fila), leer(id), actualizar(id, versionAnterior, cambios), contarRecientes(ip),
// contarTerminadasRecientes(ip), gano(usuario, mazmorra) -> bool, mejorDe(nombre, mazmorra), registrarPuntaje(fila) -> id, mejorarPuntaje(id, fila).

const LIMITE_PARTIDAS_POR_HORA = 40;
const LIMITE_TERMINADAS_POR_HORA = 8;
const LIMITE_ACCIONES = 5000;
const MIN_MS_ENTRE_ACCIONES = 300;       // más rápido que esto no es una persona
const MIN_MS_PARA_RANKING = 120_000;      // una partida más corta no entra al ranking
const MAZMORRAS_VALIDAS = ['minotauro', 'atlantida', 'jardin'];
// Para entrar a una mazmorra hay que haber ganado antes esta otra, con la misma cuenta.
const REQUISITO = { atlantida: 'minotauro', jardin: 'atlantida' };
const NOMBRE = { minotauro: 'el laberinto del Minotauro', atlantida: 'Atlántida', jardin: 'El Jardín Petrificado' };
const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const error = (estado, mensaje) => ({ estado, cuerpo: { error: mensaje } });
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function limpiarNombre(texto) {
  if (typeof texto !== 'string') return '';
  return texto.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
}

export function crearManejador({ Mazmorra, HEROES, almacen, semilla, ahora = Date.now, usuarioDe = async () => null, coleccion = null }) {
  // Quién es, según el token de su cuenta (lo comprueba Supabase, no se confía en el navegador).
  const quien = async (cuerpo) => (typeof cuerpo.sesion === 'string' && cuerpo.sesion.length < 4000 ? usuarioDe(cuerpo.sesion) : null);

  const heroePorId = new Map(HEROES.map((h) => [h.id, h]));

  // Los coleccionables nunca interrumpen la partida: si algo falla, se anota y se sigue.
  async function premiar(tareas) {
    const nuevas = [];
    for (const tarea of tareas) {
      try { nuevas.push(...await tarea()); } catch (err) { console.error('coleccion', err); }
    }
    return nuevas;
  }

  async function iniciar(cuerpo, ip) {
    const nombre = limpiarNombre(cuerpo.nombre);
    if (!nombre) return error(400, 'Falta el nombre.');
    if (!MAZMORRAS_VALIDAS.includes(cuerpo.mazmorra)) return error(400, 'Mazmorra desconocida.');
    const ids = cuerpo.heroes;
    if (!Array.isArray(ids) || !entero(ids.length, 1, 4) || new Set(ids).size !== ids.length || !ids.every((id) => heroePorId.has(id))) {
      return error(400, 'Grupo de héroes inválido.');
    }
    if (await almacen.contarRecientes(ip) >= LIMITE_PARTIDAS_POR_HORA) return error(429, 'Demasiadas partidas seguidas. Espera un rato.');
    if (await almacen.contarTerminadasRecientes(ip) >= LIMITE_TERMINADAS_POR_HORA) return error(429, 'Ya jugaste muchas partidas completas en esta hora. Descansa un rato.');

    const usuario = await quien(cuerpo);
    const previa = REQUISITO[cuerpo.mazmorra];
    if (previa) {
      if (!usuario) return error(401, `Para entrar a ${NOMBRE[cuerpo.mazmorra]} ingresa con tu cuenta.`);
      if (!await almacen.gano(usuario, previa)) return error(403, `${NOMBRE[cuerpo.mazmorra]} se abre cuando superes ${NOMBRE[previa]}.`);
    }
    const e = Mazmorra.crearPartida(ids.map((id) => heroePorId.get(id)), semilla(), cuerpo.mazmorra);
    e.pausas = true;
    const fila = await almacen.crear({ nombre, mazmorra: cuerpo.mazmorra, ip, estado: Mazmorra.exportar(e), acciones: 0, terminada: false, ...(usuario ? { usuario } : {}) });
    const nuevas = coleccion && usuario ? await premiar([() => coleccion.fundador(usuario)]) : [];
    return { estado: 200, cuerpo: { id: fila.id, estado: Mazmorra.exportar(e, true), nuevas } };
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
    if (ahora() - Date.parse(fila.actualizado) < MIN_MS_ENTRE_ACCIONES) return error(429, 'Vas demasiado rápido.');

    const e = Mazmorra.importar(fila.estado);
    e.movidos.length = 0; // solo viajan al cliente los de esta acción
    e.especiales.length = 0;
    const caidos = new Set(e.enemigos.filter((x) => x.vida <= 0));
    const eventoAntes = e.evento;
    if (!aplicar(e, cuerpo)) return error(400, 'Acción no permitida ahora.');

    const termino = ['victoria', 'derrota'].includes(e.fase);
    let puntaje = null;
    if (termino) puntaje = Mazmorra.puntaje(e);
    // Reliquias: se anotan en la mochila de la partida, en el mismo guardado que la acción.
    let encontradas = [];
    if (coleccion && fila.usuario && e.evento > eventoAntes) {
      encontradas = await premiar([() => coleccion.reliquia(fila.usuario, fila.mazmorra, e.botin)]);
      if (encontradas.length) e.botin = [...(e.botin || []), ...encontradas];
    }
    const guardado = await almacen.actualizar(fila.id, fila.version, { estado: Mazmorra.exportar(e), acciones: fila.acciones + 1, terminada: termino, actualizado: new Date(ahora()).toISOString() });
    if (!guardado) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    let idRanking = null;
    // Solo entran al ranking partidas de una cuenta y con duración humana, y cada nombre conserva su mejor puntaje.
    if (termino && fila.usuario && ahora() - Date.parse(fila.creado) >= MIN_MS_PARA_RANKING) {
      try {
        const filaRanking = {
          usuario: fila.usuario, mazmorra: fila.mazmorra, nombre: fila.nombre, total: puntaje.total, gano: e.fase === 'victoria',
          evento: e.evento, heroes: e.heroes.map((h) => h.id), logros: puntaje.logros.map((l) => l.nombre),
        };
        // Una fila por cuenta y mazmorra. Una fila antigua sin cuenta con el mismo nombre solo la toma quien la supera.
        let previo = await almacen.mejorDe(fila.usuario, fila.mazmorra);
        if (!previo) {
          const antigua = await almacen.sinCuentaDe(fila.nombre, fila.mazmorra);
          if (antigua && puntaje.total > antigua.total) previo = antigua;
        }
        if (!previo) idRanking = await almacen.registrarPuntaje(filaRanking);
        else {
          idRanking = previo.id;
          if (puntaje.total > previo.total) await almacen.mejorarPuntaje(previo.id, filaRanking);
        }
      } catch (err) {
        console.error('ranking', err); // la partida ya terminó: no se le niega el resultado al jugador
      }
    }
    // Solo con cuenta, y después de guardar: una acción rechazada no cuenta dos veces.
    let nuevas = [];
    if (coleccion && fila.usuario) {
      const vencidos = e.enemigos.filter((x) => x.vida <= 0 && !x.sacrificado && !caidos.has(x)).map((x) => x.tipo);
      const tareas = [];
      if (vencidos.length) tareas.push(() => coleccion.bajas(fila.usuario, vencidos));
      // La mochila solo pasa a la colección si el grupo sale vivo.
      if (e.fase === 'victoria' && e.botin) tareas.push(async () => { await coleccion.conservar(fila.usuario, e.botin); return []; });
      if (termino) tareas.push(() => coleccion.fundador(fila.usuario));
      nuevas = await premiar(tareas);
    }
    return { estado: 200, cuerpo: { id: fila.id, estado: Mazmorra.exportar(e, true), puntaje, idRanking, nuevas, encontradas } };
  }

  // Devuelve el estado actual de una partida en curso (para retomarla al recargar la página). Solo lee.
  async function ver(cuerpo) {
    if (typeof cuerpo.id !== 'string' || !ID_VALIDO.test(cuerpo.id)) return error(400, 'Partida inválida.');
    const fila = await almacen.leer(cuerpo.id);
    if (!fila) return error(404, 'No existe esa partida.');
    if (fila.terminada) return error(409, 'La partida ya terminó.');
    return { estado: 200, cuerpo: { id: fila.id, estado: Mazmorra.exportar(Mazmorra.importar(fila.estado), true) } };
  }

  // Liga a la cuenta una partida en curso, para poder retomarla desde cualquier dispositivo.
  async function guardar(cuerpo) {
    if (typeof cuerpo.id !== 'string' || !ID_VALIDO.test(cuerpo.id)) return error(400, 'Partida inválida.');
    const usuario = await quien(cuerpo);
    if (!usuario) return error(401, 'Tu sesión venció. Vuelve a ingresar.');
    const fila = await almacen.leer(cuerpo.id);
    if (!fila) return error(404, 'No existe esa partida.');
    if (fila.usuario && fila.usuario !== usuario) return error(403, 'Esa partida es de otra cuenta.');
    if (!fila.usuario) await almacen.asignar(fila.id, usuario);
    return { estado: 200, cuerpo: { id: fila.id } };
  }

  // La partida en curso más reciente de la cuenta.
  async function mia(cuerpo) {
    const usuario = await quien(cuerpo);
    if (!usuario) return error(401, 'Tu sesión venció. Vuelve a ingresar.');
    const fila = await almacen.ultimaDe(usuario);
    if (!fila) return error(404, 'No tienes partidas en curso.');
    const estado = Mazmorra.exportar(Mazmorra.importar(fila.estado), true);
    return { estado: 200, cuerpo: { id: fila.id, estado, nombre: fila.nombre, mazmorra: fila.mazmorra, heroes: estado.heroes.map((h) => h.id) } };
  }

  // Dejar una partida a medias: se cierra sin puntaje ni ranking.
  async function abandonar(cuerpo) {
    if (typeof cuerpo.id !== 'string' || !ID_VALIDO.test(cuerpo.id)) return error(400, 'Partida inválida.');
    const fila = await almacen.leer(cuerpo.id);
    if (!fila) return error(404, 'No existe esa partida.');
    if (fila.terminada) return { estado: 200, cuerpo: { id: fila.id } };
    const guardado = await almacen.actualizar(fila.id, fila.version, { estado: { ...fila.estado, fase: 'abandonada' }, terminada: true, actualizado: new Date(ahora()).toISOString() });
    if (!guardado) return error(409, 'Otra acción llegó al mismo tiempo. Reintenta.');
    return { estado: 200, cuerpo: { id: fila.id } };
  }

  // Historial y récords de la cuenta: partidas terminadas y duelos.
  async function perfil(cuerpo) {
    const usuario = await quien(cuerpo);
    if (!usuario) return error(401, 'Tu sesión venció. Vuelve a ingresar.');
    const partidas = (await almacen.partidasDe(usuario))
      .filter((f) => ['victoria', 'derrota'].includes(f.estado.fase))
      .map((f) => {
        const e = Mazmorra.importar(f.estado);
        return { fecha: f.actualizado, mazmorra: f.mazmorra, gano: e.fase === 'victoria', evento: e.evento, total: Mazmorra.puntaje(e).total, heroes: e.heroes.map((h) => h.id) };
      });
    const mazmorras = MAZMORRAS_VALIDAS.map((id) => {
      const suyas = partidas.filter((p) => p.mazmorra === id);
      return { id, jugadas: suyas.length, victorias: suyas.filter((p) => p.gano).length, mejor: Math.max(0, ...suyas.map((p) => p.total)) };
    });
    const duelos = (await almacen.duelosDe(usuario)).map((d) => {
      const lado = d.usuario_a === usuario ? 'a' : 'b';
      return { fecha: d.actualizado, rival: lado === 'a' ? d.nombre_b : d.nombre_a, gano: d.ganador === lado };
    });
    const ganados = duelos.filter((d) => d.gano).length;
    return { estado: 200, cuerpo: { mazmorras, historial: partidas.slice(0, 10), duelos: { ganados, perdidos: duelos.length - ganados, ultimos: duelos.slice(0, 10) } } };
  }

  // Qué mazmorras tiene abiertas la cuenta: Atlántida pide haber ganado el laberinto, y el Jardín, Atlántida.
  async function accesos(cuerpo) {
    const usuario = await quien(cuerpo);
    if (!usuario) return error(401, 'Tu sesión venció. Vuelve a ingresar.');
    const atlantida = await almacen.gano(usuario, 'minotauro');
    return { estado: 200, cuerpo: { atlantida, jardin: atlantida && await almacen.gano(usuario, 'atlantida') } };
  }

  // Las piezas y las bajas acumuladas de la cuenta.
  async function galeria(cuerpo) {
    const usuario = await quien(cuerpo);
    if (!usuario) return error(401, 'Tu sesión venció. Vuelve a ingresar.');
    if (!coleccion) return error(503, 'La colección no está disponible.');
    // Si al ganar falló la entrega de una mochila, se completa aquí.
    const ganado = (await almacen.partidasDe(usuario)).filter((f) => f.estado.fase === 'victoria').flatMap((f) => f.estado.botin || []);
    if (ganado.length) {
      const { piezas } = await coleccion.ver(usuario);
      await premiar([() => coleccion.conservar(usuario, ganado.filter((id) => !piezas[id]))]);
    }
    return { estado: 200, cuerpo: await coleccion.ver(usuario) };
  }

  return async function manejar(cuerpo, ip) {
    if (!cuerpo || typeof cuerpo !== 'object') return error(400, 'Petición inválida.');
    if (cuerpo.accion === 'iniciar') return iniciar(cuerpo, ip);
    if (cuerpo.accion === 'jugar') return accion(cuerpo);
    if (cuerpo.accion === 'ver') return ver(cuerpo);
    if (cuerpo.accion === 'guardar') return guardar(cuerpo);
    if (cuerpo.accion === 'mia') return mia(cuerpo);
    if (cuerpo.accion === 'abandonar') return abandonar(cuerpo);
    if (cuerpo.accion === 'perfil') return perfil(cuerpo);
    if (cuerpo.accion === 'accesos') return accesos(cuerpo);
    if (cuerpo.accion === 'coleccion') return galeria(cuerpo);
    return error(400, 'Acción desconocida.');
  };
}
