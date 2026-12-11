// Pantalla de nombre y selector de héroes.
const MAXIMO = 4;
const elegidos = [];
let jugador = '';
let enVista = HEROES[0];
const ATLANTIDA_ABIERTA = true; // Atlántida jugable (puesta en test)
const JARDIN_ABIERTO = true; // El Jardín Petrificado: se abre a la cuenta que ya ganó Atlántida

const $ = (id) => document.getElementById(id);
const tactil = matchMedia('(hover: none)');

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Imagen de un héroe; el hombre lobo cambia de dibujo mientras está transformado.
const rutaHeroe = (id, forma) => `img/heroes/${id}${forma === 'lobo' ? '-lobo' : ''}.png`;

function retrato(h) {
  const img = new Image();
  img.src = `img/heroes/${h.id}.png`;
  img.alt = `${h.nombre}, ${h.clase}`;
  return img;
}

function mostrar(pantalla) {
  // Portada: el dragón. Elegir héroes: la taberna. Elegir mazmorra: su tema. Duelo: la música del lobby. La mazmorra pone la suya.
  const fondo = { 'pantalla-nombre': 'portada', 'pantalla-heroes': 'taberna', 'pantalla-listo': 'mapa', 'pantalla-duelo': 'lobby' }[pantalla];
  if (fondo) { Sonido.lugar(fondo); Sonido.ambientar('lobby'); }
  if (pantalla === 'pantalla-listo') revisarPuertas();
  ['pantalla-nombre', 'pantalla-heroes', 'pantalla-listo', 'pantalla-duelo', 'pantalla-mazmorra'].forEach((id) => { $(id).hidden = id !== pantalla; });
}

// Si falta la imagen de una entrada, se muestra su emoji (sin manejadores inline, por la política de seguridad).
document.addEventListener('error', (ev) => {
  if (ev.target.dataset && ev.target.dataset.respaldo) ev.target.replaceWith(ev.target.dataset.respaldo);
}, true);

// Desde el primer clic (el navegador no deja sonar antes) suena la portada.
Sonido.lugar('portada');
Sonido.ambientar('lobby');

// Desde dónde se usa un ataque y a quién llega. El puesto 1 es el del frente.
function alcanceEnPalabras(a) {
  const puestos = (l) => (l.length === 4 ? 'cualquier puesto' : `puesto${l.length > 1 ? 's' : ''} ${l.join(', ').replace(/, (\d)$/, ' y $1')}`);
  const aQuien = { aliado: 'un aliado', yo: 'uno mismo', grupo: 'todo el grupo' }[a.fx.t]
    || `enemigos en ${puestos(a.alcanza)}`;
  return `Se usa ${a.alFondo ? 'solo desde el último puesto' : `desde ${puestos(a.desde)}`} · Alcanza: ${aQuien}`;
}

function describir(h) {
  enVista = h;
  const ficha = $('ficha');
  ficha.style.setProperty('--color', h.color);

  const stats = crear('dl', 'stats');
  Object.entries(h.stats).forEach(([nombre, valor]) => {
    const barra = crear('div', 'barra');
    const relleno = crear('div');
    relleno.style.width = `${nombre === 'vida' ? (valor / 40) * 100 : valor * 10}%`;
    barra.append(relleno);
    stats.append(crear('dt', '', nombre), barra, crear('dd', '', valor));
  });

  const ataques = crear('ul', 'ataques');
  h.ataques.forEach((a) => {
    const li = crear('li', a.super ? 'super' : '');
    li.append(crear('strong', '', a.super ? `⚡ ${a.nombre}` : a.nombre), crear('em', '', a.dato), crear('span', '', a.texto),
      crear('small', '', alcanceEnPalabras(a)), crear('small', 'puntos', textoAlcance(a)));
    ataques.append(li);
  });

  // En pantallas táctiles no hay "pasar por encima": se suma desde la ficha.
  const sumar = crear('button', 'sumar');
  sumar.onclick = () => { alternar(h); describir(h); };
  sumar.disabled = !elegidos.includes(h) && elegidos.length >= MAXIMO;
  sumar.textContent = elegidos.includes(h) ? '✖ Quitar del grupo' : sumar.disabled ? 'Grupo completo' : '✚ Sumar al grupo';

  ficha.replaceChildren(
    crear('h3', '', h.nombre),
    crear('p', 'clase', `${h.clase} · ${h.rol}`),
    sumar,
    crear('p', 'epica', h.epica),
    stats,
    crear('h4', '', 'Ataques'),
    ataques,
  );
  ficha.scrollTop = 0;
}

