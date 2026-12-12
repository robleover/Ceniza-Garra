// Bestiario: las cifras salen de las reglas, así siempre coinciden con el combate.
(() => {
  const { ENEMIGOS, MAZMORRAS: REGLAS, CONTINUOS } = Mazmorra;
  const FICHAS = {
    esqueleto: ['Guerreros que nunca hallaron la salida.', [['No muerto', 'El Tajo consagrado le hace más daño.'], ['Huesos inquietos', 'Desde el 5.º evento surge de los huesos una vez, con la mitad de su vida, salvo que lo remate el Tajo consagrado.']]],
    arana: ['Cazan en la oscuridad y caen sobre los de atrás.', [['Veneno de nidada', 'Envenena el 30 % de las veces; con la Madre araña viva, el 85 %.']]],
    sectario: ['Adora al toro y mantiene en pie a los suyos.', [['Plegaria al toro', 'Cada 2 turnos, si otro de los suyos está herido, le cura 6 de vida y le limpia los estados.'], ['Sangre para el toro', 'Si queda solo, rara vez se sacrifica e invoca a una cuadrilla de goblins, esqueletos, arañas o cazadores del verdugo.'], ['Último recurso', 'Su fuego no sirve si queda al frente: usa una daga débil.']]],
    golem: ['Un trozo del propio laberinto que echó a andar.', [['Muro viviente', 'Mucha vida y defensa. Con aliados a su espalda recibe un 10 % menos de daño.'], ['Desafío de piedra', 'A veces provoca a un héroe de cualquier puesto; durante 2 turnos solo puede atacar al gólem con lo que lo alcance.']]],
    goblin: ['Pequeños, ruidosos y nunca vienen con las manos vacías.', [['Jauría', '+2 de daño junto a otro goblin o a su jefe.'], ['Pánico', 'Entra en pánico y pierde el turno si cae su jefe.']]],
    'jefe-goblin': ['Corona de chatarra y la voz más fuerte del clan.', [['Silbido del clan', 'Cada 3 turnos llama a un goblin, si hay un puesto libre.'], ['Mando de la jauría', '+2 de daño por cada goblin en juego.'], ['Corona caída', 'Si muere, sus goblins pierden el turno.']]],
    'chaman-goblin': ['Llega solo. No lo estará por mucho tiempo.', [['Llamada de los amuletos', 'Al empezar el combate invoca 3 aliados al azar.'], ['Rezo de amuletos', 'Cada 2 turnos, si otro de los suyos está herido, le cura 7 de vida.']]],
    sepulturero: ['Entierra a unos y desentierra a otros.', [['Fosa abierta', 'Cada 2 turnos desentierra un esqueleto, si hay un puesto libre.']]],
    'madre-arana': ['Su lomo está cubierto de huevos.', [['Saco de huevos', 'Cada 3 turnos nacen hasta 2 crías, según los puestos libres.'], ['Instinto de nido', 'Mientras viva, las arañas pequeñas casi siempre envenenan.']]],
    arpia: ['Se lanza desde el techo y rompe tu formación.', [['Garras que arrastran', 'Arrastra al frente a quien golpea.'], ['Bandada', '+2 de daño por cada otra arpía.']]],
    carcelero: ['Guarda las llaves de celdas que nadie volvió a abrir.', [['Gancho', 'Desde atrás arrastra al frente a quien golpea y lo encadena 2 turnos: no puede moverse y pierde 2 de defensa.'], ['Presa para el verdugo', 'Si en su siguiente turno quien enganchó sigue en el puesto 1, queda marcado como presa y encadenado 2 turnos: el Verdugo va por él y le pega +4.']]],
    verdugo: ['Bronce en la cara, brasa en el filo.', [['Ejecución', '+4 de daño contra héroes encadenados, y va primero por ellos.']]],
    tamborilero: ['Mientras suene el tambor, nadie retrocede.', [['Redoble de guerra', 'Cada 2 turnos sus aliados ganan +1 de daño, hasta +3.'], ['Ritmo roto', 'El bono desaparece cuando cae. Derríbalo primero.']]],
    buzo: ['Bajó a buscar el tesoro y todavía no sube.', [['Tubos cortados', 'Cada golpe suma 20 de oxígeno gastado.'], ['No muerto', 'El Tajo consagrado le hace más daño.']]],
    morena: ['Espera inmóvil hasta que a su presa le falta el aire.', [['Olfato de asfixia', '+4 de daño contra héroes con 50 o más de oxígeno gastado, y va primero por ellos.']]],
    sacerdotisa: ['Reza a lo que duerme bajo las ruinas.', [['Tinta sagrada', 'Cada 2 turnos, si otro de los suyos está herido, le cura 7 de vida.'], ['Nube de tinta', '−2 de daño al héroe golpeado durante 2 turnos.']]],
    triton: ['Guardianes de Atlántida que el abismo corrompió.', [['Corriente del tridente', 'Tras golpear, el siguiente enemigo en atacar gana +3 de daño.']]],
    naga: ['Cazadora paciente de las ruinas inundadas.', [['Remate venenoso', '+3 de daño contra quien sufra veneno, sangrado, quemadura o maldición.'], ['Colmillos ponzoñosos', 'Sus colmillos pueden envenenar.']]],
    medusa: ['Flota sin prisa entre las columnas rotas.', [['Picadura paralizante', 'Su picadura paraliza un 30 % de las veces: el héroe pierde su próximo turno.'], ['Estela venenosa', 'Al morir envenena a quien la remató (2 por turno, 3 turnos): prepara el golpe de la naga.']]],
    cangrejo: ['Coral, bronce y paciencia.', [['Coraza de coral', 'Mientras viva, los demás enemigos de Atlántida ganan +1 de defensa.'], ['Pilar del grupo', 'Derríbalo primero.']]],
    sirena: ['Su canto roba el aire a los vivos.', [['Canto ahogado', 'Cada canto suma 15 de oxígeno gastado a su víctima.'], ['No muerto', 'El Tajo consagrado le hace más daño.']]],
    anguila: ['Una tormenta con dientes.', [['Descarga en cadena', 'El arco salta al héroe de al lado con la mitad del daño.']]],
    rastreador: ['Sigue el rastro de sangre hasta el final.', [['Dar aviso', 'Cuando aparece solo, al empezar el combate llama a un Cangrejo de coral que se pone delante, un Pez linterna y una Sacerdotisa de la tinta que queda al fondo.'], ['Primer olfato', 'Es tan veloz que siempre actúa primero.'], ['Rastro de sangre', 'Siempre ataca al héroe más herido a su alcance.']]],
    pulpo: ['Un coloso de bronce que abraza lo que encuentra.', [['Abrazo de tentáculos', 'Atrapa a un héroe 2 turnos: no puede moverse y pierde 2 de defensa.'], ['Presa fácil', 'Los enemigos de Atlántida hacen +2 de daño a los atrapados.']]],
    'pez-linterna': ['Su farol es lo último que ven muchos.', [['Señuelo luminoso', 'Deslumbra a un héroe y los enemigos lo prefieren (70 %).'], ['Presa delatada', 'Mientras viva, los golpes contra el deslumbrado hacen +3 de daño. Derríbalo primero.']]],
    tiburon: ['Mitad bestia, mitad máquina, siempre hambriento.', [['Sed de sangre', '+4 de daño contra héroes con menos de la mitad de su vida.'], ['Nado veloz', 'Muy rápido: suele actuar antes que tu grupo.']]],
    'rey-triton': ['El soberano de Atlántida. Te estaba esperando.', [['Tamaño colosal', 'Es tan grande que cualquier alcance lo toca.'], ['Marea alta', 'Cada 4 turnos la marea sube: +20 de oxígeno gastado a todos.'], ['Voluntad real', 'Es muy difícil aturdirlo.']]],
    'estatua-hoplita': ['Un soldado que miró de frente. Aún no suelta la lanza.', [['Piel de mármol', 'Los venenos, sangrados, quemaduras y maldiciones no le afectan.'], ['Muro de mármol', 'Mucha vida y defensa: protege a los de atrás.']]],
    basilisco: ['Mira poco, pero basta.', [['Mirada pétrea', 'Entumece: −2 de velocidad durante 2 turnos. Prepara el golpe del Escultor y de la Víbora.'], ['Mirada que ancla', 'Mientras esté vivo, todo héroe golpeado por cualquier enemigo queda anclado hasta el final de su próximo turno: no puede moverse ni lo mueven (ni arrastres, ni pases de compañeros), y no puede huir de la Mirada de la Gorgona. Matarlo suelta a todos.']]],
    'vibora-coral': ['Tallada en mármol y muy despierta.', [['Presa lenta', 'Va primero por los entumecidos y a ellos los envenena siempre.']]],
    jardinera: ['Riega las estatuas sin saber que ya no crecen.', [['Riego de mármol', 'Cada 2 turnos, si otro de los suyos está herido, le cura 7 de vida y le quita los estados.']]],
    escultor: ['Busca el gesto perfecto. El tuyo le sirve.', [['Obra maestra', '+4 de daño contra quien esté entumecido o petrificado, y va primero por él.']]],
    'raiz-espinosa': ['Lo único que crece aquí, y no suelta.', [['Zarcillo', 'Arrastra hacia delante y atrapa 2 turnos: un atrapado no puede huir de la Mirada de la Gorgona.']]],
    cerbero: ['Un cachorro con tres bocas y ninguna paciencia.', [['Tres mordiscos', 'Muerde tres veces seguidas a un mismo héroe; cada mordisco hace poco, pero suman.'], ['Muy veloz', 'Suele actuar antes que tu grupo.']]],
    centauro: ['No necesita acercarse para clavarte la flecha.', [['Flecha petrificante', 'Dispara a los puestos 3 y 4 y entumece: −2 de velocidad durante 2 turnos. Prepara el golpe del Escultor y de la Víbora.'], ['Coz de piedra', 'Si lo obligan a pelear de cerca, patea a los puestos 1 y 2.']]],
    driade: ['Medio árbol, medio dolor. Cuida a los suyos.', [['Savia viva', 'Cada 2 turnos, si otro de los suyos está herido, le cura 6 de vida y le quita los estados.'], ['Espina de savia', 'Sus espinas pueden envenenar.']]],
    gargola: ['Vigila desde arriba y cae sin avisar.', [['Picada', 'Cae sobre los puestos 3 y 4 y puede paralizar: el héroe pierde su próximo turno.'], ['Piel de piedra', 'Defensa alta para lo rápida que es.']]],
    satiro: ['Toca para que bailes hasta perderte.', [['Melodía embriagadora', 'Cada 2 turnos un héroe se pierde en la música: +15 de cordura gastada.'], ['Detrás de todos', 'Se queda al fondo: llega a él quien rompa la formación.']]],
    planidera: ['Llora por ti antes de que caigas.', [['Lamento', 'Cada 3 turnos todo el grupo pierde 2 de daño durante 2 turnos.'], ['Cuerpo de mármol', 'Defensa alta: mejor combatirla con daño que perfore.']]],
    hidra: ['Córtale una cabeza y te saldrán dos problemas.', [['Cabezas nuevas', 'Cada vez que recibe daño le crece una cabeza: +1 de daño, hasta +4.'], ['Mordiscos de hidra', 'Sus colmillos pueden envenenar. Derríbala rápido, antes de que crezca.']]],
    gorgona: ['La dueña del jardín. Cada estatua fue una visita.', [['Mirada de la Gorgona', 'En todo el jardín, al empezar el turno de quien va delante se lanza un dado de 20: con un 5, 10, 15 o 20 huye al último puesto. Si no puede huir queda petrificado: pierde 3 turnos y es arrojado al último puesto.'], ['Gran Mirada', 'Al llenarse su barra petrifica a los dos héroes del frente y los arroja al fondo: pierden 3 turnos.'], ['Cabellera sibilante', 'Cada 4 turnos sus serpientes envenenan a todo el grupo.'], ['Tamaño colosal', 'Es tan grande que cualquier alcance la toca.'], ['Sangre fría', 'Es muy difícil aturdirla.']]],
    minotauro: ['El dueño del laberinto. Te estaba esperando.', [['Tamaño colosal', 'Es tan grande que cualquier alcance lo toca.'], ['Bramido', 'Cada 4 turnos brama y gana 1 de daño.'], ['Furia del Minotauro', 'Se carga con cada turno suyo. Al llenarse, su daño sube un 20 % para siempre.'], ['Terquedad de toro', 'Es muy difícil aturdirlo.']]],
  };

  // Ataques de jefe a todo el grupo: [nombre, daño, cuándo, efecto]. Ocupan el ataque de ese turno.
  const ESPECIALES = {
    minotauro: [['Embestida brutal', [7, 11], 'Cada 3 turnos, a todo el grupo', 'Manda al fondo a quien iba delante.']],
    gorgona: [['Coletazo', [6, 9], 'Cada 3 turnos, a todo el grupo', 'Ocupa el lugar de su ataque.'],
      ['Gran Mirada', null, 'Al llenarse su barra, a los dos del frente', 'Quedan petrificados y arrojados al fondo: pierden 3 turnos, pero la piedra les da +9 de defensa.']],
    'rey-triton': [['Ola de presión', [5, 8], 'Cada 3 turnos, a todo el grupo', 'Además les quita aire.'],
      ['Maremoto', null, 'Al llenarse su barra, a todo el grupo', 'Cada héroe pierde el 20 % de su vida actual.']],
  };

  const dificultad = (tipo) => REGLAS[ENEMIGOS[tipo].mazmorra || 'minotauro'].dificultad;
  const dano = (d, tipo) => d.map((x) => Math.round(x * dificultad(tipo))).join('–');
  const puestos = (l) => (l.length === 4 ? 'cualquiera' : l.join(', '));
  const carpeta = (tipo) => ENEMIGOS[tipo].mazmorra || 'minotauro';
  const imagen = (tipo) => dibujo(`img/${carpeta(tipo)}/${tipo}.png`, ENEMIGOS[tipo].icono, ENEMIGOS[tipo].nombre);

  function ver(tipo) {
    const en = ENEMIGOS[tipo];
    const [lema, habilidades] = FICHAS[tipo];
    const vida = en.jefe
      ? `${[0.5125, 1].map((f) => Math.round(en.vida * f * dificultad(tipo))).join(' a ')} (según tu grupo)`
      : Math.round(en.vida * dificultad(tipo));

    const stats = crear('dl', 'bestia-stats');
    [['Vida', vida], ['Defensa', en.defensa], ['Velocidad', en.vel]].forEach(([k, v]) => stats.append(crear('dt', '', k), crear('dd', '', v)));

    const ataques = crear('ul', 'ataques');
    en.ataques.forEach((a) => {
      const li = crear('li');
      li.append(crear('strong', '', a.nombre), crear('em', '', `${dano(a.dmg, tipo)} de daño`),
        crear('small', '', `Desde puestos: ${puestos(a.desde)} · Golpea a tus puestos: ${puestos(a.alcanza)}`));
      if (a.veneno) li.append(crear('span', '', `Puede dejar ${CONTINUOS[a.clase || 'veneno']}: ${a.veneno[0]} por turno durante ${a.veneno[1]} turnos.`));
      ataques.append(li);
    });
    (ESPECIALES[tipo] || []).forEach(([nombre, golpe, cuando, efecto]) => {
      const li = crear('li');
      li.append(crear('strong', '', nombre), crear('em', '', golpe ? `${dano(golpe, tipo)} de daño` : 'Especial'), crear('small', '', cuando), crear('span', '', efecto));
      ataques.append(li);
    });

    const lista = crear('ul', 'bestia-habilidades');
    lista.append(...habilidades.map(([nombre, texto]) => {
      const li = crear('li');
      li.append(crear('strong', '', `${nombre}:`), ` ${texto}`);
      return li;
    }));

    const ficha = $('bestia-ficha');
    ficha.replaceChildren(imagen(tipo), crear('h3', '', en.nombre), crear('p', 'epica', lema), stats,
      crear('h4', '', 'Habilidades'), crear('p', 'bestia-nota', 'Se activan solas al cumplirse su condición y no le quitan el turno.'), lista, crear('h4', '', 'Ataques'), ataques,
      crear('p', 'bestia-nota', 'El daño es antes de restar tu defensa.'));
    ficha.scrollTop = 0;
    $('bestia-lista').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tipo === tipo));
  }

  // Una pestaña por mazmorra: cada una muestra solo sus enemigos.
  const MAZMORRAS = [
    { id: 'minotauro', nombre: 'Laberinto del Minotauro' },
    { id: 'atlantida', nombre: 'Atlántida', cerrada: !ATLANTIDA_ABIERTA },
    { id: 'jardin', nombre: 'Jardín Petrificado', cerrada: !JARDIN_ABIERTO },
  ].filter((m) => !m.cerrada);
  let enPestana = MAZMORRAS[0].id;

  const tarjeta = (tipo) => {
    const b = crear('button', 'bestia');
    b.type = 'button';
    b.dataset.tipo = tipo;
    b.append(imagen(tipo), crear('strong', '', ENEMIGOS[tipo].nombre));
    b.onclick = () => {
      ver(tipo);
      // En celular la ficha queda debajo de la lista.
      if (matchMedia('(max-width: 700px)').matches) $('bestia-ficha').scrollIntoView({ block: 'start' });
    };
    return b;
  };

  function mostrarPestana(id) {
    enPestana = id;
    const tipos = Object.keys(ENEMIGOS).filter((t) => carpeta(t) === id);
    $('bestia-lista').replaceChildren(...tipos.map(tarjeta));
    $('bestia-pestanas').replaceChildren(...MAZMORRAS.map((m) => {
      const b = crear('button', m.id === id ? 'principal activa' : 'principal', m.nombre);
      b.type = 'button';
      b.onclick = () => mostrarPestana(m.id);
      return b;
    }));
    $('bestia-lista').scrollTop = 0;
    ver(tipos[0]);
  }

  $('ver-bestiario').onclick = () => { $('bestiario').showModal(); mostrarPestana(enPestana); $('bestia-cuerpo').scrollTop = 0; };
  $('cerrar-bestiario').onclick = () => $('bestiario').close();
  $('bestiario').onclick = (e) => { if (e.target === $('bestiario')) $('bestiario').close(); };
})();
