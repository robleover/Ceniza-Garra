// Duelo PvP: lista de salas, elección de equipo y combate entre dos jugadores.
// Todo se resuelve en el servidor; aquí solo se mandan decisiones y se dibuja lo que vuelve.
// Usa servidor(), crear(), dibujo(), barraVida(), puestoVacio(), textoAlcance(), nodoDe() de mazmorra.js e inicio.js.
const CLAVE_SALA = 'ceniza-garra:duelo';
const SONDEO_MS = 1500;       // cada cuánto se pregunta al servidor mientras se está en una sala
const SONDEO_SALAS_MS = 2500; // cada cuánto se refresca la lista de salas
const PAUSA_RESULTADO = 2400; // se deja ver el final antes del cartel de resultado
const FONDO_DUELO = 'img/fondo-duelo.jpg';

let sala = null;            // { id, token, lado } de la sala en la que estoy
let salasAbiertas = [];     // lista del lobby
let vistaDuelo = null;      // última respuesta del servidor
let estadoMostrado = null;  // estado del motor que ya está en pantalla
let desfaseReloj = 0;       // reloj del servidor - reloj local
let sondeoDuelo = null;
let relojDuelo = null;
let consultando = false;
let enviando = false;
let presentando = Promise.resolve();
let equipoElegido = [];     // héroes que voy eligiendo (ids, el primero va al frente)
let ataqueDuelo = null;     // habilidad escogida que espera un blanco
let vistaSala = '';         // qué pantalla de sala se ve, para no redibujar sin necesidad
let resultadoMostrado = false;

const esperarMs = (ms) => new Promise((r) => setTimeout(r, ms));
const unidadesDeLado = (e, lado) => e.lados[lado];
const SUPREMOS = () => new Set(HEROES.flatMap((h) => h.ataques.filter((a) => a.super).map((a) => a.nombre)));

// ---- Sala guardada, para volver si se recarga la página -------------------------------------------------
function guardarSala() { try { localStorage.setItem(CLAVE_SALA, JSON.stringify(sala)); } catch { /* sin almacenamiento */ } }
function leerSalaGuardada() { try { return JSON.parse(localStorage.getItem(CLAVE_SALA)); } catch { return null; } }
function olvidarSala() {
  sala = null;
  vistaDuelo = null;
  estadoMostrado = null;
  try { localStorage.removeItem(CLAVE_SALA); } catch { /* sin almacenamiento */ }
}

// ---- Entrada y salida -----------------------------------------------------------------------------------
// El PvP es solo para cuentas: a un invitado se le ofrece ingresar y, al volver, cae directo en las salas.
const CLAVE_IR_A_DUELO = 'ceniza-garra:ir-a-duelo';
function abrirDuelo() {
  if (!Cuenta.usuario()) {
    if (window.confirm('El Duelo PvP es solo para jugadores con cuenta. ¿Ingresar con Google?')) {
      sessionStorage.setItem(CLAVE_IR_A_DUELO, '1');
      Cuenta.entrar().catch(avisarError);
    }
    return;
  }
  const campo = $('nombre');
  if (!campo.value.trim()) { campo.reportValidity(); return; }
  jugador = campo.value.trim();
  try { localStorage.setItem('ceniza-garra:nombre', jugador); } catch { /* sin almacenamiento */ }
  sala = leerSalaGuardada();
  vistaSala = '';
  equipoElegido = [];
  mostrar('pantalla-duelo');
  pintarSala();
  iniciarSondeoDuelo();
}

function salirDeDuelo() {
  clearInterval(sondeoDuelo);
  clearInterval(relojDuelo);
  sondeoDuelo = null;
  relojDuelo = null;
  mostrar('pantalla-nombre');
}

function iniciarSondeoDuelo() {
  clearInterval(sondeoDuelo);
  consultarDuelo();
  sondeoDuelo = setInterval(consultarDuelo, sala ? SONDEO_MS : SONDEO_SALAS_MS);
}

async function consultarDuelo() {
  if (consultando) return;
  consultando = true;
  try {
    if (!sala) {
      salasAbiertas = (await servidor({ accion: 'duelo-salas' })).salas;
      if (vistaSala === 'lobby') pintarSala();
    } else {
      recibirDuelo(await servidor({ accion: 'duelo-ver', id: sala.id, token: sala.token }));
    }
  } catch (err) {
    if (sala && /No existe|No eres parte/.test(err.message)) { olvidarSala(); volverAlLobby(); }
  }
  consultando = false;
}

