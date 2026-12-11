// Salón de trofeos: la galería de la cuenta y el aviso al conseguir una pieza. El servidor decide qué se tiene.
const PIEZAS = new Map([...COLECCION.TROFEOS, ...COLECCION.RELIQUIAS, ...COLECCION.HAZANAS].map((p) => [p.id, p]));
const imagenDePieza = (id) => `img/coleccion/${id}.webp`;
const miles = (n) => n.toLocaleString('es-CL');
const cerrada = (mazmorra) => ['atlantida', 'jardin'].includes(mazmorra) && $(`entrar-${mazmorra}`).disabled;

function tarjetaPieza(pieza, fecha, mia) {
  const rareza = COLECCION.RAREZAS[pieza.rareza];
  const esTrofeo = Boolean(pieza.enemigo);
  const esReliquia = pieza.id.startsWith('rel-');
  const secreta = pieza.como === null;
  const el = crear('figure', `pieza ${fecha ? 'tengo' : 'falta'}`);
  el.style.setProperty('--rareza', rareza.color);

  const img = crear('img');
  img.src = imagenDePieza(pieza.id);
  img.alt = fecha ? pieza.nombre : 'Pieza sin descubrir';
  img.loading = 'lazy';

  // Las reliquias y las secretas no revelan su nombre hasta tenerlas.
  const nombre = fecha || (!esReliquia && !secreta) ? pieza.nombre : '???';
  const pie = crear('figcaption');
  pie.append(crear('strong', '', nombre), crear('em', '', rareza.nombre));

  let detalle;
  if (esTrofeo) {
    const llevo = mia.bajas[pieza.enemigo] || 0;
    detalle = `${pieza.rival}: ${miles(Math.min(llevo, COLECCION.REGLAS.metaTrofeo))} / ${miles(COLECCION.REGLAS.metaTrofeo)}`;
  } else if (!esReliquia) detalle = secreta ? 'Secreta' : pieza.como;
  if (fecha) {
    const dia = `Conseguida el ${new Date(fecha).toLocaleDateString('es-CL')}`;
    detalle = esReliquia ? dia : `${detalle} · ${dia}`;
  } else if (cerrada(pieza.mazmorra)) detalle = `${pieza.mazmorra === 'jardin' ? 'El Jardín' : 'Atlántida'}: próximamente`;
  else if (pieza.activa === false) detalle = secreta ? 'Secreta · próximamente' : `${pieza.como} (próximamente)`;
  else if (esReliquia) detalle = 'Aparece al superar eventos. Debes salir vivo para conservarla';
  pie.append(crear('small', '', detalle));

  el.append(fecha ? Vida.animar(el, pieza, img) : img, pie);
  return el;
}

function pintarColeccion(mia) {
  const grupos = [
    ['Trofeos de cacería', COLECCION.TROFEOS],
    ['Reliquias', COLECCION.RELIQUIAS],
    ['Hazañas', COLECCION.HAZANAS],
  ];
  const total = grupos.reduce((n, [, lista]) => n + lista.filter((p) => mia.piezas[p.id]).length, 0);
  $('coleccion-cuenta').textContent = `${total} de ${PIEZAS.size} piezas`;
  Vida.reiniciar($('coleccion-texto'));
  $('coleccion-texto').replaceChildren(...grupos.map(([titulo, lista]) => {
    const tengo = lista.filter((p) => mia.piezas[p.id]).length;
    const vitrina = crear('div', 'vitrina');
    // Primero lo conseguido.
    vitrina.append(...[...lista].sort((a, b) => Boolean(mia.piezas[b.id]) - Boolean(mia.piezas[a.id]))
      .map((p) => tarjetaPieza(p, mia.piezas[p.id], mia)));
    const seccion = crear('section');
    seccion.append(crear('h3', '', `${titulo} · ${tengo} / ${lista.length}`), vitrina);
    return seccion;
  }));
}

async function abrirColeccion() {
  if (!Cuenta.usuario()) {
    if (window.confirm('Los coleccionables se guardan en tu cuenta. ¿Ingresar con Google?')) Cuenta.entrar().catch(avisarError);
    return;
  }
  $('coleccion-cuenta').textContent = '';
  $('coleccion-texto').replaceChildren(crear('p', 'coleccion-aviso', 'Cargando…'));
  if (!$('coleccion').open) $('coleccion').showModal();
  try {
    pintarColeccion(await servidor({ accion: 'coleccion', sesion: await Cuenta.token() }));
  } catch (err) {
    $('coleccion-texto').replaceChildren(crear('p', 'coleccion-aviso', `No se pudo abrir tu colección: ${err.message}`));
  }
}

