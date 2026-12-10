// Cuenta de usuario con Google, a través de Supabase Auth (flujo PKCE, sin bibliotecas).
// El juego nunca ve la contraseña: Google confirma quién eres y Supabase entrega la sesión.
const Cuenta = (() => {
  const AUTH = 'https://dfhiwafroqgelcbzhwjf.supabase.co/auth/v1';
  const CLAVE_PUBLICA = 'sb_publishable_bChDVKgb1FIM9NK4BbC2wA_GuJxkD0i';
  const CLAVE_SESION = 'ceniza-garra:sesion';
  const CLAVE_PKCE = 'ceniza-garra:pkce';
  const MARGEN_MS = 60000; // la sesión se renueva un minuto antes de vencer

  let sesion = null;
  try { sesion = JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch { /* sin almacenamiento */ }

  function guardar(nueva) {
    sesion = nueva;
    try {
      if (nueva) localStorage.setItem(CLAVE_SESION, JSON.stringify(nueva));
      else localStorage.removeItem(CLAVE_SESION);
    } catch { /* sin almacenamiento: dura hasta cerrar la página */ }
  }

  function adoptar(datos) {
    const u = datos.user || {};
    const meta = u.user_metadata || {};
    guardar({
      acceso: datos.access_token,
      renovacion: datos.refresh_token,
      vence: Date.now() + datos.expires_in * 1000,
      usuario: { id: u.id, correo: u.email, nombre: meta.full_name || meta.name || u.email },
    });
  }

  async function pedir(ruta, cuerpo, acceso) {
    const cabeceras = { apikey: CLAVE_PUBLICA, 'Content-Type': 'application/json' };
    if (acceso) cabeceras.Authorization = `Bearer ${acceso}`;
    const r = await fetch(`${AUTH}/${ruta}`, { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo || {}) });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(datos.error_description || datos.msg || `Error ${r.status}`), { estado: r.status });
    return datos;
  }

  const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  // Lleva a la pantalla de Google. Al volver, la página llega con ?code=… y lo canjea volverDeGoogle().
  async function entrar() {
    const verificador = base64url(crypto.getRandomValues(new Uint8Array(48)));
    const huella = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))));
    sessionStorage.setItem(CLAVE_PKCE, verificador);
    const consulta = new URLSearchParams({ provider: 'google', redirect_to: location.origin + location.pathname, code_challenge: huella, code_challenge_method: 's256' });
    location.assign(`${AUTH}/authorize?${consulta}`);
  }

  // Devuelve null si no veníamos de Google o todo salió bien; si no, el mensaje del problema.
  async function volverDeGoogle() {
    const consulta = new URLSearchParams(location.search);
    const codigo = consulta.get('code');
    const fallo = consulta.get('error_description') || consulta.get('error');
    if (!codigo && !fallo) return null;
    history.replaceState(null, '', location.pathname); // que el código no quede en la barra ni en el historial
    const verificador = sessionStorage.getItem(CLAVE_PKCE);
    sessionStorage.removeItem(CLAVE_PKCE);
    if (fallo) return 'No se completó el ingreso con Google.';
    if (!verificador) return null; // un enlace ajeno con ?code= no abre sesión
    try {
      adoptar(await pedir('token?grant_type=pkce', { auth_code: codigo, code_verifier: verificador }));
      return null;
    } catch { return 'No se pudo ingresar. Inténtalo de nuevo.'; }
  }

  // Token vigente para hablar con el servidor, o null si no hay sesión.
  async function token() {
    if (!sesion) return null;
    if (Date.now() < sesion.vence - MARGEN_MS) return sesion.acceso;
    try {
      adoptar(await pedir('token?grant_type=refresh_token', { refresh_token: sesion.renovacion }));
      return sesion.acceso;
    } catch (err) {
      if (err.estado >= 400 && err.estado < 500) guardar(null); // la sesión ya no vale; sin conexión se conserva
      return null;
    }
  }

  async function salir() {
    const acceso = sesion && sesion.acceso;
    guardar(null);
    if (acceso) await pedir('logout?scope=local', {}, acceso).catch(() => {});
  }

  return { entrar, salir, token, volverDeGoogle, usuario: () => (sesion ? sesion.usuario : null) };
})();

// ---- Botón de la portada -------------------------------------------------------------------------------
// Con sesión no se pregunta el nombre: se usa el guardado (o el primero de Google) y queda "Comenzar".
let cambiandoNombre = false;

function pintarCuenta(aviso) {
  const u = Cuenta.usuario();
  // Solo se propone el primer nombre: el que quede en el campo es el que ven los demás.
  if (u && !$('nombre').value.trim()) $('nombre').value = String(u.nombre).split(/[\s@]/)[0].slice(0, 20);
  const oculto = Boolean(u) && !cambiandoNombre && Boolean($('nombre').value.trim());
  $('nombre').hidden = oculto;
  $('etiqueta-nombre').hidden = oculto;
  $('bienvenida').textContent = oculto ? `Bienvenido, ${$('nombre').value.trim()}. Tus héroes te esperan.` : 'Antes de reunir a tus héroes, dinos quién los guiará.';

  $('comenzar').textContent = u ? 'Comenzar' : 'Comenzar como invitado';
  $('ver-duelo').textContent = u ? '⚔ Duelo PvP' : '🔒 Duelo PvP (requiere cuenta)';
  $('aviso-invitado').hidden = Boolean(u);

  const enlace = (texto, alPulsar) => {
    const b = crear('button', 'enlace', texto);
    b.type = 'button';
    b.onclick = alPulsar;
    return b;
  };
  const piezas = [];
  if (u) {
    const quien = crear('span', 'quien', `Ingresaste como ${u.nombre}`);
    quien.title = u.correo || '';
    piezas.push(quien);
    piezas.push(enlace('👤 Mi perfil', () => abrirPerfil()));
    if (oculto) piezas.push(enlace('Cambiar nombre', () => { cambiandoNombre = true; pintarCuenta(); $('nombre').focus(); }));
    piezas.push(enlace('Cerrar sesión', (ev) => cerrarSesionYSalir(ev.currentTarget)));
  } else {
    const entrar = crear('button', 'google');
    entrar.type = 'button';
    const logo = new Image();
    logo.src = 'img/google.svg';
    logo.alt = '';
    entrar.append(logo, crear('span', '', 'Ingresar con Google'));
    entrar.onclick = () => Cuenta.entrar().catch(() => pintarCuenta('No se pudo abrir Google.'));
    piezas.push(entrar);
  }
  if (aviso) piezas.push(crear('small', 'aviso', aviso));
  $('cuenta').replaceChildren(...piezas);
}

// "listo" se cumple cuando ya se sabe si hay sesión (al volver de Google hay que canjear el código).
Cuenta.recienIngresado = new URLSearchParams(location.search).has('code');
pintarCuenta();
Cuenta.listo = Cuenta.volverDeGoogle().then(async (aviso) => {
  await Cuenta.token(); // renueva o descarta una sesión vieja
  pintarCuenta(aviso);
});
