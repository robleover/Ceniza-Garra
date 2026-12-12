// Estados de un combatiente: un solo catálogo para los iconos del combate y la tabla de "Cómo jugar".
const ESTADOS = {
  veneno: { icono: '☠️', nombre: 'Veneno', numero: 'turnos que quedan', texto: 'Pierde vida al empezar su turno.' },
  sangrado: { icono: '🩸', nombre: 'Sangrado', numero: 'turnos que quedan', texto: 'Pierde vida al empezar su turno.' },
  quemadura: { icono: '🔥', nombre: 'Quemadura', numero: 'turnos que quedan', texto: 'Pierde vida al empezar su turno.' },
  maldicion: { icono: '🕯️', nombre: 'Maldición', numero: 'turnos que quedan', texto: 'Pierde vida al empezar su turno.' },
  aturdido: { icono: '💫', nombre: 'Aturdido', texto: 'Pierde su próximo turno. A los jefes cuesta mucho más aturdirlos.' },
  cegado: { icono: '🙈', nombre: 'Cegado', texto: 'Su próximo ataque falla 6 de cada 10 veces.' },
  marcado: { icono: '🎯', nombre: 'Marcado', texto: 'Recibe daño extra en cada golpe, hasta que acabe el combate.' },
  escudo: { icono: '🛡️', nombre: 'Escudo', texto: 'Anula el próximo golpe.' },
  protegido: { icono: '🤝', nombre: 'Protegido', numero: 'golpes que quedan', texto: 'Otro héroe recibe los golpes por él.' },
  red: { icono: '🕸️', nombre: 'Red lista', texto: 'El próximo rival que lo ataque recibe daño.' },
  provoca: { icono: '📢', nombre: 'Provoca', numero: 'turnos que quedan', texto: 'Los rivales solo pueden atacarlo a él.' },
  retado: { icono: '🗯️', nombre: 'Provocado', numero: 'turnos que quedan', soloMazmorra: true, texto: 'Un gólem lo desafió: con las habilidades que lo alcancen solo puede atacarlo a él.' },
  potenciado: { icono: '⏫', nombre: 'Potenciado', numero: 'turnos que quedan', texto: 'Bono temporal de daño o defensa (Furia roja sube el daño pero baja la defensa).' },
  debilitado: { icono: '⏬', nombre: 'Debilitado', texto: 'Perdió daño o defensa.' },
  lobo: { icono: '🐺', nombre: 'Forma de lobo', numero: 'turnos que quedan', texto: 'Enojano transformado, con otras habilidades.' },
  atrapado: { icono: '⛓', nombre: 'Atrapado', numero: 'turnos que quedan', soloMazmorra: true, texto: 'No puede moverse y pierde 2 de defensa. En Atlántida le pegan +2; el Verdugo, +4.' },
  presa: { icono: '🪓', nombre: 'Presa del verdugo', soloMazmorra: true, texto: 'El carcelero lo dejó listo: el Verdugo va primero por él y le pega +4.' },
  deslumbrado: { icono: '🏮', nombre: 'Deslumbrado', atlantida: true, soloMazmorra: true, texto: 'Los enemigos lo prefieren y le hacen +3 de daño mientras viva el pez linterna.' },
  respirando: { icono: '🫧', nombre: 'Sin aire', numero: 'turnos que quedan', atlantida: true, soloMazmorra: true, texto: 'Sube a tomar aire y pierde esos turnos.' },
  anclado: { icono: '⚓', nombre: 'Anclado', jardin: true, soloMazmorra: true, texto: 'Un Basilisco lo clavó al suelo: hasta el final de su próximo turno no puede cambiar de puesto ni lo mueven, y no puede huir de la Mirada de la Gorgona. Si el Basilisco muere, se suelta.' },
  petrificado: { icono: '🗿', nombre: 'Petrificado', jardin: true, soloMazmorra: true, texto: 'Convertido en piedra: la Mirada de la Gorgona lo arroja al último puesto y pierde 3 turnos, pero tiene +9 de defensa. Es lo único que rompe el anclaje del Basilisco.' },
  entumecido: { icono: '🧊', nombre: 'Entumecido', numero: 'turnos que quedan', jardin: true, soloMazmorra: true, texto: 'Pierde 2 de velocidad. El Escultor le pega +4 y la Víbora lo envenena seguro.' },
  enloquecido: { icono: '🌀', nombre: 'Enloquecido', texto: 'Actúa solo y ataca a cualquiera.' },
};