function volverAlLobby() {
  olvidarSala();
  vistaSala = '';
  resultadoMostrado = false;
  mostrar('pantalla-duelo');
  pintarSala();
  iniciarSondeoDuelo();
}

// ---- Lobby ----------------------------------------------------------------------------------------------
async function crearSala() {
  try {
    const r = await servidor({ accion: 'duelo-crear', nombre: jugador, sesion: await Cuenta.token() });
    sala = { id: r.id, token: r.token, lado: r.lado };
    guardarSala();
    vistaSala = '';
    pintarSala();
    iniciarSondeoDuelo();
  } catch (err) { avisarError(err); }
}

async function unirseASala(id) {
  try {
    const r = await servidor({ accion: 'duelo-unirse', id, nombre: jugador, sesion: await Cuenta.token() });
    sala = { id, token: r.token, lado: r.lado };
    guardarSala();
    vistaSala = '';
    equipoElegido = [];
    pintarSala();
    iniciarSondeoDuelo();
  } catch (err) { avisarError(err); consultarDuelo(); }
}

async function abandonarDuelo() {
  if (!sala) return;
  try { await servidor({ accion: 'duelo-abandonar', id: sala.id, token: sala.token }); } catch { /* si falla, igual se sale */ }
  volverAlLobby();
}

// ---- Respuesta del servidor -----------------------------------------------------------------------------
function recibirDuelo(v) {
  desfaseReloj = v.ahora - Date.now();
  const anterior = vistaDuelo;
  vistaDuelo = v;
  if (v.fase === 'jugando' || v.fase === 'terminado') {
    const nuevo = Duelo.importar(v.estado);
    const previo = estadoMostrado;
    if (!previo || nuevo.registro.length !== previo.registro.length || nuevo.fase !== previo.fase) {
      estadoMostrado = nuevo;
      presentando = presentando.then(() => presentarCambio(previo, nuevo, v)).catch(() => {});
    }
    return;
  }
  if (!anterior || anterior.fase !== v.fase || anterior.rivalElegido !== v.rivalElegido || anterior.equipoElegido !== v.equipoElegido) {
    vistaSala = '';
    pintarSala();
  }
}

// ---- Pantallas de sala (lobby, espera, elección de equipo) ---------------------------------------------
function pintarSala() {
  const cont = $('duelo-sala');
  const v = vistaDuelo;
  if (!sala) {
    vistaSala = 'lobby';
    const lista = crear('div', 'salas');
    if (!salasAbiertas.length) lista.append(crear('p', 'vacio-salas', 'No hay salas esperando. Crea una y espera a un rival.'));
    salasAbiertas.forEach((s) => {
      const fila = crear('div', 'sala');
      const unir = crear('button', 'principal', 'Unirse');
      unir.onclick = () => unirseASala(s.id);
      fila.append(crear('strong', '', s.nombre), crear('small', '', `esperando hace ${s.hace} s`), unir);
      lista.append(fila);
    });
    const crearBtn = crear('button', 'principal', '➕ Crear sala');
    crearBtn.onclick = crearSala;
    const volver = crear('button', '', 'Volver');
    volver.onclick = salirDeDuelo;
    const ayudaBtn = crear('button', '', '❓ Cómo jugar PvP');
    ayudaBtn.onclick = () => { $('ayuda-duelo').showModal(); document.querySelector('#ayuda-duelo .ayuda-texto').scrollTop = 0; };
    cont.replaceChildren(crear('h2', '', '⚔ Duelo PvP'), crear('p', '', `${jugador}, elige una sala o crea la tuya. Cada uno lleva 4 héroes y se baten hasta que uno caiga entero.`), ayudaBtn, crearBtn, lista, volver);
    return;
  }
  const salir = crear('button', '', 'Salir de la sala');
  salir.onclick = abandonarDuelo;
  if (!v || v.fase === 'esperando') {
    vistaSala = 'espera';
    cont.replaceChildren(crear('h2', '', 'Sala creada'), crear('p', 'espera', '⏳ Esperando a un rival… (la sala se cierra sola a los 5 minutos)'), salir);
    return;
  }
  if (v.fase === 'cancelado') {
    vistaSala = 'cancelada';
    const ok = crear('button', 'principal', 'Volver a la lista');
    ok.onclick = volverAlLobby;
    cont.replaceChildren(crear('h2', '', 'La sala se cerró'), crear('p', '', 'Alguien se fue o se acabó el tiempo.'), ok);
    return;
  }
  // eligiendo
  const rival = v.nombres[sala.lado === 'a' ? 'b' : 'a'];
  vistaSala = v.equipoElegido ? 'listo' : 'eleccion';
  if (v.equipoElegido) {
    cont.replaceChildren(crear('h2', '', `Duelo contra ${rival}`), crear('p', 'espera', `✔ Tu equipo está listo. Esperando a que ${rival} elija el suyo…`), salir);
    return;
  }
  pintarEleccion(cont, rival, salir);
}

