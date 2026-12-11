// GENERADO por herramientas/preparar-servidor.js a partir de juego/coleccion-datos.js. No editar a mano.
const module = { exports: {} };
// Catálogo de coleccionables y sus reglas. Lo usan el juego (galería) y el servidor (sorteo y conteo).
// Las condiciones de las piezas secretas no se escriben aquí.
const COLECCION = (() => {
  const REGLAS = {
    metaTrofeo: 100,                  // veces que hay que vencer a un enemigo
    probReliquia: 0.08,               // al superar un evento
    metaBestiario: 25,                // veces a cada enemigo
    metaComunidad: 100000,            // entre todas las cuentas
    finFundador: '2027-01-02T03:00:00Z', // hasta el 1 de enero de 2027 inclusive, hora de Chile
  };

  const RAREZAS = {
    comun: { nombre: 'Común', color: '#9aa3ad', peso: 60 },
    'poco-comun': { nombre: 'Poco común', color: '#5fbf6a', peso: 25 },
    raro: { nombre: 'Raro', color: '#4f9be8', peso: 10 },
    epico: { nombre: 'Épico', color: '#a970e0', peso: 4 },
    legendario: { nombre: 'Legendario', color: '#e8c35a', peso: 0.9 },
    mitico: { nombre: 'Mítico', color: '#e0455a', peso: 0.1 },
  };

  // [enemigo, nombre de la pieza, nombre del enemigo, rareza, mazmorra]
  const TROFEOS = [
    ['esqueleto', 'El casco que no descansa', 'Esqueleto perdido', 'comun', 'minotauro'],
    ['arana', 'Colmillo de las sombras', 'Araña de las sombras', 'comun', 'minotauro'],
    ['goblin', 'Bolsa del saqueador', 'Goblin saqueador', 'comun', 'minotauro'],
    ['arpia', 'Pluma de tormenta', 'Arpía', 'comun', 'minotauro'],
    ['golem', 'Corazón de muro', 'Gólem del muro', 'poco-comun', 'minotauro'],
    ['sectario', 'Máscara del culto', 'Sectario del toro', 'poco-comun', 'minotauro'],
    ['jefe-goblin', 'Corona de chatarra', 'Jefe goblin', 'epico', 'minotauro'],
    ['chaman-goblin', 'Collar de amuletos', 'Chamán goblin', 'legendario', 'minotauro'],
    ['madre-arana', 'Saco de la progenitora', 'Madre araña', 'mitico', 'minotauro'],
    ['sepulturero', 'Pala del último turno', 'Sepulturero', 'mitico', 'minotauro'],
    ['carcelero', 'El llavero de las celdas', 'Carcelero del laberinto', 'epico', 'minotauro'],
    ['verdugo', 'El filo del verdugo', 'Verdugo del toro', 'legendario', 'minotauro'],
    ['tamborilero', 'El último redoble', 'Tamborilero de guerra', 'raro', 'minotauro'],
    ['minotauro', 'Cuerno del Minotauro', 'El Minotauro', 'legendario', 'minotauro'],
    ['triton', 'Tridente quebrado', 'Tritón corrupto', 'comun', 'atlantida'],
    ['sirena', 'Peine de la ahogada', 'Sirena ahogada', 'poco-comun', 'atlantida'],
    ['naga', 'Escama de la guardiana', 'Naga guerrera', 'poco-comun', 'atlantida'],
    ['medusa', 'Frasco abisal', 'Medusa abisal', 'poco-comun', 'atlantida'],
    ['pulpo', 'Ventosa acorazada', 'Pulpo acorazado', 'raro', 'atlantida'],
    ['tiburon', 'Mandíbula de acero', 'Tiburón mecánico', 'raro', 'atlantida'],
    ['anguila', 'Célula viva', 'Anguila eléctrica', 'raro', 'atlantida'],
    ['cangrejo', 'Pinza de coral', 'Cangrejo de coral', 'raro', 'atlantida'],
    ['rastreador', 'Ojo del rastreador', 'Rastreador abisal', 'raro', 'atlantida'],
    ['pez-linterna', 'Señuelo apagado', 'Pez linterna abisal', 'raro', 'atlantida'],
    ['buzo', 'La escafandra vacía', 'Buzo ahogado', 'raro', 'atlantida'],
    ['morena', 'El collar de la morena', 'Morena abisal', 'raro', 'atlantida'],
    ['sacerdotisa', 'La corona de la tinta', 'Sacerdotisa de la tinta', 'raro', 'atlantida'],
    ['rey-triton', 'Corona hundida', 'El Rey Tritón', 'legendario', 'atlantida'],
    ['estatua-hoplita', 'Escudo de la guardia olvidada', 'Hoplita petrificado', 'comun', 'jardin'],
    ['basilisco', 'El ojo que ya no mira', 'Basilisco', 'comun', 'jardin'],
    ['vibora-coral', 'Colmillo de mármol', 'Víbora de mármol', 'comun', 'jardin'],
    ['jardinera', 'Regadera sin agua', 'Jardinera ciega', 'poco-comun', 'jardin'],
    ['escultor', 'El cincel inacabado', 'Escultor loco', 'poco-comun', 'jardin'],
    ['raiz-espinosa', 'Zarcillo seco', 'Raíz estranguladora', 'poco-comun', 'jardin'],
    ['gargola', 'Engranaje de la gárgola', 'Gárgola mecánica', 'poco-comun', 'jardin'],
    ['cerbero', 'Collar de tres cabezas', 'Cerbero de mármol', 'raro', 'jardin'],
    ['centauro', 'La flecha detenida', 'Centauro arquero', 'raro', 'jardin'],
    ['driade', 'Semilla de la dríade', 'Dríade marchita', 'raro', 'jardin'],
    ['satiro', 'La flauta que aún suena', 'Sátiro flautista', 'raro', 'jardin'],
    ['planidera', 'Lágrima de mármol', 'Plañidera de mármol', 'raro', 'jardin'],
    ['hidra', 'La quinta cabeza', 'Hidra del seto', 'epico', 'jardin'],
    ['gorgona', 'Corona de serpientes', 'La Gorgona', 'legendario', 'jardin'],
  ].map(([enemigo, nombre, rival, rareza, mazmorra]) => ({ id: `trofeo-${enemigo}`, enemigo, nombre, rival, rareza, mazmorra }));

  // [id, nombre, rareza, mazmorra (null = cualquiera)]
  const RELIQUIAS = [
    ['moneda-barquero', 'Moneda del barquero', 'comun', null],
    ['antorcha-consumida', 'Antorcha consumida', 'comun', 'minotauro'],
    ['tablilla-rota', 'Tablilla del cartógrafo', 'comun', 'minotauro'],
    ['dado-hueso', 'Dado de hueso', 'comun', null],
    ['llave-oxidada', 'Llave sin puerta', 'comun', null],
    ['concha-susurro', 'Concha que susurra', 'comun', 'atlantida'],
    ['anfora-sellada', 'Ánfora sellada', 'comun', 'atlantida'],
    ['racion-vieja', 'Ración del último aventurero', 'comun', null],
    ['hilo-ariadna', 'Ovillo de Ariadna', 'poco-comun', 'minotauro'],
    ['brujula-loca', 'Brújula que miente', 'poco-comun', null],
    ['audifono-antiguo', 'Auricular imposible', 'poco-comun', null],
    ['reloj-arena', 'Reloj de arena detenido', 'poco-comun', null],
    ['perla-negra', 'Perla del fondo', 'poco-comun', 'atlantida'],
    ['diario-perdido', 'Diario del que no volvió', 'poco-comun', null],
    ['espejo-roto', 'Espejo de la cordura', 'raro', 'minotauro'],
    ['ala-icaro', 'Pluma de Ícaro', 'raro', 'minotauro'],
    ['astrolabio', 'Mecanismo de Anticitera', 'raro', 'atlantida'],
    ['caja-musica', 'Caja de música de las profundidades', 'raro', 'atlantida'],
    ['dado-dioses', 'Dado de los dioses', 'raro', null],
    ['hacha-labris', 'Labris ceremonial', 'epico', 'minotauro'],
    ['mascara-agamenon', 'Máscara del rey olvidado', 'epico', null],
    ['corazon-maquina', 'Corazón de bronce', 'epico', 'atlantida'],
    ['lampara-promesa', 'Lámpara de la última promesa', 'epico', null],
    ['caja-pandora', 'La caja que no se abre', 'legendario', null],
    ['vellocino', 'Vellocino de ceniza', 'legendario', 'minotauro'],
    ['cetro-atlante', 'Cetro del primer atlante', 'legendario', 'atlantida'],
    ['maceta-piedra', 'Maceta de piedra', 'comun', 'jardin'],
    ['sandalia-piedra', 'Sandalia petrificada', 'comun', 'jardin'],
    ['laurel-marmol', 'Laurel de mármol', 'poco-comun', 'jardin'],
    ['reloj-sol', 'Reloj de sol roto', 'raro', 'jardin'],
    ['lira-sin-cuerdas', 'Lira sin cuerdas', 'raro', 'jardin'],
    ['hoz-heroe', 'La hoz del héroe', 'epico', 'jardin'],
    ['manzana-hesperides', 'Manzana de las Hespérides', 'legendario', 'jardin'],
    ['garra-ceniza', 'La Garra y la Ceniza', 'mitico', null],
    ['huevo-dragon', 'Huevo del dragón de la portada', 'mitico', null],
  ].map(([id, nombre, rareza, mazmorra]) => ({ id: `rel-${id}`, nombre, rareza, mazmorra }));

  // [id, nombre, rareza, cómo se logra (null = secreta), ¿ya se puede conseguir?]
  const HAZANAS = [
    ['fundador', 'Testigo de la primera ceniza', 'mitico', 'Jugar con tu cuenta hasta el 1 de enero de 2027.', true],
    ['bestiario', 'El erudito del horror', 'legendario', 'Vence al menos 25 veces a cada uno de los 42 enemigos.', true],
    ['comunidad', 'La gran cacería', 'legendario', 'Entre todos los jugadores, vencer 100.000 enemigos. La recibe quien haya aportado.', true],
    ['solitario', 'El último en pie', 'epico', 'Vence a un jefe llevando un solo héroe.', false],
    ['un-punto', 'Por un pelo', 'raro', 'Gana una mazmorra con un héroe que termine con 1 de vida.', false],
    ['sin-bajas', 'Nadie queda atrás', 'raro', 'Vence a los dos jefes sin que caiga ningún héroe en esas partidas.', false],
    ['locura', 'Fuego amigo', 'raro', 'Gana un combate con el golpe final de un héroe enloquecido.', false],
    ['maldito', 'Maldito y orgulloso', 'epico', 'Vence a un jefe después de recibir 3 maldiciones en la misma partida.', false],
    ['lobo', 'Luna sobre el laberinto', 'epico', 'Enojano da el golpe final a un jefe en forma de lobo.', false],
    ['trampa', 'El cazador paciente', 'poco-comun', 'Elimina 10 enemigos con la Red de láseres de Roble.', false],
    ['milagro', 'Resurrección', 'epico', 'Levanta a 3 héroes caídos con un solo Milagro.', false],
    ['sin-supremo', 'A la antigua', 'epico', 'Vence a un jefe sin usar ningún supremo en toda la partida.', false],
    ['terco', 'La terquedad', 'poco-comun', 'Cae derrotado 50 veces y sigue volviendo.', false],
    ['luna', 'Hijo de la luna llena', 'legendario', null, false],
    ['trece', 'Puerta trece', 'raro', null, false],
    ['duelista', 'Primera sangre', 'poco-comun', 'Gana tu primer duelo PvP.', false],
    ['remontada', 'Contra todo pronóstico', 'epico', 'Gana un duelo PvP con un solo héroe tuyo contra tres o más rivales.', false],
  ].map(([id, nombre, rareza, como, activa]) => ({ id: `haz-${id}`, nombre, rareza, como, activa }));

  return { REGLAS, RAREZAS, TROFEOS, RELIQUIAS, HAZANAS };
})();

if (typeof module !== 'undefined') module.exports = COLECCION;

export default module.exports;
