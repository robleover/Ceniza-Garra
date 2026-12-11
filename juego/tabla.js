// Tabla de posiciones (se guarda en este navegador) y la imagen para compartir.
const Tabla = (() => {
  const CLAVE = 'ceniza-garra-tabla';
  const MAXIMO = 10;
  let imagen = null; // Blob PNG de la partida que se está mostrando
  let mensaje = '';

  // Una tabla por mazmorra. Para añadir otra: súmala aquí (sin "pronto" cuando ya se pueda jugar).
  const MAZMORRAS = [
    { id: 'minotauro', nombre: 'Minotauro', carpeta: 'minotauro', fondoGanar: 'fondo-minotauro', vencio: 'Venció al Minotauro', cayo: 'Cayó ante el Minotauro' },
    { id: 'atlantida', nombre: 'Atlántida', carpeta: 'atlantida', fondoGanar: 'fondo-jefe', vencio: 'Venció al Rey Tritón', cayo: 'Cayó ante el Rey Tritón', pronto: !ATLANTIDA_ABIERTA },
    { id: 'jardin', nombre: 'Jardín', carpeta: 'jardin', fondoGanar: 'fondo-jefe', vencio: 'Venció a la Gorgona', cayo: 'Cayó ante la Gorgona', pronto: !JARDIN_ABIERTO },
  ];
  const MAZMORRA_ACTUAL = 'minotauro'; // la única jugable por ahora
  const mazmorraDe = (id) => MAZMORRAS.find((m) => m.id === id) || MAZMORRAS[0];

  // Ranking compartido en Supabase. La clave es pública: las reglas de la tabla solo dejan leer y añadir.
  const NUBE = 'https://dfhiwafroqgelcbzhwjf.supabase.co/rest/v1/ranking';
  const CLAVE_NUBE = 'sb_publishable_bChDVKgb1FIM9NK4BbC2wA_GuJxkD0i';
  const CABECERAS = { apikey: CLAVE_NUBE, Authorization: `Bearer ${CLAVE_NUBE}` };
  const ESPERA = 8000;

  async function pedir(url, opciones = {}) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), ESPERA);
    try {
      const r = await fetch(url, { ...opciones, headers: { ...CABECERAS, ...opciones.headers }, signal: control.signal });
      if (!r.ok) throw new Error(r.status);
      return r;
    } finally { clearTimeout(reloj); }
  }

  const deNube = (f) => ({ ...f, fecha: new Date(f.creado).toLocaleDateString('es-CL') });

  // Los mejores del ranking compartido.
  async function leerNube(mazmorra) {
    const res = await pedir(`${NUBE}?select=id,creado,nombre,total,gano,evento,heroes,mazmorra&mazmorra=eq.${encodeURIComponent(mazmorra)}&order=total.desc,creado.asc&limit=${MAXIMO}`);
    return (await res.json()).map(deNube);
  }

  function todos() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; }
  }
  // Las partidas de este navegador en una mazmorra (las antiguas, sin campo, son del Minotauro).
  const leer = (mazmorra = MAZMORRA_ACTUAL) => todos().filter((r) => (r.mazmorra || MAZMORRA_ACTUAL) === mazmorra);

  // Devuelve la lista ordenada y el lugar de la partida nueva (0 si quedó fuera).
  function guardar(registro) {
    const ordenar = (l) => l.sort((a, b) => b.total - a.total);
    const otras = todos().filter((r) => (r.mazmorra || MAZMORRA_ACTUAL) !== registro.mazmorra);
    const propias = ordenar([...leer(registro.mazmorra), registro]);
    const lugar = propias.indexOf(registro) + 1;
    const recortada = propias.slice(0, MAXIMO);
    try { localStorage.setItem(CLAVE, JSON.stringify([...otras, ...recortada])); } catch { /* sin almacenamiento */ }
    return { lista: recortada, lugar: lugar <= MAXIMO ? lugar : 0 };
  }

  const heroe = (id) => HEROES.find((h) => h.id === id);
  const llegada = (r) => {
    const m = mazmorraDe(r.mazmorra);
    return r.gano ? m.vencio : r.evento >= Mazmorra.EVENTOS ? m.cayo : `Cayó en el evento ${r.evento + 1}`;
  };

  function cargar(src) {
    return new Promise((listo) => {
      const img = new Image();
      img.onload = () => listo(img);
      img.onerror = () => listo(null);
      img.src = src;
    });
  }

  // Tarjeta vertical de 1080x1350, pensada para verse bien en el celular.
  async function dibujar(registro, detalle, lugar) {
    try { await document.fonts.load('100px "New Rocker"'); } catch { /* usa la de respaldo */ }
    const [fondo, ...retratos] = await Promise.all([
      cargar(`img/${mazmorraDe(registro.mazmorra).carpeta}/${registro.gano ? mazmorraDe(registro.mazmorra).fondoGanar : 'fondo-puertas'}.jpg`),
      ...registro.heroes.map((id) => cargar(`img/heroes/${id}.png`)),
    ]);
    const lienzo = document.createElement('canvas');
    lienzo.width = 1080;
    lienzo.height = 1350;
    const g = lienzo.getContext('2d');
    const texto = (t, x, y, tam, color = '#e9e2d0', fuente = 'Georgia, serif', ancho = 1000) => {
      g.font = `${tam}px ${fuente}`;
      g.fillStyle = color;
      g.fillText(t, x, y, ancho);
    };
    const titulo = '"New Rocker", Georgia, serif';

    g.fillStyle = '#17151a';
    g.fillRect(0, 0, 1080, 1350);
    if (fondo) {
      const escala = Math.max(1080 / fondo.width, 760 / fondo.height);
      g.globalAlpha = 0.45;
      g.drawImage(fondo, (1080 - fondo.width * escala) / 2, 0, fondo.width * escala, fondo.height * escala);
      g.globalAlpha = 1;
      const sombra = g.createLinearGradient(0, 300, 0, 780);
      sombra.addColorStop(0, 'rgba(23,21,26,0)');
      sombra.addColorStop(1, '#17151a');
      g.fillStyle = sombra;
      g.fillRect(0, 300, 1080, 480);
    }

    g.textAlign = 'center';
    g.shadowColor = '#000';
    g.shadowBlur = 12;
    texto('Cenizas y Garras', 540, 105, 92, '#e8913a', titulo);
    texto(registro.nombre, 540, 190, 56);
    texto(registro.total.toLocaleString('es-CL'), 540, 345, 170, '#e8c35a', titulo);
    texto(`${llegada(registro)}${lugar ? ` · puesto ${lugar} de la tabla` : ''}`, 540, 405, 36);

    const ancho = 250;
    const inicio = 540 - (retratos.length * ancho) / 2;
    registro.heroes.forEach((id, i) => {
      const h = heroe(id);
      const img = retratos[i];
      const x = inicio + i * ancho + ancho / 2;
      if (img) {
        // Todos del mismo alto: un héroe ancho (Chelito) puede pasarse un poco de su casilla en vez de encogerse.
        const escala = Math.min((ancho * 1.4) / img.width, 440 / img.height);
        g.drawImage(img, x - (img.width * escala) / 2, 880 - img.height * escala, img.width * escala, img.height * escala);
      }
      texto(h.nombre, x, 928, 40, h.color, titulo, ancho - 10);
      texto(h.clase, x, 965, 28, '#bdb6a8');
    });

    let y = 1030;
    if (detalle.logros.length) {
      texto(detalle.logros.map((l) => `★ ${l.nombre}`).join('   '), 540, y, 38, '#e8c35a');
      y += 55;
    }
    // Los logros ya van arriba: aquí se suman en una sola línea para que todo quepa.
    const lineas = detalle.lineas.filter((l) => !l.texto.startsWith('Logro:'));
    const extra = detalle.logros.reduce((t, l) => t + l.puntos, 0);
    if (extra) lineas.push({ texto: `Logros (${detalle.logros.length})`, puntos: extra });
    lineas.forEach((l) => {
      g.textAlign = 'left';
      texto(l.texto, 190, y, 30);
      g.textAlign = 'right';
      texto(`+${l.puntos}`, 890, y, 30);
      y += 34;
    });
    if (detalle.multiplicador > 1) {
      g.textAlign = 'center';
      texto(`Riesgo ×${detalle.multiplicador}`, 540, y + 6, 34, '#ff7a5c');
    }
    return lienzo;
  }

  function lista(registros, lugar) {
    if (!registros.length) return crear('p', '', 'Todavía no hay partidas. ¡Estrena la tabla!');
    const tabla = crear('table');
    const fila = (celdas, etiqueta) => {
      const tr = crear('tr');
      celdas.forEach((c) => tr.append(crear(etiqueta, '', c)));
      return tr;
    };
    tabla.append(fila(['#', 'Nombre', 'Puntos', 'Equipo', 'Resultado', 'Fecha'], 'th'));
    registros.forEach((r, i) => {
      const tr = fila([i + 1, r.nombre, r.total.toLocaleString('es-CL'),
        r.heroes.map((id) => heroe(id)?.nombre || id).join(', '), llegada(r), r.fecha], 'td');
      if (i + 1 === lugar) tr.className = 'nueva';
      tabla.append(tr);
    });
    return tabla;
  }

  const capa = () => {
    let el = document.getElementById('resultados');
    if (!el) {
      el = crear('div');
      el.id = 'resultados';
      document.body.append(el);
    }
    el.hidden = false;
    el.replaceChildren();
    return el;
  };
  const cerrar = () => { const el = document.getElementById('resultados'); if (el) el.hidden = true; };

  function boton(texto, clase, alPulsar) {
    const b = crear('button', clase, texto);
    b.onclick = alPulsar;
    return b;
  }

  function descargar() {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(imagen);
    enlace.download = 'ceniza-y-garra.png';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
  }

  // En el celular se comparte la imagen directamente. En el computador WhatsApp no
  // acepta archivos desde una página: se copia la imagen y se pega en el chat.
  function compartir(aviso) {
    if (!imagen) return;
    const archivo = new File([imagen], 'ceniza-y-garra.png', { type: 'image/png' });
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
      navigator.share({ files: [archivo], text: mensaje }).catch(() => {});
      return;
    }
    const abrir = () => window.open(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener');
    const sinCopiar = () => {
      descargar();
      aviso.textContent = 'Descargué la imagen: adjúntala en el chat de WhatsApp.';
    };
    if (navigator.clipboard?.write && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': imagen })])
        .then(() => { aviso.textContent = 'Imagen copiada: en el chat de WhatsApp pégala con Ctrl+V.'; })
        .catch(sinCopiar);
    } else sinCopiar();
    abrir();
  }

  // Pantalla de fin de partida.
  async function terminar(partida, nombre, alRepetir, alCambiar, idRanking) {
    const detalle = Mazmorra.puntaje(partida);
    const registro = {
      mazmorra: partida.mazmorra.id, nombre, total: detalle.total, gano: partida.fase === 'victoria', evento: partida.evento,
      heroes: partida.heroes.map((h) => h.id), logros: detalle.logros.map((l) => l.nombre),
      fecha: new Date().toLocaleDateString('es-CL'),
    };
    const { lista: registros, lugar } = guardar(registro);
    mensaje = `Hice ${detalle.total.toLocaleString('es-CL')} puntos en Cenizas y Garras (${mazmorraDe(registro.mazmorra).nombre}). ${llegada(registro)}. ¿Me superas?`;
    imagen = null;

    const el = capa();
    const aviso = crear('p', 'aviso');
    const vista = crear('div', 'tarjeta');
    vista.append(crear('p', '', 'Preparando tu imagen…'));
    const enviar = boton('Compartir por WhatsApp', 'whatsapp', () => compartir(aviso));
    const bajar = boton('Descargar imagen', 'principal', descargar);
    enviar.disabled = true;
    bajar.disabled = true;

    const botones = crear('div', 'botones-fin');
    botones.append(enviar, bajar,
      boton('Jugar de nuevo', 'principal', () => { cerrar(); alRepetir(); }),
      boton('Cambiar héroes', 'principal', () => { cerrar(); alCambiar(); }),
      boton('Ver el campo de batalla', 'principal', cerrar));
    const derecha = crear('div', 'lado');
    const titulo = crear('h2', '', lugar === 1 ? '¡Nuevo récord!' : 'Tabla de posiciones');
    const global = crear('p', 'aviso', 'Conectando con el ranking mundial…');
    const motivo = partida.motivoDerrota ? crear('p', 'motivo-derrota', `👁 ${partida.motivoDerrota}`) : null;
    const cuerpo = crear('div');
    cuerpo.append(lista(registros, lugar));
    derecha.append(titulo, ...(motivo ? [motivo] : []), botones, aviso, global, cuerpo);
    el.append(vista, derecha);

    // Ranking compartido: el servidor ya registró el puntaje; aquí solo se lee. Si falla, queda la tabla de este navegador.
    Promise.resolve().then(async () => {
      const mundial = await leerNube(registro.mazmorra);
      const puesto = mundial.findIndex((f) => f.id === idRanking) + 1;
      cuerpo.replaceChildren(lista(mundial, puesto));
      global.textContent = !Cuenta.usuario() ? 'Jugaste como invitado: este puntaje no entra al ranking. Ingresa con Google en la portada.'
        : puesto ? `Ranking de todos los jugadores · quedaste ${puesto}.º` : 'Ranking de todos los jugadores.';
      if (puesto === 1) titulo.textContent = '¡Nuevo récord mundial!';
    }).catch(() => { global.textContent = 'Sin conexión con el ranking mundial: se muestra la tabla de este navegador.'; });

    try {
      const lienzo = await dibujar(registro, detalle, lugar);
      vista.replaceChildren(lienzo);
      lienzo.toBlob((b) => { imagen = b; enviar.disabled = false; bajar.disabled = false; });
    } catch {
      vista.replaceChildren(crear('p', '', 'No se pudo crear la imagen. Abre el juego desde http://localhost:8090.'));
    }
  }

  // La tabla sola, desde la pantalla de inicio: una pestaña por mazmorra.
  function ver(elegida = MAZMORRA_ACTUAL) {
    const el = capa();
    const lado = crear('div', 'lado');
    const pestanas = crear('div', 'pestanas');
    MAZMORRAS.forEach((m) => {
      const b = boton(m.pronto ? `${m.nombre} (pronto)` : m.nombre, m.id === elegida ? 'principal activa' : 'principal', () => ver(m.id));
      pestanas.append(b);
    });
    const global = crear('p', 'aviso', '');
    const cuerpo = crear('div');
    lado.append(crear('h2', '', 'Tabla de posiciones'), pestanas, global, cuerpo, boton('Cerrar', 'principal', cerrar));
    el.append(lado);

    if (mazmorraDe(elegida).pronto) {
      cuerpo.append(crear('p', '', 'Esta mazmorra aún no se puede jugar. Cuando llegue, aquí estará su ranking.'));
      return;
    }
    global.textContent = 'Conectando con el ranking mundial…';
    cuerpo.append(lista(leer(elegida), 0));
    leerNube(elegida).then((mundial) => {
      cuerpo.replaceChildren(lista(mundial, 0));
      global.textContent = 'Ranking de todos los jugadores.';
    }).catch(() => { global.textContent = 'Sin conexión con el ranking mundial: se muestra la tabla de este navegador.'; });
  }

  return { terminar, ver, cerrar, leer };
})();