function pintarEleccion(cont, rival, salir) {
  const cartas = crear('div', 'cartas-duelo');
  HEROES.forEach((h) => {
    const carta = crear('button', 'carta-duelo');
    carta.append(retrato(h), crear('strong', '', h.nombre), crear('small', '', h.clase));
    carta.onclick = () => { if (equipoElegido.length < Duelo.TAMANO_EQUIPO) { equipoElegido.push(h.id); refrescarEleccion(); } };
    cartas.append(carta);
  });
  const huecos = crear('div', 'huecos-duelo');
  const confirmar = crear('button', 'principal', 'Confirmar equipo');
  confirmar.onclick = confirmarEquipo;
  const reloj = crear('p', 'reloj-eleccion');
  reloj.id = 'reloj-eleccion';
  cont.replaceChildren(crear('h2', '', `Duelo contra ${rival}`),
    crear('p', '', 'Elige 4 héroes (se pueden repetir). El primero va al frente. Tu rival no verá tu equipo hasta que ambos confirmen.'),
    reloj, huecos, confirmar, cartas, salir);
  refrescarEleccion();
}

function refrescarEleccion() {
  const huecos = document.querySelector('.huecos-duelo');
  if (!huecos) return;
  huecos.replaceChildren(...Array.from({ length: Duelo.TAMANO_EQUIPO }, (_, i) => {
    const id = equipoElegido[i];
    const h = HEROES.find((x) => x.id === id);
    const hueco = crear('button', h ? 'hueco-duelo lleno' : 'hueco-duelo');
    if (h) {
      hueco.append(retrato(h), crear('span', '', `${i + 1}. ${h.nombre}`));
      hueco.title = `Quitar a ${h.nombre}`;
      hueco.onclick = () => { equipoElegido.splice(i, 1); refrescarEleccion(); };
    } else hueco.append(crear('span', '', `${i + 1}. libre`));
    return hueco;
  }));
  const confirmar = document.querySelector('#duelo-sala .principal');
  if (confirmar && confirmar.textContent === 'Confirmar equipo') confirmar.disabled = equipoElegido.length !== Duelo.TAMANO_EQUIPO;
}

async function confirmarEquipo() {
  if (equipoElegido.length !== Duelo.TAMANO_EQUIPO) return;
  try {
    const v = await servidor({ accion: 'duelo-equipo', id: sala.id, token: sala.token, heroes: equipoElegido });
    recibirDuelo(v);
    if (v.fase === 'eligiendo') { vistaSala = ''; pintarSala(); }
  } catch (err) { avisarError(err); }
}

// ---- Combate --------------------------------------------------------------------------------------------
function estadosDe(u) {
  const estados = [];
  if (u.aturdido) estados.push('aturdido');
  if (u.marca) estados.push('marcado');
  if (u.ciego) estados.push('cegado');
  if (u.escudo) estados.push('escudo');
  if (u.protege) estados.push('protegido');
  if (u.trampa) estados.push('red lista');
  if (u.mejoras.length) estados.push('potenciado');
  if (u.provoca > 0) estados.push('🎯 provoca');
  if (u.forma === 'lobo') estados.push(`🐺 lobo ⏳${u.formaTurnos}`);
  if (u.cordura >= Duelo.CORDURA.max) estados.push('¡enloquecido!');
  return estados;
}

