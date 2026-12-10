// Salón de trofeos: la galería de la cuenta y el aviso al conseguir una pieza. El servidor decide qué se tiene.
const PIEZAS = new Map([...COLECCION.TROFEOS, ...COLECCION.RELIQUIAS, ...COLECCION.HAZANAS].map((p) => [p.id, p]));
const imagenDePieza = (id) => `img/coleccion/${id}.webp`;
const miles = (n) => n.toLocaleString('es-CL');
const cerrada = (mazmorra) => mazmorra === 'atlantida' && $('entrar-atlantida').disabled;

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
  } else if (cerrada(pieza.mazmorra)) detalle = 'Atlántida: próximamente';
  else if (pieza.activa === false) detalle = secreta ? 'Secreta · próximamente' : `${pieza.como} (próximamente)`;
  else if (esReliquia) detalle = 'Aparece al superar eventos';
  pie.append(crear('small', '', detalle));

  el.append(img, pie);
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

const botonColeccion = crear('button', '', '🏺 Salón de trofeos');
botonColeccion.type = 'button';
botonColeccion.onclick = abrirColeccion;

$('cerrar-coleccion').onclick = () => $('coleccion').close();
