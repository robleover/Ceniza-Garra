// Botón de opciones (volumen y movimiento) y sonidos de la interfaz.
(() => {
  const CLAVE = 'ceniza-garra-opciones';
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { /* sin almacenamiento */ }
  Sonido.ajustar(guardado.volumen || {});
  Object.assign(Efectos.ajustes, guardado.efectos || {});

  const guardar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ volumen: Sonido.volumen, efectos: Efectos.ajustes })); } catch { /* nada */ }
  };

  const caja = document.createElement('details');
  caja.id = 'opciones';
  const resumen = document.createElement('summary');
  resumen.textContent = '🔊';
  resumen.title = 'Sonido y movimiento';
  caja.append(resumen);
  const panel = document.createElement('div');
  caja.append(panel);

  function control(texto, tipo, valor, alCambiar) {
    const etiqueta = document.createElement('label');
    const input = document.createElement('input');
    input.type = tipo;
    if (tipo === 'range') Object.assign(input, { min: 0, max: 1, step: 0.05, value: valor });
    else input.checked = valor;
    input.oninput = () => { alCambiar(tipo === 'range' ? Number(input.value) : input.checked); guardar(); };
    etiqueta.append(texto, input);
    panel.append(etiqueta);
  }
  control('Música', 'range', Sonido.volumen.musica, (v) => Sonido.ajustar({ musica: v }));
  control('Efectos', 'range', Sonido.volumen.sfx, (v) => { Sonido.ajustar({ sfx: v }); Sonido.tocar('clic'); });
  control('Temblor de pantalla', 'checkbox', Efectos.ajustes.temblor, (v) => { Efectos.ajustes.temblor = v; });
  control('Animaciones', 'checkbox', Efectos.ajustes.movimiento, (v) => {
    Efectos.ajustes.movimiento = v;
    document.body.classList.toggle('quieto', !v);
  });
  document.body.classList.toggle('quieto', !Efectos.ajustes.movimiento);
  document.body.append(caja);

  // El navegador solo permite sonar después de un clic o una tecla.
  ['pointerdown', 'keydown'].forEach((tipo) => document.addEventListener(tipo, () => {
    Sonido.iniciar();
  }, { capture: true }));

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#como-jugar')) Sonido.tocar('libroAbrir');
    else if (t.closest('#cerrar-ayuda')) Sonido.tocar('libroCerrar');
    else if (t.closest('#ayuda nav button')) Sonido.tocar('libro');
    else if (t.closest('.carta')) Sonido.tocar('elegir');
    else if (t.closest('#volver')) Sonido.tocar('atras');
    else if (t.closest('.ataque, .accion, .principal, .hueco, #form-nombre button, #confirmar, .entrada')) Sonido.tocar('clic');
  });
  let ultimo = null;
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest('.carta, .puerta');
    if (el && el !== ultimo) Sonido.tocar('roce');
    ultimo = el;
  });
})();