function luchadorDuelo(u, e, propio) {
  const turnoDe = e.turno ? Duelo.unidad(e, e.turno) : null;
  const miTurno = Boolean(turnoDe) && turnoDe.lado === sala.lado && e.fase === 'combate';
  const marcable = miTurno && ataqueDuelo !== null && Duelo.objetivos(e, turnoDe.ataques[ataqueDuelo]).includes(u.id);
  const el = crear('button', 'luchador');
  el.dataset.id = u.id;
  if (u.id === e.turno) el.classList.add('en-turno');
  if (marcable) el.classList.add('objetivo');
  if (u.vida <= 0) el.classList.add('caido');
  if (u.cordura >= Duelo.CORDURA.max) el.classList.add('loco');
  el.disabled = !marcable;
  el.onclick = () => { if (marcable) lanzarHabilidad(u.id); };
  const placa = crear('div', 'placa');
  placa.append(crear('strong', '', u.nombre), barraVida(u),
    crear('small', '', u.vida > 0 ? `${u.vida}/${u.max} · puesto ${Duelo.puesto(e, u)}` : 'caído'),
    crear('small', 'estados', estadosDe(u).join(' · ')));
  if (u.veneno && u.vida > 0) placa.append(crear('small', `contador ${u.veneno.clase}`, `${u.veneno.clase} −${u.veneno.dano} ⏳${u.veneno.turnos}`));
  el.append(dibujo(rutaHeroe(u.heroe, u.forma), u.nombre[0], u.nombre), placa);
  return el;
}

function bandoDuelo(e, lado, propio) {
  const lista = unidadesDeLado(e, lado);
  const enPie = lista.filter((u) => u.vida > 0);
  const caidos = lista.filter((u) => u.vida <= 0);
  const puestos = enPie.map((u) => luchadorDuelo(u, e, propio));
  for (let n = enPie.length + 1; n <= Duelo.TAMANO_EQUIPO; n++) puestos.push(puestoVacio(n, caidos[n - enPie.length - 1]));
  const el = crear('div', 'bando');
  el.append(...(propio ? puestos.reverse() : puestos)); // mi puesto 1 queda a la derecha, frente al rival
  return el;
}

function barraDuelo(u, etiqueta, valor, clase) {
  const caja = crear('div', clase);
  const barra = crear('div', 'barra-cordura');
  const relleno = crear('div');
  relleno.style.width = `${valor}%`;
  barra.append(relleno);
  caja.append(crear('span', '', etiqueta), barra);
  return caja;
}

function lineaDuelo(e) {
  const fichas = [e.turno, ...e.cola].map((id) => Duelo.unidad(e, id)).filter((u) => u && u.vida > 0);
  const ficha = (u, actual) => {
    const propio = u.lado === sala.lado;
    const el = crear('div', `turno ${propio ? 'propio' : 'rival'}${actual ? ' actual' : ''}`);
    el.title = `${u.nombre} (${propio ? 'tuyo' : 'rival'})`;
    el.append(dibujo(rutaHeroe(u.heroe, u.forma), u.nombre[0], u.nombre), crear('small', '', u.nombre));
    return el;
  };
  $('linea').replaceChildren(crear('span', 'rotulo', `Ronda ${e.ronda}`), ...fichas.map((u, i) => ficha(u, i === 0)));
}

