// Pantallas del laberinto. Usa crear() y mostrar() de inicio.js.
let partida = null;
let ataqueElegido = null;

// Las reglas y el puntaje los resuelve el servidor: aquí solo se mandan decisiones y se dibuja el estado que vuelve.
const SERVIDOR = 'https://dfhiwafroqgelcbzhwjf.supabase.co/functions/v1/juego';
const ESPERA_SERVIDOR = 15000;
let sesion = null;      // id de la partida en el servidor
let idRanking = null;   // fila de esta partida en el ranking, cuando termina
let ocupado = false;    // hay una petición en curso
let fallosRival = 0;    // peticiones de turno rival que fallaron seguidas (para no insistir sin pausa)

async function servidor(cuerpo, reintento = true) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_SERVIDOR);
  try {
    const r = await fetch(SERVIDOR, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: control.signal });
    const datos = await r.json().catch(() => ({}));
    if (r.status === 409 && reintento) return servidor(cuerpo, false); // dos peticiones a la vez: no se aplicó ninguna
    if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
    if (datos.nuevas?.length) avisarPiezas(datos.nuevas);
    if (datos.encontradas?.length) avisarHallazgo(datos.encontradas);
    return datos;
  } finally { clearTimeout(reloj); }
}

const jugarEnServidor = (accion) => servidor({ accion: 'jugar', id: sesion, ...accion });

// Reemplaza el estado local por el del servidor (solo se lee: nunca se modifica aquí).
function adoptar(datos) {
  partida = Mazmorra.importar(datos.estado);
  partida.pausas = true;
  if (datos.idRanking) idRanking = datos.idRanking;
  if (['victoria', 'derrota'].includes(partida.fase)) olvidarPartida();
}

function avisarError(err) {
  Sonido.tocar('error');
  const texto = err.name === 'AbortError' ? 'El servidor tardó demasiado.' : /fetch|network/i.test(err.message) ? 'No hay conexión con el servidor.' : err.message;
  document.querySelector('.aviso-error')?.remove();
  const aviso = crear('div', 'aviso-error', `⚠ ${texto}`);
  document.body.append(aviso);
  setTimeout(() => aviso.remove(), 4500);
}

// Acción sin animación (reordenar, seguir adelante, entrar por una puerta).
async function simple(accion) {
  if (ocupado || preparando) return;
  ocupado = true;
  try { adoptar(await jugarEnServidor(accion)); } catch (err) { avisarError(err); }
  ocupado = false;
  pintar();
}

let ARTE = 'img/minotauro'; // carpeta de la mazmorra en juego

// Fondos de combate: se usan al azar los que existan (el pasillo de las puertas también sirve).
const fondosCombate = [];
let fondoActual = 'fondo-combate';
let combateVisto = null;

function cargarFondos(mazmorra) {
  ARTE = `img/${mazmorra.carpeta}`;
  fondosCombate.length = 0;
  fondoActual = mazmorra.fondos[0];
  combateVisto = null;
  mazmorra.fondos.forEach((nombre) => {
    const img = new Image();
    img.onload = () => fondosCombate.push(nombre);
    img.src = `${ARTE}/${nombre}.jpg`;
  });
}

// Uno distinto por combate, sin repetir el anterior. Se reconoce el combate por su número de evento:
// los enemigos llegan como objetos nuevos en cada respuesta del servidor.
function fondoDeCombate(evento) {
  if (combateVisto !== evento) {
    combateVisto = evento;
    const otros = fondosCombate.filter((f) => f !== fondoActual);
    if (otros.length) fondoActual = otros[Math.floor(Math.random() * otros.length)];
  }
  return fondoActual;
}

// Muestra el dibujo si existe; si no, un icono provisional.
function dibujo(src, icono, texto) {
  const caja = crear('div', 'arte');
  const img = new Image();
  img.alt = texto;
  img.onerror = () => caja.replaceChildren(crear('span', 'icono', icono));
  img.src = src;
  caja.append(img);
  return caja;
}

// Ritmo de los turnos enemigos, en milisegundos.
const PAUSA_ANTES = 900;   // para ver el resultado de lo último que pasó
const PAUSA_ANUNCIO = 1100; // con el enemigo ya señalado, antes de atacar
const PAUSA_FURIA = 1500;   // lo que dura el rugido antes de la embestida
let temporizador = null;
let rivalAnunciado = null;