function alternar(h) {
  const i = elegidos.indexOf(h);
  if (i >= 0) elegidos.splice(i, 1);
  else if (elegidos.length < MAXIMO) elegidos.push(h);
  actualizar();
}

// No se vuelven a crear las cartas, para no perder el foco ni el efecto al pasar el mouse.
function actualizar() {
  const lleno = elegidos.length >= MAXIMO;
  document.querySelectorAll('.carta').forEach((carta) => {
    const h = HEROES.find((x) => x.id === carta.dataset.id);
    const esta = elegidos.includes(h);
    carta.classList.toggle('elegida', esta);
    carta.classList.toggle('bloqueada', lleno && !esta);
    carta.setAttribute('aria-pressed', esta);
  });

  const huecos = [];
  for (let i = 0; i < MAXIMO; i++) {
    const h = elegidos[i];
    const hueco = crear('button', 'hueco', h ? undefined : String(i + 1));
    hueco.disabled = !h;
    if (h) {
      hueco.title = `Quitar a ${h.nombre}`;
      hueco.append(retrato(h), crear('span', '', h.nombre));
      hueco.onclick = () => { alternar(h); describir(enVista); };
    }
    huecos.push(hueco);
  }
  $('grupo').replaceChildren(...huecos);
  $('confirmar').disabled = elegidos.length === 0;
  $('confirmar').textContent = `Formar grupo (${elegidos.length}/${MAXIMO})`;
}

function crearCartas() {
  $('lista').replaceChildren(...HEROES.map((h) => {
    const carta = crear('button', 'carta');
    carta.dataset.id = h.id;
    carta.style.setProperty('--color', h.color);
    carta.append(AuraHeroe.vestir(retrato(h), h.id), crear('strong', '', h.nombre), crear('small', '', h.clase));
    carta.onmouseenter = () => describir(h);
    carta.onfocus = () => describir(h);
    carta.onclick = () => {
      if (!tactil.matches) alternar(h);
      describir(h);
    };
    return carta;
  }));
}

// El nombre se recuerda en este navegador (localStorage); si está bloqueado, simplemente no se guarda.
const CLAVE_NOMBRE = 'ceniza-garra:nombre';
try { $('nombre').value = localStorage.getItem(CLAVE_NOMBRE) || ''; } catch { /* sin almacenamiento */ }

$('form-nombre').onsubmit = (evento) => {
  evento.preventDefault();
  jugador = $('nombre').value.trim();
  if (!jugador) return;
  try { localStorage.setItem(CLAVE_NOMBRE, jugador); } catch { /* sin almacenamiento */ }
  $('saludo').textContent = `${jugador}, elige a tus héroes`;
  mostrar('pantalla-heroes');
  describir(enVista);
};

$('confirmar').onclick = () => {
  $('listo-titulo').textContent = `${jugador}, elige una mazmorra`;
  $('listo-grupo').replaceChildren(...elegidos.map((h) => {
    const figura = crear('figure');
    figura.append(retrato(h), crear('figcaption', '', h.nombre));
    return figura;
  }));
  mostrar('pantalla-listo');
};

$('volver').onclick = () => mostrar('pantalla-heroes');
function elegirMazmorra(id) {
  Sonido.entrada();
  iniciarMazmorra(elegidos, id);
}
$('entrar-minotauro').onclick = () => elegirMazmorra('minotauro');
$('entrar-atlantida').onclick = () => elegirMazmorra('atlantida');
$('entrar-jardin').onclick = () => elegirMazmorra('jardin');