// Aviso al conseguir piezas: uno bajo otro, y se quitan solos.
function avisarPiezas(ids) {
  let pila = $('avisos-piezas');
  if (!pila) {
    pila = crear('div');
    pila.id = 'avisos-piezas';
    pila.setAttribute('role', 'status');
    document.body.append(pila);
  }
  ids.filter((id) => PIEZAS.has(id)).forEach((id) => {
    const pieza = PIEZAS.get(id);
    const rareza = COLECCION.RAREZAS[pieza.rareza];
    const aviso = crear('button', 'aviso-pieza');
    aviso.type = 'button';
    aviso.style.setProperty('--rareza', rareza.color);
    const img = crear('img');
    img.src = imagenDePieza(id);
    img.alt = '';
    const texto = crear('span');
    texto.append(crear('small', '', `¡Nueva pieza! · ${rareza.nombre}`), crear('strong', '', pieza.nombre));
    aviso.append(img, texto);
    aviso.onclick = () => { aviso.remove(); abrirColeccion(); };
    pila.append(aviso);
    setTimeout(() => aviso.remove(), 7000);
    Sonido.tocar('tesoro');
  });
}

// ---- Mochila: las reliquias de la partida en curso ----------------------------------------------------------
// Solo pasan a la colección si el grupo sale vivo de la mazmorra, y eso se avisa con claridad.
const ventanaBotin = crear('dialog');
ventanaBotin.id = 'botin';
document.body.append(ventanaBotin);

function mostrarBotin(ids, { titulo, mensaje, tono = 'riesgo', boton: textoBoton = 'Entendido' }) {
  const lista = crear('div', 'botin-piezas');
  lista.append(...ids.filter((id) => PIEZAS.has(id)).map((id) => {
    const pieza = PIEZAS.get(id);
    const rareza = COLECCION.RAREZAS[pieza.rareza];
    const el = crear('figure', 'pieza tengo');
    el.style.setProperty('--rareza', rareza.color);
    const img = crear('img');
    img.src = imagenDePieza(id);
    img.alt = '';
    const pie = crear('figcaption');
    pie.append(crear('strong', '', pieza.nombre), crear('em', '', rareza.nombre));
    el.append(img, pie);
    return el;
  }));
  const cerrar = crear('button', '', textoBoton);
  cerrar.type = 'button';
  cerrar.onclick = () => ventanaBotin.close();
  ventanaBotin.className = tono;
  ventanaBotin.replaceChildren(crear('h2', '', titulo), lista, crear('p', '', mensaje), cerrar);
  if (!ventanaBotin.open) ventanaBotin.showModal();
}

function avisarHallazgo(ids) {
  Sonido.tocar('tesoro');
  mostrarBotin(ids, {
    titulo: '¡Encontraste una reliquia!',
    mensaje: '⚠ Todavía no es tuya. Solo la conservas si sales vivo de la mazmorra venciendo al jefe. Si tu grupo cae o abandonas la partida, se pierde.',
  });
}

// Al terminar la partida: lo que se salvó o lo que se perdió.
function desenlaceBotin(e) {
  if (!e.botin?.length) return;
  const vivo = e.fase === 'victoria';
  mostrarBotin(e.botin, {
    titulo: vivo ? '¡Saliste vivo!' : 'Tu grupo ha caído',
    mensaje: vivo ? 'Estas reliquias ya son tuyas: están en tu Salón de trofeos.' : 'Las reliquias que llevabas se quedan en la mazmorra.',
    tono: vivo ? 'salvado' : 'perdido',
    boton: 'Continuar',
  });
}

// Contador a la vista mientras se lleva algo.
const botonMochila = crear('button');
botonMochila.type = 'button';
botonMochila.id = 'mochila';
function pintarMochila(e) {
  const llevo = ['victoria', 'derrota'].includes(e.fase) ? 0 : e.botin?.length || 0;
  if (!llevo) { botonMochila.remove(); return; }
  botonMochila.textContent = `🎒 En riesgo: ${llevo}`;
  botonMochila.onclick = () => mostrarBotin(e.botin, { titulo: 'En tu mochila', mensaje: 'Las conservas solo si vences al jefe y sales vivo.' });
  if (!botonMochila.isConnected) $('barra-mazmorra').append(botonMochila);
}

const botonColeccion = crear('button', '', '🏺 Salón de trofeos');
botonColeccion.type = 'button';
botonColeccion.onclick = abrirColeccion;

$('cerrar-coleccion').onclick = () => $('coleccion').close();