function panelDuelo(e) {
  const yo = sala.lado;
  if (e.fase === 'fin') {
    const gane = e.ganador === yo;
    const salirBtn = crear('button', 'principal', 'Volver a la lista de salas');
    salirBtn.onclick = volverAlLobby;
    return [crear('h2', '', gane ? '¡Ganaste el duelo!' : 'Perdiste el duelo'),
      crear('p', '', `${e.nombres[e.ganador]} gana (${e.motivo}).`), salirBtn];
  }
  const actor = Duelo.unidad(e, e.turno);
  const rival = e.nombres[yo === 'a' ? 'b' : 'a'];
  const reloj = crear('span', 'reloj-turno');
  reloj.id = 'reloj-turno';
  if (actor.lado !== yo) return [crear('h3', '', `⏳ Turno de ${actor.nombre} (${rival})…`), reloj, botonAbandono()];

  const lista = crear('div', 'ataques');
  actor.ataques.forEach((a, i) => {
    const motivo = Duelo.bloqueo(e, a);
    const boton = crear('button', a.super ? 'ataque super' : 'ataque');
    if (ataqueDuelo === i) boton.classList.add('elegido');
    boton.disabled = Boolean(motivo) || enviando;
    boton.append(crear('strong', '', a.nombre), crear('em', '', motivo || a.dato), crear('span', 'alcance', textoAlcance(a)), crear('small', '', a.texto));
    boton.onclick = () => {
      if (Duelo.sinObjetivo(a)) { ataqueDuelo = i; lanzarHabilidad(undefined); return; }
      ataqueDuelo = ataqueDuelo === i ? null : i;
      pintarDuelo(e);
    };
    lista.append(boton);
  });
  const enPie = unidadesDeLado(e, yo).filter((u) => u.vida > 0).length;
  const puesto = Duelo.puesto(e, actor);
  const accion = (texto, posible, cuerpo) => {
    const b = crear('button', 'accion', texto);
    b.disabled = !posible || enviando;
    b.onclick = () => { ataqueDuelo = null; enviarJugada(cuerpo); };
    return b;
  };
  const cabecera = crear('div', 'cabecera');
  cabecera.append(crear('h3', '', `Tu turno: ${actor.nombre}`), reloj,
    accion('◀ Retroceder', puesto < enPie, { tipo: 'mover', paso: 1 }),
    accion('Avanzar ▶', puesto > 1, { tipo: 'mover', paso: -1 }),
    accion('Esperar', true, { tipo: 'pasar' }));
  return [cabecera, barraDuelo(actor, `🌀 Cordura ${actor.cordura}/${Duelo.CORDURA.max}`, actor.cordura, actor.cordura >= 70 ? 'cordura alta' : 'cordura'),
    barraDuelo(actor, `⚡ Supremo ${actor.super}/${Duelo.SUPER.max}${actor.super >= Duelo.SUPER.max ? ' · ¡listo!' : ''}`, actor.super, actor.super >= Duelo.SUPER.max ? 'cordura supremo lista' : 'cordura supremo'),
    lista, botonAbandono()];
}

function botonAbandono() {
  const b = crear('button', 'accion', '🏳 Rendirse');
  b.onclick = () => { if (confirm('¿Rendirte? Perderás el duelo.')) abandonarDuelo(); };
  return b;
}

function pintarDuelo(e) {
  const yo = sala.lado;
  $('barra-mazmorra').querySelector('h2').textContent = `⚔ ${e.nombres.a} vs ${e.nombres.b}`;
  $('progreso').replaceChildren(crear('span', 'duelo-rol', `Tú: ${e.nombres[yo]}`));
  const escena = $('escena-mazmorra');
  escena.className = 'combate';
  escena.replaceChildren(bandoDuelo(e, yo, true), bandoDuelo(e, yo === 'a' ? 'b' : 'a', false));
  escena.style.backgroundImage = `url("${FONDO_DUELO}"), radial-gradient(ellipse at center, #4a4038, #17130f)`;
  $('linea').hidden = e.fase !== 'combate';
  if (e.fase === 'combate') lineaDuelo(e);
  $('panel-mazmorra').replaceChildren(...panelDuelo(e));
  const registro = $('registro-mazmorra');
  registro.replaceChildren(...e.registro.slice(-60).map((t) => crear('p', typeof tipoDeLinea === 'function' ? tipoDeLinea(t) : '', t)));
  registro.scrollTop = registro.scrollHeight;
  actualizarReloj();
}

function actualizarReloj() {
  const v = vistaDuelo;
  if (!v) return;
  const segundos = v.turnoHasta ? Math.max(0, Math.ceil((v.turnoHasta - (Date.now() + desfaseReloj)) / 1000)) : null;
  const el = document.getElementById('reloj-turno') || document.getElementById('reloj-eleccion');
  if (el && segundos !== null) {
    el.textContent = `⏱ ${segundos} s`;
    el.classList.toggle('urgente', segundos <= 10);
  }
}

// ---- Jugadas --------------------------------------------------------------------------------------------
function lanzarHabilidad(objetivo) {
  if (ataqueDuelo === null) return;
  const indice = ataqueDuelo;
  ataqueDuelo = null;
  enviarJugada({ tipo: 'usar', indice, objetivo: objetivo || undefined });
}

