// "Mi perfil": récords, historial y duelos de la cuenta. Los calcula el servidor.
const botonPerfil = crear('button', '', '👤 Mi perfil');
botonPerfil.type = 'button';
botonPerfil.onclick = () => {
  if (Cuenta.usuario()) abrirPerfil();
  else if (window.confirm('Tu perfil necesita una cuenta. ¿Ingresar con Google?')) Cuenta.entrar().catch(avisarError);
};

const NOMBRE_MAZMORRA = { minotauro: 'El laberinto del Minotauro', atlantida: 'Atlántida', jardin: 'El Jardín Petrificado' };

function tablaPerfil(titulos, filas) {
  const tabla = crear('table');
  const cabecera = crear('tr');
  cabecera.append(...titulos.map((t) => crear('th', '', t)));
  tabla.append(cabecera, ...filas.map((celdas) => {
    const tr = crear('tr');
    tr.append(...celdas.map((c) => crear('td', '', String(c))));
    return tr;
  }));
  return tabla;
}

function seccionPerfil(titulo, contenido) {
  const s = crear('section');
  s.append(crear('h3', '', titulo), contenido);
  return s;
}

const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-CL');
const nombreDeHeroe = (id) => HEROES.find((h) => h.id === id)?.nombre || id;

function pintarPerfil(p) {
  const records = tablaPerfil(['Mazmorra', 'Jugadas', 'Vencidas', 'Mejor puntaje'],
    p.mazmorras.map((m) => [NOMBRE_MAZMORRA[m.id] || m.id, m.jugadas, m.victorias, m.mejor.toLocaleString('es-CL')]));
  const historial = p.historial.length
    ? tablaPerfil(['Fecha', 'Mazmorra', 'Resultado', 'Puntos', 'Grupo'], p.historial.map((h) => [
      fechaCorta(h.fecha), NOMBRE_MAZMORRA[h.mazmorra] || h.mazmorra, h.gano ? 'Victoria' : `Cayó en el evento ${h.evento + 1}`,
      h.total.toLocaleString('es-CL'), h.heroes.map(nombreDeHeroe).join(', ')]))
    : crear('p', '', 'Todavía no terminas ninguna partida con tu cuenta.');
  const duelos = crear('div');
  duelos.append(crear('p', '', `Ganados: ${p.duelos.ganados} · Perdidos: ${p.duelos.perdidos}`));
  if (p.duelos.ultimos.length) duelos.append(tablaPerfil(['Fecha', 'Rival', 'Resultado'], p.duelos.ultimos.map((d) => [fechaCorta(d.fecha), d.rival || '—', d.gano ? 'Victoria' : 'Derrota'])));
  $('perfil-texto').replaceChildren(seccionPerfil('Récords', records), seccionPerfil('Últimas partidas', historial), seccionPerfil('Duelos PvP', duelos));
}

async function abrirPerfil() {
  $('perfil-texto').replaceChildren(crear('p', '', 'Cargando…'));
  $('perfil').showModal();
  try {
    pintarPerfil(await servidor({ accion: 'perfil', sesion: await Cuenta.token() }));
  } catch (err) {
    $('perfil-texto').replaceChildren(crear('p', '', `No se pudo cargar tu perfil: ${err.message}`));
  }
}

$('cerrar-perfil').onclick = () => $('perfil').close();
$('perfil').onclick = (e) => { if (e.target === $('perfil')) $('perfil').close(); };