// Cómo se ve y suena cada ataque (lo no listado es cuerpo a cuerpo).
const ESTILOS = {
  'Muro de fe': ['apoyo', 'metal'], 'Juicio': ['cuerpo', 'metal'], 'Juramento': ['apoyo', 'bendicion'],
  'Corte láser': ['rayo', 'laser'], 'Hurto': ['cuerpo', 'fallo'], 'Puñalada en la sombra': ['cuerpo', 'tajo'], 'Cortocircuito': ['rayo', 'laser'],
  'Fuego fatuo': ['orbe', 'fuego'], 'Nube pestilente': ['orbe', 'maldicion'], 'Marchitar': ['orbe', 'magia'], 'Cosecha de almas': ['orbe', 'magia'],
  'Maza solar': ['cuerpo', 'metal'], 'Plegaria sanadora': ['apoyo', null], 'Incienso purificador': ['apoyo', 'bendicion'], 'Escudo de luz': ['apoyo', 'metal'],
  'Disparo certero': ['rayo', 'disparo'], 'Cepo de hierro': ['orbe', 'metal'], 'Red de láseres': ['apoyo', 'laser'], 'Marcar presa': ['rayo', 'laser'],
  'Furia roja': ['apoyo', 'mugido'], 'Luna de sangre': ['apoyo', 'aullido'],
  'Baluarte sagrado': ['apoyo', 'metal'], 'Mil cortes': ['rayo', 'laser'], 'Legión de almas': ['orbe', 'magia'], 'Milagro': ['apoyo', 'bendicion'],
  'Descarga arcana': ['rayo', 'magia'], 'Runa del discípulo': ['apoyo', 'bendicion'], 'Prisión de cristal': ['orbe', 'magia'],
  'Tormenta de runas': ['orbe', 'magia'], 'Cataclismo arcano': ['orbe', 'arcano'],
  'Frasco corrosivo': ['orbe', 'maldicion'], 'Maleficio embotellado': ['orbe', 'maldicion'], 'Tónico amargo': ['apoyo', null],
  'Vapores restauradores': ['apoyo', 'bendicion'], 'Gran destilado': ['orbe', 'maldicion'],
  'Mordida carnívora': ['cuerpo', 'mordida'], 'Esporas venenosas': ['orbe', 'maldicion'], 'Polen embriagador': ['orbe', 'magia'],
  'Abrazo de raíces': ['orbe', 'golpe'], 'Jardín devorador': ['orbe', 'mordida'],
  'Cacería total': ['rayo', 'disparo'], 'Inferno': ['cuerpo', 'golpeFuerte'], 'Furia sin freno': ['cuerpo', 'golpeFuerte'],
};
// Un toque propio en el golpe de cada enemigo: agua, veneno, sangre o telaraña.
const EXTRA_RIVAL = { arana: 'telarana', 'madre-arana': 'telarana', naga: 'veneno', medusa: 'veneno', sirena: 'agua', pulpo: 'agua', cangrejo: 'agua',
  triton: 'agua', 'rey-triton': 'agua', basilisco: 'veneno', 'vibora-coral': 'veneno', gorgona: 'veneno', escultor: 'sangre', cerbero: 'sangre', hidra: 'veneno', driade: 'veneno', buzo: 'agua', sacerdotisa: 'agua', morena: 'sangre', verdugo: 'sangre', tiburon: 'sangre', rastreador: 'sangre', goblin: 'sangre', 'jefe-goblin': 'sangre', minotauro: 'sangre' };
const SONIDO_RIVAL = { esqueleto: 'tajo', arana: 'mordida', sectario: 'fuego', golem: 'golpeFuerte', minotauro: 'mugido',
  goblin: 'tajo', 'jefe-goblin': 'golpeFuerte', 'chaman-goblin': 'magia', sepulturero: 'golpe', 'madre-arana': 'mordida', arpia: 'tajo',
  triton: 'tajo', naga: 'mordida', medusa: 'maldicion', cangrejo: 'golpeFuerte', sirena: 'magia', anguila: 'laser', rastreador: 'mordida', 'rey-triton': 'golpeFuerte',
  pulpo: 'golpe', 'pez-linterna': 'magia', tiburon: 'mordida',
  carcelero: 'metal', verdugo: 'golpeFuerte', tamborilero: 'golpe', buzo: 'tajo', morena: 'mordida', sacerdotisa: 'maldicion',
  'estatua-hoplita': 'metal', basilisco: 'magia', 'vibora-coral': 'mordida', jardinera: 'magia', escultor: 'golpeFuerte', 'raiz-espinosa': 'golpe', gorgona: 'maldicion',
  cerbero: 'mordida', centauro: 'disparo', driade: 'magia', gargola: 'tajo', satiro: 'magia', planidera: 'maldicion', hidra: 'mordida' };
// El especial de cada jefe: qué efecto muestra y de qué color es su nombre.
const ESPECIAL_JEFE = { minotauro: ['furia', '#ff3b2f'], 'rey-triton': ['maremoto', '#7fd8ff'], gorgona: ['granMirada', '#3ee08f'] };
let preparando = null;

const nodoDe = (id) => document.querySelector(`#escena-mazmorra [data-id="${id}"]`);

async function iniciarMazmorra(heroes, mazmorra = 'minotauro') {
  if (ocupado) return;
  ocupado = true;
  let datos;
  try { datos = await servidor({ accion: 'iniciar', nombre: jugador, mazmorra, heroes: heroes.map((h) => h.id), sesion: (await Cuenta.token()) || undefined }); } catch (err) { avisarError(err); ocupado = false; return; }
  ocupado = false;
  clearTimeout(preparando);
  preparando = null;
  clearTimeout(temporizador);
  temporizador = null;
  rivalAnunciado = null;
  fallosRival = 0;
  idRanking = null;
  sesion = datos.id;
  guardarPartida(heroes.map((h) => h.id), mazmorra);
  entrarEnPartida(datos);
}

