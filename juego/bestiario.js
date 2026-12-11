// Bestiario: las cifras salen de las reglas, así siempre coinciden con el combate.
(() => {
  const { ENEMIGOS, DIFICULTAD, CONTINUOS } = Mazmorra;
  const FICHAS = {
    esqueleto: ['Guerreros que nunca hallaron la salida.', ['No muerto: el Tajo consagrado le hace más daño.', 'Desde el 5.º evento surge de los huesos una vez, con la mitad de su vida, salvo que lo remate el Tajo consagrado.']],
    arana: ['Cazan en la oscuridad y caen sobre los de atrás.', ['Envenena el 30 % de las veces; con la Madre araña viva, el 85 %.']],
    sectario: ['Adora al toro y mantiene en pie a los suyos.', ['A veces cura 6 de vida a un aliado herido en lugar de atacar, y le limpia los estados.', 'Si queda solo, rara vez se sacrifica e invoca a una cuadrilla de goblins, esqueletos, arañas o cazadores del verdugo.', 'Su fuego no sirve si queda al frente: usa una daga débil.']],
    golem: ['Un trozo del propio laberinto que echó a andar.', ['Mucha vida y defensa. Es el muro que protege a los de atrás.', 'Desafío de piedra: a veces provoca a un héroe de cualquier puesto; durante 2 turnos solo puede atacar al gólem con lo que lo alcance.']],
    goblin: ['Pequeños, ruidosos y nunca vienen con las manos vacías.', ['Jauría: +2 de daño junto a otro goblin o a su jefe.', 'Entra en pánico y pierde el turno si cae su jefe.']],
    'jefe-goblin': ['Corona de chatarra y la voz más fuerte del clan.', ['Cada 3 turnos llama a un goblin, si hay un puesto libre.', '+2 de daño por cada goblin en juego.', 'Si muere, sus goblins pierden el turno.']],
    'chaman-goblin': ['Llega solo. No lo estará por mucho tiempo.', ['Al empezar el combate invoca 3 aliados al azar.', 'A veces cura 7 de vida a un aliado herido.']],
    sepulturero: ['Entierra a unos y desentierra a otros.', ['Cada 2 turnos excava un esqueleto, si hay un puesto libre.']],
    'madre-arana': ['Su lomo está cubierto de huevos.', ['Cada 3 turnos nace una cría, si hay un puesto libre.', 'Mientras viva, las arañas pequeñas casi siempre envenenan.']],
    arpia: ['Se lanza desde el techo y rompe tu formación.', ['Arrastra al frente a quien golpea.', '+2 de daño por cada otra arpía.']],
    carcelero: ['Guarda las llaves de celdas que nadie volvió a abrir.', ['Gancho: desde atrás arrastra al frente a quien golpea y lo encadena 2 turnos: no puede moverse y pierde 2 de defensa.', 'Le prepara la víctima al Verdugo.']],
    verdugo: ['Bronce en la cara, brasa en el filo.', ['Ejecución: +4 de daño contra héroes encadenados, y va primero por ellos.']],
    tamborilero: ['Mientras suene el tambor, nadie retrocede.', ['Redoble: turno por medio sus aliados ganan +1 de daño, hasta +3.', 'El bono desaparece cuando cae. Derríbalo primero.']],
    buzo: ['Bajó a buscar el tesoro y todavía no sube.', ['Su cuchillo corta los tubos: cada golpe suma 20 de oxígeno gastado.', 'No muerto: el Tajo consagrado le hace más daño.']],
    morena: ['Espera inmóvil hasta que a su presa le falta el aire.', ['Huele la asfixia: +4 de daño contra héroes con 50 o más de oxígeno gastado, y va primero por ellos.']],
    sacerdotisa: ['Reza a lo que duerme bajo las ruinas.', ['A veces cura 7 de vida a un aliado herido en lugar de atacar.', 'Nube de tinta: −2 de daño al héroe golpeado durante 2 turnos.']],
    triton: ['Guardianes de Atlántida que el abismo corrompió.', ['Corriente del tridente: tras golpear, el siguiente enemigo en atacar gana +3 de daño.']],
    naga: ['Cazadora paciente de las ruinas inundadas.', ['Remata a los envenenados: +3 de daño contra quien sufra veneno, sangrado, quemadura o maldición.', 'Sus colmillos pueden envenenar.']],
    medusa: ['Flota sin prisa entre las columnas rotas.', ['Su picadura paraliza un 30 % de las veces: el héroe pierde su próximo turno.', 'Deja veneno: prepara el golpe de la naga.']],
    cangrejo: ['Coral, bronce y paciencia.', ['Coraza de coral: mientras viva, los demás enemigos de Atlántida ganan +1 de defensa.', 'Derríbalo primero.']],
    sirena: ['Su canto roba el aire a los vivos.', ['Cada canto suma 15 de oxígeno gastado a su víctima.', 'No muerto: el Tajo consagrado le hace más daño.']],
    anguila: ['Una tormenta con dientes.', ['Descarga en cadena: el arco salta al héroe de al lado con la mitad del daño.']],
    rastreador: ['Sigue el rastro de sangre hasta el final.', ['Siempre ataca al héroe más herido a su alcance.']],
    pulpo: ['Un coloso de bronce que abraza lo que encuentra.', ['Abrazo de tentáculos: atrapa a un héroe 2 turnos: no puede moverse y pierde 2 de defensa.', 'Presa fácil: los enemigos de Atlántida hacen +2 de daño a los atrapados.']],
    'pez-linterna': ['Su farol es lo último que ven muchos.', ['Señuelo luminoso: deslumbra a un héroe y los enemigos lo prefieren (70 %).', 'Mientras viva, los golpes contra el deslumbrado hacen +3 de daño. Derríbalo primero.']],
    tiburon: ['Mitad bestia, mitad máquina, siempre hambriento.', ['Frenesí: +4 de daño contra héroes con menos de la mitad de su vida.', 'Muy rápido: suele actuar antes que tu grupo.']],
    'rey-triton': ['El soberano de Atlántida. Te estaba esperando.', ['Es tan grande que cualquier alcance lo toca.', 'Cada 3 turnos desata una ola de presión: golpea a todo el grupo y les quita aire.', 'Cada 4 turnos la marea sube: +20 de oxígeno gastado a todos.', 'Carga su especial Maremoto con cada turno suyo: al soltarlo, cada héroe pierde el 20 % de su vida actual.', 'Es muy difícil aturdirlo.']],
    minotauro: ['El dueño del laberinto. Te estaba esperando.', ['Es tan grande que cualquier alcance lo toca.', 'Cada 3 turnos embiste a todo el grupo y manda al fondo a quien iba delante.', 'Cada 4 turnos brama y gana 1 de daño.', 'Carga su especial Furia con cada turno suyo: al soltarlo, su daño sube un 20 % para siempre y ataca en ese mismo turno.', 'Es muy difícil aturdirlo.']],
  };

  const dano = (d) => d.map((x) => Math.round(x * DIFICULTAD)).join('–');
  const puestos = (l) => (l.length === 4 ? 'cualquiera' : l.join(', '));
  const carpeta = (tipo) => ENEMIGOS[tipo].mazmorra || 'minotauro';
  const imagen = (tipo) => dibujo(`img/${carpeta(tipo)}/${tipo}.png`, ENEMIGOS[tipo].icono, ENEMIGOS[tipo].nombre);

  function ver(tipo) {
    const en = ENEMIGOS[tipo];
    const [lema, habilidades] = FICHAS[tipo];
    const vida = en.jefe
      ? `${[0.5125, 1].map((f) => Math.round(en.vida * f * DIFICULTAD)).join(' a ')} (según tu grupo)`
      : Math.round(en.vida * DIFICULTAD);

    const stats = crear('dl', 'bestia-stats');
    [['Vida', vida], ['Defensa', en.defensa], ['Velocidad', en.vel]].forEach(([k, v]) => stats.append(crear('dt', '', k), crear('dd', '', v)));

    const ataques = crear('ul', 'ataques');
    en.ataques.forEach((a) => {
      const li = crear('li');
      li.append(crear('strong', '', a.nombre), crear('em', '', `${dano(a.dmg)} de daño`),
        crear('small', '', `Desde puestos: ${puestos(a.desde)} · Golpea a tus puestos: ${puestos(a.alcanza)}`));
      if (a.veneno) li.append(crear('span', '', `Puede dejar ${CONTINUOS[a.clase || 'veneno']}: ${a.veneno[0]} por turno durante ${a.veneno[1]} turnos.`));
      ataques.append(li);
    });

    const lista = crear('ul', 'bestia-habilidades');
    lista.append(...habilidades.map((t) => crear('li', '', t)));

    const ficha = $('bestia-ficha');
    ficha.replaceChildren(imagen(tipo), crear('h3', '', en.nombre), crear('p', 'epica', lema), stats,
      crear('h4', '', 'Habilidades'), lista, crear('h4', '', 'Ataques'), ataques,
      crear('p', 'bestia-nota', 'El daño es antes de restar tu defensa.'));
    ficha.scrollTop = 0;
    $('bestia-lista').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tipo === tipo));
  }

  // Una pestaña por mazmorra: cada una muestra solo sus enemigos.
  const MAZMORRAS = [
    { id: 'minotauro', nombre: 'Laberinto del Minotauro' },
    { id: 'atlantida', nombre: 'Atlántida', cerrada: !ATLANTIDA_ABIERTA },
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
