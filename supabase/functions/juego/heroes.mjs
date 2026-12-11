// GENERADO por herramientas/preparar-servidor.js a partir de juego/heroes.js. No editar a mano.
const module = { exports: {} };
// Los héroes del selector. Cambia aquí textos, stats y ataques.
// Stats: vida en puntos; daño, defensa, velocidad y poder de 1 a 10.
const HEROES = [
  {
    id: 'wilsiton', puesto: 1, nombre: 'Wilsiton', clase: 'Paladín', color: '#e8c35a', rol: 'Defensa y castigo',
    epica: 'Cuando la última muralla cae, queda Wilsiton. Su armadura guarda las cruces de una fe más vieja que las máquinas, y su espada de luz no pregunta cuántos son: solo dónde están. Mientras respire, nadie a su espalda conocerá el miedo.',
    stats: { vida: 38, daño: 6, defensa: 9, velocidad: 3, poder: 6 },
    ataques: [
      { nombre: 'Tajo consagrado', desde: [1, 2], alcanza: [1, 2], dato: '7–10 de daño', texto: 'La hoja dorada abre al enemigo del frente. Daño extra contra criaturas no muertas.' , fx: { t: 'enemigo', dmg: [7, 10], contraMuerto: 4 } },
      { nombre: 'Muro de fe', desde: [1, 2, 3, 4], dato: 'Defensa', texto: 'Recibe los próximos dos golpes dirigidos a un aliado.' , fx: { t: 'aliado', proteger: 2 } },
      { nombre: 'Juicio', desde: [1, 2], alcanza: [1, 2], dato: '5–7 + aturde', texto: 'Golpe de escudo que casi siempre aturde. Turno por medio.' , fx: { t: 'enemigo', dmg: [5, 7], aturde: 0.8, recarga: 1 } },
      { nombre: 'Juramento', desde: [1, 2, 3, 4], dato: 'Apoyo', texto: 'Su voz sostiene al grupo: todos ganan defensa durante tres turnos.' , fx: { t: 'grupo', mejora: { defensa: 3 }, dura: 3 } },
      { nombre: 'Baluarte sagrado', super: true, desde: [1, 2, 3, 4], dato: 'Supremo', texto: 'Una muralla de luz cubre al grupo: todos curan 8–12, se limpian de venenos, ganan un escudo y +4 de defensa durante tres turnos.', fx: { t: 'grupo', cura: [8, 12], limpia: true, escudo: 1, mejora: { defensa: 4 }, dura: 3 } },
    ],
  },
  {
    id: 'suazini', puesto: 3, nombre: 'Suazini', clase: 'Pícaro', color: '#4be38a', rol: 'Velocidad y sabotaje',
    epica: 'Ninguna puerta se ha cerrado jamás ante Suazini. Entra por donde nadie mira, se lleva lo que nadie debía tocar y desaparece antes de que suene la alarma. Dicen que una vez le robó un secreto a una inteligencia artificial, y que ella todavía lo busca.',
    stats: { vida: 24, daño: 7, defensa: 3, velocidad: 10, poder: 5 },
    ataques: [
      { nombre: 'Corte láser', desde: [1, 2, 3], alcanza: [1, 2, 3], dato: '5–8 de daño', texto: 'Un haz fino y preciso. Alta probabilidad de golpe crítico.' , fx: { t: 'enemigo', dmg: [5, 8], critico: 0.35 } },
      { nombre: 'Hurto', desde: [1, 2], alcanza: [1, 2], dato: 'Utilidad', texto: 'Debilita al enemigo y Suazini gana ese daño.' , fx: { t: 'enemigo', hurto: 2 } },
      { nombre: 'Puñalada en la sombra', desde: [1, 2], alcanza: [2, 3, 4], dato: '10–14 de daño', texto: 'El golpe que nadie ve venir. Turno por medio.' , fx: { t: 'enemigo', dmg: [10, 14], recarga: 1 } },
      { nombre: 'Cortocircuito', desde: [2, 3, 4], alcanza: [1, 2, 3, 4], dato: '3–5 + ciega', texto: 'Descontrola al enemigo: su próximo ataque puede fallar.' , fx: { t: 'enemigo', dmg: [3, 5], ciega: 1 } },
      { nombre: 'Mil cortes', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 10–14 a todos', texto: 'Una tormenta de filos láser que atraviesa armaduras y golpea a todos los enemigos. Muchos críticos.', fx: { t: 'enemigos', dmg: [10, 14], critico: 0.5, perfora: true } },
    ],
  },
  {
    id: 'zukoht', puesto: 7, nombre: 'Zukoht', clase: 'Nigromante', color: '#6dffb0', rol: 'Maldiciones e invocación',
    epica: 'Donde otros ven un campo de muertos, Zukoht ve un ejército esperando órdenes. El fuego verde de su báculo arde con las voces de quienes no pudieron irse. No teme a la muerte: hace mucho que negoció con ella, y salió ganando.',
    stats: { vida: 26, daño: 7, defensa: 4, velocidad: 4, poder: 10 },
    ataques: [
      { nombre: 'Fuego fatuo', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: '6–9 de daño', texto: 'Llama espectral que atraviesa cualquier armadura.' , fx: { t: 'enemigo', dmg: [6, 9], perfora: true } },
      { nombre: 'Nube pestilente', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Veneno a todos', texto: 'Una niebla podrida envenena a todos los enemigos durante tres turnos. Turno por medio.', fx: { t: 'enemigos', veneno: [3, 3], recarga: 2 } },
      { nombre: 'Marchitar', desde: [2, 3, 4], alcanza: [2, 3, 4], dato: '3 por turno', texto: 'Maldición que consume al enemigo durante tres turnos.' , fx: { t: 'enemigo', veneno: [3, 3], clase: 'maldicion' } },
      { nombre: 'Cosecha de almas', desde: [1, 2, 3], alcanza: [1, 2], dato: '5–7 + cura', texto: 'Arranca vida al enemigo y la devuelve a Zukoht.' , fx: { t: 'enemigo', dmg: [5, 7], drena: true } },
      { nombre: 'Legión de almas', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 8–12 a todos', texto: 'Las almas atrapadas se alzan: hieren a todos los enemigos sin importar la armadura, los maldicen y devuelven vida a Zukoht por cada golpe.', fx: { t: 'enemigos', dmg: [8, 12], perfora: true, veneno: [3, 3], clase: 'maldicion', drena: true } },
    ],
  },
  {
    id: 'david', puesto: 5, nombre: 'David', clase: 'Clérigo', color: '#ffd36b', rol: 'Curación y luz',
    epica: 'En la hora más oscura, cuando las pantallas mienten y los dioses digitales callan, David todavía reza. Y algo responde. Su luz cierra heridas, levanta a los vencidos y recuerda a la sombra que no tiene la última palabra.',
    stats: { vida: 30, daño: 4, defensa: 7, velocidad: 5, poder: 9 },
    ataques: [
      { nombre: 'Maza solar', desde: [1, 2], alcanza: [1, 2], dato: '5–7 de daño', texto: 'Golpe radiante que puede cegar al enemigo.' , fx: { t: 'enemigo', dmg: [5, 7], ciega: 0.4 } },
      { nombre: 'Plegaria sanadora', desde: [2, 3, 4], dato: 'Cura 8–11', texto: 'Restaura la vida de un aliado.' , fx: { t: 'aliado', cura: [8, 11] } },
      { nombre: 'Incienso purificador', desde: [1, 2, 3, 4], dato: 'Apoyo', texto: 'Limpia venenos y cura un poco a todo el grupo.' , fx: { t: 'grupo', limpia: true, cura: [2, 4] } },
      { nombre: 'Escudo de luz', desde: [1, 2, 3, 4], dato: 'Defensa', texto: 'Envuelve a un aliado en una barrera que absorbe el próximo daño.' , fx: { t: 'aliado', escudo: 1 } },
      { nombre: 'Milagro', super: true, alFondo: true, desde: [1, 2, 3, 4], dato: 'Supremo', texto: 'Solo se puede usar desde el último puesto, al fondo, lejos de los enemigos. Una luz absoluta: levanta a los caídos con el 40 % de su vida y cura 12–16 a todo el grupo, lo limpia de venenos y le da un escudo.', fx: { t: 'grupo', revive: true, cura: [12, 16], limpia: true, escudo: 1 } },
    ],
  },
  {
    id: 'roble', puesto: 6, nombre: 'Roble', clase: 'Trampero', color: '#ff9440', rol: 'Control del terreno',
    epica: 'Roble no persigue a sus presas: las espera. Cada paso del enemigo ya estaba calculado, cada salida ya tiene dientes de acero. Cuando comprendes que has caído en su trampa, la trampa lleva una hora cerrada.',
    stats: { vida: 30, daño: 7, defensa: 5, velocidad: 6, poder: 5 },
    ataques: [
      { nombre: 'Disparo certero', desde: [3, 4], alcanza: [2, 3, 4], dato: '7–11 de daño', texto: 'Su rifle no perdona.' , fx: { t: 'enemigo', dmg: [7, 11] } },
      { nombre: 'Cepo de hierro', desde: [1, 2, 3], alcanza: [1, 2], dato: '4 + sangrado', texto: 'Los dientes de acero hacen sangrar durante tres turnos.' , fx: { t: 'enemigo', dmg: [4, 4], veneno: [2, 3], clase: 'sangrado' } },
      { nombre: 'Red de láseres', desde: [1, 2, 3, 4], dato: 'Trampa', texto: 'El próximo enemigo que ataque recibe 9 de daño.' , fx: { t: 'yo', trampa: 9 } },
      { nombre: 'Marcar presa', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Apoyo', texto: 'Señala un blanco: todo el grupo le hace más daño.' , fx: { t: 'enemigo', marca: 3 } },
      { nombre: 'Cacería total', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 6–9 a todos', texto: 'Una lluvia de disparos sobre todos los enemigos que los deja marcados: todo el grupo les hace 4 más de daño.', fx: { t: 'enemigos', dmg: [6, 9], marca: 4 } },
    ],
  },
  {
    id: 'sunred', puesto: 2, nombre: 'Sunred', clase: 'Guerrero', color: '#ff5a3c', rol: 'Daño bruto',
    epica: 'Hay guerras que se ganan con estrategia. Las otras las gana Sunred. Con el hacha al rojo vivo y el acero marcado por cien batallas, avanza cuando todos retroceden. No pelea por gloria: pelea porque alguien tiene que quedarse de pie.',
    stats: { vida: 36, daño: 10, defensa: 7, velocidad: 4, poder: 2 },
    ataques: [
      { nombre: 'Hachazo ígneo', desde: [1, 2], alcanza: [1, 2], dato: '9–13 de daño', texto: 'La hoja incandescente deja quemaduras.' , fx: { t: 'enemigo', dmg: [9, 13], veneno: [2, 2], clase: 'quemadura' } },
      { nombre: 'Barrido brutal', desde: [1, 2], alcanza: [1, 2], dato: '5–8 a dos', texto: 'Golpea a los dos enemigos más cercanos.' , fx: { t: 'enemigos', dmg: [5, 8], maximo: 2 } },
      { nombre: 'Embestida', desde: [2, 3, 4], alcanza: [1, 2], dato: '6–8 + aturde', texto: 'Carga desde atrás, avanza un puesto y puede aturdir.' , fx: { t: 'enemigo', dmg: [6, 8], aturde: 0.4, avanza: true } },
      { nombre: 'Furia roja', desde: [1, 2, 3, 4], dato: 'Potencia', texto: 'Sacrifica defensa para aumentar su daño durante tres turnos.' , fx: { t: 'yo', mejora: { daño: 4, defensa: -3 }, dura: 3 } },
      { nombre: 'Inferno', super: true, desde: [1, 2], alcanza: [1, 2], dato: 'Supremo · 22–28 de daño', texto: 'Un hachazo al rojo blanco que parte al enemigo, lo deja ardiendo y casi siempre lo aturde.', fx: { t: 'enemigo', dmg: [22, 28], veneno: [4, 3], clase: 'quemadura', aturde: 0.8 } },
    ],
  },
  {
    id: 'chelito', puesto: 4, nombre: 'Chelito', clase: 'Bárbaro', color: '#d94a4a', rol: 'Aguante y furia',
    epica: 'Las pinturas rojas de su piel no son adorno: cada una es una guerra que sobrevivió. Chelito no entiende de formaciones ni de tácticas, solo de empujar hacia delante con un hacha que zumba como una máquina viva. Cuanto más sangra, más ríe.',
    stats: { vida: 40, daño: 8, defensa: 4, velocidad: 5, poder: 3 },
    ataques: [
      { nombre: 'Hachazo salvaje', desde: [1, 2], alcanza: [1, 2], dato: '8–12 + sangrado', texto: 'Un tajo descomunal que deja al enemigo sangrando durante tres turnos.', fx: { t: 'enemigo', dmg: [8, 12], veneno: [2, 3], clase: 'sangrado' } },
      { nombre: 'Cabezazo', desde: [1, 2], alcanza: [1, 2], dato: '4–6 + aturde', texto: 'Golpe de cráneo que casi siempre aturde. Turno por medio.', fx: { t: 'enemigo', dmg: [4, 6], aturde: 0.7, recarga: 1 } },
      { nombre: 'Sed de sangre', desde: [1, 2, 3], alcanza: [1, 2], dato: '6–8 + cura', texto: 'Muerde la herida del enemigo y recupera vida con cada golpe.', fx: { t: 'enemigo', dmg: [6, 8], drena: true } },
      { nombre: 'Grito de guerra', desde: [1, 2, 3, 4], dato: 'Apoyo · va al frente', texto: 'Su rugido enciende al grupo: todos ganan daño durante tres turnos. Chelito se lanza al frente de la formación.', fx: { t: 'grupo', mejora: { daño: 2 }, dura: 3, alFrente: true } },
      { nombre: 'Furia sin freno', super: true, desde: [1, 2], alcanza: [1, 2], dato: 'Supremo · 12–16 a dos', texto: 'Se lanza sin guardia contra los dos enemigos más cercanos, bebe su sangre y puede aturdirlos.', fx: { t: 'enemigos', dmg: [12, 16], maximo: 2, drena: true, aturde: 0.5 } },
    ],
  },
  {
    id: 'enojano', puesto: 1.5, nombre: 'Enojano', clase: 'Hombre lobo', color: '#d9a441', rol: 'Provocación y furia',
    epica: 'Lleva la maldición como otros llevan una cruz: con los dientes apretados. Enojano aguanta cada golpe que le dirigen porque cada golpe lo acerca a la luna, y cuando la bestia por fin despierta, los que lo provocaron lamentan haber sido tan insistentes.',
    stats: { vida: 42, daño: 6, defensa: 6, velocidad: 4, poder: 2 },
    // Rasgos pasivos. rabia: gana hasta ese daño extra mientras más vida pierde. cargaDoble: recibir golpes carga el supremo el doble.
    rasgos: { rabia: 6, cargaDoble: true },
    ataques: [
      { nombre: 'Aullido desafiante', desde: [1, 2, 3, 4], dato: 'Provoca', texto: 'Su aullido obliga a los enemigos a atacarlo solo a él durante dos turnos. Gana 2 de defensa mientras dura.', fx: { t: 'yo', provoca: 2, mejora: { defensa: 2 }, dura: 2 } },
      { nombre: 'Cuchillada', desde: [1, 2], alcanza: [1, 2], dato: '6–9 de daño', texto: 'Un tajo seco con el cuchillo del cinto. Su daño sube mientras más herido está.', fx: { t: 'enemigo', dmg: [6, 9] } },
      { nombre: 'Piel de cicatrices', desde: [1, 2, 3, 4], dato: 'Defensa', texto: 'Aprieta los dientes y aguanta: se cura 3–5 y gana 4 de defensa durante dos turnos.', fx: { t: 'yo', cura: [3, 5], mejora: { defensa: 4 }, dura: 2 } },
      { nombre: 'Puñetazo vendado', desde: [1, 2], alcanza: [1, 2], dato: '5–7 + aturde', texto: 'Un puño envuelto en vendas que puede aturdir. Turno por medio.', fx: { t: 'enemigo', dmg: [5, 7], aturde: 0.4, recarga: 1 } },
      { nombre: 'Luna de sangre', super: true, transforma: true, desde: [1, 2, 3, 4], dato: 'Supremo · Transformación', texto: 'Se transforma en lobo durante tres turnos: gana 3 de daño y 2 de defensa, y sus habilidades pasan a ser zarpazos que desgarran y desangran. Cuando acaba, vuelve a ser hombre.', fx: { t: 'yo', transforma: 3, mejora: { daño: 3, defensa: 2 }, dura: 3 } },
    ],
    // Habilidades mientras es lobo: solo daño físico que desgarra o desangra.
    lobo: {
      ataques: [
        { nombre: 'Zarpazo desgarrador', desde: [1, 2], alcanza: [1, 2], dato: '8–12 + sangrado', texto: 'Garras que abren la carne: el enemigo sangra durante tres turnos.', fx: { t: 'enemigo', dmg: [8, 12], veneno: [3, 3], clase: 'sangrado' } },
        { nombre: 'Mordida salvaje', desde: [1, 2], alcanza: [1, 2], dato: '7–10 + sangrado', texto: 'Colmillos al cuello. Alta probabilidad de crítico y deja una herida abierta.', fx: { t: 'enemigo', dmg: [7, 10], critico: 0.3, veneno: [2, 3], clase: 'sangrado' } },
        { nombre: 'Tajo cruzado', desde: [1, 2], alcanza: [1, 2], dato: '5–8 a dos + sangrado', texto: 'Un doble zarpazo a los dos enemigos más cercanos que los deja sangrando.', fx: { t: 'enemigos', dmg: [5, 8], maximo: 2, veneno: [2, 2], clase: 'sangrado' } },
        { nombre: 'Salto del cazador', desde: [2, 3, 4], alcanza: [1, 2], dato: '7–10 + sangrado · avanza', texto: 'Salta desde atrás sobre su presa, la desgarra y avanza un puesto.', fx: { t: 'enemigo', dmg: [7, 10], veneno: [2, 3], clase: 'sangrado', avanza: true } },
      ],
    },
  },
  {
    id: 'rodrigo', puesto: 6.5, nombre: 'Rodrigo', clase: 'Mago', color: '#b07cff', rol: 'Arcano y enseñanza',
    epica: 'Rodrigo cree que la magia se hereda, no se descubre. Por eso nunca baja el cayado sin una discípula en brazos: mientras él lanza el hechizo, ella le susurra la corrección. Entre los dos, ninguna runa sale mal... y ningún monstruo se queda a ver cómo termina la lección.',
    stats: { vida: 28, daño: 6, defensa: 4, velocidad: 6, poder: 9 },
    ataques: [
      { nombre: 'Descarga arcana', desde: [2, 3, 4], alcanza: [1, 2, 3], dato: '6–9 de daño', texto: 'Un rayo violeta del cristal del cayado. A veces golpea con más fuerza de la esperada.', fx: { t: 'enemigo', dmg: [6, 9], critico: 0.25 } },
      { nombre: 'Runa del discípulo', desde: [1, 2, 3, 4], dato: 'Apoyo', texto: 'Su pequeña discípula dibuja una runa sobre un aliado: más daño y más velocidad durante tres turnos.', fx: { t: 'aliado', mejora: { daño: 3, velocidad: 2 }, dura: 3 } },
      { nombre: 'Prisión de cristal', desde: [2, 3, 4], alcanza: [1, 2, 3, 4], dato: '3–5 + aturde', texto: 'Encierra a un enemigo en un cristal violeta que casi siempre lo aturde. Turno por medio.', fx: { t: 'enemigo', dmg: [3, 5], aturde: 0.7, recarga: 1 } },
      { nombre: 'Tormenta de runas', desde: [2, 3, 4], alcanza: [1, 2, 3, 4], dato: '4–6 a todos', texto: 'Una lluvia de runas golpea a todos los enemigos. Se repite cada tres turnos.', fx: { t: 'enemigos', dmg: [4, 6], recarga: 2 } },
      { nombre: 'Cataclismo arcano', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 9–13 a todos', texto: 'Maestro y discípula cantan juntos: una explosión violeta que atraviesa la defensa de todos los enemigos y puede aturdirlos.', fx: { t: 'enemigos', dmg: [9, 13], perfora: true, aturde: 0.4 } },
    ],
  },
  {
    id: 'georgie', puesto: 5.5, nombre: 'Georgie Boy', clase: 'Boticario Oscuro', color: '#3fd6d0', rol: 'Venenos y remedios',
    epica: 'Georgie Boy no distingue entre veneno y medicina: dice que todo es cuestión de dosis, y nunca revela cuál te tocó. Con los lentes oscuros puestos y el incensario humeando, reparte frascos a ambos bandos. Los suyos se levantan. Los otros preferirían no haber respirado.',
    stats: { vida: 29, daño: 5, defensa: 5, velocidad: 6, poder: 9 },
    ataques: [
      { nombre: 'Frasco corrosivo', desde: [2, 3, 4], alcanza: [1, 2, 3], dato: '4–6 + veneno', texto: 'Un frasco que estalla y envenena durante tres turnos.', fx: { t: 'enemigo', dmg: [4, 6], veneno: [2, 3] } },
      { nombre: 'Maleficio embotellado', desde: [2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Maldición + ciega', texto: 'Una maldición destilada que consume durante tres turnos y puede cegar.', fx: { t: 'enemigo', veneno: [2, 3], clase: 'maldicion', ciega: 0.5 } },
      { nombre: 'Tónico amargo', desde: [1, 2, 3, 4], dato: 'Cura 6–9', texto: 'Sabe horrible, pero cierra heridas: cura a un aliado y le limpia venenos y maldiciones.', fx: { t: 'aliado', cura: [6, 9], limpia: true } },
      { nombre: 'Vapores restauradores', desde: [1, 2, 3, 4], dato: 'Cura 3–5 a todos', texto: 'El incensario cubre al grupo con un humo que sana. Se repite cada tres turnos.', fx: { t: 'grupo', cura: [3, 5], recarga: 2 } },
      { nombre: 'Gran destilado', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 5–8 a todos + cura', texto: 'Rompe el alambique: una nube que hiere y maldice a todos los enemigos mientras cura 6–9 a todo el grupo.', fx: { t: 'enemigos', dmg: [5, 8], veneno: [3, 3], clase: 'maldicion', curaGrupo: [6, 9] } },
    ],
  },
  {
    id: 'mar', puesto: 3.5, nombre: 'Mar', clase: 'Princesa Pradera', color: '#ff6fae', rol: 'Control y venenos',
    epica: 'Mar dejó el trono porque allí no crecía nada. Se fue a la pradera con una corona de espinas y una planta que muerde a quien ella no saluda. Cuando sopla su polen, los monstruos olvidan a quién iban a atacar. La planta nunca lo olvida.',
    stats: { vida: 27, daño: 6, defensa: 4, velocidad: 7, poder: 8 },
    ataques: [
      { nombre: 'Mordida carnívora', desde: [1, 2, 3], alcanza: [1, 2], dato: '6–9 de daño', texto: 'Su planta se lanza con las fauces abiertas. A veces muerde donde más duele.', fx: { t: 'enemigo', dmg: [6, 9], critico: 0.2 } },
      { nombre: 'Esporas venenosas', desde: [2, 3, 4], alcanza: [1, 2, 3, 4], dato: '3 de veneno', texto: 'Esporas que echan raíz en la carne: envenenan durante tres turnos.', fx: { t: 'enemigo', veneno: [3, 3] } },
      { nombre: 'Polen embriagador', desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Confunde a todos', texto: 'Una nube rosa envuelve a los enemigos: cada uno puede quedar cegado y fallar su próximo ataque. Se repite cada tres turnos.', fx: { t: 'enemigos', ciega: 0.4, recarga: 2 } },
      { nombre: 'Abrazo de raíces', desde: [2, 3, 4], alcanza: [1, 2, 3], dato: '3–5 + aturde', texto: 'Las raíces atrapan a un enemigo y pueden aturdirlo. Turno por medio.', fx: { t: 'enemigo', dmg: [3, 5], aturde: 0.6, recarga: 1 } },
      { nombre: 'Jardín devorador', super: true, desde: [1, 2, 3, 4], alcanza: [1, 2, 3, 4], dato: 'Supremo · 7–10 a todos', texto: 'La pradera entera despierta: muerde a todos los enemigos, los envenena y el polen puede confundirlos.', fx: { t: 'enemigos', dmg: [7, 10], veneno: [3, 3], ciega: 0.6 } },
    ],
  },
  {
    id: 'hallergen', puesto: 7.5, nombre: 'Hallergen', clase: 'Bardo', color: '#6cc6ff', rol: 'Música y ánimo',
    epica: 'Hallergen no empuña armas: afina. Su laúd lleva cables donde otros llevan cuerdas, y aun así las canciones que toca son las más viejas del mundo. Cuando suena, los heridos recuerdan cómo se estaba de pie y los que ya se rindieron, de pronto, se levantan.',
    stats: { vida: 26, daño: 3, defensa: 4, velocidad: 7, poder: 9 },
    ataques: [
      { nombre: 'Balada de alivio', desde: [2, 3, 4], dato: 'Cura 4–6 a todos', texto: 'Una melodía suave que cierra heridas: todo el grupo recupera vida. Turno por medio.', fx: { t: 'grupo', cura: [4, 6], recarga: 1 } },
      { nombre: 'Himno de guerra', desde: [1, 2, 3, 4], dato: '+3 de daño', texto: 'Un compás de batalla: todo el grupo gana daño durante tres turnos. Se repite cada tres turnos.', fx: { t: 'grupo', mejora: { daño: 3 }, dura: 3, recarga: 2 } },
      { nombre: 'Marcha vivaz', desde: [1, 2, 3, 4], dato: '+3 de velocidad', texto: 'Un ritmo que apura los pasos: todo el grupo gana velocidad durante tres turnos. Se repite cada tres turnos.', fx: { t: 'grupo', mejora: { velocidad: 3 }, dura: 3, recarga: 2 } },
      { nombre: 'Canto purificador', desde: [1, 2, 3, 4], dato: 'Limpia estados', texto: 'Una nota limpia que borra los venenos, la ceguera y las debilidades de todo el grupo. No quita el aturdimiento ni suelta a los atrapados. Turno por medio.', fx: { t: 'grupo', limpia: true, limpiaTodo: true, recarga: 1 } },
      { nombre: 'Canto del alba', super: true, alFondo: true, desde: [1, 2, 3, 4], dato: 'Supremo', texto: 'Solo se puede usar desde el último puesto, al fondo, lejos de los enemigos. No cura: levanta a los caídos con el 50 % de su vida y todo el grupo gana +4 de daño y +4 de velocidad durante tres turnos.', fx: { t: 'grupo', revive: true, reviveVida: 0.5, mejora: { daño: 4, velocidad: 4 }, dura: 3 } },
    ],
  },
];

if (typeof module !== 'undefined') module.exports = HEROES;

export default module.exports;
