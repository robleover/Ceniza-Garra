// Moverse por el juego. Una vez dentro, recargar la página no devuelve a la portada:
// a la portada solo se vuelve desde el menú de opciones (⚙). Este script va al final.
const CLAVE_DENTRO = 'ceniza-garra:dentro';   // pantalla y grupo en los que se estaba
const CLAVE_IR_AL_INICIO = 'ceniza-garra:al-inicio';
const PANTALLAS_DENTRO = ['pantalla-heroes', 'pantalla-listo', 'pantalla-duelo', 'pantalla-mazmorra'];
let saliendo = false; // se pidió volver a la portada: no recordar la pantalla actual

const pantallaDentro = () => PANTALLAS_DENTRO.find((id) => !$(id).hidden);

window.addEventListener('pagehide', () => {
  const pantalla = pantallaDentro();
  try {
    if (saliendo || !pantalla) localStorage.removeItem(CLAVE_DENTRO);
    else localStorage.setItem(CLAVE_DENTRO, JSON.stringify({ pantalla, heroes: elegidos.map((h) => h.id) }));
  } catch { /* sin almacenamiento */ }
});

// Recargar es la forma segura de volver: detiene turnos, relojes y música.
function irAlInicio() {
  saliendo = true;
  try { sessionStorage.setItem(CLAVE_IR_AL_INICIO, '1'); } catch { /* sin almacenamiento */ }
  location.reload();
}

const dueloEnMarcha = () => Boolean(sala && vistaDuelo && ['eligiendo', 'jugando'].includes(vistaDuelo.fase));

// ---- Cerrar sesión -----------------------------------------------------------------------------------------
// El duelo se guarda aparte por cuenta, en este navegador, y se recupera al volver a ingresar.
const claveDueloDe = (usuario) => `${CLAVE_SALA}:${usuario.id}`;

async function cerrarSesionYSalir(boton) {
  const usuario = Cuenta.usuario();
  if (!usuario) return;
  if (dueloEnMarcha() && !window.confirm('Tienes un duelo en curso y el reloj sigue corriendo. ¿Cerrar sesión igual?')) return;
  const texto = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Guardando…';
  try { await guardarEnCuenta(); } catch {
    if (!window.confirm('No se pudo guardar la partida en tu cuenta. Si sales ahora, podrías perderla. ¿Salir igual?')) {
      boton.disabled = false;
      boton.textContent = texto;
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
  irAlInicio();
}

// ---- Menú de opciones --------------------------------------------------------------------------------------
function botonDeMenu(texto, alPulsar) {
  const b = crear('button', 'menu', texto);
  b.type = 'button';
  b.onclick = () => alPulsar(b);
  return b;
}
const menuInicio = botonDeMenu('🏠 Volver al inicio', () => {
  if (dueloEnMarcha() && !window.confirm('Tienes un duelo en curso y el reloj sigue corriendo. ¿Volver al inicio igual?')) return;
  irAlInicio();
});
const menuPerfil = botonDeMenu('👤 Mi perfil', () => { $('opciones').open = false; abrirPerfil(); });
const menuSalir = botonDeMenu('⏻ Cerrar sesión', cerrarSesionYSalir);
const menuColeccion = botonDeMenu('🏺 Salón de trofeos', () => { $('opciones').open = false; abrirColeccion(); });
document.querySelector('#opciones > div').append(menuPerfil, menuColeccion, menuInicio, menuSalir);
document.querySelector('#opciones > summary').textContent = '⚙';
document.querySelector('#opciones > summary').title = 'Opciones';
$('opciones').addEventListener('toggle', () => {
  const dentro = Boolean(pantallaDentro());
  menuInicio.hidden = !dentro;
  menuPerfil.hidden = menuColeccion.hidden = menuSalir.hidden = !dentro || !Cuenta.usuario();
});

// "Mi perfil" a la vista al elegir héroes (a un invitado se le ofrece ingresar).
$('botones-guia').append(botonPerfil, botonColeccion);

// "Comenzar" continúa la partida pendiente, si la hay.
const entrarConNombre = $('form-nombre').onsubmit;
$('form-nombre').onsubmit = (evento) => {
  entrarConNombre(evento);
  retomarPartida();
};

// ---- Al cargar ---------------------------------------------------------------------------------------------
(async () => {
  let dentro = null;
  let alInicio = false;
  try {
    dentro = JSON.parse(localStorage.getItem(CLAVE_DENTRO));
    alInicio = Boolean(sessionStorage.getItem(CLAVE_IR_AL_INICIO));
    sessionStorage.removeItem(CLAVE_IR_AL_INICIO);
  } catch { /* sin almacenamiento */ }

  // Primero, sin esperar al servidor: volver a donde se estaba.
  if (dentro && !alInicio && $('nombre').value.trim()) {
    entrarConNombre({ preventDefault() {} });
    elegidos.splice(0, elegidos.length, ...(dentro.heroes || []).map((id) => HEROES.find((h) => h.id === id)).filter(Boolean));
    actualizar();
    if (dentro.pantalla === 'pantalla-listo' && elegidos.length) $('confirmar').click();
  }

  await Cuenta.listo;
  const usuario = Cuenta.usuario();
  try {
    const duelo = usuario && localStorage.getItem(claveDueloDe(usuario));
    if (duelo && !localStorage.getItem(CLAVE_SALA)) localStorage.setItem(CLAVE_SALA, duelo);
    if (usuario) localStorage.removeItem(claveDueloDe(usuario));
  } catch { /* sin almacenamiento */ }
  const pidioDuelo = sessionStorage.getItem(CLAVE_IR_A_DUELO);
  sessionStorage.removeItem(CLAVE_IR_A_DUELO);
  if (alInicio || !(dentro || pidioDuelo || Cuenta.recienIngresado)) return; // se queda en la portada

  // Primero el duelo: tiene reloj.
  const enDuelo = usuario && (pidioDuelo || (leerSalaGuardada() && (!dentro || dentro.pantalla !== 'pantalla-heroes')) || (dentro && dentro.pantalla === 'pantalla-duelo'));
  if (enDuelo && $('nombre').value.trim()) abrirDuelo();
  else if (await retomarPartida()) return;
  else if (Cuenta.recienIngresado && usuario && !$('pantalla-nombre').hidden) $('form-nombre').requestSubmit();
})();