async function enviarJugada(cuerpo) {
  if (enviando || !sala) return;
  enviando = true;
  if (estadoMostrado) pintarDuelo(estadoMostrado); // deshabilita los botones mientras viaja
  try {
    recibirDuelo(await servidor({ accion: 'duelo-jugar', id: sala.id, token: sala.token, ...cuerpo }));
  } catch (err) {
    avisarError(err);
  }
  enviando = false;
  if (estadoMostrado) await presentando.then(() => pintarDuelo(estadoMostrado));
}

// ---- Mostrar lo que pasó ---------------------------------------------------------------------------------
// Primer dibujo: sin animaciones. Después, efectos por cada cambio de vida y por cada supremo.
async function presentarCambio(previo, nuevo, v) {
  if (v.fase === 'jugando' || v.fase === 'terminado') {
    if ($('pantalla-mazmorra').hidden) {
      mostrar('pantalla-mazmorra');
      Sonido.lugar('laberinto');
      Sonido.ambientar('combate');
      Efectos.titulo('¡Duelo!');
      ataqueDuelo = null;
    }
  }
  if (!previo) { pintarDuelo(nuevo); return; }

  const yo = sala.lado;
  const turnoPrevio = previo.turno ? Duelo.unidad(previo, previo.turno) : null;
  const nuevasLineas = nuevo.registro.slice(previo.registro.length);
  const supremos = SUPREMOS();
  let supremo = null;
  if (turnoPrevio && turnoPrevio.super >= Duelo.SUPER.max) {
    supremo = turnoPrevio.ataques.find((a) => a.super && nuevasLineas.includes(`${turnoPrevio.nombre}: ${a.nombre}.`));
  }
  if (supremo && supremos.has(supremo.nombre)) {
    const ms = Efectos.intro(supremo.nombre, turnoPrevio.color);
    await esperarMs(ms);
    const nodos = (lado, soloVivos) => unidadesDeLado(previo, lado).filter((u) => !soloVivos || u.vida > 0).map((u) => nodoDe(u.id)).filter(Boolean);
    if (supremo.transforma) Sonido.tocar('aullido');
    Efectos.efectoSupremo(supremo.nombre, { actor: nodoDe(turnoPrevio.id), aliados: nodos(turnoPrevio.lado, false), enemigos: nodos(turnoPrevio.lado === 'a' ? 'b' : 'a', true), color: turnoPrevio.color });
  }

  const unidades = (e) => [...e.lados.a, ...e.lados.b];
  const antes = new Map(unidades(previo).map((u) => [u.id, u.vida]));
  const fotos = new Map(unidades(previo).map((u) => [u.id, nodoDe(u.id) && Efectos.foto(nodoDe(u.id))]));
  pintarDuelo(nuevo);

  let danados = 0;
  unidades(nuevo).forEach((u) => {
    const cambio = u.vida - antes.get(u.id);
    if (!cambio) return;
    const el = nodoDe(u.id);
    if (u.vida <= 0) {
      Efectos.caer(fotos.get(u.id));
      Efectos.sacudir(0.7);
      Sonido.tocar('muerte', 0.1);
    } else if (el && cambio < 0) {
      const grande = cambio <= -10;
      Efectos.herir(el, cambio, grande);
      Sonido.tocar(grande ? 'golpeFuerte' : 'golpe', danados * 0.07);
      danados += 1;
    } else if (el) {
      Efectos.sanar(el, cambio);
      Sonido.tocar('cura');
    }
  });
  const texto = nuevasLineas.join(' ');
  if (/falla|crítico/.test(texto)) Sonido.tocar(texto.includes('falla') ? 'fallo' : 'golpeFuerte');
  if (/escudo de luz protege/.test(texto)) Sonido.tocar('metal');
  if (nuevasLineas.length && nuevo.fase === 'combate') {
    const cartel = crear('div', turnoPrevio && turnoPrevio.lado !== yo ? 'cartel rival' : 'cartel');
    cartel.append(...nuevasLineas.slice(-7).map((t) => crear('p', '', t)));
    $('escena-mazmorra').append(cartel);
  }
  // Movimientos de formación: se muestra por qué se movió cada héroe.
  (nuevo.movidos || []).forEach((m) => Efectos.movido(nodoDe(m.id), m, undefined));

  if (nuevo.fase === 'fin' && !resultadoMostrado) {
    resultadoMostrado = true;
    const gane = nuevo.ganador === yo;
    await esperarMs(PAUSA_RESULTADO);
    Efectos.titulo(gane ? '¡Victoria!' : 'Derrota');
    Sonido.tocar(gane ? 'victoria' : 'derrota');
    try { localStorage.removeItem(CLAVE_SALA); } catch { /* sin almacenamiento */ }
  }
}

