// GENERADO por herramientas/preparar-servidor.js a partir de juego/mazmorra-motor.js. No editar a mano.
const module = { exports: {} };
// Reglas del laberinto del Minotauro. No toca la pantalla, así se prueba con Node.
(function (global) {
  const EVENTOS = 10; // eventos antes del jefe
  const DIFICULTAD = 1.15; // base: multiplica la vida y el daño de los enemigos (cada mazmorra la ajusta con su `dificultad`)
  // Cordura: sube de 0 a 100. Al llegar a 100 el héroe enloquece y ataca a cualquiera.
  const CORDURA = { max: 100, porTurno: 10, porDano: 0.25, alivio: 50, factorJefe: 0.7 };
  // Atlántida cambia la cordura por el oxígeno: sube igual (el campo sigue llamándose "cordura"), pero al llegar
  // a 100 el héroe pierde 2 turnos subiendo a tomar aire y regresa con el indicador a la mitad.
  // Supremo: la quinta habilidad de cada héroe. Se carga con los turnos y los golpes recibidos, y se gasta al usarla.
  const SUPER = { max: 100, porTurno: 16, porDano: 0.1 };
  // Ataque especial del jefe: se carga con cada turno suyo una cantidad al azar (de 5 a 9 turnos para llenarse).
  const ESPECIAL = { max: 100, minimo: 12, maximo: 22, furia: 1.2, maremoto: 0.2 };
  const OXIGENO = { turnosPerdidos: 2, alRegresar: 50 };
  // Gólem: probabilidad de desafiar en vez de golpear. Sectario: probabilidad de sacrificarse en cada turno que está solo.
  const RETO = 0.35;
  const SACRIFICIO = 0.2;
  const PROFUNDO = 4; // desde este evento los enemigos usan estrategia
  const ESTELA = [2, 3]; // veneno que deja la medusa al morir: daño y turnos
  const REFUERZO = 5; // desde esta ronda llegan más monstruos, cada 3 rondas
  // Jardín Petrificado. La Mirada de la Gorgona: al empezar el turno de quien va delante se tira un dado de 20 y,
  // si sale 5, 10, 15 o 20 (una de cada cinco veces), huye al último puesto; si no puede huir queda petrificado y pierde ese turno.
  const MIRADA = Object.freeze({ dado: 20, caras: [5, 10, 15, 20], defensa: 9, piedra: 3 }); // piedra: turnos que dura la estatua
  // Entumecer: la velocidad que quita el basilisco. Escultor: daño extra contra quien ya está entumecido o de piedra.
  const JARDIN = Object.freeze({ entumece: 2, escultor: 4, nido: [1, 2], melodia: 15, lamento: 2, cabezas: 4 });
  // Verdugo: daño extra contra encadenados. Tamborilero: daño que suma cada redoble y su tope. Morena: desde cuánto
  // oxígeno gastado huele a un ahogado y cuánto más le pega.
  const SINERGIA = Object.freeze({ verdugo: 4, redoble: 1, redobleMax: 3, ahogado: 50, morena: 4 });

  // desde: puestos desde los que ataca. alcanza: puestos del grupo que puede golpear.
  // frente: cuanto menor, más adelante se coloca al empezar.
  const ENEMIGOS = {
    esqueleto: { nombre: 'Esqueleto perdido', icono: '💀', vida: 20, defensa: 1, vel: 4, muerto: true, frente: 2,
      ataques: [{ nombre: 'Tajo oxidado', desde: [1, 2], alcanza: [1, 2], dmg: [6, 10] }] },
    arana: { nombre: 'Araña de las sombras', icono: '🕷', vida: 16, defensa: 0, vel: 8, frente: 3,
      ataques: [{ nombre: 'Salto venenoso', desde: [1, 2, 3, 4], alcanza: [3, 4], dmg: [4, 7], veneno: [2, 2] }] },
    sectario: { nombre: 'Sectario del toro', icono: '🜏', vida: 18, defensa: 0, vel: 5, cura: 6, frente: 4,
      ataques: [
        { nombre: 'Llama ritual', desde: [2, 3, 4], alcanza: [2, 3, 4], dmg: [5, 8] },
        { nombre: 'Daga ritual', desde: [1], alcanza: [1], dmg: [2, 5] }] },
    golem: { nombre: 'Gólem del muro', icono: '🗿', vida: 32, defensa: 3, vel: 2, frente: 1,
      ataques: [
        { nombre: 'Puño de piedra', desde: [1, 2], alcanza: [1, 2], dmg: [7, 11] },
        { nombre: 'Desafío de piedra', desde: [1, 2], alcanza: [1, 2, 3, 4], dmg: [3, 5], reta: 2 }] },
    goblin: { nombre: 'Goblin saqueador', icono: '👺', vida: 13, defensa: 0, vel: 7, frente: 2, goblin: true,
      ataques: [{ nombre: 'Puñalada sucia', desde: [1, 2, 3], alcanza: [1, 2], dmg: [3, 6] }] },
    'jefe-goblin': { nombre: 'Jefe goblin', icono: '👑', vida: 26, defensa: 1, vel: 8, frente: 2.5,
      ataques: [{ nombre: 'Garrote', desde: [1, 2, 3], alcanza: [1, 2], dmg: [5, 9] }] },
    'chaman-goblin': { nombre: 'Chamán goblin', icono: '🪄', vida: 15, defensa: 0, vel: 6, cura: 7, rezo: 'Rezo de amuletos', frente: 4,
      ataques: [{ nombre: 'Mal de ojo', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [2, 4], veneno: [2, 2], clase: 'maldicion' }] },
    sepulturero: { nombre: 'Sepulturero', icono: '⚰', vida: 22, defensa: 1, vel: 3, frente: 3.5,
      ataques: [{ nombre: 'Palazo', desde: [1, 2, 3, 4], alcanza: [1, 2, 3], dmg: [4, 7] }] },
    'madre-arana': { nombre: 'Madre araña', icono: '🕸', vida: 30, defensa: 1, vel: 4, frente: 1.5,
      ataques: [{ nombre: 'Colmillos', desde: [1, 2, 3], alcanza: [1, 2, 3], dmg: [4, 8], veneno: [2, 2] }] },
    arpia: { nombre: 'Arpía', icono: '🦅', vida: 17, defensa: 0, vel: 9, frente: 3,
      ataques: [{ nombre: 'Garras que arrastran', desde: [1, 2, 3, 4], alcanza: [3, 4], dmg: [3, 6], arrastra: true }] },
    // La cacería del verdugo: el carcelero arrastra y encadena, el verdugo remata y el tamborilero los enardece.
    carcelero: { nombre: 'Carcelero del laberinto', icono: '⛓', vida: 24, defensa: 2, vel: 5, frente: 2.2,
      ataques: [
        { nombre: 'Gancho', desde: [2, 3, 4], alcanza: [2, 3, 4], dmg: [2, 4], arrastra: true, atrapa: 2 },
        { nombre: 'Cadenazo', desde: [1, 2], alcanza: [1, 2], dmg: [4, 7] }] },
    verdugo: { nombre: 'Verdugo del toro', icono: '🪓', vida: 30, defensa: 1, vel: 4, frente: 1.4,
      ataques: [{ nombre: 'Hacha del verdugo', desde: [1, 2], alcanza: [1, 2], dmg: [7, 11] }] },
    tamborilero: { nombre: 'Tamborilero de guerra', icono: '🥁', vida: 16, defensa: 0, vel: 7, frente: 4,
      ataques: [{ nombre: 'Golpe de hueso', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [2, 4] }] },
    minotauro: { nombre: 'El Minotauro', especialNombre: 'Furia', icono: '🐂', vida: 190, defensa: 2, vel: 5, jefe: true, frente: 1,
      ataques: [
        { nombre: 'Hachazo', desde: [1], alcanza: [1, 2], dmg: [12, 18] },
        { nombre: 'Cornada', desde: [1], alcanza: [3, 4], dmg: [10, 14] }] },

    // Atlántida. Sus sinergias son otras: corriente, coraza, veneno que se remata, arcos eléctricos y aire robado.
    triton: { nombre: 'Tritón corrupto', icono: '🔱', mazmorra: 'atlantida', vida: 24, defensa: 2, vel: 5, frente: 1.5,
      ataques: [{ nombre: 'Tridente', desde: [1, 2], alcanza: [1, 2], dmg: [6, 9] }] },
    naga: { nombre: 'Naga guerrera', icono: '🐍', mazmorra: 'atlantida', vida: 20, defensa: 1, vel: 7, frente: 2,
      ataques: [{ nombre: 'Colmillos de naga', desde: [1, 2, 3], alcanza: [1, 2], dmg: [4, 7], veneno: [2, 2] }] },
    medusa: { nombre: 'Medusa abisal', icono: '🪼', mazmorra: 'atlantida', vida: 14, defensa: 0, vel: 6, frente: 4,
      ataques: [{ nombre: 'Picadura paralizante', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [2, 4], veneno: [2, 3], aturde: 0.3 }] },
    cangrejo: { nombre: 'Cangrejo de coral', icono: '🦀', mazmorra: 'atlantida', vida: 34, defensa: 4, vel: 2, frente: 1,
      ataques: [{ nombre: 'Pinzazo', desde: [1, 2], alcanza: [1, 2], dmg: [7, 10] }] },
    sirena: { nombre: 'Sirena ahogada', icono: '🧜', mazmorra: 'atlantida', muerto: true, vida: 15, defensa: 0, vel: 8, frente: 3.5,
      ataques: [{ nombre: 'Canto ahogado', desde: [1, 2, 3, 4], alcanza: [2, 3, 4], dmg: [3, 5], aire: 15 }] },
    anguila: { nombre: 'Anguila eléctrica', icono: '⚡', mazmorra: 'atlantida', vida: 17, defensa: 0, vel: 9, frente: 3,
      ataques: [
        { nombre: 'Descarga en cadena', desde: [2, 3, 4], alcanza: [1, 2], dmg: [4, 7], cadena: true },
        { nombre: 'Mordisco', desde: [1], alcanza: [1], dmg: [3, 5] }] },
    rastreador: { nombre: 'Rastreador abisal', icono: '🕷', mazmorra: 'atlantida', vida: 26, defensa: 1, vel: 20, frente: 2.5,
      ataques: [{ nombre: 'Zarpazo', desde: [1, 2, 3], alcanza: [1, 2, 3], dmg: [5, 8] }] },
    pulpo: { nombre: 'Pulpo acorazado', icono: '🐙', mazmorra: 'atlantida', vida: 30, defensa: 2, vel: 3, frente: 1.2,
      ataques: [
        { nombre: 'Abrazo de tentáculos', desde: [1, 2], alcanza: [1, 2], dmg: [4, 6], atrapa: 2 },
        { nombre: 'Azote', desde: [1, 2, 3], alcanza: [1, 2], dmg: [6, 8] }] },
    'pez-linterna': { nombre: 'Pez linterna abisal', icono: '🏮', mazmorra: 'atlantida', vida: 14, defensa: 0, vel: 6, frente: 4,
      ataques: [{ nombre: 'Señuelo luminoso', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [2, 3], deslumbra: true }] },
    tiburon: { nombre: 'Tiburón mecánico', icono: '🦈', mazmorra: 'atlantida', vida: 22, defensa: 1, vel: 8, frente: 2,
      ataques: [{ nombre: 'Mordisco de sierra', desde: [1, 2, 3], alcanza: [1, 2], dmg: [7, 11] }] },
    // El último aliento: el buzo roba el aire, la morena muerde a quien se ahoga y la sacerdotisa los sostiene.
    buzo: { nombre: 'Buzo ahogado', icono: '🤿', mazmorra: 'atlantida', muerto: true, vida: 32, defensa: 2, vel: 3, frente: 1.3,
      ataques: [{ nombre: 'Cuchillo corta-tubos', desde: [1, 2, 3], alcanza: [1, 2, 3], dmg: [6, 9], aire: 20 }] },
    morena: { nombre: 'Morena abisal', icono: '🐍', mazmorra: 'atlantida', vida: 23, defensa: 1, vel: 8, frente: 2,
      ataques: [{ nombre: 'Doble mandíbula', desde: [1, 2, 3], alcanza: [1, 2, 3], dmg: [6, 10] }] },
    sacerdotisa: { nombre: 'Sacerdotisa de la tinta', icono: '🦑', mazmorra: 'atlantida', vida: 20, defensa: 0, vel: 6, cura: 7, rezo: 'Tinta sagrada', frente: 4,
      ataques: [{ nombre: 'Nube de tinta', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [3, 5], entinta: 2 }] },
    'rey-triton': { nombre: 'El Rey Tritón', especialNombre: 'Maremoto', icono: '👑', mazmorra: 'atlantida', vida: 190, defensa: 2, vel: 5, jefe: true, frente: 1,
      ataques: [
        { nombre: 'Tridente real', desde: [1], alcanza: [1, 2], dmg: [12, 17] },
        { nombre: 'Rayo del tridente', desde: [1], alcanza: [3, 4], dmg: [9, 13] }] },

    // El Jardín Petrificado: la raíz sujeta, el basilisco entumece, el escultor remata y la Mirada hace el resto.
    'estatua-hoplita': { nombre: 'Hoplita petrificado', icono: '🗿', mazmorra: 'jardin', vida: 34, defensa: 4, vel: 2, frente: 1,
      ataques: [{ nombre: 'Lanza partida', desde: [1, 2], alcanza: [1, 2], dmg: [7, 11] }] },
    basilisco: { nombre: 'Basilisco', icono: '🦎', mazmorra: 'jardin', vida: 22, defensa: 1, vel: 6, frente: 2,
      ataques: [{ nombre: 'Mirada pétrea', desde: [1, 2, 3], alcanza: [1, 2, 3], dmg: [4, 7], entumece: 2 }] },
    'vibora-coral': { nombre: 'Víbora de mármol', icono: '🐍', mazmorra: 'jardin', vida: 18, defensa: 0, vel: 8, frente: 2.5,
      ataques: [{ nombre: 'Colmillos de mármol', desde: [1, 2, 3], alcanza: [1, 2, 3, 4], dmg: [4, 7], veneno: [2, 3] }] },
    jardinera: { nombre: 'Jardinera ciega', icono: '🪴', mazmorra: 'jardin', vida: 20, defensa: 0, vel: 5, cura: 7, rezo: 'Riego de mármol', frente: 4,
      ataques: [{ nombre: 'Vapor espeso', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [2, 4] }] },
    escultor: { nombre: 'Escultor loco', icono: '🔨', mazmorra: 'jardin', vida: 28, defensa: 1, vel: 4, frente: 1.5,
      ataques: [{ nombre: 'Cincel', desde: [1, 2, 3], alcanza: [1, 2], dmg: [7, 11] }] },
    'raiz-espinosa': { nombre: 'Raíz estranguladora', icono: '🌿', mazmorra: 'jardin', vida: 26, defensa: 1, vel: 3, frente: 2.2,
      ataques: [
        { nombre: 'Zarcillo', desde: [1, 2, 3, 4], alcanza: [2, 3, 4], dmg: [2, 4], arrastra: true, atrapa: 2 },
        { nombre: 'Latigazo de espinas', desde: [1, 2], alcanza: [1, 2], dmg: [5, 8] }] },
    cerbero: { nombre: 'Cerbero de mármol', icono: '🐕', mazmorra: 'jardin', vida: 30, defensa: 2, vel: 9, frente: 1.5,
      ataques: [
        { nombre: 'Tres mordiscos', desde: [1, 2], alcanza: [1, 2], dmg: [3, 5], golpes: 3 },
        { nombre: 'Zarpazo de piedra', desde: [1, 2], alcanza: [1, 2], dmg: [6, 9] }] },
    centauro: { nombre: 'Centauro arquero', icono: '🏹', mazmorra: 'jardin', vida: 26, defensa: 1, vel: 6, frente: 3,
      ataques: [
        { nombre: 'Flecha petrificante', desde: [2, 3, 4], alcanza: [3, 4], dmg: [5, 8], entumece: 2 },
        { nombre: 'Coz de piedra', desde: [1], alcanza: [1, 2], dmg: [6, 9] }] },
    driade: { nombre: 'Dríade marchita', icono: '🌳', mazmorra: 'jardin', vida: 24, defensa: 0, vel: 4, cura: 6, rezo: 'Savia viva', frente: 4,
      ataques: [{ nombre: 'Espina de savia', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [3, 5], veneno: [2, 2], prob: 0.5 }] },
    gargola: { nombre: 'Gárgola mecánica', icono: '🦇', mazmorra: 'jardin', vida: 22, defensa: 3, vel: 8, frente: 2,
      ataques: [
        { nombre: 'Picada', desde: [1, 2, 3], alcanza: [3, 4], dmg: [5, 8], aturde: 0.35 },
        { nombre: 'Garras de bronce', desde: [1, 2], alcanza: [1, 2], dmg: [5, 8] }] },
    satiro: { nombre: 'Sátiro flautista', icono: '🎶', mazmorra: 'jardin', vida: 20, defensa: 0, vel: 5, frente: 4,
      ataques: [{ nombre: 'Notas desafinadas', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [3, 5] }] },
    planidera: { nombre: 'Plañidera de mármol', icono: '😭', mazmorra: 'jardin', vida: 24, defensa: 2, vel: 3, frente: 3.5,
      ataques: [{ nombre: 'Llanto cortante', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dmg: [4, 6] }] },
    hidra: { nombre: 'Hidra del seto', icono: '🐉', mazmorra: 'jardin', vida: 36, defensa: 1, vel: 4, frente: 1.2,
      ataques: [{ nombre: 'Mordiscos de hidra', desde: [1, 2], alcanza: [1, 2], dmg: [5, 8], veneno: [2, 2], prob: 0.4 }] },
    gorgona: { nombre: 'La Gorgona', especialNombre: 'Gran Mirada', icono: '👁', mazmorra: 'jardin', vida: 190, defensa: 2, vel: 5, jefe: true, frente: 1,
      ataques: [
        { nombre: 'Cola de serpiente', desde: [1], alcanza: [1, 2], dmg: [11, 16] },
        { nombre: 'Flecha ofidia', desde: [1], alcanza: [3, 4], dmg: [9, 13], veneno: [2, 2] }] },
  };

  // Cuadrillas: ningún grupo es una mezcla al azar, todos entran con una táctica. Con menos de 4 puestos se toman
  // los primeros de la lista, así que los dos primeros ya tienen que combinar. "desde" es el evento en que aparecen.
  const CUADRILLAS = [
    { desde: 0, nombre: 'Banda de saqueadores', tipos: ['jefe-goblin', 'goblin', 'goblin', 'goblin'] },
    { desde: 0, nombre: 'El muro y el rezo', tipos: ['golem', 'sectario', 'esqueleto', 'sectario'] },
    { desde: 0, nombre: 'Telaraña tras la piedra', tipos: ['golem', 'arana', 'arana', 'sectario'] },
    { desde: 0, nombre: 'Huesos del culto', tipos: ['esqueleto', 'sectario', 'esqueleto', 'golem'] },
    { desde: 2, nombre: 'Bandada de caza', tipos: ['arpia', 'arpia', 'arpia', 'golem'] },
    { desde: 2, nombre: 'Presa arrastrada', tipos: ['arpia', 'golem', 'esqueleto', 'arpia'] },
    { desde: 3, nombre: 'Procesión del sepulturero', tipos: ['sepulturero', 'esqueleto', 'esqueleto', 'golem'] },
    { desde: 3, nombre: 'Nido de la madre', tipos: ['madre-arana', 'arana', 'arana', 'arana'] },
    { desde: 4, nombre: 'Guardia del santuario', tipos: ['golem', 'sectario', 'sepulturero', 'esqueleto'] },
    { desde: 2, nombre: 'La cacería del verdugo', tipos: ['carcelero', 'verdugo', 'tamborilero', 'esqueleto'] },
    { desde: 1, nombre: 'Redoble de saqueo', tipos: ['tamborilero', 'goblin', 'goblin', 'carcelero'] },
  ];
  // Lo que puede traer el sectario al sacrificarse.
  const LLAMADOS = [['jefe-goblin', 'goblin', 'goblin'], ['sepulturero', 'esqueleto', 'esqueleto'], ['madre-arana', 'arana', 'arana'], ['verdugo', 'carcelero', 'tamborilero']];

  const PUERTAS = [
    { arte: 'puerta-piedra', nombre: 'Arco de piedra' },
    { arte: 'puerta-hierro', nombre: 'Reja de hierro' },
    { arte: 'puerta-hueso', nombre: 'Puerta de huesos' },
    { arte: 'puerta-pasillo', nombre: 'Pasillo oscuro' },
  ];
  const SUSURROS = ['Huele a óxido.', 'Se oye un goteo.', 'Corre aire frío.', 'Algo raspa la piedra.', 'Un resplandor tenue.', 'Silencio absoluto.', 'Un murmullo lejano.'];

  // Probabilidad de cada tipo de evento (suman 100).
  const PESOS = [['combate', 66.4], ['tesoro', 9.8], ['bendicion', 8.4], ['maldicion', 8.4], ['fuente', 7]];
  // Las salas sin combate (tesoro, bendición, maldición y fuente) se reparten: nunca juntas y pocas por partida.
  const HALLAZGOS = Object.freeze({ separacion: 2, maximo: 3 }); // combates entre una y otra, y tope en los 10 eventos

  const BENDICIONES = [
    { texto: 'El altar de Ariadna les da fuerza: +2 de daño a todos.', cambio: { daño: 2 } },
    { texto: 'La piedra antigua endurece sus armaduras: +2 de defensa a todos.', cambio: { defensa: 2 } },
    { texto: 'Un viento favorable: +2 de velocidad a todos.', cambio: { velocidad: 2 } },
  ];
  const MALDICIONES = [
    { texto: 'Una niebla roja entumece los brazos: −1 de daño a todos.', cambio: { daño: -1 } },
    { texto: 'El ácido corroe las armaduras: −1 de defensa a todos.', cambio: { defensa: -1 } },
    { texto: 'El suelo se abre en pinchos: todos pierden 6 de vida.', herida: 6 },
  ];
  const TESOROS = [
    { texto: 'Un hilo de oro de Ariadna: todos ganan 5 de vida máxima.', vidaMax: 5 },
    { texto: 'Armas de héroes caídos: +1 de daño a todos.', cambio: { daño: 1 } },
    { texto: 'Un escudo de bronce para cada uno: +1 de defensa.', cambio: { defensa: 1 } },
    { texto: 'Frascos de ambrosía: todos recuperan 12 de vida.', cura: 12 },
  ];

  const MAZMORRAS = {
    minotauro: {
      id: 'minotauro', dificultad: 1.15, nombre: 'El laberinto del Minotauro', carpeta: 'minotauro', recurso: 'cordura',
      jefe: 'minotauro', jefeNombre: 'El Minotauro', iconoJefe: '🐂', fondoJefe: 'fondo-minotauro', fondos: ['fondo-combate', 'fondo-puertas', 'fondo-combate2', 'fondo-combate3', 'fondo-combate4', 'fondo-combate5'],
      tipos: ['esqueleto', 'arana', 'sectario', 'golem', 'goblin', 'arpia', 'carcelero', 'verdugo'], cuadrillas: CUADRILLAS, chaman: true,
      refuerzos: ['esqueleto', 'arana', 'sectario'], refuerzoRespaldo: 'arana',
      puertas: PUERTAS, susurros: SUSURROS, iconoPuerta: '🚪', bendiciones: BENDICIONES, maldiciones: MALDICIONES, tesoros: TESOROS,
      fuente: 'Agua limpia: recuperan la mitad de su vida y los caídos vuelven a levantarse.',
      intro: 'La entrada se cierra a sus espaldas. En algún lugar, algo muge.',
      salaJefe: 'El pasillo desemboca en una sala inmensa. El Minotauro los esperaba.',
      victoria: 'El Minotauro se desploma. El laberinto, por fin, calla.', derrota: 'El laberinto se queda con ellos.',
      sonidoJefe: 'mugido', dividen: 'El laberinto se divide en',
    },
    atlantida: {
      id: 'atlantida', dificultad: 1.22, nombre: 'La ciudad sumergida de Atlántida', carpeta: 'atlantida', recurso: 'oxigeno',
      jefe: 'rey-triton', jefeNombre: 'El Rey Tritón', iconoJefe: '🔱', fondoJefe: 'fondo-jefe', fondos: ['fondo-combate', 'fondo-puertas'],
      tipos: ['triton', 'naga', 'medusa', 'cangrejo', 'sirena', 'anguila', 'rastreador', 'pulpo', 'pez-linterna', 'tiburon', 'buzo', 'morena', 'sacerdotisa'],
      cuadrillas: [
        { desde: 0, nombre: 'Marea de tridentes', tipos: ['triton', 'triton', 'naga', 'medusa'] },
        { desde: 0, nombre: 'Veneno paciente', tipos: ['medusa', 'naga', 'medusa', 'naga'] },
        { desde: 0, nombre: 'Muralla de coral', tipos: ['cangrejo', 'anguila', 'triton', 'sirena'] },
        { desde: 2, nombre: 'Coro ahogado', tipos: ['sirena', 'anguila', 'sirena', 'cangrejo'] },
        { desde: 2, nombre: 'Rastro de sangre', tipos: ['tiburon', 'rastreador', 'anguila', 'tiburon'] },
        { desde: 3, nombre: 'Cacería del abismo', tipos: ['pulpo', 'pez-linterna', 'tiburon', 'rastreador'] },
        { desde: 4, nombre: 'Abrazo venenoso', tipos: ['pulpo', 'naga', 'medusa', 'tiburon'] },
        { desde: 2, nombre: 'El último aliento', tipos: ['buzo', 'morena', 'sacerdotisa', 'sirena'] },
        { desde: 1, nombre: 'Aguas turbias', tipos: ['morena', 'sirena', 'sacerdotisa', 'buzo'] },
      ],
      chaman: false, vigia: true, refuerzos: ['triton', 'medusa', 'anguila'], refuerzoRespaldo: 'medusa',
      puertas: [
        { arte: 'puerta-coral', nombre: 'Arco de coral' },
        { arte: 'puerta-compuerta', nombre: 'Compuerta sellada' },
        { arte: 'puerta-columnas', nombre: 'Pórtico de columnas' },
        { arte: 'puerta-corriente', nombre: 'Corriente oscura' },
      ],
      susurros: ['Burbujas suben del suelo.', 'Se oye un canto lejano.', 'Una corriente fría pasa.', 'Algo raspa el coral.', 'Un resplandor turquesa.', 'Silencio bajo el agua.', 'Un eco metálico.'],
      iconoPuerta: '🌊',
      bendiciones: [
        { texto: 'Un tridente de templo brilla en la penumbra: +2 de daño a todos.', cambio: { daño: 2 } },
        { texto: 'Una concha sagrada los envuelve: +2 de defensa a todos.', cambio: { defensa: 2 } },
        { texto: 'Una corriente favorable los empuja: +2 de velocidad a todos.', cambio: { velocidad: 2 } },
      ],
      maldiciones: [
        { texto: 'Una marea oscura entumece los brazos: −1 de daño a todos.', cambio: { daño: -1 } },
        { texto: 'El agua salada corroe las armaduras: −1 de defensa a todos.', cambio: { defensa: -1 } },
        { texto: 'Un remolino los arrastra contra el coral: todos pierden 6 de vida.', herida: 6 },
      ],
      tesoros: [
        { texto: 'Perlas de Atlántida: todos ganan 5 de vida máxima.', vidaMax: 5 },
        { texto: 'Armas de héroes hundidos: +1 de daño a todos.', cambio: { daño: 1 } },
        { texto: 'Escudos de bronce de la guardia real: +1 de defensa.', cambio: { defensa: 1 } },
        { texto: 'Pócimas de algas: todos recuperan 12 de vida.', cura: 12 },
      ],
      fuente: 'Una cámara de aire intacta: recuperan la mitad de su vida, los caídos se levantan y el oxígeno vuelve a 0.',
      intro: 'Un hechizo les da aire para respirar bajo el mar. Pero no durará para siempre.',
      salaJefe: 'Las puertas del palacio se abren. El Rey Tritón los esperaba.',
      victoria: 'El Rey Tritón se hunde en la oscuridad. Atlántida, por fin, descansa.', derrota: 'El mar se queda con ellos.',
      sonidoJefe: 'golpeFuerte', dividen: 'La ciudad se abre en',
    },
    jardin: {
      id: 'jardin', dificultad: 1.30, nombre: 'El Jardín Petrificado', carpeta: 'jardin', recurso: 'cordura', mirada: true,
      jefe: 'gorgona', jefeNombre: 'La Gorgona', iconoJefe: '🐍', fondoJefe: 'fondo-jefe', fondos: ['fondo-combate', 'fondo-puertas'],
      tipos: ['estatua-hoplita', 'basilisco', 'vibora-coral', 'jardinera', 'escultor', 'raiz-espinosa', 'cerbero', 'centauro', 'driade', 'gargola', 'satiro', 'planidera', 'hidra'],
      cuadrillas: [
        { desde: 0, nombre: 'Estatuas bien regadas', tipos: ['estatua-hoplita', 'jardinera', 'vibora-coral', 'vibora-coral'] },
        { desde: 0, nombre: 'Nido de mármol', tipos: ['basilisco', 'vibora-coral', 'basilisco', 'vibora-coral'] },
        { desde: 0, nombre: 'Poda y riego', tipos: ['escultor', 'basilisco', 'jardinera', 'vibora-coral'] },
        { desde: 2, nombre: 'Jardín que atrapa', tipos: ['raiz-espinosa', 'escultor', 'basilisco', 'jardinera'] },
        { desde: 3, nombre: 'El taller del escultor', tipos: ['basilisco', 'escultor', 'estatua-hoplita', 'jardinera'] },
        { desde: 4, nombre: 'Guardia de la Gorgona', tipos: ['estatua-hoplita', 'raiz-espinosa', 'basilisco', 'jardinera'] },
        { desde: 0, nombre: 'Jauría del centauro', tipos: ['cerbero', 'centauro', 'driade', 'vibora-coral'] },
        { desde: 0, nombre: 'Concierto en el jardín', tipos: ['estatua-hoplita', 'satiro', 'gargola', 'planidera'] },
        { desde: 1, nombre: 'Duelo de plañideras', tipos: ['planidera', 'gargola', 'driade', 'escultor'] },
        { desde: 2, nombre: 'Cabezas del seto', tipos: ['hidra', 'satiro', 'centauro', 'vibora-coral'] },
        { desde: 3, nombre: 'Guardia alada', tipos: ['gargola', 'cerbero', 'centauro', 'planidera'] },
        { desde: 4, nombre: 'Estatuas vivas', tipos: ['hidra', 'estatua-hoplita', 'driade', 'centauro'] },
      ],
      chaman: false, refuerzos: ['vibora-coral', 'basilisco', 'raiz-espinosa'], refuerzoRespaldo: 'vibora-coral',
      puertas: [
        { arte: 'puerta-reja', nombre: 'Reja de las serpientes' },
        { arte: 'puerta-seto', nombre: 'Arco de seto' },
        { arte: 'puerta-estatuas', nombre: 'Portal de las estatuas' },
        { arte: 'puerta-rostro', nombre: 'Rostro de piedra' },
      ],
      susurros: ['Se oye un siseo.', 'Cruje la grava.', 'Huele a flores secas.', 'Una sombra con serpientes.', 'Un resplandor verde.', 'Silencio de mármol.', 'Alguien parece mirar.'],
      iconoPuerta: '🌿',
      bendiciones: [
        { texto: 'Un escudo espejado devuelve la luz: +2 de defensa a todos.', cambio: { defensa: 2 } },
        { texto: 'Una corona de laurel vivo: +2 de daño a todos.', cambio: { daño: 2 } },
        { texto: 'Sandalias aladas de un héroe: +2 de velocidad a todos.', cambio: { velocidad: 2 } },
      ],
      maldiciones: [
        { texto: 'El polvo de mármol pesa en los brazos: −1 de daño a todos.', cambio: { daño: -1 } },
        { texto: 'La humedad del jardín oxida las armaduras: −1 de defensa a todos.', cambio: { defensa: -1 } },
        { texto: 'Un seto de espinas se cierra sobre el grupo: todos pierden 6 de vida.', herida: 6 },
      ],
      tesoros: [
        { texto: 'Frutos de las Hespérides: todos ganan 5 de vida máxima.', vidaMax: 5 },
        { texto: 'Armas de las estatuas: +1 de daño a todos.', cambio: { daño: 1 } },
        { texto: 'Escudos de bronce pulido: +1 de defensa.', cambio: { defensa: 1 } },
        { texto: 'Néctar de una flor viva: todos recuperan 12 de vida.', cura: 12 },
      ],
      fuente: 'La única agua viva del jardín: recuperan la mitad de su vida y los caídos vuelven a levantarse.',
      intro: 'La reja se cierra sola. Entre las estatuas, algo sisea.',
      salaJefe: 'El sendero termina en un templo roto. La Gorgona abre los ojos.',
      victoria: 'La cabeza de la Gorgona cae. El jardín, por fin, vuelve a respirar.', derrota: 'El jardín suma estatuas nuevas.',
      sonidoJefe: 'golpeFuerte', dividen: 'El jardín se abre en',
    },
  };

  // Daños que se repiten cada turno.
  const CONTINUOS = { veneno: '☠ Veneno', sangrado: '🩸 Sangrado', quemadura: '🔥 Quemadura', maldicion: '🕯 Maldición' };
  const nombreContinuo = (v) => CONTINUOS[v.clase].slice(CONTINUOS[v.clase].indexOf(' ') + 1).toLowerCase();

  const entre = (azar, [a, b]) => a + Math.floor(azar() * (b - a + 1));
  const elegir = (azar, lista) => lista[Math.floor(azar() * lista.length)];
  const vivos = (lista) => lista.filter((u) => u.vida > 0);
  const anotar = (e, t) => e.registro.push(t);

  // Azar con semilla (mulberry32). Su estado vive en e.rng, así la partida se puede guardar y retomar idéntica.
  const azarDe = (e) => () => {
    e.rng = (e.rng + 0x6D2B79F5) >>> 0;
    let t = e.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // "azar" puede ser una función (como Math.random) o un número: la semilla de una partida reproducible.
  function crearPartida(heroes, azar = Math.random, mazmorra = 'minotauro') {
    const e = {
      azar: typeof azar === 'function' ? azar : null,
      mazmorra: MAZMORRAS[mazmorra] || MAZMORRAS.minotauro, // reglas y textos de esta mazmorra
      especiales: [],   // ataques especiales de jefe ya lanzados, para que la pantalla los muestre
      movidos: [],      // héroes cambiados de puesto por una habilidad, con su causa (la pantalla lo muestra)
      corriente: 0,     // daño extra que deja un tritón al siguiente enemigo que ataque
      evento: 0, // eventos ya superados
      fase: 'puertas', // puertas | combate | hallazgo | victoria | derrota
      puertas: [],
      hallazgo: null,
      enemigos: [],
      cola: [],
      turno: null,
      pausas: false,    // si es true, cada turno enemigo espera a que la pantalla llame a turnoRival()
      pendiente: null,  // enemigo que está por actuar
      registro: [],
      // Lo que se va anotando para el puntaje.
      marcas: { enemigos: 0, golems: 0, bajas: false, intocable: false, maldiciones: 0, turnosJefe: 0, golpeFinal: 0, herido: false },
      // El orden de la lista es la formación: el primero va al frente (puesto 1).
      heroes: heroes.slice().sort((x, y) => x.puesto - y.puesto).map((h) => ({
        id: h.id, nombre: h.nombre, color: h.color, ataques: h.ataques,
        vida: h.stats.vida, max: h.stats.vida,
        base: { daño: 0, defensa: h.stats.defensa, velocidad: h.stats.velocidad },
        cordura: 0,
        super: 0,
        // Rasgos del héroe (ver heroes.js): rabia, carga doble del supremo y forma de lobo.
        ...(h.rasgos || {}),
        ...(h.lobo ? { lobo: h.lobo.ataques, forma: 'humano' } : {}),
        ...limpio(),
      })),
    };
    if (!e.azar) { e.rng = azar >>> 0; e.azar = azarDe(e); }
    anotar(e, e.mazmorra.intro);
    abrirPuertas(e);
    return e;
  }

  // Los tipos distintos conviven. Repetir uno lo renueva: se queda con el mayor daño y la mayor duración.
  function ponerMal(u, [dano, turnos], clase = 'veneno') {
    let mal = u.males.find((m) => m.clase === clase);
    if (!mal) u.males.push(mal = { clase, dano: 0, turnos: 0 });
    mal.dano = Math.max(mal.dano, dano);
    mal.turnos = Math.max(mal.turnos, turnos);
    return mal;
  }
  const limpio = () => ({ atrapado: 0, anclado: 0, presa: false, petrificado: false, porPerder: 0, deslumbrado: false, respirando: 0, mejoras: [], males: [], escudo: 0, protector: null, protege: 0, trampa: 0, provoca: 0, provocaNueva: false, retado: 0, retador: null, aturdido: false, recargas: {} });

  // Rabia (hombre lobo): gana hasta "rabia" de daño extra mientras más vida pierde.
  const rabiaDe = (u) => (u.rabia ? Math.floor((1 - Math.max(0, u.vida) / u.max) * u.rabia) : 0);

  function valor(u, stat) {
    return u.mejoras.reduce((t, m) => t + (m.cambio[stat] || 0), u.base[stat]) + (stat === 'daño' ? rabiaDe(u) : 0);
  }

  // Forma de lobo: cambia el repertorio de ataques durante unos turnos y luego vuelve a la humana.
  function transformar(e, h, turnos) {
    if (h.forma !== 'humano' || !h.lobo) return;
    h.humano = h.ataques;
    h.ataques = h.lobo;
    h.forma = 'lobo';
    h.formaTurnos = turnos;
    h.formaNueva = true;
    anotar(e, `¡${h.nombre} se transforma en lobo! Durante ${turnos} turnos solo desgarra y desangra.`);
  }
  function volverHumano(e, h) {
    if (h.forma !== 'lobo') return;
    h.ataques = h.humano;
    delete h.humano;
    h.forma = 'humano';
    h.formaTurnos = 0;
    h.formaNueva = false;
    if (e) anotar(e, `${h.nombre} recupera su forma humana.`);
  }

  function abrirPuertas(e) {
    e.fase = 'puertas';
    const cuantas = 2 + Math.floor(e.azar() * 3);
    const libres = e.mazmorra.puertas.slice();
    const susurros = e.mazmorra.susurros.slice();
    e.puertas = [];
    for (let i = 0; i < cuantas; i++) {
      const p = libres.splice(Math.floor(e.azar() * libres.length), 1)[0];
      const s = susurros.splice(Math.floor(e.azar() * susurros.length), 1)[0];
      e.puertas.push({ ...p, susurro: s });
    }
  }

  // El evento se sortea al cruzar la puerta.
  function entrar(e, indice) {
    if (e.fase !== 'puertas' || !e.puertas[indice]) return false;
    let tirada = e.azar() * 100;
    let [tipo] = PESOS.find(([, peso]) => (tirada -= peso) < 0) || PESOS[0];
    const salas = e.salas || (e.salas = []); // las partidas guardadas de antes no la traen
    const reciente = salas.slice(-HALLAZGOS.separacion).some((s) => s !== 'combate');
    if (reciente || salas.filter((s) => s !== 'combate').length >= HALLAZGOS.maximo) tipo = 'combate';
    salas.push(tipo);
    if (tipo === 'combate') empezarCombate(e, grupoAlAzar(e));
    else hallar(e, tipo);
    return true;
  }

  function grupoAlAzar(e) {
    // Más enemigos cuanto más adentro y cuanto más grande es el grupo.
    const tope = Math.min(4, e.heroes.length, e.evento < 3 ? 2 : e.evento < 7 ? 3 : 4);
    const cuantos = Math.max(1, tope - (e.azar() < 0.4 ? 1 : 0));
    e.cuadrilla = null;
    if (e.mazmorra.chaman && e.evento >= 3 && e.azar() < 0.12) return ['chaman-goblin'];
    if (e.mazmorra.vigia && e.evento >= 3 && e.azar() < 0.12) return ['rastreador'];
    if (cuantos === 1) return [elegir(e.azar, e.mazmorra.tipos)];
    const cuadrilla = elegirCuadrilla(e);
    e.cuadrilla = cuadrilla.nombre;
    return cuadrilla.tipos.slice(0, cuantos);
  }

  // No se repite la táctica del combate anterior.
  function elegirCuadrilla(e) {
    const posibles = e.mazmorra.cuadrillas.filter((c) => c.desde <= e.evento && c.nombre !== e.ultima);
    const cuadrilla = elegir(e.azar, posibles);
    e.ultima = cuadrilla.nombre;
    return cuadrilla;
  }

  function crearEnemigo(e, tipo, id) {
    const base = ENEMIGOS[tipo];
    // El jefe se ajusta al tamaño del grupo.
    const escala = base.jefe ? 0.35 + 0.1625 * e.heroes.length : 1;
    const vida = Math.round(base.vida * escala * e.mazmorra.dificultad);
    return { ...base, id, tipo, vida, max: vida, fuerza: 0, marca: 0, ciego: 0, aturdido: false, males: [], turnos: 0, danoMult: 1, especial: base.jefe ? 0 : null };
  }

  // Coloca a un recién llegado según su papel: los de pelea delante, los que apoyan detrás.
  function formar(e, nuevo) {
    const i = e.enemigos.findIndex((x) => x.vida > 0 && x.frente > nuevo.frente);
    if (i < 0) e.enemigos.push(nuevo); else e.enemigos.splice(i, 0, nuevo);
  }

  // Suma un monstruo, si queda alguno de los 4 puestos libre.
  function invocar(e, tipo) {
    if (vivos(e.enemigos).length >= 4) return null;
    const nuevo = crearEnemigo(e, tipo, `invocado-${e.enemigos.length}`);
    formar(e, nuevo);
    return nuevo;
  }

  // Al empezar cada ronda: se alzan los esqueletos y, si la pelea se alarga, llegan refuerzos.
  function nuevaRonda(e) {
    e.ronda += 1;
    if (e.enemigos.some((x) => x.jefe) || !vivos(e.enemigos).length) return;
    if (e.evento >= PROFUNDO) {
      e.enemigos.filter((x) => x.tipo === 'esqueleto' && x.vida <= 0 && !x.alzado).forEach((x) => {
        if (vivos(e.enemigos).length >= 4) return;
        Object.assign(x, { vida: Math.ceil(x.max / 2), alzado: true, males: [], aturdido: false, marca: 0, ciego: 0 });
        anotar(e, `Huesos inquietos: ${x.nombre} vuelve a levantarse.`);
      });
    }
    if (e.ronda >= REFUERZO && (e.ronda - REFUERZO) % 3 === 0 && vivos(e.enemigos).length < Math.min(4, e.heroes.length)) {
      // Acuden compañeros de la misma táctica (nunca quien la encabeza).
      const equipo = e.mazmorra.cuadrillas.find((c) => c.nombre === e.cuadrilla);
      const presentes = vivos(e.enemigos).map((x) => x.tipo);
      const otros = equipo ? equipo.tipos.slice(1) : e.mazmorra.refuerzos.filter((t) => !presentes.includes(t));
      const nuevo = crearEnemigo(e, elegir(e.azar, otros.length ? otros : [e.mazmorra.refuerzoRespaldo]), `refuerzo-${e.ronda}`);
      formar(e, nuevo);
      anotar(e, `El ruido atrae refuerzos: ${nuevo.nombre}.`);
    }
  }

  function hallar(e, tipo) {
    let titulo;
    let dato;
    if (tipo === 'tesoro') { titulo = 'Tesoro'; dato = elegir(e.azar, e.mazmorra.tesoros); }
    if (tipo === 'bendicion') { titulo = 'Bendición'; dato = elegir(e.azar, e.mazmorra.bendiciones); }
    if (tipo === 'maldicion') { titulo = 'Maldición'; dato = elegir(e.azar, e.mazmorra.maldiciones); }
    if (tipo === 'fuente') { titulo = 'Fuente'; dato = { texto: e.mazmorra.fuente, fuente: true }; }

    e.heroes.forEach((h) => {
      if (dato.fuente) {
        h.vida = Math.min(h.max, h.vida + Math.ceil(h.max / 2));
        if (e.mazmorra.recurso === 'oxigeno') h.cordura = 0; // la cámara de aire los renueva
      }
      if (h.vida <= 0) return;
      if (dato.cambio) Object.entries(dato.cambio).forEach(([k, v]) => { h.base[k] += v; });
      if (dato.vidaMax) { h.max += dato.vidaMax; h.vida += dato.vidaMax; }
      if (dato.cura) h.vida = Math.min(h.max, h.vida + dato.cura);
      if (dato.herida) h.vida = Math.max(1, h.vida - dato.herida);
    });
    if (tipo === 'maldicion') e.marcas.maldiciones += 1;
    e.fase = 'hallazgo';
    e.hallazgo = { tipo, titulo, texto: dato.texto };
    anotar(e, `${titulo}: ${dato.texto}`);
  }

  function continuar(e) {
    if (e.fase !== 'hallazgo') return false;
    superar(e);
    return true;
  }

  function superar(e) {
    e.evento += 1;
    e.heroes.forEach((h) => { h.cordura = Math.max(0, h.cordura - CORDURA.alivio); });
    if (e.evento >= EVENTOS) {
      anotar(e, e.mazmorra.salaJefe);
      empezarCombate(e, [e.mazmorra.jefe]);
    } else abrirPuertas(e);
  }

  function empezarCombate(e, tipos) {
    e.fase = 'combate';
    e.marcas.herido = false;
    e.corriente = 0;
    e.ronda = 0;
    e.enemigos = tipos.slice().sort((x, y) => ENEMIGOS[x].frente - ENEMIGOS[y].frente)
      .map((tipo, i) => crearEnemigo(e, tipo, `${tipo}-${i}`));
    anotar(e, `¡Combate!${e.cuadrilla && !tipos.includes('chaman-goblin') ? ` ${e.cuadrilla}:` : ''} ${e.enemigos.map((x) => x.nombre).join(', ')}.`);
    if (tipos.length === 1 && tipos[0] === 'chaman-goblin') {
      const chaman = e.enemigos.pop();
      const cuadrilla = elegirCuadrilla(e);
      e.cuadrilla = cuadrilla.nombre;
      cuadrilla.tipos.slice(0, 3).forEach((tipo) => invocar(e, tipo));
      anotar(e, `El Chamán goblin usa Llamada de los amuletos (${cuadrilla.nombre}): ${e.enemigos.map((x) => x.nombre).join(', ')}.`);
      e.enemigos.push(chaman);
    }
    // Dar aviso: el rastreador que llega solo llama siempre a los mismos tres; el cangrejo queda delante y la sacerdotisa al fondo.
    if (tipos.length === 1 && tipos[0] === 'rastreador') {
      const llegan = ['cangrejo', 'pez-linterna', 'sacerdotisa'].map((tipo) => invocar(e, tipo));
      anotar(e, `${ENEMIGOS.rastreador.nombre} usa Dar aviso: detecta al grupo y llama a ${llegan.map((x) => x.nombre).join(', ')}.`);
    }
    e.cola = [];
    avanzar(e);
  }

  const unidad = (e, id) => e.heroes.find((u) => u.id === id) || e.enemigos.find((u) => u.id === id);

  // Puesto = lugar entre los que siguen en pie de su bando (al caer alguien, los de atrás avanzan).
  const bando = (e, u) => (e.heroes.includes(u) ? e.heroes : e.enemigos);
  const puesto = (e, u) => vivos(bando(e, u)).indexOf(u) + 1;
  // El jefe es tan grande que cualquier alcance lo toca.
  const alAlcance = (e, u, alcanza) => u.jefe || !alcanza || alcanza.includes(puesto(e, u));

  // Cuando una habilidad cambia la formación del grupo: se anota con su causa y se avisa a la pantalla.
  const formacion = (e) => new Map(vivos(e.heroes).map((h) => [h.id, puesto(e, h)]));
  function avisarFormacion(e, antes, principal, texto, textoOtros) {
    vivos(e.heroes).forEach((h) => {
      const desde = antes.get(h.id);
      const a = puesto(e, h);
      if (desde === undefined || desde === a) return;
      const causa = h === principal ? texto : textoOtros;
      anotar(e, `${h.nombre} ${causa} (puesto ${desde} → ${a}).`);
      e.movidos.push({ id: h.id, desde, a, texto: causa });
    });
  }

  // Basilisco en juego: cada héroe que recibe un golpe queda anclado hasta el final de su próximo turno. Un anclado no se
  // mueve ni lo mueven (ni sus compañeros pasan por delante de él), y tampoco puede huir de la Mirada de la Gorgona.
  const hayBasilisco = (e) => vivos(e.enemigos).some((x) => x.tipo === 'basilisco');

  // Cambia de lugar con el vecino en pie: -1 hacia el frente, +1 hacia atrás.
  function desplazar(e, u, paso, forzar = false) {
    const lista = bando(e, u);
    const otro = vivos(lista)[puesto(e, u) - 1 + paso];
    if (!otro) return false;
    if (!forzar && e.fase === 'combate' && (u.anclado > 0 || otro.anclado > 0)) return false;
    const i = lista.indexOf(u);
    const j = lista.indexOf(otro);
    [lista[i], lista[j]] = [lista[j], lista[i]];
    return true;
  }

  // Mover en combate gasta el turno. Frente a las puertas es gratis.
  function mover(e, id, paso) {
    const u = unidad(e, id);
    if (!u || u.vida <= 0 || (e.fase === 'combate' && e.turno !== id)) return false;
    if (u.atrapado > 0 && e.fase === 'combate') return false; // los tentáculos no lo sueltan
    if (u.anclado > 0 && e.fase === 'combate') return false; // el Basilisco lo clavó al suelo
    if (!['combate', 'puertas', 'hallazgo'].includes(e.fase) || !desplazar(e, u, paso)) return false;
    if (e.fase === 'combate') {
      anotar(e, `${u.nombre} ${paso < 0 ? 'avanza' : 'retrocede'} al puesto ${puesto(e, u)}.`);
      finDeTurno(e, u);
    }
    return true;
  }

  function pasar(e) {
    if (e.fase !== 'combate' || !e.turno) return false;
    const u = unidad(e, e.turno);
    anotar(e, `${u.nombre} espera.`);
    finDeTurno(e, u);
    return true;
  }

  const oxigeno = (e) => e.mazmorra.recurso === 'oxigeno';
  const loco = (u) => u.cordura >= CORDURA.max && !u.respirando;
  // Héroe que no juega su turno: enloquecido (laberinto) o subiendo a tomar aire (Atlántida).
  const descontrol = (u) => loco(u) || u.respirando > 0;

  // "recibido": la carga viene de un golpe sufrido (algunos héroes cargan el doble).
  function cargarSuper(h, cuanto, recibido = false) {
    if (h.vida > 0) h.super = Math.min(SUPER.max, h.super + (recibido && h.cargaDoble ? cuanto * 2 : cuanto));
  }

  function perderCordura(e, h, cuanto) {
    if (loco(h) || h.respirando > 0 || h.vida <= 0) return;
    // Contra un jefe final la cordura sube un 30 % más despacio.
    if (e.enemigos.some((x) => x.jefe)) cuanto = Math.max(1, Math.round(cuanto * CORDURA.factorJefe));
    h.cordura = Math.min(CORDURA.max, h.cordura + cuanto);
    if (h.cordura < CORDURA.max) return;
    if (oxigeno(e)) {
      h.respirando = OXIGENO.turnosPerdidos;
      anotar(e, `¡${h.nombre} se queda sin aire!`);
    } else anotar(e, `¡${h.nombre} pierde la cordura!`);
  }

  // Turno perdido de un héroe sin aire: sube a la superficie y, tras el último, regresa con el indicador a la mitad.
  function respirar(e, h) {
    cerrarTurno(e, h); // mientras respira no suma más presión
    h.respirando -= 1;
    if (h.respirando > 0) anotar(e, `${h.nombre} sube a la superficie a tomar aire.`);
    else {
      h.cordura = OXIGENO.alRegresar;
      anotar(e, `${h.nombre} toma aire y regresa a la lucha con el oxígeno al ${OXIGENO.alRegresar} %.`);
    }
  }

  // Turno de un héroe enloquecido: golpea a cualquiera, incluso a sí mismo.
  function delirar(e, h) {
    const golpes = h.ataques.filter((a) => a.fx.dmg && !a.super);
    const ataque = golpes.length ? elegir(e.azar, golpes) : { nombre: 'Golpe de laúd', fx: { dmg: [1, 3] } };
    const blanco = elegir(e.azar, [...vivos(e.heroes), ...vivos(e.enemigos)]);
    const propio = e.heroes.includes(blanco);
    const reduccion = propio ? Math.floor(Math.max(0, valor(blanco, 'defensa')) / 3) : blanco.defensa;
    const dano = Math.max(1, entre(e.azar, ataque.fx.dmg) + valor(h, 'daño') - reduccion);
    blanco.vida = Math.max(0, blanco.vida - dano);
    if (propio) e.marcas.herido = true;
    anotar(e, `${h.nombre}, enloquecido, usa ${ataque.nombre} contra ${blanco === h ? 'sí mismo' : blanco.nombre}: ${dano} de daño.`);
    if (blanco.vida === 0) anotar(e, `${blanco.nombre} cae.`);
    if (blanco.jefe && blanco.vida === 0) e.marcas.golpeFinal = dano;
  }

  function finDeTurno(e, actor, usado) {
    cerrarTurno(e, actor, usado);
    avanzar(e);
  }

  function cerrarTurno(e, actor, usado) {
    perderCordura(e, actor, CORDURA.porTurno);
    if (usado && usado.super) actor.super = 0;
    else cargarSuper(actor, SUPER.porTurno);
    if (e.enemigos.some((x) => x.jefe)) e.marcas.turnosJefe += 1;
    if (actor.atrapado > 0) actor.atrapado -= 1;
    if (actor.anclado > 0) actor.anclado -= 1;
    if (!actor.atrapado) actor.presa = false;
    if (actor.retado > 0) actor.retado -= 1;
    Object.keys(actor.recargas).forEach((k) => { actor.recargas[k] -= 1; });
    if (usado && usado.fx.recarga) actor.recargas[usado.nombre] = usado.fx.recarga;
    actor.mejoras = actor.mejoras.filter((m) => (m.nueva ? !(m.nueva = false) : --m.dura > 0));
    if (actor.provoca > 0) { if (actor.provocaNueva) actor.provocaNueva = false; else actor.provoca -= 1; }
    if (actor.forma === 'lobo') {
      if (actor.formaNueva) actor.formaNueva = false;
      else if (--actor.formaTurnos <= 0) volverHumano(e, actor);
    }
    e.turno = null;
  }

  const ordenar = (e) => {
    const velocidad = (u) => (u.base ? valor(u, 'velocidad') : u.vel);
    return [...vivos(e.heroes), ...vivos(e.enemigos)].sort((a, b) => velocidad(b) - velocidad(a));
  };

  // Para la línea de tiempo: lo que queda de esta ronda y la siguiente.
  function linea(e) {
    if (e.fase !== 'combate') return { ahora: [], despues: [] };
    const ahora = [e.turno, ...e.cola].map((id) => unidad(e, id)).filter((u) => u && u.vida > 0);
    return { ahora, despues: ordenar(e) };
  }

  // Se llama una sola vez, al acabar cada combate.
  function contar(e) {
    const caidos = e.enemigos.filter((x) => x.vida <= 0 && !x.sacrificado); // quien se sacrificó no lo venció el grupo
    e.marcas.golems += caidos.filter((x) => x.tipo === 'golem').length;
    e.marcas.enemigos += caidos.filter((x) => x.tipo !== 'golem' && !x.jefe).length;
    if (e.heroes.some((h) => h.vida <= 0)) e.marcas.bajas = true;
  }

  const MULTIPLICADOR = { 1: 3, 2: 1.8, 3: 1.3, 4: 1 };

  function puntaje(e) {
    const m = e.marcas;
    const gano = e.fase === 'victoria';
    const enPie = vivos(e.heroes);
    const lineas = [];
    const sumar = (texto, puntos) => { if (puntos > 0) lineas.push({ texto, puntos }); };
    sumar(`Eventos superados (${e.evento})`, e.evento * 100);
    sumar(`Enemigos vencidos (${m.enemigos + m.golems})`, m.enemigos * 50 + m.golems * 80);
    if (gano) {
      sumar(e.mazmorra.jefeNombre, 1000);
      sumar(`Héroes en pie (${enPie.length})`, enPie.length * 200);
      sumar('Vida restante', enPie.reduce((t, h) => t + h.vida, 0) * 3);
      sumar('Rapidez contra el jefe', 500 - m.turnosJefe * 20);
    }
    const logros = [];
    const logro = (si, nombre, puntos) => { if (si) { logros.push({ nombre, puntos }); sumar(`Logro: ${nombre}`, puntos); } };
    logro(gano && !m.bajas, 'Sin bajas', 500);
    logro(m.intocable, 'Intocable', 150);
    logro(gano && m.maldiciones >= 2, 'Maldito y vencedor', 400);
    logro(gano && m.golpeFinal >= 12, 'Matadioses', 300);
    const multiplicador = MULTIPLICADOR[e.heroes.length] || 1;
    const total = Math.round(lineas.reduce((t, l) => t + l.puntos, 0) * multiplicador);
    return { total, lineas, logros, multiplicador };
  }

  function terminarSiCorresponde(e) {
    if (!hayBasilisco(e)) e.heroes.forEach((h) => { h.anclado = 0; });
    if (!vivos(e.heroes).length) {
      contar(e);
      e.fase = 'derrota';
      e.turno = null;
      anotar(e, e.mazmorra.derrota);
      return true;
    }
    // Jardín: si todos los que siguen vivos son estatuas, nadie puede actuar ni romper la piedra y la ronda está perdida.
    if (e.mazmorra.mirada && vivos(e.heroes).every((h) => h.petrificado)) {
      contar(e);
      e.fase = 'derrota';
      e.turno = null;
      e.motivoDerrota = 'Todos los héroes que seguían en pie quedaron petrificados: sin nadie que pueda moverse, la Mirada de la Gorgona gana la ronda.';
      anotar(e, e.motivoDerrota);
      anotar(e, e.mazmorra.derrota);
      return true;
    }
    if (!vivos(e.enemigos).length) {
      e.turno = null;
      const jefe = e.enemigos.some((x) => x.jefe);
      contar(e);
      if (!jefe && !e.marcas.herido) e.marcas.intocable = true;
      e.heroes.forEach((h) => {
        volverHumano(null, h);
        Object.assign(h, limpio()); // la vida no se recupera entre fases
      });
      if (jefe) {
        e.fase = 'victoria';
        anotar(e, e.mazmorra.victoria);
      } else {
        e.fase = 'hallazgo';
        e.hallazgo = { tipo: 'triunfo', titulo: 'Victoria', texto: 'Siguen adelante con sus heridas: aquí nadie se recupera solo.' };
      }
      return true;
    }
    return false;
  }

  // Convertido en estatua: no actúa, pero la piedra lo protege. "porPerder" son los turnos que aún le faltan por perder
  // (si se petrifica justo al empezar su turno, ese ya cuenta). Petrificarse suelta el anclaje del Basilisco: es lo único que lo rompe.
  function petrificar(h, porPerder) {
    h.petrificado = true;
    h.anclado = 0;
    h.porPerder = porPerder;
    h.mejoras = h.mejoras.filter((m) => !m.piedra);
    h.mejoras.push({ cambio: { defensa: MIRADA.defensa }, dura: 99, nueva: false, piedra: true });
  }
  function despetrificar(h) {
    h.petrificado = false;
    h.mejoras = h.mejoras.filter((m) => !m.piedra);
  }

  // La estatua sale despedida al último puesto; ni el anclaje de un compañero lo impide.
  function arrojarAlFondo(e, h) {
    const antes = formacion(e);
    while (desplazar(e, h, 1, true));
    avisarFormacion(e, antes, h, 'es arrojado al fondo convertido en piedra', `avanza un puesto: ${h.nombre} fue arrojado al fondo hecho piedra`);
  }

  // La Mirada de la Gorgona sobre quien va delante. Devuelve true si lo dejó de piedra y pierde el turno.
  function mirada(e, h) {
    if (!e.mazmorra.mirada || puesto(e, h) !== 1) return false;
    const dado = 1 + Math.floor(e.azar() * MIRADA.dado);
    anotar(e, `Dado de la Mirada (${h.nombre}): ${dado} de ${MIRADA.dado}.`);
    if (!MIRADA.caras.includes(dado)) return false;
    if (!h.atrapado && !h.anclado && vivos(e.heroes).length > 1) {
      const antes = formacion(e);
      while (desplazar(e, h, 1));
      // Un compañero anclado le puede cerrar el paso: huye hasta donde llegue; si ni siquiera deja el frente, es piedra.
      if (puesto(e, h) !== 1) {
        const hastaElFondo = puesto(e, h) === vivos(e.heroes).length;
        anotar(e, `La Mirada de la Gorgona asoma tras los enemigos: ${h.nombre} huye para no volverse piedra${hastaElFondo ? '' : `, pero un compañero anclado le cierra el paso en el puesto ${puesto(e, h)}`}.`);
        avisarFormacion(e, antes, h, 'huye de la Mirada de la Gorgona', `avanza un puesto: ${h.nombre} huyó hacia el fondo`);
        return false;
      }
    }
    const causa = h.anclado ? 'está anclado por el Basilisco y no puede huir' : h.atrapado ? 'está atrapado y no puede huir' : 'no puede huir';
    petrificar(h, MIRADA.piedra - 1); // este turno ya lo pierde
    anotar(e, `La Mirada de la Gorgona alcanza a ${h.nombre}, que ${causa}: queda petrificado: pierde el turno y será piedra ${MIRADA.piedra} turnos.`);
    arrojarAlFondo(e, h);
    return true;
  }

  // Resuelve turnos hasta que le toque elegir a un héroe.
  function avanzar(e) {
    while (e.fase === 'combate' && !terminarSiCorresponde(e)) {
      panico(e);
      estela(e);
      soltarRetados(e);
      if (!e.cola.length) { nuevaRonda(e); e.cola = ordenar(e).map((u) => u.id); }
      const u = unidad(e, e.cola.shift());
      if (!u || u.vida <= 0) continue;
      // Los héroes enloquecidos actúan solos, igual que los enemigos.
      if (e.pausas && (!u.base || descontrol(u)) && e.permitido !== u.id) {
        if (u.jefe) cargarJefe(e, u);
        e.cola.unshift(u.id);
        e.pendiente = u.id;
        return;
      }
      e.permitido = null;

      if (u.males.length) {
        u.males.forEach((m) => {
          if (u.vida <= 0) return;
          u.vida = Math.max(0, u.vida - m.dano);
          m.turnos -= 1;
          anotar(e, `${u.nombre} sufre ${m.dano} de daño por ${nombreContinuo(m)} (${m.turnos ? `quedan ${m.turnos}` : 'se disipa'}).`);
        });
        u.males = u.males.filter((m) => m.turnos > 0);
        if (u.vida <= 0) { anotar(e, `${u.nombre} cae.`); continue; }
      }
      if (u.base && u.petrificado) {
        if (u.porPerder > 0) {
          u.porPerder -= 1;
          anotar(e, `${u.nombre} sigue de piedra y pierde el turno.`);
          cerrarTurno(e, u);
          continue;
        }
        despetrificar(u);
        anotar(e, `${u.nombre} rompe la piedra y vuelve a la lucha.`);
      }
      if (u.base && u.respirando > 0) { respirar(e, u); continue; }
      if (u.aturdido) {
        u.aturdido = false;
        u.cargaHecha = false;
        anotar(e, `${u.nombre} pierde el turno.`);
        continue;
      }
      if (u.base && mirada(e, u)) { cerrarTurno(e, u); continue; }
      if (u.base && loco(u)) {
        delirar(e, u);
        cerrarTurno(e, u);
        continue;
      }
      if (u.base) {
        e.turno = u.id;
        return;
      }
      turnoEnemigo(e, u);
    }
  }

  // Ejecuta el turno del enemigo que estaba esperando.
  function turnoRival(e) {
    if (e.fase !== 'combate' || !e.pendiente) return false;
    e.permitido = e.pendiente;
    e.pendiente = null;
    avanzar(e);
    return true;
  }

  // El jefe junta carga cada turno; al llenarse lanza su especial. El Maremoto ocupa el turno; la Furia no.
  // La carga se suma una vez por turno, ya sea al anunciarlo (la pantalla necesita saberlo) o al actuar.
  function cargarJefe(e, en) {
    if (en.cargaHecha) return;
    en.cargaHecha = true;
    en.especial = Math.min(ESPECIAL.max, en.especial + entre(e.azar, [ESPECIAL.minimo, ESPECIAL.maximo]));
  }

  function especialDelJefe(e, en) {
    cargarJefe(e, en);
    en.cargaHecha = false;
    if (en.especial < ESPECIAL.max) return false;
    en.especial = 0;
    if (en.tipo === 'minotauro') {
      en.danoMult = Math.round(en.danoMult * ESPECIAL.furia * 100) / 100;
      e.especiales.push({ id: en.id, tipo: 'furia' });
      anotar(e, `Furia del Minotauro: sus ojos se inyectan de rojo y su daño aumenta un 20 % para siempre (x${en.danoMult}).`);
    } else if (en.tipo === 'gorgona') {
      e.especiales.push({ id: en.id, tipo: 'granMirada' });
      const alcanzados = vivos(e.heroes).slice(0, 2);
      alcanzados.forEach((h) => petrificar(h, MIRADA.piedra));
      anotar(e, `Gran Mirada: la Gorgona petrifica a ${alcanzados.map((h) => h.nombre).join(' y a ')}. Serán piedra ${MIRADA.piedra} turnos.`);
      alcanzados.forEach((h) => arrojarAlFondo(e, h));
      return 'granMirada';
    } else {
      e.especiales.push({ id: en.id, tipo: 'maremoto' });
      anotar(e, 'Maremoto: el Rey Tritón levanta una ola gigante que golpea a todo el grupo.');
      vivos(e.heroes).forEach((h) => {
        const dano = Math.max(1, Math.round(h.vida * ESPECIAL.maremoto));
        h.vida = Math.max(0, h.vida - dano);
        e.marcas.herido = true;
        perderCordura(e, h, Math.ceil(dano * CORDURA.porDano));
        cargarSuper(h, Math.ceil(dano * SUPER.porDano), true);
        anotar(e, `El maremoto arrastra a ${h.nombre}: ${dano} (el 20 % de su vida actual).`);
        if (h.vida === 0) anotar(e, `${h.nombre} cae.`);
      });
    }
    return en.tipo === 'minotauro' ? 'furia' : 'maremoto';
  }

  // Si ya estaba atrapado solo se renueva: la defensa no baja dos veces.
  function encadenar(h, turnos) {
    h.atrapado = turnos;
    h.mejoras = h.mejoras.filter((m) => !m.atrapa);
    h.mejoras.push({ cambio: { defensa: -2 }, dura: turnos, nueva: false, atrapa: true });
  }

  // Presa para el verdugo: si quien enganchó sigue en el puesto 1, queda marcado y se le renueva la cadena.
  function marcarPresa(e, en) {
    const h = en.enganchado && vivos(e.heroes).find((x) => x.id === en.enganchado);
    en.enganchado = null;
    if (!h || puesto(e, h) !== 1) return;
    h.presa = true;
    encadenar(h, 2);
    anotar(e, `Presa para el verdugo: ${h.nombre} sigue al frente y queda marcado como presa, encadenado 2 turnos.`);
  }

  function turnoEnemigo(e, en) {
    en.turnos += 1;
    marcarPresa(e, en);
    const especial = en.jefe && especialDelJefe(e, en);
    if (en.tipo === 'sectario' && vivos(e.enemigos).length === 1 && e.azar() < SACRIFICIO) { sacrificar(e, en); return; }
    // El Maremoto y la Gran Mirada son en sí la acción del turno.
    if (!['maremoto', 'granMirada'].includes(especial)) atacarEnTurno(e, en);
    habilidades(e, en);
  }

  // Habilidades: se activan solas cuando se cumple su condición y no le quitan el turno al enemigo.
  function habilidades(e, en) {
    if (en.vida <= 0) return;
    const segundo = en.turnos % 2 === 1; // turno por medio, desde el primero
    // Solo cura a otros: un sanador que se curara a sí mismo podría alargar la pelea sin fin.
    const herido = en.cura && segundo && vivos(e.enemigos).find((x) => x !== en && x.vida < x.max - 5);
    if (herido) {
      herido.vida = Math.min(herido.max, herido.vida + en.cura);
      anotar(e, `${en.nombre} usa ${en.rezo || 'Plegaria al toro'} y cura a ${herido.nombre}.`);
      // El rezo del sectario además limpia los estados del herido.
      if ((en.tipo === 'sectario' || en.tipo === 'driade') && (herido.males.length || herido.aturdido || herido.ciego || herido.marca)) {
        Object.assign(herido, { males: [], aturdido: false, ciego: 0, marca: 0 });
        anotar(e, `${herido.nombre} se limpia de sus estados.`);
      }
    }
    // El tamborilero redobla mientras tenga a quién enardecer.
    if (en.tipo === 'tamborilero' && segundo && (en.ritmo || 0) < SINERGIA.redobleMax && vivos(e.enemigos).length > 1) {
      en.ritmo = (en.ritmo || 0) + SINERGIA.redoble;
      anotar(e, `${en.nombre} usa Redoble de guerra: sus aliados pegan +${en.ritmo} mientras siga en pie.`);
    }
    if (en.tipo === 'rey-triton' && en.turnos % 4 === 0) {
      anotar(e, 'El Rey Tritón usa Marea alta: la marea sube y a todos les falta el aire.');
      vivos(e.heroes).forEach((h) => perderCordura(e, h, 20));
    }
    if (en.tipo === 'minotauro' && en.turnos % 4 === 0) {
      en.fuerza += 1;
      anotar(e, 'El Minotauro usa Bramido: su furia crece.');
    }
    // Melodía embriagadora: la flauta del sátiro nubla a un héroe y le sube la cordura.
    if (en.tipo === 'satiro' && segundo && vivos(e.heroes).length) {
      const h = elegir(e.azar, vivos(e.heroes));
      anotar(e, `${en.nombre} usa Melodía embriagadora: ${h.nombre} se pierde en la música.`);
      perderCordura(e, h, JARDIN.melodia);
    }
    // Lamento: el llanto de la plañidera apaga el ánimo de todo el grupo.
    if (en.tipo === 'planidera' && en.turnos % 3 === 0) {
      vivos(e.heroes).forEach((h) => {
        h.mejoras = h.mejoras.filter((m) => !m.lamento); // se renueva, no se acumula
        h.mejoras.push({ cambio: { daño: -2 }, dura: JARDIN.lamento, nueva: false, lamento: true });
      });
      anotar(e, `${en.nombre} usa Lamento: todo el grupo pierde 2 de daño durante ${JARDIN.lamento} turnos.`);
    }
    // Cabezas nuevas: cada vez que la hidra recibe daño le crece una cabeza, y con ella +1 de daño.
    if (en.tipo === 'hidra') {
      const antes = en.ultimaVida ?? en.max;
      en.ultimaVida = en.vida;
      if (en.vida < antes && en.fuerza < JARDIN.cabezas) {
        en.fuerza += 1;
        anotar(e, `${en.nombre} usa Cabezas nuevas: le crece otra cabeza (${3 + en.fuerza}), +1 de daño.`);
      }
    }
    // Cabellera sibilante: las serpientes de la Gorgona muerden a todo el grupo.
    if (en.tipo === 'gorgona' && en.turnos % 4 === 0) {
      vivos(e.heroes).forEach((h) => ponerMal(h, JARDIN.nido));
      anotar(e, 'La Gorgona usa Cabellera sibilante: sus serpientes envenenan a todo el grupo.');
    }
    invocarApoyo(e, en);
  }

  function atacarEnTurno(e, en) {
    if (en.tipo === 'gorgona' && en.turnos % 3 === 0) {
      anotar(e, 'La Gorgona usa Coletazo sobre todo el grupo.');
      vivos(e.heroes).forEach((h) => golpear(e, en, h, { dmg: [6, 9] }));
      return;
    }
    if (en.tipo === 'rey-triton' && en.turnos % 3 === 0) {
      anotar(e, 'El Rey Tritón usa Ola de presión sobre todo el grupo.');
      vivos(e.heroes).forEach((h) => golpear(e, en, h, { dmg: [5, 8], aire: 15 }));
      return;
    }
    if (en.tipo === 'minotauro' && en.turnos % 3 === 0) {
      anotar(e, 'El Minotauro usa Embestida brutal: golpea a todo el grupo y rompe la formación.');
      const primero = vivos(e.heroes)[0];
      vivos(e.heroes).forEach((h) => golpear(e, en, h, { dmg: [7, 11] }));
      if (primero.vida > 0) {
        const antes = formacion(e);
        while (desplazar(e, primero, 1));
        avisarFormacion(e, antes, primero, 'sale despedido al fondo por la embestida del Minotauro', 'avanza un puesto: el Minotauro despidió al de delante');
      }
      return;
    }
    const posibles = en.ataques.filter((a) => a.desde.includes(puesto(e, en)));
    if (!posibles.length) {
      desplazar(e, en, -1);
      anotar(e, `${en.nombre} avanza.`);
      return;
    }
    // El desafío solo se lanza si nadie está ya desafiado.
    const reto = posibles.find((a) => a.reta);
    let ataque = reto && !vivos(e.heroes).some((h) => h.retado > 0) && e.azar() < RETO ? reto : elegir(e.azar, posibles.filter((a) => !a.reta));
    const extra = bonoDeEquipo(e, en);
    if (extra) ataque = { ...ataque, dmg: ataque.dmg.map((d) => d + extra) };
    // Las crías envenenan poco por sí solas y mucho con su madre presente.
    if (en.tipo === 'arana') ataque = { ...ataque, prob: vivos(e.enemigos).some((x) => x.tipo === 'madre-arana') ? 0.85 : 0.3 };
    let blancos = vivos(e.heroes).filter((h) => alAlcance(e, h, ataque.alcanza));
    // Si el grupo es tan chico que no hay nadie en esos puestos, va por el último.
    if (!blancos.length) blancos = vivos(e.heroes).slice(-1);
    const objetivo = elegirBlanco(e, en, blancos);
    for (let i = 0; i < (ataque.golpes || 1); i++) golpear(e, en, objetivo, ataque);
  }

  // El pez linterna delata a un héroe: mientras viva, los enemigos lo prefieren.
  const hayLinterna = (e) => vivos(e.enemigos).some((x) => x.tipo === 'pez-linterna');

  function elegirBlanco(e, en, blancos) {
    // Provocación: quien fue provocado solo ataca al provocador, si lo alcanza.
    const provocador = blancos.find((h) => h.provoca > 0);
    if (provocador) return provocador;
    if (en.tipo === 'rastreador') return masHerido(blancos);
    if (en.tipo === 'verdugo') { const encadenado = blancos.find((h) => h.presa) || blancos.find((h) => h.atrapado > 0); if (encadenado) return encadenado; }
    if (en.tipo === 'morena') { const ahogado = blancos.find((h) => h.cordura >= SINERGIA.ahogado); if (ahogado) return ahogado; }
    if (en.tipo === 'escultor' || en.tipo === 'vibora-coral') { const rigido = blancos.find(entumecido); if (rigido) return rigido; }
    // Cada cazador busca la presa que le preparan sus compañeros.
    if (en.tipo === 'naga') { const envenenado = blancos.find((h) => h.males.length); if (envenenado) return envenenado; }
    if (en.tipo === 'tiburon') {
      const presa = blancos.find((h) => h.vida < h.max / 2) || blancos.find((h) => h.atrapado > 0);
      if (presa) return presa;
    }
    const delatado = hayLinterna(e) && blancos.find((h) => h.deslumbrado);
    if (delatado && e.azar() < 0.7) return delatado;
    return apuntar(e, blancos);
  }

  const entumecido = (h) => h.petrificado || h.mejoras.some((m) => m.entumece);

  // El rastreador sigue el rastro de sangre: siempre va por el más herido.
  const masHerido = (blancos) => blancos.reduce((a, b) => (b.vida / b.max < a.vida / a.max ? b : a));

  // Mientras un cangrejo siga en pie, los demás enemigos de Atlántida ganan 1 de defensa.
  // Muro viviente: con aliados a su espalda, el gólem recibe un 10 % menos (al menos 1 punto).
  const hayAliadosDetras = (e, b) => b.tipo === 'golem' && vivos(e.enemigos).indexOf(b) < vivos(e.enemigos).length - 1;

  const corazaDeCoral = (e, b) => (b.mazmorra === 'atlantida' && b.tipo !== 'cangrejo' && vivos(e.enemigos).some((x) => x.tipo === 'cangrejo') ? 1 : 0);

  const cura = (h) => h.ataques.some((a) => a.fx.cura && a.fx.t !== 'yo');

  // Al principio atacan al azar; en lo profundo cazan a quien cura y rematan al más herido.
  function apuntar(e, blancos) {
    if (e.evento >= PROFUNDO) {
      const sanador = blancos.find(cura);
      if (sanador && e.azar() < 0.7) return sanador;
      if (e.azar() < 0.5) return blancos.reduce((a, b) => (b.vida < a.vida ? b : a));
    }
    return elegir(e.azar, blancos);
  }

  // Daño extra según los compañeros en pie.
  function bonoDeEquipo(e, en) {
    const otros = vivos(e.enemigos).filter((x) => x !== en);
    // El redoble se suma a cualquier otro bono; si hay dos tambores cuenta el más fuerte.
    const redoble = Math.max(0, ...otros.map((x) => x.ritmo || 0));
    return redoble + bonoDeManada(otros, en);
  }
  function bonoDeManada(otros, en) {
    if (en.tipo === 'jefe-goblin') return 2 * otros.filter((x) => x.goblin).length;
    if (en.goblin) return otros.some((x) => x.goblin || x.tipo === 'jefe-goblin') ? 2 : 0;
    if (en.tipo === 'arpia') return 2 * otros.filter((x) => x.tipo === 'arpia').length;
    return 0;
  }

  // Los que llaman a los suyos.
  function invocarApoyo(e, en) {
    if (en.vida <= 0 || vivos(e.enemigos).length >= 4) return;
    if (en.tipo === 'jefe-goblin' && en.turnos % 3 === 1) {
      invocar(e, 'goblin');
      anotar(e, `${en.nombre} usa Silbido del clan: acude otro goblin.`);
    }
    if (en.tipo === 'sepulturero' && en.turnos % 2 === 1) {
      invocar(e, 'esqueleto');
      anotar(e, `${en.nombre} usa Fosa abierta: desentierra un esqueleto.`);
    }
    if (en.tipo === 'madre-arana' && en.turnos % 3 === 0) {
      const crias = [invocar(e, 'arana'), invocar(e, 'arana')].filter(Boolean).length; // hasta 2, según los puestos libres
      anotar(e, `${en.nombre} usa Saco de huevos: ${crias > 1 ? `aparecen ${crias} crías` : 'aparece una cría'}.`);
    }
  }

  // El desafío se acaba si cae quien lo lanzó.
  function soltarRetados(e) {
    e.heroes.forEach((h) => {
      if (h.retado > 0 && !vivos(e.enemigos).some((x) => x.id === h.retador)) h.retado = 0;
    });
  }

  // El sectario que queda solo se entrega al toro y deja en su lugar a una cuadrilla (más chica contra un héroe solo).
  function sacrificar(e, en) {
    Object.assign(en, { vida: 0, sacrificado: true, males: [] });
    const cuantos = Math.min(3, Math.max(2, e.heroes.length));
    const llegan = elegir(e.azar, LLAMADOS).slice(0, cuantos).sort((x, y) => ENEMIGOS[x].frente - ENEMIGOS[y].frente)
      .map((tipo) => invocar(e, tipo)).filter(Boolean);
    anotar(e, `${en.nombre} usa Sangre para el toro: se sacrifica y de su sangre acuden: ${llegan.map((x) => x.nombre).join(', ')}.`);
  }

  // Estela venenosa: la medusa que muere envenena a quien la remató; si cayó de otra forma, al del frente.
  function estela(e) {
    e.enemigos.filter((x) => x.tipo === 'medusa' && x.vida <= 0 && !x.derramada).forEach((medusa) => {
      medusa.derramada = true;
      const h = vivos(e.heroes).find((x) => x.id === medusa.rematadoPor) || vivos(e.heroes)[0];
      if (!h) return;
      const mal = ponerMal(h, ESTELA);
      anotar(e, `Estela venenosa: ${h.nombre} queda envenenado: −${mal.dano} por turno, ${mal.turnos} turnos.`);
    });
  }

  // Si cae el jefe goblin, su tropa entra en pánico.
  function panico(e) {
    e.enemigos.filter((x) => x.tipo === 'jefe-goblin' && x.vida <= 0 && !x.llorado).forEach((jefe) => {
      jefe.llorado = true;
      const tropa = vivos(e.enemigos).filter((x) => x.goblin);
      tropa.forEach((x) => { x.aturdido = true; });
      if (tropa.length) anotar(e, 'Pánico: sin su jefe, los goblins pierden el turno.');
    });
  }

  function golpear(e, en, objetivo, ataque) {
    if (en.vida <= 0 || objetivo.vida <= 0) return;
    if (en.ciego > 0) {
      const falla = e.azar() < 0.6;
      en.ciego -= 1;
      if (falla) { anotar(e, `${en.nombre} falla.`); return; }
    }
    // Trampa de Roble.
    const trampero = vivos(e.heroes).find((h) => h.trampa);
    if (trampero) {
      en.vida = Math.max(0, en.vida - trampero.trampa);
      anotar(e, `${en.nombre} cae en la red de ${trampero.nombre}: ${trampero.trampa} de daño.`);
      trampero.trampa = 0;
      if (en.vida <= 0) return;
    }
    if (objetivo.protege > 0) {
      const p = unidad(e, objetivo.protector);
      objetivo.protege -= 1;
      if (p && p.vida > 0) {
        anotar(e, `${p.nombre} se interpone por ${objetivo.nombre}.`);
        objetivo = p;
      }
    }
    if (objetivo.escudo > 0) {
      objetivo.escudo -= 1;
      anotar(e, `El escudo de luz protege a ${objetivo.nombre}.`);
      return;
    }
    // Sinergias de Atlántida: la corriente de un tritón carga al siguiente y la naga remata a los envenenados.
    const corriente = e.corriente;
    e.corriente = 0;
    const remate = en.tipo === 'naga' && objetivo.males.length ? 3 : 0;
    // Más sinergias de Atlántida: el pulpo sujeta, el pez linterna delata y el tiburón huele la sangre.
    const marino = en.mazmorra === 'atlantida';
    const presa = marino && objetivo.atrapado > 0 ? 2 : 0;
    const luz = marino && objetivo.deslumbrado && hayLinterna(e) ? 3 : 0;
    const frenesi = en.tipo === 'tiburon' && objetivo.vida < objetivo.max / 2 ? 4 : 0;
    const ejecucion = en.tipo === 'verdugo' && objetivo.atrapado > 0 ? SINERGIA.verdugo : 0;
    const asfixia = en.tipo === 'morena' && objetivo.cordura >= SINERGIA.ahogado ? SINERGIA.morena : 0;
    const obra = en.tipo === 'escultor' && entumecido(objetivo) ? JARDIN.escultor : 0;
    const presaLenta = en.tipo === 'vibora-coral' && entumecido(objetivo);
    const golpe = Math.round((entre(e.azar, ataque.dmg) + en.fuerza + corriente + remate + presa + luz + frenesi + ejecucion + asfixia + obra) * e.mazmorra.dificultad * (en.danoMult || 1));
    const dano = Math.max(1, golpe - Math.floor(Math.max(0, valor(objetivo, 'defensa')) / 3));
    objetivo.vida = Math.max(0, objetivo.vida - dano);
    e.marcas.herido = true;
    perderCordura(e, objetivo, Math.ceil(dano * CORDURA.porDano));
    cargarSuper(objetivo, Math.ceil(dano * SUPER.porDano), true);
    anotar(e, `${en.nombre}${ataque.nombre ? ` usa ${ataque.nombre} e` : ''} hiere a ${objetivo.nombre}: ${dano}.`);
    if (obra) anotar(e, `Obra maestra: ${en.nombre} esculpe a quien apenas se mueve, +${obra}.`);
    if (corriente) anotar(e, `Corriente del tridente: el golpe va cargado, +${corriente}.`);
    if (remate) anotar(e, `Remate venenoso: ${en.nombre} remata al envenenado, +${remate}.`);
    if (presa) anotar(e, `Presa fácil: ${objetivo.nombre} no puede esquivar. +${presa}.`);
    if (luz) anotar(e, `Señuelo luminoso: delata a ${objetivo.nombre}, +${luz}.`);
    if (frenesi) anotar(e, `Sed de sangre: ${en.nombre} entra en frenesí, +${frenesi}.`);
    if (ejecucion) anotar(e, `Ejecución: ${en.nombre} ejecuta al encadenado, +${ejecucion}.`);
    if (asfixia) anotar(e, `Olfato de asfixia: ${en.nombre} muerde a quien se ahoga, +${asfixia}.`);
    if (ataque.entinta && objetivo.vida > 0) {
      objetivo.mejoras = objetivo.mejoras.filter((m) => !m.tinta); // se renueva, no se acumula
      objetivo.mejoras.push({ cambio: { daño: -2 }, dura: ataque.entinta, nueva: false, tinta: true });
      anotar(e, `Nube de tinta: ${objetivo.nombre} queda cubierto, −2 de daño durante ${ataque.entinta} turnos.`);
    }
    if (ataque.reta && objetivo.vida > 0) {
      Object.assign(objetivo, { retado: ataque.reta, retador: en.id });
      anotar(e, `${en.nombre} provoca a ${objetivo.nombre}: durante ${ataque.reta} turnos solo podrá atacarlo a él.`);
    }
    if (ataque.atrapa && objetivo.vida > 0) {
      encadenar(objetivo, ataque.atrapa);
      if (en.tipo === 'carcelero') en.enganchado = objetivo.id; // en su próximo turno ve si sigue al frente
      anotar(e, `${objetivo.nombre} queda atrapado ${ataque.atrapa} turnos: no puede moverse y pierde 2 de defensa.`);
    }
    if (ataque.deslumbra && objetivo.vida > 0) {
      e.heroes.forEach((h) => { h.deslumbrado = false; });
      objetivo.deslumbrado = true;
      anotar(e, `${objetivo.nombre} queda deslumbrado: mientras viva el pez linterna, todos lo golpean más fuerte.`);
    }
    if (en.tipo === 'triton') e.corriente = 3;
    if (ataque.aire) {
      perderCordura(e, objetivo, ataque.aire);
      anotar(e, `${objetivo.nombre} pierde aire.`);
    }
    if (ataque.cadena && objetivo.vida > 0) saltaElArco(e, en, objetivo, dano);
    if (ataque.aturde && objetivo.vida > 0 && e.azar() < ataque.aturde) {
      objetivo.aturdido = true;
      anotar(e, `${objetivo.nombre} queda paralizado: pierde su próximo turno.`);
    }
    if (ataque.entumece && objetivo.vida > 0) {
      objetivo.mejoras = objetivo.mejoras.filter((m) => !m.entumece); // se renueva, no se acumula
      objetivo.mejoras.push({ cambio: { velocidad: -JARDIN.entumece }, dura: ataque.entumece, nueva: false, entumece: true });
      anotar(e, `${objetivo.nombre} queda entumecido: −${JARDIN.entumece} de velocidad durante ${ataque.entumece} turnos.`);
    }
    if (presaLenta) anotar(e, `Presa lenta: el veneno entra seguro en ${objetivo.nombre}.`);
    if (ataque.veneno && objetivo.vida > 0 && (presaLenta || e.azar() < (ataque.prob ?? 0.5))) {
      const mal = ponerMal(objetivo, ataque.veneno, ataque.clase);
      anotar(e, `${objetivo.nombre} sufre ${nombreContinuo(mal)}: −${mal.dano} por turno, ${mal.turnos} turnos.`);
    }
    if (hayBasilisco(e) && objetivo.vida > 0) {
      if (!objetivo.anclado) anotar(e, `Mirada que ancla: ${objetivo.nombre} queda anclado, no puede cambiar de puesto hasta que termine su próximo turno.`);
      objetivo.anclado = 1;
    }
    if (ataque.arrastra && objetivo.vida > 0 && objetivo.anclado > 0 && puesto(e, objetivo) > 1) {
      anotar(e, `El anclaje del Basilisco impide arrastrar a ${objetivo.nombre}.`);
    } else if (ataque.arrastra && objetivo.vida > 0 && puesto(e, objetivo) > 1) {
      const antes = formacion(e);
      while (desplazar(e, objetivo, -1));
      avisarFormacion(e, antes, objetivo, `es arrastrado al frente por ${en.nombre} (${ataque.nombre})`, `retrocede un puesto: ${objetivo.nombre} fue arrastrado delante`);
    }
    if (objetivo.vida === 0) anotar(e, `${objetivo.nombre} cae.`);
  }

  // La descarga de la anguila salta al héroe de al lado con la mitad del daño.
  function saltaElArco(e, en, objetivo, dano) {
    const fila = vivos(e.heroes);
    const i = fila.indexOf(objetivo);
    const vecino = fila[i + 1] || fila[i - 1];
    if (!vecino) return;
    const parte = Math.max(1, Math.floor(dano / 2));
    vecino.vida = Math.max(0, vecino.vida - parte);
    perderCordura(e, vecino, Math.ceil(parte * CORDURA.porDano));
    anotar(e, `Descarga en cadena: el arco salta a ${vecino.nombre}: ${parte}.`);
    if (vecino.vida === 0) anotar(e, `${vecino.nombre} cae.`);
  }

  // A quién se puede apuntar con un ataque ('grupo', 'yo' y 'enemigos' no piden objetivo).
  function objetivos(e, ataque) {
    const t = ataque.fx.t;
    if (t === 'enemigo' || t === 'enemigos') {
      const lista = vivos(e.enemigos).filter((x) => alAlcance(e, x, ataque.alcanza)).map((x) => x.id);
      // Desafiado: con lo que alcance al retador, solo puede apuntarle a él.
      const actor = t === 'enemigo' && e.turno ? unidad(e, e.turno) : null;
      return actor && actor.retado > 0 && lista.includes(actor.retador) ? [actor.retador] : lista;
    }
    if (t === 'aliado') return vivos(e.heroes).filter((h) => !ataque.fx.proteger || h.id !== e.turno).map((h) => h.id);
    return [];
  }
  const sinObjetivo = (ataque) => !['enemigo', 'aliado'].includes(ataque.fx.t);

  // null si el héroe de turno puede usarlo; si no, el motivo.
  function bloqueo(e, ataque) {
    const actor = unidad(e, e.turno);
    if (ataque.super && actor.super < SUPER.max) return `Carga ${actor.super}/${SUPER.max}`;
    if (actor.recargas[ataque.nombre] > 0) return 'Recargando';
    if (ataque.alFondo && puesto(e, actor) !== vivos(e.heroes).length) return 'Solo desde el último puesto, al fondo';
    if (!ataque.desde.includes(puesto(e, actor))) return `Solo desde el puesto ${ataque.desde.join(', ')}`;
    if (!['yo', 'grupo'].includes(ataque.fx.t) && !objetivos(e, ataque).length) return 'Nadie a su alcance';
    return null;
  }

  function usar(e, indice, objetivoId) {
    if (e.fase !== 'combate' || !e.turno) return false;
    const actor = unidad(e, e.turno);
    const ataque = actor.ataques[indice];
    if (!ataque || bloqueo(e, ataque)) return false;
    if (!sinObjetivo(ataque) && !objetivos(e, ataque).includes(objetivoId)) return false;
    const fx = ataque.fx;
    anotar(e, `${actor.nombre}: ${ataque.nombre}.`);

    let blancos;
    if (fx.t === 'yo') blancos = [actor];
    else if (fx.t === 'grupo') blancos = fx.revive ? e.heroes.slice() : vivos(e.heroes);
    else if (fx.t === 'enemigos') blancos = objetivos(e, ataque).slice(0, fx.maximo).map((id) => unidad(e, id));
    else blancos = [unidad(e, objetivoId)];

    blancos.forEach((b) => aplicar(e, actor, b, fx));
    if (fx.curaGrupo) vivos(e.heroes).forEach((a) => aplicar(e, actor, a, { cura: fx.curaGrupo }));
    if ((fx.avanza || fx.alFrente) && actor.anclado > 0) anotar(e, `${actor.nombre} está anclado por el Basilisco: se queda en su puesto.`);
    if (fx.avanza && !(actor.anclado > 0)) {
      const antes = formacion(e);
      if (desplazar(e, actor, -1)) avisarFormacion(e, antes, actor, `avanza con ${ataque.nombre}`, `cede su puesto: ${actor.nombre} le pasó por delante`);
    }
    if (fx.alFrente && !(actor.anclado > 0)) {
      const antes = formacion(e);
      let movido = false;
      while (desplazar(e, actor, -1)) movido = true;
      if (movido) avisarFormacion(e, antes, actor, `se lanza al frente con ${ataque.nombre}`, `cede su puesto: ${actor.nombre} le pasó por delante`);
    }
    finDeTurno(e, actor, ataque);
    return true;
  }

  function aplicar(e, actor, b, fx) {
    // Milagro: los caídos se levantan con parte de su vida.
    if (fx.revive && b.vida <= 0) {
      b.vida = Math.max(1, Math.ceil(b.max * (fx.reviveVida ?? 0.4)));
      volverHumano(null, b);
      Object.assign(b, { ...limpio(), mejoras: [] });
      anotar(e, `${b.nombre} se levanta con ${b.vida} de vida.`);
    }
    if (fx.dmg) {
      let dano = entre(e.azar, fx.dmg) + valor(actor, 'daño') + (b.marca || 0);
      if (b.muerto && fx.contraMuerto) dano += fx.contraMuerto;
      if (fx.critico && e.azar() < fx.critico) { dano = Math.round(dano * 1.6); anotar(e, '¡Golpe crítico!'); }
      if (!fx.perfora) dano -= b.defensa + corazaDeCoral(e, b);
      dano = Math.max(1, dano);
      if (!fx.perfora && hayAliadosDetras(e, b)) {
        const amortiguado = Math.max(1, Math.floor(dano * 0.9));
        if (amortiguado < dano) anotar(e, `Muro viviente: ${b.nombre} aguanta ${dano - amortiguado} del golpe.`);
        dano = amortiguado;
      }
      b.vida = Math.max(0, b.vida - dano);
      if (b.vida === 0) b.rematadoPor = actor.id;
      anotar(e, `${b.nombre} recibe ${dano} de daño.`);
      if (b.jefe && b.vida === 0) e.marcas.golpeFinal = dano;
      if (fx.drena) {
        actor.vida = Math.min(actor.max, actor.vida + dano);
        anotar(e, `${actor.nombre} absorbe ${dano} de vida.`);
      }
      if (b.vida === 0) anotar(e, `${b.nombre} cae.`);
      // Un golpe sagrado rompe los huesos: ese esqueleto no vuelve a alzarse.
      if (b.vida === 0 && fx.contraMuerto) b.alzado = true;
    }
    if (fx.cura) {
      const antes = b.vida;
      b.vida = Math.min(b.max, b.vida + entre(e.azar, fx.cura));
      if (b.vida > antes) anotar(e, `${b.nombre} recupera ${b.vida - antes} de vida.`);
    }
    if (fx.limpia && b.males.length) {
      anotar(e, `${b.nombre} se limpia de ${b.males.map(nombreContinuo).join(' y ')}.`);
      b.males = [];
    }
    // Canto purificador: además del daño continuo, borra la ceguera y las debilidades (no el aturdimiento ni el atrapado).
    if (fx.limpiaTodo && b.vida > 0) {
      const malo = (m) => !m.piedra && !m.atrapa && Object.values(m.cambio).every((v) => v < 0);
      const quedan = b.mejoras.filter((m) => !malo(m));
      if (b.ciego || b.deslumbrado || quedan.length !== b.mejoras.length) anotar(e, `${b.nombre} se libra de sus estados dañinos.`);
      b.ciego = 0;
      b.deslumbrado = false;
      b.mejoras = quedan;
    }
    // A un enemigo que ya cayó no se le aplican debilidades.
    if (b.vida <= 0) return;
    if (fx.veneno && b.tipo === 'estatua-hoplita') anotar(e, `Piel de mármol: a ${b.nombre} no le afecta.`);
    else if (fx.veneno) {
      const mal = ponerMal(b, fx.veneno, fx.clase);
      anotar(e, `${b.nombre} sufre ${nombreContinuo(mal)}: −${mal.dano} por turno, ${mal.turnos} turnos.`);
    }
    if (fx.aturde) {
      if (e.azar() < fx.aturde * (b.jefe ? 0.4 : 1)) { b.aturdido = true; anotar(e, `${b.nombre} queda aturdido: pierde su próximo turno.`); }
      else anotar(e, `${b.nombre} resiste el aturdimiento.`);
    }
    if (fx.ciega) {
      if (e.azar() < fx.ciega) { b.ciego = 1; anotar(e, `${b.nombre} queda cegado.`); }
      else anotar(e, `${b.nombre} evita la ceguera.`);
    }
    if (fx.marca) { b.marca = Math.max(b.marca || 0, fx.marca); anotar(e, `${b.nombre} queda marcado: +${b.marca} de daño recibido.`); }
    if (fx.hurto && !b.robado) {
      b.robado = true;
      b.fuerza -= fx.hurto;
      actor.mejoras.push({ cambio: { daño: fx.hurto }, dura: 99, nueva: true });
      anotar(e, `${b.nombre} pierde ${fx.hurto} de daño y ${actor.nombre} lo gana.`);
    }
    if (fx.mejora) {
      b.mejoras.push({ cambio: fx.mejora, dura: fx.dura, nueva: b === actor });
      const cambios = Object.entries(fx.mejora).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} de ${k}`).join(', ');
      anotar(e, `${b.nombre}: ${cambios} durante ${fx.dura} turnos.`);
    }
    if (fx.transforma) transformar(e, b, fx.transforma);
    if (fx.provoca) { b.provoca = fx.provoca; b.provocaNueva = true; anotar(e, `${b.nombre} provoca a los enemigos: solo lo atacarán a él durante ${fx.provoca} turnos.`); }
    if (fx.escudo) { b.escudo = fx.escudo; anotar(e, `${b.nombre} gana un escudo de luz.`); }
    if (fx.proteger) { b.protector = actor.id; b.protege = fx.proteger; anotar(e, `${actor.nombre} protege a ${b.nombre} de ${fx.proteger} golpes.`); }
    if (fx.trampa) { b.trampa = fx.trampa; anotar(e, `${b.nombre} tiende una red: ${fx.trampa} de daño al próximo atacante.`); }
  }

  // Guardar y retomar una partida (la usa el servidor). Con "publico" se quita el estado del azar,
  // para que quien juega no pueda predecir lo que viene.
  function exportar(e, publico = false) {
    const { azar, mazmorra, rng, ...resto } = e;
    return JSON.parse(JSON.stringify({ ...resto, mazmorra: mazmorra.id, ...(publico ? {} : { rng }) }));
  }

  // Las partidas guardadas antes traían un solo estado en "veneno".
  function migrarMales(u) {
    if (!u.males) u.males = u.veneno ? [u.veneno] : [];
    delete u.veneno;
  }
  function importar(estado) {
    const e = { ...JSON.parse(JSON.stringify(estado)), mazmorra: MAZMORRAS[estado.mazmorra] || MAZMORRAS.minotauro };
    [...(e.heroes || []), ...(e.enemigos || [])].forEach(migrarMales);
    e.azar = azarDe(e);
    return e;
  }

  const Mazmorra = { exportar, importar, CORDURA, SUPER, ESPECIAL, OXIGENO, MAZMORRAS, DIFICULTAD, CONTINUOS, EVENTOS, ENEMIGOS, crearPartida, entrar, continuar, usar, puntaje, turnoRival, mover, pasar, puesto, linea, bloqueo, objetivos, sinObjetivo, unidad, valor };
  if (typeof module !== 'undefined') module.exports = Mazmorra;
  else global.Mazmorra = Mazmorra;
})(this);

export default module.exports;
