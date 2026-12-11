// Coleccionables: el servidor cuenta las bajas, sortea las reliquias y entrega las piezas.
//
// "almacen" guarda: sumarBajas(usuario, {tipo: n}) -> {tipo: total} de la cuenta,
// darPieza(usuario, pieza) -> true si es nueva, coleccionDe(usuario) -> {piezas: {id: fecha}, bajas: {tipo: total}},
// bajasTotales() -> suma de todas las cuentas.

export function crearColeccion({ COLECCION, almacen, azar = Math.random, ahora = Date.now }) {
  const { REGLAS, RAREZAS, TROFEOS, RELIQUIAS } = COLECCION;

  // Entrega las piezas y devuelve solo las que la cuenta no tenía.
  async function dar(usuario, ids) {
    const nuevas = [];
    for (const id of ids) if (await almacen.darPieza(usuario, id)) nuevas.push(id);
    return nuevas;
  }

  const fundador = async (usuario) => (ahora() < Date.parse(REGLAS.finFundador) ? dar(usuario, ['haz-fundador']) : []);

  async function bajas(usuario, tipos) {
    const sumar = {};
    tipos.forEach((t) => { sumar[t] = (sumar[t] || 0) + 1; });
    const totales = await almacen.sumarBajas(usuario, sumar);
    const ganadas = TROFEOS.filter((t) => sumar[t.enemigo] && totales[t.enemigo] >= REGLAS.metaTrofeo).map((t) => t.id);
    if (TROFEOS.every((t) => totales[t.enemigo] >= REGLAS.metaBestiario)) ganadas.push('haz-bestiario');
    return dar(usuario, ganadas);
  }

  // Sortea una reliquia encontrada, sin entregarla: va a la mochila y solo es de la cuenta si sale viva.
  // Primero se sortea la rareza (entre las que aún tienen piezas) y después la pieza.
  async function reliquia(usuario, mazmorra, mochila = []) {
    if (azar() >= REGLAS.probReliquia) return [];
    const { piezas } = await almacen.coleccionDe(usuario);
    const libres = RELIQUIAS.filter((r) => !piezas[r.id] && !mochila.includes(r.id) && (!r.mazmorra || r.mazmorra === mazmorra));
    if (!libres.length) return [];
    const rarezas = Object.keys(RAREZAS).filter((k) => libres.some((r) => r.rareza === k));
    let tiro = azar() * rarezas.reduce((s, k) => s + RAREZAS[k].peso, 0);
    const rareza = rarezas.find((k) => (tiro -= RAREZAS[k].peso) < 0) || rarezas[rarezas.length - 1];
    const delGrupo = libres.filter((r) => r.rareza === rareza);
    return [delGrupo[Math.floor(azar() * delGrupo.length)].id];
  }

  async function ver(usuario) {
    const mia = await almacen.coleccionDe(usuario);
    const comunidad = await almacen.bajasTotales();
    // Trofeos que la cuenta ya cumple pero no tiene (por ejemplo, si bajó el requisito).
    const pendientes = TROFEOS.filter((t) => !mia.piezas[t.id] && mia.bajas[t.enemigo] >= REGLAS.metaTrofeo);
    for (const { id } of pendientes) {
      await dar(usuario, [id]);
      mia.piezas[id] = new Date(ahora()).toISOString();
    }
    if (comunidad >= REGLAS.metaComunidad && Object.keys(mia.bajas).length && !mia.piezas['haz-comunidad']) {
      await dar(usuario, ['haz-comunidad']);
      mia.piezas['haz-comunidad'] = new Date(ahora()).toISOString();
    }
    return { ...mia, comunidad };
  }

  return { fundador, bajas, reliquia, conservar: dar, ver };
}