// ---- Partida guardada, para seguir luchando si se recarga la página ---------------------------------------
const CLAVE_PARTIDA = 'ceniza-garra:partida';
function guardarPartida(heroes, mazmorra) {
  try { localStorage.setItem(CLAVE_PARTIDA, JSON.stringify({ id: sesion, nombre: jugador, mazmorra, heroes })); } catch { /* sin almacenamiento */ }
}
function olvidarPartida() { try { localStorage.removeItem(CLAVE_PARTIDA); } catch { /* sin almacenamiento */ } }

// Pide al servidor la partida guardada (en este navegador o, con sesión, en la cuenta) y vuelve al combate.
// Devuelve true si la retomó.
async function retomarPartida() {
  let guardada;
  try { guardada = JSON.parse(localStorage.getItem(CLAVE_PARTIDA)); } catch { guardada = null; }
  if (guardada && (!guardada.id || !Array.isArray(guardada.heroes))) guardada = null;
  try {
    let datos;
    if (guardada) datos = await servidor({ accion: 'ver', id: guardada.id });
    else {
      const sesionCuenta = await Cuenta.token();
      if (!sesionCuenta) return false;
      datos = await servidor({ accion: 'mia', sesion: sesionCuenta });
      guardada = datos;
    }
    jugador = guardada.nombre;
    $('nombre').value = jugador;
    elegidos.splice(0, elegidos.length, ...guardada.heroes.map((id) => HEROES.find((h) => h.id === id)).filter(Boolean));
    sesion = datos.id;
    guardarPartida(guardada.heroes, guardada.mazmorra);
    idRanking = null;
    rivalAnunciado = null;
    fallosRival = 0;
    entrarEnPartida(datos);
    // Empezada como invitado y ahora con sesión: pasa a la cuenta.
    if (Cuenta.usuario()) guardarEnCuenta().catch(() => {});
    return true;
  } catch (err) {
    if (guardada && !/fetch|network|tard|abort/i.test(err.message + err.name)) olvidarPartida(); // ya no existe o ya terminó
    return false;
  }
}

// Antes de cerrar sesión: deja la partida en curso ligada a la cuenta. Lanza si no se pudo.
async function guardarEnCuenta() {
  let guardada;
  try { guardada = JSON.parse(localStorage.getItem(CLAVE_PARTIDA)); } catch { guardada = null; }
  if (!guardada) return;
  try { await servidor({ accion: 'guardar', id: guardada.id, sesion: await Cuenta.token() }); } catch (err) {
    if (!/No existe|otra cuenta/.test(err.message)) throw err;
  }
}

// Abandonar: la partida se cierra sin puntaje y se vuelve a la portada.
const botonAbandonar = crear('button', '', '🏳 Abandonar partida');
botonAbandonar.type = 'button';
botonAbandonar.id = 'abandonar-partida';
botonAbandonar.onclick = async () => {
  const llevo = partida?.botin?.length;
  const perdida = llevo ? ` También se pierden las reliquias de tu mochila (${llevo}).` : '';
  if (!window.confirm(`¿Abandonar esta partida? Se pierde el avance y no entra en la tabla.${perdida}`)) return;
  botonAbandonar.disabled = true;
  try {
    await servidor({ accion: 'abandonar', id: sesion });
    olvidarPartida();
    location.reload(); // detiene turnos y animaciones pendientes
  } catch (err) {
    botonAbandonar.disabled = false;
    avisarError(err);
  }
};

function entrarEnPartida(datos) {
  adoptar(datos);
  cargarFondos(partida.mazmorra);
  Sonido.lugar(partida.mazmorra.id);
  document.querySelector('#barra-mazmorra h2').textContent = partida.mazmorra.nombre;
  escenaVista = '';
  ataqueElegido = null;
  mostrar('pantalla-mazmorra');
  pintar();
}

function barraVida(u) {
  const barra = crear('div', 'vida');
  const relleno = crear('div');
  relleno.style.width = `${(u.vida / u.max) * 100}%`;
  barra.append(relleno);
  return barra;
}