const SIN_FIN = 90; // las mejoras con esta duración o más duran todo el combate: no llevan número

// Daño por turno que lleva encima (varios tipos conviven). Entiende las partidas guardadas con un solo estado.
const malesDe = (u) => u.males || (u.veneno ? [u.veneno] : []);

function estadosActivos(u, loco) {
  if (u.vida <= 0) return [];
  const lista = [];
  const poner = (clave, numero, detalle) => lista.push({ clave, numero, detalle });
  malesDe(u).forEach((m) => poner(m.clase, m.turnos, `${m.dano} de daño por turno, quedan ${m.turnos}`));
  if (u.aturdido) poner('aturdido');
  if (u.ciego) poner('cegado');
  if (u.marca) poner('marcado', 0, `+${u.marca} de daño recibido`);
  if (u.escudo) poner('escudo', u.escudo > 1 ? u.escudo : 0);
  if (u.protege) poner('protegido', u.protege);
  if (u.trampa) poner('red', 0, `${u.trampa} de daño al próximo atacante`);
  if (u.provoca > 0) poner('provoca', u.provoca);
  if (u.retado > 0) poner('retado', u.retado);

  const cambios = (m) => Object.entries(m.cambio).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} de ${k}`).join(', ');
  const mejoras = (u.mejoras || []).filter((m) => !m.atrapa && !m.piedra && !m.entumece);
  [['potenciado', (m) => Object.values(m.cambio).some((v) => v > 0)],
    ['debilitado', (m) => Object.values(m.cambio).every((v) => v <= 0)]].forEach(([clave, cumple]) => {
    const suyas = mejoras.filter(cumple);
    if (!suyas.length) return;
    const turnos = Math.max(...suyas.map((m) => m.dura));
    poner(clave, turnos < SIN_FIN ? turnos : 0, suyas.map(cambios).join(' · '));
  });

  if (u.forma === 'lobo') poner('lobo', u.formaTurnos);
  if (u.atrapado > 0) poner('atrapado', u.atrapado);
  if (u.presa && u.atrapado > 0) poner('presa');
  if (u.deslumbrado) poner('deslumbrado');
  if (u.anclado > 0) poner('anclado');
  if (u.petrificado) poner('petrificado');
  const frio = (u.mejoras || []).find((m) => m.entumece);
  if (frio) poner('entumecido', frio.dura);
  if (u.respirando > 0) poner('respirando', u.respirando);
  else if (loco) poner('enloquecido');
  return lista;
}

// Fila de iconos que flota sobre la placa: no ocupa espacio, así que no mueve a las figuras.
function filaEstados(u, loco) {
  const caja = crear('div', 'iconos-estado');
  const fila = crear('div');
  estadosActivos(u, loco).forEach(({ clave, numero, detalle }) => {
    const { icono, nombre, texto } = ESTADOS[clave];
    const ficha = crear('span', `ficha-estado ${clave}`, icono);
    if (numero) ficha.append(crear('b', '', numero));
    ficha.title = `${nombre}: ${detalle || texto}`;
    ficha.setAttribute('aria-label', ficha.title);
    fila.append(ficha);
  });
  caja.append(fila);
  return caja;
}

// Tablas de "Cómo jugar": se arman desde el mismo catálogo.
document.querySelectorAll('table.tabla-estados').forEach((tabla) => {
  const cabecera = crear('tr');
  cabecera.append(crear('th', '', 'Icono'), crear('th', '', 'Estado'), crear('th', '', 'Qué hace'));
  tabla.append(cabecera);
  Object.entries(ESTADOS).forEach(([clave, estado]) => {
    if (estado.soloMazmorra && 'pvp' in tabla.dataset) return;
    if (estado.jardin && !JARDIN_ABIERTO) return;
    const fila = crear('tr');
    const icono = crear('td');
    icono.append(crear('span', `ficha-estado ${clave}`, estado.icono));
    const texto = estado.numero ? `${estado.texto} El número indica los ${estado.numero}.` : estado.texto;
    fila.append(icono, crear('td', '', estado.atlantida ? `${estado.nombre} (Atlántida)` : estado.jardin ? `${estado.nombre} (Jardín)` : estado.nombre), crear('td', '', texto));
    tabla.append(fila);
  });
});