// Atlántida se abre con una victoria en el laberinto y el Jardín con una en Atlántida, siempre con la cuenta.
// El servidor lo vuelve a comprobar al entrar.
const PUERTAS = {
  atlantida: { abierta: ATLANTIDA_ABIERTA, sinCuenta: 'Ingresa con tu cuenta y supera el laberinto del Minotauro para abrirla.', sinVictoria: 'Supera el laberinto del Minotauro una vez para abrirla.' },
  jardin: { abierta: JARDIN_ABIERTO, sinCuenta: 'Ingresa con tu cuenta y supera Atlántida para abrirlo.', sinVictoria: 'Supera Atlántida una vez para abrirlo.' },
};
Object.entries(PUERTAS).forEach(([id, p]) => {
  p.puerta = $(`entrar-${id}`);
  p.descripcion = p.puerta.querySelector('small').textContent;
  p.abiertaPara = null; // una vez abierta no hace falta volver a preguntar
});

// Sin motivo queda abierta; con motivo, cerrada y explicando por qué.
function pintarPuerta(id, motivo) {
  const { puerta, descripcion } = PUERTAS[id];
  puerta.disabled = Boolean(motivo);
  puerta.classList.toggle('proximamente', Boolean(motivo));
  puerta.setAttribute('aria-disabled', String(Boolean(motivo)));
  const sello = puerta.querySelector('.sello');
  sello.textContent = '🔒 Cerrada';
  sello.hidden = !motivo;
  puerta.querySelector('small').textContent = motivo || descripcion;
}

async function revisarPuertas() {
  const usuario = Cuenta.usuario();
  const pendientes = Object.entries(PUERTAS).filter(([, p]) => p.abierta);
  if (!usuario) { pendientes.forEach(([id, p]) => pintarPuerta(id, p.sinCuenta)); return; }
  if (pendientes.every(([, p]) => p.abiertaPara === usuario.id)) { pendientes.forEach(([id]) => pintarPuerta(id)); return; }
  pendientes.forEach(([id, p]) => pintarPuerta(id, p.abiertaPara === usuario.id ? null : p.sinVictoria));
  try {
    const accesos = await servidor({ accion: 'accesos', sesion: (await Cuenta.token()) || undefined });
    pendientes.forEach(([id, p]) => {
      if (!accesos[id]) return;
      p.abiertaPara = usuario.id;
      pintarPuerta(id);
    });
  } catch { pendientes.forEach(([id, p]) => { if (p.abiertaPara !== usuario.id) pintarPuerta(id, 'No se pudo comprobar tu progreso. Vuelve a esta pantalla para reintentar.'); }); }
}

$('ver-tabla').onclick = () => Tabla.ver();

// Guía "Cómo jugar".
$('como-jugar').onclick = () => { $('ayuda').showModal(); document.querySelector('.ayuda-texto').scrollTop = 0; };
$('cerrar-ayuda').onclick = () => $('ayuda').close();
// La tabla de héroes de la ayuda sale de sus datos, así no se queda atrás.
[['Héroe', 'Clase', 'Se le da', 'Vida', 'Defensa', 'Velocidad'],
  ...HEROES.map((h) => [h.nombre, h.clase, h.rol, h.stats.vida, h.stats.defensa, h.stats.velocidad])].forEach((celdas, i) => {
  const fila = crear('tr');
  fila.append(...celdas.map((c) => crear(i ? 'td' : 'th', '', c)));
  $('tabla-heroes').append(fila);
});
$('ayuda').onclick = (e) => {
  if (e.target === $('ayuda')) $('ayuda').close(); // clic fuera del cuadro
  const ir = e.target.dataset.ir;
  if (ir) $(ir).scrollIntoView({ block: 'start' });
};
crearCartas();
actualizar();