// El reloj de pantalla corre solo mientras se ve el duelo o la elección de equipo.
setInterval(actualizarReloj, 500);

$('ver-duelo').onclick = abrirDuelo;

// Guía "Cómo jugar PvP".
$('cerrar-ayuda-duelo').onclick = () => $('ayuda-duelo').close();
$('ayuda-duelo').onclick = (e) => { if (e.target === $('ayuda-duelo')) $('ayuda-duelo').close(); };

// ---- Cerrar sesión desde cualquier pantalla ----------------------------------------------------------------
// El duelo se guarda aparte por cuenta, en este navegador, y se recupera al volver a ingresar.
const claveDueloDe = (usuario) => `${CLAVE_SALA}:${usuario.id}`;

async function cerrarSesionYSalir(boton) {
  const usuario = Cuenta.usuario();
  if (!usuario) return;
  if (sala && vistaDuelo && ['eligiendo', 'jugando'].includes(vistaDuelo.fase)
    && !window.confirm('Tienes un duelo en curso y el reloj sigue corriendo. ¿Cerrar sesión igual?')) return;
  boton.disabled = true;
  boton.textContent = 'Guardando…';
  try { await guardarEnCuenta(); } catch {
    if (!window.confirm('No se pudo guardar la partida en tu cuenta. Si sales ahora, podrías perderla. ¿Salir igual?')) {
      boton.disabled = false;
      boton.textContent = TEXTO_SALIR;
      return;
    }
  }
  try {
    const duelo = localStorage.getItem(CLAVE_SALA);
    if (duelo) localStorage.setItem(claveDueloDe(usuario), duelo);
    localStorage.removeItem(CLAVE_SALA);
  } catch { /* sin almacenamiento */ }
  olvidarPartida();
  await Cuenta.salir();
  location.reload(); // vuelve a la portada con todo detenido
}

const TEXTO_SALIR = '⏻ Cerrar sesión';
const botonSalir = crear('button', '', TEXTO_SALIR);
botonSalir.type = 'button';
botonSalir.id = 'salir-cuenta';
botonSalir.onclick = () => cerrarSesionYSalir(botonSalir);

// El botón acompaña a la pantalla visible (en la portada ya está "Cerrar sesión").
function colocarBotonSalir() {
  const destinos = { 'pantalla-heroes': 'botones-guia', 'pantalla-mazmorra': 'barra-mazmorra', 'pantalla-listo': 'pantalla-listo', 'pantalla-duelo': 'pantalla-duelo' };
  const visible = Object.keys(destinos).find((id) => !$(id).hidden);
  if (visible !== 'pantalla-heroes' || !Cuenta.usuario()) botonPerfil.remove();
  else if (!botonPerfil.isConnected) $('botones-guia').append(botonPerfil);
  if (!visible || !Cuenta.usuario()) { botonSalir.remove(); return; }
  if (botonSalir.parentElement !== $(destinos[visible])) $(destinos[visible]).append(botonSalir);
}
new MutationObserver(colocarBotonSalir).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

// Al cargar: se vuelve a la partida o al duelo en curso; recién ingresado y sin nada pendiente, a elegir héroes.
(async () => {
  await Cuenta.listo;
  const usuario = Cuenta.usuario();
  try {
    const duelo = usuario && localStorage.getItem(claveDueloDe(usuario));
    if (duelo && !localStorage.getItem(CLAVE_SALA)) localStorage.setItem(CLAVE_SALA, duelo);
    if (usuario) localStorage.removeItem(claveDueloDe(usuario));
  } catch { /* sin almacenamiento */ }
  colocarBotonSalir();
  const pidioDuelo = sessionStorage.getItem(CLAVE_IR_A_DUELO);
  sessionStorage.removeItem(CLAVE_IR_A_DUELO);
  // Primero el duelo: tiene reloj.
  if (usuario && (leerSalaGuardada() || pidioDuelo) && $('nombre').value.trim()) abrirDuelo();
  else if (await retomarPartida()) return;
  else if (Cuenta.recienIngresado && usuario && !$('pantalla-nombre').hidden) $('form-nombre').requestSubmit();
})();