function luchador(u, enemigo) {
  const actor = partida.turno ? Mazmorra.unidad(partida, partida.turno) : null;
  const marcable = ataqueElegido !== null && actor
    && Mazmorra.objetivos(partida, actor.ataques[ataqueElegido]).includes(u.id);

  const el = crear('button', 'luchador');
  el.dataset.id = u.id;
  if (u.id === partida.turno) el.classList.add('en-turno');
  if (u.id === rivalAnunciado) el.classList.add('amenazando');
  if (u.petrificado) el.classList.add('petrificado');
  if (!enemigo && partida.mazmorra.mirada && u.vida > 0 && Mazmorra.puesto(partida, u) === 1) el.classList.add('expuesto');
  if (marcable) el.classList.add('objetivo');
  if (u.vida <= 0) el.classList.add('caido');
  if (u.jefe) el.classList.add('jefe');
  if (u.danoMult > 1) el.classList.add('enfurecido');
  el.disabled = !marcable && !enemigo;
  el.onclick = () => { if (marcable) atacar(u.id); };

  const arte = enemigo
    ? dibujo(`${ARTE}/${u.tipo}.png`, u.icono, u.nombre)
    : dibujo(rutaHeroe(u.id, u.forma), u.nombre[0], u.nombre);
  // Los jefes llevan su aura, como los héroes en el selector.
  if (enemigo && u.jefe && u.vida > 0) arte.append(AuraHeroe.vestir(arte.querySelector('img'), u.tipo));

  const loco = !(u.respirando > 0) && u.cordura >= Mazmorra.CORDURA.max;
  if (u.forma === 'lobo') el.classList.add('lobo');
  if (u.respirando > 0) el.classList.add('respirando');
  if (loco) el.classList.add('loco');

  const placa = crear('div', 'placa');
  placa.append(crear('strong', '', u.nombre), barraVida(u),
    crear('small', '', u.vida > 0 ? `${u.vida}/${u.max} · puesto ${Mazmorra.puesto(partida, u)}` : 'caído'));
  if (enemigo) {
    const info = u.ataques.map((a) => `${a.nombre}: desde ${a.desde.join(',')} · golpea puestos ${a.alcanza.join(',')} · ${a.dmg.join('–')}`);
    el.title = info.join('\n');
    placa.append(crear('small', 'amenaza', `golpea puesto ${[...new Set(u.ataques.flatMap((a) => a.alcanza))].sort().join(' ')}`));
  }
  // El especial del jefe se carga solo: la barra avisa cuándo está por llegar.
  if (enemigo && u.jefe && u.vida > 0) {
    const lista = u.especial >= Mazmorra.ESPECIAL.max;
    const caja = crear('div', lista ? 'cordura especial-jefe lista' : 'cordura especial-jefe');
    const barra = crear('div', 'barra-cordura');
    const relleno = crear('div');
    relleno.style.width = `${u.especial}%`;
    barra.append(relleno);
    caja.append(crear('span', '', `💢 ${u.especialNombre}${lista ? ' · ¡ahora!' : ''}`), barra);
    placa.append(caja);
  }
  el.append(arte, filaEstados(u, loco), placa);
  return el;
}

// Cuatro puntos: los llenos son los puestos incluidos.
const puntos = (lista) => [1, 2, 3, 4].map((n) => (lista.includes(n) ? '●' : '○')).join('');

function textoAlcance(a) {
  // Las que solo se usan desde el fondo (Milagro, Canto del alba) no valen «desde cualquier puesto».
  if (a.alFondo) return a.alcanza ? `Solo desde el último puesto · Alcanza ${puntos(a.alcanza)}` : 'Solo desde el último puesto';
  // "Desde" se lee 4-3-2-1, igual que tu grupo en pantalla; "Alcanza", 1-2-3-4, como los enemigos.
  const desde = `Desde ${[...puntos(a.desde)].reverse().join('')}`;
  return a.alcanza ? `${desde} · Alcanza ${puntos(a.alcanza)}` : desde;
}

function lineaDeTiempo() {
  const { ahora, despues } = Mazmorra.linea(partida);
  const ficha = (u, actual) => {
    const enemigo = !u.base;
    const el = crear('div', `turno ${enemigo ? 'rival' : 'propio'}${actual ? ' actual' : ''}`);
    el.title = `${u.nombre} (puesto ${Mazmorra.puesto(partida, u)})`;
    el.append(
      enemigo ? dibujo(`${ARTE}/${u.tipo}.png`, u.icono, u.nombre) : dibujo(rutaHeroe(u.id, u.forma), u.nombre[0], u.nombre),
      crear('small', '', `${u.aturdido ? '💫 ' : ''}${u.nombre.replace(/^(El|La) /, '').split(' ')[0]}`),
    );
    if (malesDe(u).length) {
      const marca = crear('div', 'marca-turno');
      malesDe(u).forEach((m) => {
        const ficha = crear('span', `ficha-estado ${m.clase}`, ESTADOS[m.clase].icono);
        if (malesDe(u).length <= 2) ficha.append(crear('b', '', m.turnos)); // con más, solo los iconos: no tapan el retrato
        marca.append(ficha);
      });
      el.append(marca);
    }
    return el;
  };
  $('linea').replaceChildren(
    crear('span', 'rotulo', 'Turnos'),
    ...ahora.map((u, i) => ficha(u, i === 0)),
    crear('span', 'rotulo', '│ Ronda siguiente'),
    ...despues.map((u) => ficha(u, false)),
  );
}

function puestoVacio(numero, caido) {
  const el = crear('div', caido ? 'vacio con-caido' : 'vacio');
  el.title = caido ? `Puesto ${numero}: ${caido.nombre} cayó` : `Puesto ${numero} libre`;
  el.append(crear('div', 'orbe', caido ? '✝' : String(numero)),
    crear('small', '', caido ? `${caido.nombre} caído` : 'libre'));
  return el;
}

