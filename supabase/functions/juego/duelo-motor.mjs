// GENERADO por herramientas/preparar-servidor.js a partir de juego/duelo-motor.js. No editar a mano.
const module = { exports: {} };
// Reglas del duelo entre dos jugadores (PvP). No toca la pantalla: se prueba con Node y corre en el servidor.
// Cada jugador lleva 4 héroes (se pueden repetir) y se turnan: el lado que parte lo decide un sorteo.
// Reutiliza los héroes y sus habilidades; las reglas del laberinto contra monstruos viven en mazmorra-motor.js.
(function (global) {
  const TAMANO_EQUIPO = 4;
  const RONDAS_MAXIMAS = 40; // si nadie gana, gana quien conserve más vida
  const FALTAS_PARA_PERDER = 3; // turnos seguidos agotados sin jugar
  // La cordura sube a la mitad de velocidad que contra monstruos (50 % más lenta).
  const CORDURA = { max: 100, porTurno: 5, porDano: 0.125, calma: 50 };
  const SUPER = { max: 100, porTurno: 16, porDano: 0.1 };
  const DEFENSA_DIVISOR = 3; // cada 3 puntos de defensa restan 1 de daño

  const entre = (azar, [a, b]) => a + Math.floor(azar() * (b - a + 1));
  const elegir = (azar, lista) => lista[Math.floor(azar() * lista.length)];
  const vivos = (lista) => lista.filter((u) => u.vida > 0);
  const anotar = (e, t) => e.registro.push(t);
  const otro = (lado) => (lado === 'a' ? 'b' : 'a');

  // Azar con semilla (mulberry32); su estado vive en e.rng para poder guardar y retomar la partida.
  const azarDe = (e) => () => {
    e.rng = (e.rng + 0x6D2B79F5) >>> 0;
    let t = e.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const CONTINUOS = { veneno: 'veneno', sangrado: 'sangrado', quemadura: 'quemadura', maldicion: 'maldición' };
  // Los tipos distintos conviven. Repetir uno lo renueva: se queda con el mayor daño y la mayor duración.
  function ponerMal(u, [dano, turnos], clase = 'veneno') {
    let mal = u.males.find((m) => m.clase === clase);
    if (!mal) u.males.push(mal = { clase, dano: 0, turnos: 0 });
    mal.dano = Math.max(mal.dano, dano);
    mal.turnos = Math.max(mal.turnos, turnos);
    return mal;
  }
  const estadosLimpios = () => ({ mejoras: [], males: [], escudo: 0, protector: null, protege: 0, trampa: 0, provoca: 0, provocaNueva: false, aturdido: false, ciego: 0, marca: 0, robado: false, recargas: {} });

  function crearUnidad(def, lado, i) {
    return {
      id: `${lado}${i}-${def.id}`, lado, heroe: def.id, nombre: def.nombre, color: def.color, ataques: def.ataques,
      vida: def.stats.vida, max: def.stats.vida,
      base: { daño: 0, defensa: def.stats.defensa, velocidad: def.stats.velocidad },
      cordura: 0, super: 0,
      // Rasgos del héroe (ver heroes.js): rabia, carga doble del supremo y forma de lobo.
      ...(def.rasgos || {}),
      ...(def.lobo ? { lobo: def.lobo.ataques, forma: 'humano' } : {}),
      ...estadosLimpios(),
    };
  }

  // equipos: { a: [héroes], b: [héroes] }, en el orden elegido (el primero va al frente).
  function crearDuelo(equipos, semilla, nombres = { a: 'Jugador A', b: 'Jugador B' }) {
    const e = {
      modo: 'duelo', rng: semilla >>> 0, azar: null, fase: 'combate', ronda: 0, turno: null, cola: [],
      primero: 'a', ganador: null, motivo: null, faltas: { a: 0, b: 0 }, nombres,
      registro: [], movidos: [],
      lados: {
        a: equipos.a.map((d, i) => crearUnidad(d, 'a', i)),
        b: equipos.b.map((d, i) => crearUnidad(d, 'b', i)),
      },
    };
    e.azar = azarDe(e);
    e.primero = e.azar() < 0.5 ? 'a' : 'b';
    anotar(e, `Sorteo: empieza ${nombres[e.primero]}.`);
    avanzar(e);
    return e;
  }

  const todos = (e) => [...e.lados.a, ...e.lados.b];
  const unidad = (e, id) => todos(e).find((u) => u.id === id);
  const ladoDe = (u) => u.lado;
  const puesto = (e, u) => vivos(e.lados[u.lado]).indexOf(u) + 1;
  // Rabia (hombre lobo): gana hasta "rabia" de daño extra mientras más vida pierde.
  const rabiaDe = (u) => (u.rabia ? Math.floor((1 - Math.max(0, u.vida) / u.max) * u.rabia) : 0);
  const valor = (u, stat) => u.mejoras.reduce((t, m) => t + (m.cambio[stat] || 0), u.base[stat]) + (stat === 'daño' ? rabiaDe(u) : 0);

  // Forma de lobo: cambia el repertorio de ataques durante unos turnos y luego vuelve a la humana.
  function transformar(e, u, turnos) {
    if (u.forma !== 'humano' || !u.lobo) return;
    u.humano = u.ataques;
    u.ataques = u.lobo;
    u.forma = 'lobo';
    u.formaTurnos = turnos;
    u.formaNueva = true;
    anotar(e, `¡${u.nombre} se transforma en lobo! Durante ${turnos} turnos solo desgarra y desangra.`);
  }
  function volverHumano(e, u) {
    if (u.forma !== 'lobo') return;
    u.ataques = u.humano;
    delete u.humano;
    u.forma = 'humano';
    u.formaTurnos = 0;
    u.formaNueva = false;
    anotar(e, `${u.nombre} recupera su forma humana.`);
  }
  const sinObjetivo = (ataque) => !['enemigo', 'aliado'].includes(ataque.fx.t);

  // "recibido": la carga viene de un golpe sufrido (algunos héroes cargan el doble).
  function cargarSuper(u, cuanto, recibido = false) {
    if (u.vida > 0) u.super = Math.min(SUPER.max, u.super + (recibido && u.cargaDoble ? cuanto * 2 : cuanto));
  }
  const loco = (u) => u.cordura >= CORDURA.max;
  function perderCordura(e, u, cuanto) {
    if (loco(u) || u.vida <= 0) return;
    u.cordura = Math.min(CORDURA.max, u.cordura + cuanto);
    if (loco(u)) anotar(e, `¡${u.nombre} pierde la cordura!`);
  }

  // Orden de la ronda: los dos lados se alternan, cada uno de más rápido a más lento. Parte el del sorteo
  // en las rondas impares y el otro en las pares.
  function ordenDeRonda(e) {
    const rapidos = (lado) => vivos(e.lados[lado]).map((u, i) => ({ u, i })).sort((x, y) => valor(y.u, 'velocidad') - valor(x.u, 'velocidad') || x.i - y.i).map((x) => x.u);
    const primero = e.ronda % 2 === 1 ? e.primero : otro(e.primero);
    const A = rapidos(primero);
    const B = rapidos(otro(primero));
    const orden = [];
    for (let i = 0; i < Math.max(A.length, B.length); i++) {
      if (A[i]) orden.push(A[i].id);
      if (B[i]) orden.push(B[i].id);
    }
    return orden;
  }

  function terminarSiCorresponde(e) {
    if (e.fase === 'fin') return true;
    const a = vivos(e.lados.a).length;
    const b = vivos(e.lados.b).length;
    if (a && b) return false;
    return cerrarDuelo(e, a ? 'a' : 'b', 'caída');
  }

  function cerrarDuelo(e, ganador, motivo) {
    e.fase = 'fin';
    e.ganador = ganador;
    e.motivo = motivo;
    e.turno = null;
    e.cola = [];
    anotar(e, motivo === 'caída' ? `${e.nombres[ganador]} gana el duelo.` : `${e.nombres[ganador]} gana el duelo (${motivo}).`);
    return true;
  }

  // Resuelve turnos hasta que le toque elegir a un héroe.
  function avanzar(e) {
    while (e.fase === 'combate' && !terminarSiCorresponde(e)) {
      if (!e.cola.length) {
        e.ronda += 1;
        if (e.ronda > RONDAS_MAXIMAS) { terminarPorTiempo(e); return; }
        e.cola = ordenDeRonda(e);
      }
      const u = unidad(e, e.cola.shift());
      if (!u || u.vida <= 0) continue;
      if (u.males.length) {
        u.males.forEach((m) => {
          if (u.vida <= 0) return;
          u.vida = Math.max(0, u.vida - m.dano);
          m.turnos -= 1;
          anotar(e, `${u.nombre} sufre ${m.dano} de daño por ${CONTINUOS[m.clase]} (${m.turnos ? `quedan ${m.turnos}` : 'se disipa'}).`);
        });
        u.males = u.males.filter((m) => m.turnos > 0);
        if (u.vida <= 0) { anotar(e, `${u.nombre} cae.`); continue; }
      }
      if (u.aturdido) {
        u.aturdido = false;
        anotar(e, `${u.nombre} pierde el turno.`);
        continue;
      }
      if (loco(u)) {
        delirar(e, u);
        cerrarTurno(e, u);
        continue;
      }
      e.turno = u.id;
      return;
    }
  }

  function terminarPorTiempo(e) {
    const vida = (lado) => e.lados[lado].reduce((t, u) => t + Math.max(0, u.vida), 0);
    const a = vida('a');
    const b = vida('b');
    cerrarDuelo(e, a === b ? otro(e.primero) : a > b ? 'a' : 'b', 'por tiempo');
  }

  // Turno de un héroe enloquecido: golpea a cualquiera, incluso a un compañero o a sí mismo. Después se calma.
  function delirar(e, u) {
    const golpes = u.ataques.filter((a) => a.fx.dmg && !a.super);
    const ataque = golpes.length ? elegir(e.azar, golpes) : { nombre: 'Golpe de laúd', fx: { dmg: [1, 3] } };
    const blanco = elegir(e.azar, vivos(todos(e)));
    const dano = Math.max(1, entre(e.azar, ataque.fx.dmg) + valor(u, 'daño') - Math.floor(Math.max(0, valor(blanco, 'defensa')) / DEFENSA_DIVISOR));
    blanco.vida = Math.max(0, blanco.vida - dano);
    anotar(e, `${u.nombre}, enloquecido, usa ${ataque.nombre} contra ${blanco === u ? 'sí mismo' : blanco.nombre}: ${dano} de daño.`);
    if (blanco.vida === 0) anotar(e, `${blanco.nombre} cae.`);
    u.cordura = CORDURA.calma;
    anotar(e, `${u.nombre} recupera el sentido.`);
  }

  function cerrarTurno(e, actor, usado) {
    perderCordura(e, actor, CORDURA.porTurno);
    if (usado && usado.super) actor.super = 0;
    else cargarSuper(actor, SUPER.porTurno);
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

  function finDeTurno(e, actor, usado) {
    cerrarTurno(e, actor, usado);
    avanzar(e);
  }

  // A quién se puede apuntar ('grupo', 'yo' y 'enemigos' no piden objetivo).
  function objetivos(e, ataque) {
    const actor = unidad(e, e.turno);
    const t = ataque.fx.t;
    if (t === 'enemigo' || t === 'enemigos') {
      const alcance = vivos(e.lados[otro(actor.lado)]).filter((x) => !ataque.alcanza || ataque.alcanza.includes(puesto(e, x)));
      // Provocación: un golpe a un solo blanco debe ir contra el provocador, si está a su alcance.
      const provocadores = alcance.filter((x) => x.provoca > 0);
      return (t === 'enemigo' && provocadores.length ? provocadores : alcance).map((x) => x.id);
    }
    if (t === 'aliado') return vivos(e.lados[actor.lado]).filter((h) => !ataque.fx.proteger || h.id !== actor.id).map((h) => h.id);
    return [];
  }

  // null si el héroe de turno puede usarlo; si no, el motivo.
  function bloqueo(e, ataque) {
    const actor = unidad(e, e.turno);
    if (ataque.super && actor.super < SUPER.max) return `Carga ${actor.super}/${SUPER.max}`;
    if (actor.recargas[ataque.nombre] > 0) return 'Recargando';
    if (ataque.alFondo && puesto(e, actor) !== vivos(e.lados[actor.lado]).length) return 'Solo desde el último puesto, al fondo';
    if (!ataque.desde.includes(puesto(e, actor))) return `Solo desde el puesto ${ataque.desde.join(', ')}`;
    if (!['yo', 'grupo'].includes(ataque.fx.t) && !objetivos(e, ataque).length) return 'Nadie a su alcance';
    return null;
  }

  // Cambia de lugar con el vecino en pie: -1 hacia el frente, +1 hacia atrás.
  function desplazar(e, u, paso) {
    const lista = e.lados[u.lado];
    const vecino = vivos(lista)[puesto(e, u) - 1 + paso];
    if (!vecino) return false;
    const i = lista.indexOf(u);
    const j = lista.indexOf(vecino);
    [lista[i], lista[j]] = [lista[j], lista[i]];
    return true;
  }

  function avisarFormacion(e, lado, antes, principal, texto, textoOtros) {
    vivos(e.lados[lado]).forEach((h) => {
      const desde = antes.get(h.id);
      const a = puesto(e, h);
      if (desde === undefined || desde === a) return;
      const causa = h === principal ? texto : textoOtros;
      anotar(e, `${h.nombre} ${causa} (puesto ${desde} → ${a}).`);
      e.movidos.push({ id: h.id, desde, a, texto: causa });
    });
  }
  const formacion = (e, lado) => new Map(vivos(e.lados[lado]).map((h) => [h.id, puesto(e, h)]));

  // Mover en combate gasta el turno.
  function mover(e, paso) {
    if (e.fase !== 'combate' || !e.turno || (paso !== 1 && paso !== -1)) return false;
    const u = unidad(e, e.turno);
    if (!desplazar(e, u, paso)) return false;
    anotar(e, `${u.nombre} ${paso < 0 ? 'avanza' : 'retrocede'} al puesto ${puesto(e, u)}.`);
    finDeTurno(e, u);
    return true;
  }

  function pasar(e) {
    if (e.fase !== 'combate' || !e.turno) return false;
    const u = unidad(e, e.turno);
    anotar(e, `${u.nombre} espera.`);
    finDeTurno(e, u);
    return true;
  }

  // El jugador del turno agotó su tiempo: se pasa el turno; con varias faltas seguidas pierde el duelo.
  function agotarTurno(e) {
    if (e.fase !== 'combate' || !e.turno) return false;
    const lado = unidad(e, e.turno).lado;
    e.faltas[lado] += 1;
    anotar(e, `${e.nombres[lado]} se quedó sin tiempo.`);
    if (e.faltas[lado] >= FALTAS_PARA_PERDER) { cerrarDuelo(e, otro(lado), 'abandono por inactividad'); return true; }
    pasar(e);
    return true;
  }

  function rendirse(e, lado) {
    if (e.fase !== 'combate') return false;
    cerrarDuelo(e, otro(lado), 'rendición');
    return true;
  }

  function usar(e, indice, objetivoId) {
    if (e.fase !== 'combate' || !e.turno) return false;
    const actor = unidad(e, e.turno);
    const ataque = actor.ataques[indice];
    if (!ataque || bloqueo(e, ataque)) return false;
    if (!sinObjetivo(ataque) && !objetivos(e, ataque).includes(objetivoId)) return false;
    const fx = ataque.fx;
    const hostil = ['enemigo', 'enemigos'].includes(fx.t);
    anotar(e, `${actor.nombre}: ${ataque.nombre}.`);
    e.faltas[actor.lado] = 0;

    let falla = false;
    if (hostil) {
      // Red de láseres del rival: el primero en atacar la recibe.
      const trampero = vivos(e.lados[otro(actor.lado)]).find((h) => h.trampa);
      if (trampero) {
        actor.vida = Math.max(0, actor.vida - trampero.trampa);
        anotar(e, `${actor.nombre} cae en la red de ${trampero.nombre}: ${trampero.trampa} de daño.`);
        trampero.trampa = 0;
        if (actor.vida <= 0) { anotar(e, `${actor.nombre} cae.`); falla = true; }
      }
      if (!falla && actor.ciego > 0) {
        actor.ciego -= 1;
        if (e.azar() < 0.6) { anotar(e, `${actor.nombre} falla.`); falla = true; }
      }
    }

    if (!falla) {
      let blancos;
      if (fx.t === 'yo') blancos = [actor];
      else if (fx.t === 'grupo') blancos = fx.revive ? e.lados[actor.lado].slice() : vivos(e.lados[actor.lado]);
      else if (fx.t === 'enemigos') blancos = objetivos(e, ataque).slice(0, fx.maximo).map((id) => unidad(e, id));
      else blancos = [unidad(e, objetivoId)];
      blancos.forEach((b) => aplicar(e, actor, b, fx, hostil));
      if (fx.curaGrupo) vivos(e.lados[actor.lado]).forEach((a) => aplicar(e, actor, a, { cura: fx.curaGrupo }, false));
      if (fx.avanza) {
        const antes = formacion(e, actor.lado);
        if (desplazar(e, actor, -1)) avisarFormacion(e, actor.lado, antes, actor, `avanza con ${ataque.nombre}`, `cede su puesto: ${actor.nombre} le pasó por delante`);
      }
      if (fx.alFrente) {
        const antes = formacion(e, actor.lado);
        let movido = false;
        while (desplazar(e, actor, -1)) movido = true;
        if (movido) avisarFormacion(e, actor.lado, antes, actor, `se lanza al frente con ${ataque.nombre}`, `cede su puesto: ${actor.nombre} le pasó por delante`);
      }
    }
    finDeTurno(e, actor, ataque);
    return true;
  }

  function aplicar(e, actor, objetivo, fx, hostil) {
    let b = objetivo;
    if (hostil) {
      // Muro de fe: el protector recibe el golpe en lugar del protegido.
      if (b.protege > 0) {
        const p = unidad(e, b.protector);
        b.protege -= 1;
        if (p && p.vida > 0 && p !== b) { anotar(e, `${p.nombre} se interpone por ${b.nombre}.`); b = p; }
      }
      // Escudo de luz: absorbe el golpe entero.
      if (b.escudo > 0) { b.escudo -= 1; anotar(e, `El escudo de luz protege a ${b.nombre}.`); return; }
    }
    if (fx.revive && b.vida <= 0) {
      b.vida = Math.max(1, Math.ceil(b.max * (fx.reviveVida ?? 0.4)));
      volverHumano(e, b);
      Object.assign(b, estadosLimpios());
      anotar(e, `${b.nombre} se levanta con ${b.vida} de vida.`);
    }
    if (fx.dmg) {
      let dano = entre(e.azar, fx.dmg) + valor(actor, 'daño') + (b.marca || 0);
      if (fx.critico && e.azar() < fx.critico) { dano = Math.round(dano * 1.6); anotar(e, '¡Golpe crítico!'); }
      if (!fx.perfora) dano -= Math.floor(Math.max(0, valor(b, 'defensa')) / DEFENSA_DIVISOR);
      dano = Math.max(1, dano);
      b.vida = Math.max(0, b.vida - dano);
      anotar(e, `${b.nombre} recibe ${dano} de daño.`);
      perderCordura(e, b, Math.ceil(dano * CORDURA.porDano));
      cargarSuper(b, Math.ceil(dano * SUPER.porDano), true);
      if (fx.drena) {
        actor.vida = Math.min(actor.max, actor.vida + dano);
        anotar(e, `${actor.nombre} absorbe ${dano} de vida.`);
      }
      if (b.vida === 0) anotar(e, `${b.nombre} cae.`);
    }
    if (fx.cura) {
      const antes = b.vida;
      b.vida = Math.min(b.max, b.vida + entre(e.azar, fx.cura));
      if (b.vida > antes) anotar(e, `${b.nombre} recupera ${b.vida - antes} de vida.`);
    }
    if (fx.limpia && b.males.length) {
      anotar(e, `${b.nombre} se limpia de ${b.males.map((m) => CONTINUOS[m.clase]).join(' y ')}.`);
      b.males = [];
    }
    if (fx.limpiaTodo && b.vida > 0) {
      const malo = (m) => !m.piedra && !m.atrapa && Object.values(m.cambio).every((v) => v < 0);
      const quedan = b.mejoras.filter((m) => !malo(m));
      if (b.ciego || quedan.length !== b.mejoras.length) anotar(e, `${b.nombre} se libra de sus estados dañinos.`);
      b.ciego = 0;
      b.mejoras = quedan;
    }
    if (b.vida <= 0) return; // a quien cayó no se le aplican estados
    if (fx.veneno) {
      const mal = ponerMal(b, fx.veneno, fx.clase);
      anotar(e, `${b.nombre} sufre ${CONTINUOS[mal.clase]}: −${mal.dano} por turno, ${mal.turnos} turnos.`);
    }
    if (fx.aturde) {
      if (e.azar() < fx.aturde) { b.aturdido = true; anotar(e, `${b.nombre} queda aturdido: pierde su próximo turno.`); }
      else anotar(e, `${b.nombre} resiste el aturdimiento.`);
    }
    if (fx.ciega) {
      if (e.azar() < fx.ciega) { b.ciego = 1; anotar(e, `${b.nombre} queda cegado.`); }
      else anotar(e, `${b.nombre} evita la ceguera.`);
    }
    if (fx.marca) { b.marca = Math.max(b.marca || 0, fx.marca); anotar(e, `${b.nombre} queda marcado: +${b.marca} de daño recibido.`); }
    if (fx.hurto && !b.robado) {
      b.robado = true;
      b.mejoras.push({ cambio: { daño: -fx.hurto }, dura: 99, nueva: false });
      actor.mejoras.push({ cambio: { daño: fx.hurto }, dura: 99, nueva: true });
      anotar(e, `${b.nombre} pierde ${fx.hurto} de daño y ${actor.nombre} lo gana.`);
    }
    if (fx.mejora) {
      b.mejoras.push({ cambio: fx.mejora, dura: fx.dura, nueva: b === actor });
      const cambios = Object.entries(fx.mejora).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} de ${k}`).join(', ');
      anotar(e, `${b.nombre}: ${cambios} durante ${fx.dura} turnos.`);
    }
    if (fx.transforma) transformar(e, b, fx.transforma);
    if (fx.provoca) { b.provoca = fx.provoca; b.provocaNueva = true; anotar(e, `${b.nombre} provoca al rival: solo podrán atacarlo a él durante ${fx.provoca} turnos.`); }
    if (fx.escudo) { b.escudo = fx.escudo; anotar(e, `${b.nombre} gana un escudo de luz.`); }
    if (fx.proteger) { b.protector = actor.id; b.protege = fx.proteger; anotar(e, `${actor.nombre} protege a ${b.nombre} de ${fx.proteger} golpes.`); }
    if (fx.trampa) { b.trampa = fx.trampa; anotar(e, `${b.nombre} tiende una red: ${fx.trampa} de daño al próximo atacante.`); }
  }

  // Guardar y retomar el duelo. Con "publico" se quita el estado del azar.
  function exportar(e, publico = false) {
    const { azar, rng, ...resto } = e;
    return JSON.parse(JSON.stringify({ ...resto, ...(publico ? {} : { rng }) }));
  }
  // Las partidas guardadas antes traían un solo estado en "veneno".
  function migrarMales(u) {
    if (!u.males) u.males = u.veneno ? [u.veneno] : [];
    delete u.veneno;
  }
  function importar(estado) {
    const e = JSON.parse(JSON.stringify(estado));
    Object.values(e.lados).flat().forEach(migrarMales);
    e.azar = azarDe(e);
    return e;
  }

  // Lo que queda de esta ronda, para mostrar el orden de turnos.
  function linea(e) {
    if (e.fase !== 'combate') return { ahora: [], despues: [] };
    const ahora = [e.turno, ...e.cola].map((id) => unidad(e, id)).filter((u) => u && u.vida > 0);
    return { ahora, siguiente: e.ronda };
  }

  const Duelo = {
    TAMANO_EQUIPO, RONDAS_MAXIMAS, FALTAS_PARA_PERDER, CORDURA, SUPER,
    crearDuelo, usar, mover, pasar, agotarTurno, rendirse, exportar, importar,
    objetivos, bloqueo, sinObjetivo, unidad, puesto, valor, linea, loco,
  };
  if (typeof module !== 'undefined') module.exports = Duelo;
  else global.Duelo = Duelo;
})(this);

export default module.exports;