function atacar(objetivoId) {
  if (preparando || ataqueElegido === null) return; // un segundo clic sobre un blanco que ya se resolvió
  const indice = ataqueElegido;
  ataqueElegido = null;
  const actor = Mazmorra.unidad(partida, partida.turno);
  const ataque = actor.ataques[indice];
  let [estilo, sonido] = ESTILOS[ataque.nombre] || ['cuerpo', 'tajo'];
  if (ataque.super && estilo !== 'cuerpo') estilo = 'apoyo'; // el supremo trae su propio efecto: el actor solo se concentra
  let blancos = [];
  if (objetivoId) blancos = [objetivoId];
  else if (ataque.fx.t === 'grupo') blancos = partida.heroes.filter((h) => h.vida > 0).map((h) => h.id);
  else if (ataque.fx.t === 'enemigos') blancos = Mazmorra.objetivos(partida, ataque).slice(0, ataque.fx.maximo);
  resolver(() => jugarEnServidor({ tipo: 'usar', indice, objetivo: objetivoId || undefined }), { actor: actor.id, blancos, estilo, sonido, color: actor.color, supremo: ataque.super ? ataque.nombre : null });
}

// Primero se ve el movimiento; al llegar el impacto se muestra lo que respondió el servidor.
// "jugada" manda la decisión al servidor y devuelve su respuesta: la petición viaja mientras corre la animación.
function resolver(jugada, golpe = {}) {
  if (preparando || ocupado) return;
  const { actor, blancos = [], estilo, sonido, color, rival, supremo, especial, extra } = golpe;
  // Un supremo o un especial de jefe empieza con una pausa: pantalla oscura y su nombre en grande.
  const pausa = supremo ? Efectos.intro(supremo, color) : especial ? Efectos.intro(especial.nombre, especial.color) : 0;
  const respuesta = jugada();
  respuesta.catch(() => {}); // el error se atiende más abajo, cuando termina la animación
  preparando = setTimeout(() => iniciar(), pausa);

  // La furia se ve antes de la embestida: el Minotauro ataca en el mismo turno.
  function iniciar() {
    if (especial?.tipo !== 'furia' || !Efectos.ajustes.movimiento) { embestir(); return; }
    Efectos.especialJefe('furia', nodoDe(actor), []);
    preparando = setTimeout(embestir, PAUSA_FURIA);
  }

  function embestir() {
    const dobles = blancos.filter((id) => id !== actor).map(nodoDe).filter(Boolean);
    // Los apoyos brillan en quien los recibe; los ataques viajan hacia el blanco.
    const espera = actor ? Efectos.preparar(nodoDe(actor), dobles, estilo, color || '#ff4a3d', !rival, sonido, extra) : 0;
    if (sonido) Sonido.tocar(sonido);
    preparando = setTimeout(impactar, espera);
  }

  async function impactar() {
    const viejos = [...partida.heroes, ...partida.enemigos];
    const antes = new Map(viejos.map((u) => [u.id, u.vida]));
    const fotos = new Map(viejos.map((u) => [u.id, nodoDe(u.id) && Efectos.foto(nodoDe(u.id))]));
    const izquierda = new Map(partida.heroes.map((h) => [h.id, nodoDe(h.id)?.getBoundingClientRect().left]));
    const lineas = partida.registro.length;
    // Los efectos propios se lanzan justo antes de mostrar el resultado, mientras las figuras siguen en su sitio.
    if (supremo) {
      const vivosNodos = (lista) => lista.map((u) => nodoDe(u.id)).filter(Boolean);
      Efectos.efectoSupremo(supremo, { actor: nodoDe(actor), aliados: vivosNodos(partida.heroes), enemigos: blancos.map(nodoDe).filter(Boolean), color });
    }
    if (especial && especial.tipo !== 'furia') Efectos.especialJefe(especial.tipo, nodoDe(actor), partida.heroes.filter((h) => h.vida > 0).map((h) => nodoDe(h.id)).filter(Boolean));
    try {
      adoptar(await respuesta);
      if (rival) fallosRival = 0;
    } catch (err) {
      preparando = null;
      if (rival) fallosRival += 1;
      avisarError(err);
      pintar();
      return;
    }
    preparando = null;
    pintar();
    // Si una habilidad movió a un héroe, se ve cómo se desliza y por qué.
    if (actor) partida.movidos.splice(0).forEach((m) => Efectos.movido(nodoDe(m.id), m, izquierda.get(m.id)));
    else partida.movidos.length = 0;
    partida.especiales.length = 0; // ya se mostraron antes de mostrar el resultado

    let danados = 0;
    [...partida.heroes, ...partida.enemigos].filter((u) => antes.has(u.id)).forEach((u) => {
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

    const nuevas = partida.registro.slice(lineas).filter((t) => !t.startsWith('¡Combate'));
    const texto = nuevas.join(' ');
    if (/falla|crítico/.test(texto)) Sonido.tocar(texto.includes('falla') ? 'fallo' : 'golpeFuerte');
    if (/escudo de luz protege/.test(texto)) Sonido.tocar('escudo');
    const tiradas = [...texto.matchAll(/Dado de la Mirada \(([^)]+)\): (\d+) de 20/g)];
    if (tiradas.length) {
      const [, nombre, dado] = tiradas.at(-1);
      const activa = texto.includes('La Mirada de la Gorgona');
      Efectos.avisoMirada({ nombre, dado: Number(dado), activa, huye: texto.includes('huye para no volverse piedra') });
      if (activa) { Efectos.mirada(); Sonido.tocar('maldicion'); }
    }
    if (!rival && estilo === 'apoyo') blancos.map(nodoDe).filter(Boolean).forEach((el) => Efectos.anillo(Efectos.centro(el), color));
    if (nuevas.length && partida.fase === 'combate') {
      const cartel = crear('div', rival ? 'cartel rival' : 'cartel');
      cartel.append(...nuevas.slice(-7).map((t) => crear('p', '', t)));
      $('escena-mazmorra').append(cartel);
    }
  }
}

// Si le toca a un enemigo: primero se lo señala y después actúa.
function seguirRivales() {
  if (temporizador || partida.fase !== 'combate' || !partida.pendiente) return;
  const anunciado = rivalAnunciado === partida.pendiente;
  temporizador = setTimeout(() => {
    temporizador = null;
    if (!anunciado) {
      rivalAnunciado = partida.pendiente;
      pintar();
    } else {
      const id = partida.pendiente;
      rivalAnunciado = null;
      const rival = Mazmorra.unidad(partida, id);
      const listo = rival.jefe && rival.especial >= Mazmorra.ESPECIAL.max;
      resolver(() => jugarEnServidor({ tipo: 'rival' }), {
        actor: id, estilo: listo && rival.tipo !== 'minotauro' ? 'apoyo' : 'cuerpo', sonido: rival.base ? 'maldicion' : SONIDO_RIVAL[rival.tipo], extra: EXTRA_RIVAL[rival.tipo], rival: true,
        especial: listo ? { tipo: ESPECIAL_JEFE[rival.tipo][0], nombre: rival.especialNombre, color: ESPECIAL_JEFE[rival.tipo][1] } : null,
      });
    }
  }, (anunciado ? PAUSA_ANUNCIO : PAUSA_ANTES) + Math.min(fallosRival, 4) * 2000); // si el servidor falla, se espera más entre intentos
}

const conAire = () => partida.mazmorra.recurso === 'oxigeno';

// Indicador de cordura (o de oxígeno gastado en Atlántida): al llenarse, el héroe enloquece o pierde 2 turnos.
function barraCordura(h) {
  const caja = crear('div', h.cordura >= 70 ? 'cordura alta' : 'cordura');
  const barra = crear('div', 'barra-cordura');
  const relleno = crear('div');
  relleno.style.width = `${h.cordura}%`;
  barra.append(relleno);
  caja.append(crear('span', '', `${conAire() ? '🫧 Oxígeno gastado' : '🌀 Cordura'} ${h.cordura}/${Mazmorra.CORDURA.max}`), barra);
  return caja;
}

// Carga del supremo: al llegar a 100 se puede usar la quinta habilidad.
function barraSuper(h) {
  const lista = h.super >= Mazmorra.SUPER.max;
  const caja = crear('div', lista ? 'cordura supremo lista' : 'cordura supremo');
  const barra = crear('div', 'barra-cordura');
  const relleno = crear('div');
  relleno.style.width = `${h.super}%`;
  barra.append(relleno);
  caja.append(crear('span', '', `⚡ Supremo ${h.super}/${Mazmorra.SUPER.max}${lista ? ' · ¡listo!' : ''}`), barra);
  return caja;
}

// Recordatorio fijo de la mecánica propia de El Jardín Petrificado.
const notaMirada = () => (partida.mazmorra.mirada
  ? [crear('p', 'nota-mirada', '👁 Mirada de la Gorgona: al empezar el turno de quien va al frente se tira un d20. Con 5, 10, 15 o 20 asoma la Gorgona: huye al último puesto; si no puede huir (atrapado, anclado o solo), queda petrificado: pierde 3 turnos y es arrojado al último puesto.')]
  : []);

function panelCombate() {
  if (!partida.turno) {
    const rival = rivalAnunciado && Mazmorra.unidad(partida, rivalAnunciado);
    if (rival && rival.base) return [crear('h2', 'turno-rival', conAire() ? `🫧 ${rival.nombre} sube a tomar aire` : `🌀 ${rival.nombre} ha perdido la cordura`), barraCordura(rival)];
    return [crear('h2', 'turno-rival', rival ? `⚔ Turno de ${rival.nombre}` : 'Turno enemigo…'), ...notaMirada()];
  }
  const actor = Mazmorra.unidad(partida, partida.turno);
  const titulo = crear('h3', '', ataqueElegido === null
    ? `Turno de ${actor.nombre}`
    : `Elige el objetivo de ${actor.ataques[ataqueElegido].nombre}`);
  const lista = crear('div', 'botones');
  actor.ataques.forEach((a, i) => {
    const motivo = Mazmorra.bloqueo(partida, a);
    const boton = crear('button', a.super ? 'ataque super' : 'ataque');
    if (ataqueElegido === i) boton.classList.add('elegido');
    boton.disabled = Boolean(motivo);
    boton.append(crear('strong', '', a.nombre), crear('em', '', motivo || a.dato),
      crear('span', 'alcance', textoAlcance(a)), crear('small', '', a.texto));
    boton.onclick = () => {
      if (Mazmorra.sinObjetivo(a)) { ataqueElegido = i; atacar(); return; }
      ataqueElegido = ataqueElegido === i ? null : i;
      pintar();
    };
    lista.append(boton);
  });

  const puesto = Mazmorra.puesto(partida, actor);
  const enPie = partida.heroes.filter((h) => h.vida > 0).length;
  const accion = (texto, posible, hacer) => {
    const b = crear('button', 'accion', texto);
    b.disabled = !posible;
    b.onclick = () => { ataqueElegido = null; resolver(hacer); };
    return b;
  };
  const cabecera = crear('div', 'cabecera');
  cabecera.append(titulo,
    accion('◀ Retroceder', puesto < enPie && !actor.atrapado && !actor.anclado, () => jugarEnServidor({ tipo: 'mover', heroe: actor.id, paso: 1 })),
    accion('Avanzar ▶', puesto > 1 && !actor.atrapado && !actor.anclado, () => jugarEnServidor({ tipo: 'mover', heroe: actor.id, paso: -1 })),
    accion('Esperar', true, () => jugarEnServidor({ tipo: 'pasar' })));
  return [cabecera, ...notaMirada(), barraCordura(actor), barraSuper(actor), lista];
}

function boton(texto, alPulsar) {
  const b = crear('button', 'principal', texto);
  b.onclick = alPulsar;
  return b;
}

function escenaPuertas() {
  return partida.puertas.map((p, i) => {
    const el = crear('button', 'puerta');
    el.append(dibujo(`${ARTE}/${p.arte}.png`, partida.mazmorra.iconoPuerta, p.nombre), crear('strong', '', p.nombre), crear('small', '', p.susurro));
    el.onclick = () => {
      if (preparando) return;
      preparando = true;
      Sonido.tocar('puerta');
      Efectos.cruzar(el, () => { preparando = null; simple({ tipo: 'entrar', indice: i }); });
    };
    return el;
  });
}

let escenaVista = '';

// Sonido y entrada en escena cuando cambia el momento de la partida.
function ambientar(e, jefe) {
  Sonido.ambientar(['victoria', 'derrota'].includes(e.fase) ? null : jefe ? 'jefe' : e.fase === 'combate' ? 'combate' : 'calma');
  const clave = `${e.fase}-${e.evento}`;
  if (clave === escenaVista && e.fase !== 'puertas') return;
  const nueva = clave !== escenaVista;
  escenaVista = clave;
  if (!nueva) return;
  const escena = $('escena-mazmorra');
  if (e.fase === 'puertas') Efectos.aparecer([...escena.children]);
  if (e.fase === 'hallazgo') {
    Efectos.aparecer([...escena.children]);
    Sonido.tocar(e.hallazgo.tipo === 'triunfo' ? 'bendicion' : e.hallazgo.tipo);
  }
  if (e.fase === 'combate') {
    Efectos.aparecer([...escena.querySelectorAll('.luchador')]);
    if (jefe) { Efectos.titulo(e.mazmorra.jefeNombre); Sonido.tocar(e.mazmorra.sonidoJefe, 0.35); }
  }
  if (e.fase === 'victoria') { Efectos.titulo('¡Victoria!'); Sonido.tocar('victoria'); }
  if (e.fase === 'derrota') { Efectos.titulo('Cenizas'); Sonido.tocar('derrota'); }
  if (e.fase === 'victoria' || e.fase === 'derrota') {
    // Se deja ver el final antes de mostrar el puntaje.
    setTimeout(() => {
      if (partida !== e) return;
      Tabla.terminar(e, jugador, () => iniciarMazmorra(elegidos, e.mazmorra.id), () => { Sonido.ambientar(null); mostrar('pantalla-heroes'); }, idRanking);
      desenlaceBotin(e);
    }, 2400);
  }
}

// Color de cada línea del detalle: daño, debilidad o ayuda.
function tipoDeLinea(t) {
  if (/de daño por |queda (aturdido|cegado|marcado|envenenado|paralizado|atrapado|anclado|deslumbrado|entumecido|petrificado)|petrifica |sufre |pierde|sin aire/.test(t)) return 'debil';
  if (/recibe \d|hiere a|cae|red de .*de daño|crítico/.test(t)) return 'dano';
  if (/recupera|absorbe|gana|protege|durante|limpia/.test(t)) return 'ayuda';
  return '';
}

function pintar() {
  const e = partida;
  pintarMochila(e);
  if (['victoria', 'derrota'].includes(e.fase)) botonAbandonar.remove();
  else if (!botonAbandonar.isConnected) $('barra-mazmorra').append(botonAbandonar);
  const jefe = e.enemigos.some((x) => x.jefe) && ['combate', 'victoria', 'derrota'].includes(e.fase);

  $('progreso').replaceChildren(...Array.from({ length: Mazmorra.EVENTOS + 1 }, (_, i) => {
    const punto = crear('span', 'punto', i === Mazmorra.EVENTOS ? e.mazmorra.iconoJefe : String(i + 1));
    if (i < e.evento) punto.classList.add('hecho');
    if (i === e.evento) punto.classList.add('actual');
    return punto;
  }));

  const escena = $('escena-mazmorra');
  const panel = $('panel-mazmorra');
  let fondo = 'fondo-puertas';
  escena.className = e.fase;

  if (e.fase === 'puertas') {
    escena.replaceChildren(...escenaPuertas());
    panel.replaceChildren(crear('h3', '', `${e.mazmorra.dividen} ${e.puertas.length}. ¿Por dónde van?`), resumenGrupo());
  } else if (e.fase === 'hallazgo') {
    const h = e.hallazgo;
    const iconos = { tesoro: '💰', bendicion: '✨', maldicion: '☠', fuente: '⛲', triunfo: '⚔' };
    fondo = h.tipo === 'triunfo' ? fondoDeCombate(e.evento) : 'fondo-sala';
    const carta = crear('div', `hallazgo ${h.tipo}`);
    if (h.tipo !== 'triunfo') carta.append(dibujo(`${ARTE}/${h.tipo}.png`, iconos[h.tipo], h.titulo));
    carta.append(crear('h2', '', h.titulo), crear('p', '', h.texto));
    escena.replaceChildren(carta);
    panel.replaceChildren(boton('Seguir adelante', () => simple({ tipo: 'continuar' })), resumenGrupo());
  } else {
    fondo = jefe ? e.mazmorra.fondoJefe : fondoDeCombate(e.evento);
    // Cada bando muestra sus 4 puestos; los libres llevan un orbe.
    const bando = (lista, enemigo) => {
      const enPie = lista.filter((u) => u.vida > 0);
      const caidos = lista.filter((u) => u.vida <= 0);
      const grande = enPie.some((u) => u.jefe); // el jefe llena todos los puestos
      const puestos = enPie.map((u) => luchador(u, enemigo));
      for (let n = enPie.length + 1; !grande && n <= 4; n++) {
        puestos.push(puestoVacio(n, enemigo ? null : caidos[n - enPie.length - 1]));
      }
      const el = crear('div', 'bando');
      el.append(...(enemigo ? puestos : puestos.reverse()));
      return el;
    };
    const cara = Efectos.caraGorgona();
    escena.replaceChildren(...(cara ? [cara] : []), bando(e.heroes, false), bando(e.enemigos, true));
    if (e.fase === 'combate') panel.replaceChildren(...panelCombate());
    else {
      panel.replaceChildren(
        crear('h2', '', e.fase === 'victoria' ? `¡${jugador}, has vencido ${e.mazmorra.jefeNombre.replace(/^El /, 'al ').replace(/^La /, 'a la ')}!` : `${jugador}, tu grupo ha caído`),
        crear('p', '', `Puntaje: ${Mazmorra.puntaje(e).total}`),
        boton('Intentar de nuevo', () => iniciarMazmorra(elegidos, e.mazmorra.id)),
        boton('Cambiar héroes', () => { Sonido.ambientar(null); mostrar('pantalla-heroes'); }),
      );
    }
  }
  escena.style.backgroundImage = `url("${ARTE}/${fondo}.jpg"), radial-gradient(ellipse at center, #4a4038, #17130f)`;

  $('linea').hidden = e.fase !== 'combate';
  if (e.fase === 'combate') lineaDeTiempo();

  const registro = $('registro-mazmorra');
  registro.replaceChildren(...e.registro.slice(-60).map((t) => crear('p', tipoDeLinea(t), t)));
  registro.scrollTop = registro.scrollHeight;
  ambientar(e, jefe);
  seguirRivales();
}

// Formación fuera de combate: se puede reordenar gratis. El puesto 1 va a la derecha.
function resumenGrupo() {
  const fila = crear('div', 'resumen');
  const enPie = partida.heroes.filter((h) => h.vida > 0);
  const caidos = partida.heroes.filter((h) => h.vida <= 0);
  [...caidos, ...enPie.slice().reverse()].forEach((h) => {
    const v = (k) => Mazmorra.valor(h, k);
    const carta = crear('div', h.vida > 0 ? 'mini' : 'mini caido');
    const puesto = h.vida > 0 ? Mazmorra.puesto(partida, h) : 0;
    carta.append(crear('strong', '', puesto ? `${puesto}. ${h.nombre}` : h.nombre), barraVida(h),
      crear('small', '', h.vida > 0 ? `${h.vida}/${h.max}` : 'caído'),
      crear('small', h.cordura >= 70 ? 'amenaza' : '', `${conAire() ? '🫧 oxígeno' : '🌀 cordura'} ${h.cordura}`),
      crear('small', h.super >= Mazmorra.SUPER.max ? 'listo' : '', `⚡ supremo ${h.super}`),
      crear('small', '', `daño ${v('daño') >= 0 ? '+' : ''}${v('daño')} · def ${v('defensa')} · vel ${v('velocidad')}`));
    if (puesto) {
      const flechas = crear('div', 'flechas');
      [['◀', 1, puesto < enPie.length], ['▶', -1, puesto > 1]].forEach(([signo, paso, posible]) => {
        const b = crear('button', 'accion', signo);
        b.disabled = !posible;
        b.title = paso > 0 ? 'Mover atrás' : 'Mover al frente';
        b.onclick = () => simple({ tipo: 'mover', heroe: h.id, paso });
        flechas.append(b);
      });
      carta.append(flechas);
    }
    fila.append(carta);
  });
  return fila;
}
