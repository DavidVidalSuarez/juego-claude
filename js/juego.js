'use strict';
// El Último Faro: lógica principal, dibujado e interfaz.
(() => {
  const D = window.Datos, Gr = window.Graficos, Snd = window.Sonido, S = Gr.S, TAU = Math.PI * 2;
  const $ = (id) => document.getElementById(id);
  const lienzo = $('lienzo');
  const ctx = lienzo.getContext('2d', { alpha: false });
  const capaLuz = document.createElement('canvas');
  const lctx = capaLuz.getContext('2d');

  const esTactil = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const MAX_ENEMIGOS = esTactil ? 150 : 210;
  const MAX_CRISTALES = esTactil ? 160 : 240;
  const MAX_PARTICULAS = esTactil ? 200 : 380;
  const parametros = new URLSearchParams(location.search);

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const formatoTiempo = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------------- La isla ----------------
  const ISLA_R = D.ISLA_RADIO;
  const RADIOS = new Float32Array(360);
  for (let i = 0; i < 360; i++) {
    const a = i * Math.PI / 180;
    RADIOS[i] = ISLA_R + 34 * Math.sin(3 * a + 1) + 20 * Math.sin(5 * a + 2) + 10 * Math.sin(9 * a + 0.5);
  }
  function radioIsla(a) {
    let d = (a * 180 / Math.PI) % 360; if (d < 0) d += 360;
    const i = Math.floor(d), f = d - i;
    return RADIOS[i] * (1 - f) + RADIOS[(i + 1) % 360] * f;
  }
  function caminoIsla(desplazamiento) {
    const p = new Path2D();
    for (let i = 0; i < 360; i += 3) {
      const a = i * Math.PI / 180, r = RADIOS[i] + desplazamiento;
      if (i === 0) p.moveTo(Math.cos(a) * r, Math.sin(a) * r); else p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    p.closePath();
    return p;
  }
  const P_BAJIO = caminoIsla(50), P_ESPUMA = caminoIsla(8), P_ARENA = caminoIsla(0), P_HIERBA = caminoIsla(-50);

  const FARO_R = D.FARO.radio;
  const LAMPARA_Y = -117;
  const CASETA = { x: -112, y: 84, r: 26 };
  const OBSTACULOS = [{ x: 0, y: 0, r: FARO_R }, CASETA];
  const ANG_BARCA = 1.15;

  // Decoración fija (siempre la misma isla)
  const decoracion = [], rocasMarinas = [];
  (() => {
    let semilla = 1234;
    const r = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    const libre = (x, y, m) => Math.hypot(x, y) > FARO_R + m && Math.hypot(x - CASETA.x, y - CASETA.y) > CASETA.r + m;
    const punto = (rMax) => { const a = r() * TAU, d = Math.sqrt(r()) * rMax; return [Math.cos(a) * d, Math.sin(a) * d, a]; };
    for (let i = 0; i < 110; i++) { const [x, y, a] = punto(ISLA_R); if (Math.hypot(x, y) < radioIsla(a) - 70 && libre(x, y, 20)) decoracion.push({ x, y, s: 'mata', v: i % 3 }); }
    for (let i = 0; i < 45; i++) { const [x, y, a] = punto(ISLA_R); if (Math.hypot(x, y) < radioIsla(a) - 70 && libre(x, y, 20)) decoracion.push({ x, y, s: 'flores', v: i % 4 }); }
    for (let i = 0; i < 140; i++) { const [x, y, a] = punto(ISLA_R); if (Math.hypot(x, y) < radioIsla(a) - 75) decoracion.unshift({ x, y, s: 'mancha', v: i % 4 }); }
    for (let i = 0; i < 60; i++) { const a = r() * TAU, d = radioIsla(a) - 12 - r() * 30; decoracion.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: 'concha', v: i % 3 }); }
    for (let i = 0; i < 30; i++) { const [x, y, a] = punto(ISLA_R); if (Math.hypot(x, y) < radioIsla(a) - 15 && libre(x, y, 20)) decoracion.push({ x, y, s: 'piedra', v: i % 2 }); }
    for (let i = 0; i < 16; i++) { const a = r() * TAU, d = radioIsla(a) + 90 + r() * 260; rocasMarinas.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, v: i % 3 }); }
    const rb = radioIsla(ANG_BARCA) - 22;
    decoracion.push({ x: Math.cos(ANG_BARCA) * rb, y: Math.sin(ANG_BARCA) * rb, s: 'barca', v: -1 });
  })();
  const FIN_SENDERO = (() => { const r = radioIsla(ANG_BARCA) - 40; return { x: Math.cos(ANG_BARCA) * r, y: Math.sin(ANG_BARCA) * r }; })();

  // ---------------- Pantalla y escala ----------------
  let W = 1, H = 1, cssW = 1, cssH = 1, dpr = 1, K = 1;
  let margenArriba = 0, margenIzq = 0, margenDcha = 0, margenAbajo = 0;
  const medidor = document.createElement('div');
  medidor.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;pointer-events:none;visibility:hidden;' +
    'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(medidor);

  function redimensionar() {
    cssW = window.innerWidth; cssH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, esTactil ? 1.5 : 2);
    const maxPx = esTactil ? 1.7e6 : 3.4e6;
    if (cssW * cssH * dpr * dpr > maxPx) dpr = Math.max(1, Math.sqrt(maxPx / (cssW * cssH)));
    W = Math.round(cssW * dpr); H = Math.round(cssH * dpr);
    lienzo.width = W; lienzo.height = H;
    const zoom = clamp(Math.sqrt((cssW * cssH) / (950 * 620)), 0.62, 1.9);
    K = zoom * dpr;
    capaLuz.width = Math.ceil(cssW / 3); capaLuz.height = Math.ceil(cssH / 3);
    Gr.preparar(K);
    const cs = getComputedStyle(medidor);
    margenArriba = parseFloat(cs.paddingTop) || 0; margenDcha = parseFloat(cs.paddingRight) || 0;
    margenAbajo = parseFloat(cs.paddingBottom) || 0; margenIzq = parseFloat(cs.paddingLeft) || 0;
  }
  let temporizadorRedim = null;
  window.addEventListener('resize', () => { clearTimeout(temporizadorRedim); temporizadorRedim = setTimeout(redimensionar, 120); });

  // ---------------- Menos destellos y temblores ----------------
  // Por defecto sigue la opción «reducir movimiento» del sistema; el jugador puede cambiarla.
  const prefiereCalma = matchMedia('(prefers-reduced-motion: reduce)');
  let calmaGuardada = null;
  try { calmaGuardada = localStorage.getItem('ultimoFaro.calma'); } catch (e) { /* nada */ }
  let calma = calmaGuardada === null ? prefiereCalma.matches : calmaGuardada === '1';
  if (prefiereCalma.addEventListener) prefiereCalma.addEventListener('change', () => { if (calmaGuardada === null) { calma = prefiereCalma.matches; pintarOpciones(); } });
  // Alterna entre dos estados a la frecuencia dada, salvo en modo calma
  const parpadea = (frecuencia, t = tReal) => !calma && Math.floor(t * frecuencia) % 2 === 1;

  // ---------------- Estado ----------------
  let G = null;
  const cam = { x: 0, y: -30 };
  let tReal = 0;
  let angMenu = -1;

  function nuevaPartida() {
    const J = D.JUGADORA;
    G = {
      estado: 'jugando', t: 0, oleada: 0,
      jugador: { x: 0, y: 70, r: J.radio, vida: J.vida, vidaMax: J.vida, vel: J.velocidad, regen: 0, iman: J.iman, invul: 0, paso: 0, mov: false, mira: 1, dx: 0, dy: 1 },
      faro: { luz: D.FARO.luz, luzMax: D.FARO.luz, ang: -1, hazT: 0, drenando: false },
      enemigos: [], proy: [], proyE: [], cristales: [], particulas: [], textos: [], objetos: [], ondas: [],
      armas: { destello: 1 }, pasivas: {}, cds: { destello: 0.6, arpon: 0.5, campana: 1 },
      gaviotasAng: 0, gaviotasPos: [],
      nivel: 1, xp: 0, xpSig: 5, pendientes: 0, muertes: 0, acum: 0, combo: 0, comboT: 0,
      eventos: crearEventos(), jefe: null, avisoJefe: false, jefeSalio: false,
      banner: null, temblor: 0, fin: null, amanecer: 0, nMedusas: 0,
      multDano: 1, multCd: 1, flashDano: 0
    };
    cam.x = 0; cam.y = 40;
    const saltar = parseFloat(parametros.get('saltar'));
    if (saltar > 0) {
      G.demo = true; // las partidas de demostración no cuentan para el récord
      G.t = saltar;
      for (const ev of G.eventos) if (ev.t < saltar) ev.hecho = true;
      for (let i = 0; i < Math.floor(saltar / 14); i++) { const ops = generarOpciones(); aplicarMejora(ops[0]); G.nivel++; }
      G.xpSig = xpParaNivel(G.nivel);
    }
  }
  const xpParaNivel = (n) => 5 + (n - 1) * 5;

  // ---------------- Rejilla espacial para colisiones ----------------
  const CELDA = 64, GMIN = -1000, GCOLS = Math.ceil(2000 / CELDA);
  const rejilla = Array.from({ length: GCOLS * GCOLS }, () => []);
  const celda = (v) => { const c = Math.floor((v - GMIN) / CELDA); return c < 0 ? 0 : c >= GCOLS ? GCOLS - 1 : c; };
  function construirRejilla() {
    for (let i = 0; i < rejilla.length; i++) rejilla[i].length = 0;
    for (const e of G.enemigos) if (!e.muerto) rejilla[celda(e.y) * GCOLS + celda(e.x)].push(e);
  }
  const vecinosTmp = [];
  function vecinos(x, y, r) {
    vecinosTmp.length = 0;
    const x0 = celda(x - r - 30), x1 = celda(x + r + 30), y0 = celda(y - r - 30), y1 = celda(y + r + 30);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = rejilla[cy * GCOLS + cx];
      for (let i = 0; i < c.length; i++) vecinosTmp.push(c[i]);
    }
    return vecinosTmp;
  }

  // ---------------- Efectos visuales ----------------
  const reservaParticulas = [];
  function particula(x, y, vx, vy, vida, color, tam) {
    if (G.particulas.length >= MAX_PARTICULAS) return;
    const p = reservaParticulas.pop() || {};
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.vida = vida; p.vidaMax = vida; p.color = color; p.tam = tam;
    G.particulas.push(p);
  }
  // Quita de una lista los elementos que ya no sirven sin crear listas nuevas
  function compactar(lista, sigue, reserva) {
    let n = 0;
    for (let i = 0; i < lista.length; i++) {
      const x = lista[i];
      if (sigue(x)) lista[n++] = x; else if (reserva && reserva.length < 500) reserva.push(x);
    }
    lista.length = n;
  }
  const conVida = (x) => x.vida > 0;
  const noMuerto = (e) => !e.muerto;
  const cristalVivo = (c) => c.valor > 0;
  const objetoVivo = (o) => o.t >= 0 && o.t < 40;
  const ondaViva = (o) => o.t < 0.55;
  const textoVivo = (t) => t.t > 0;
  function estallido(x, y, color, n, fuerza = 120) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = rnd(0.3, 1) * fuerza;
      particula(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.3, 0.7), color, rnd(2, 4.5));
    }
  }
  function salpicadura(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = rnd(30, 90);
      particula(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rnd(0.4, 0.8), i % 2 ? '#bfe8ff' : '#ffffff', rnd(2, 3.5));
    }
  }
  function texto(x, y, txt, color) { if (G.textos.length < 30) G.textos.push({ x, y, txt, color, t: 1.2 }); }
  function banner(titulo, sub = '', dur = 3) { G.banner = { titulo, sub, t: dur, dur }; anunciar(titulo + (sub ? '. ' + sub : '')); }
  // Lo lee en voz alta un lector de pantalla, si se usa
  function anunciar(txt) { const a = $('anuncios'); a.textContent = ''; setTimeout(() => { a.textContent = txt; }, 50); }

  // ---------------- Criaturas ----------------
  const multVida = () => 1 + G.t / 130;
  const COLOR_ENEMIGO = { cangrejo: '#c0607a', anguila: '#4fb3a0', medusa: '#d08cff', bruto: '#e0805a', jefe: '#8a6cff' };

  function crearEnemigo(tipo, x, y) {
    const d = D.ENEMIGOS[tipo];
    const m = tipo === 'jefe' ? 1 : multVida();
    const e = {
      tipo, d, x, y, kx: 0, ky: 0, vida: d.vida * m, vidaMax: d.vida * m, r: d.radio,
      vel: d.velocidad * (tipo === 'jefe' ? 1 : rnd(0.92, 1.08) * (1 + Math.min(G.t, 300) / 1500)),
      emerge: 0.6, flash: 0, anim: Math.random() * 10, fase: Math.random() * TAU, muerto: false, golpeG: 0, mira: 1
    };
    G.enemigos.push(e);
    return e;
  }
  function generarEnAngulo(tipo, a, extra = 40) {
    const r = radioIsla(a) + extra;
    const e = crearEnemigo(tipo, Math.cos(a) * r, Math.sin(a) * r);
    if (Math.random() < 0.35) salpicadura(e.x, e.y, 6);
    return e;
  }
  function generar(tipo) {
    const j = G.jugador;
    const lejos = Math.hypot(j.x, j.y) > 110;
    let a = lejos ? Math.atan2(j.y, j.x) + rnd(-1.3, 1.3) : Math.random() * TAU;
    for (let i = 0; i < 6; i++) {
      const r = radioIsla(a) + 40;
      if (Math.hypot(Math.cos(a) * r - j.x, Math.sin(a) * r - j.y) > 230) break;
      a += (Math.random() < 0.5 ? -1 : 1) * 0.7;
    }
    generarEnAngulo(tipo, a);
    Snd.salpicar();
  }
  function elegirTipo() {
    const t = G.t;
    const pesos = [
      ['cangrejo', 1],
      ['anguila', t > 20 ? 0.6 : 0],
      ['medusa', t > 45 && G.nMedusas < 2 + Math.floor(t / 70) ? 0.22 : 0],
      ['bruto', t > 95 ? 0.1 + t / 2200 : 0]
    ];
    let total = 0; for (const p of pesos) total += p[1];
    let x = Math.random() * total;
    for (const p of pesos) { x -= p[1]; if (x <= 0) return p[0]; }
    return 'cangrejo';
  }
  function crearEventos() {
    return [
      { t: 62, f: () => { banner('¡Marea de anguilas!', 'Llegan todas por el mismo lado'); const a = Math.random() * TAU; for (let i = 0; i < 18; i++) generarEnAngulo('anguila', a + rnd(-0.35, 0.35), rnd(30, 90)); Snd.salpicar(); } },
      { t: 150, f: () => { banner('¡Cerco de cangrejos!', 'Te rodean desde toda la orilla'); for (let i = 0; i < 34; i++) generarEnAngulo('cangrejo', (i / 34) * TAU); Snd.salpicar(); } },
      { t: 205, f: () => { banner('¡Enjambre de medusas!', '¡Defiende el faro!'); const a = Math.random() * TAU; for (let i = 0; i < 10; i++) generarEnAngulo('medusa', a + rnd(-0.9, 0.9)); } },
      { t: 250, f: () => { banner('¡Llegan los ermitaños!', 'Duros como la roca'); const j = G.jugador; const a = Math.atan2(j.y, j.x); for (let i = 0; i < 6; i++) generarEnAngulo('bruto', a + rnd(-1.2, 1.2)); } }
    ];
  }

  function director(dt) {
    const t = G.t;
    if (!G.jefeSalio) {
      const ol = Math.min(10, Math.floor(t / 30) + 1);
      if (ol !== G.oleada) {
        G.oleada = ol; Snd.intensidad(ol);
        if (ol > 1) { banner('Oleada ' + ol, ol === 10 ? 'La última antes del amanecer' : 'El mar se agita'); Snd.sirena(); }
      }
    }
    for (const ev of G.eventos) if (!ev.hecho && t >= ev.t) { ev.hecho = true; ev.f(); }
    if (!G.avisoJefe && t >= D.DURACION_NOCHE - 10) {
      G.avisoJefe = true; banner('Algo enorme se agita bajo el agua…', 'Prepárate', 4); Snd.rugido(); G.temblor = 0.8;
    }
    if (!G.jefeSalio && t >= D.DURACION_NOCHE) aparecerJefe();
    const ritmo = G.jefe ? 1.1 : 0.7 + t / 50;
    G.acum += ritmo * dt;
    while (G.acum >= 1) {
      G.acum -= 1;
      if (G.enemigos.length < MAX_ENEMIGOS) generar(elegirTipo());
    }
  }

  // ---------------- El jefe ----------------
  function aparecerJefe() {
    G.jefeSalio = true;
    const j = G.jugador;
    const a = Math.hypot(j.x, j.y) > 100 ? Math.atan2(j.y, j.x) + rnd(-0.5, 0.5) : Math.random() * TAU;
    const r = radioIsla(a) + 70;
    const e = crearEnemigo('jefe', Math.cos(a) * r, Math.sin(a) * r);
    e.emerge = 2;
    e.at = { estado: 'normal', t: 0, tinta: 3, carga: 6, invoca: 9, dx: 0, dy: 0, furia: false };
    G.jefe = e;
    salpicadura(e.x, e.y, 30);
    banner('¡Abisal, el Devorador de Luz!', 'Derrótalo para que amanezca', 4);
    Snd.rugido(); Snd.musica('jefe');
    G.temblor = 1;
  }
  function rafagaTinta(e, n, vel) {
    const off = Math.random() * TAU;
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * TAU;
      G.proyE.push({ x: e.x + Math.cos(a) * 40, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * vel, vy: Math.sin(a) * vel, vida: 5, r: 8 });
    }
    Snd.tinta();
  }
  function actualizarJefe(e, dt) {
    const a = e.at, j = G.jugador;
    const furia = e.vida < e.vidaMax * 0.5;
    if (furia && !a.furia) { a.furia = true; banner('¡Abisal está furioso!', 'Su luz robada parpadea', 2.5); Snd.rugido(); G.temblor = 0.8; }
    const dx = j.x - e.x, dy = j.y - e.y, dist = Math.hypot(dx, dy) || 1;
    if (a.estado === 'aviso') {
      a.t -= dt;
      if (a.t <= 0) { a.estado = 'carga'; a.t = 0.7; Snd.carga(); }
      return;
    }
    if (a.estado === 'carga') {
      e.x += a.dx * 560 * dt; e.y += a.dy * 560 * dt;
      a.t -= dt; G.temblor = Math.max(G.temblor, 0.25);
      if (Math.random() < 0.5) particula(e.x - a.dx * 50, e.y - a.dy * 50, -a.dx * 60, -a.dy * 60, 0.5, '#5b4a8a', 5);
      if (a.t <= 0) a.estado = 'normal';
    } else {
      const v = e.vel * (furia ? 1.3 : 1);
      e.x += (dx / dist) * v * dt; e.y += (dy / dist) * v * dt;
      if (Math.abs(dx) > 10) e.mira = dx < 0 ? -1 : 1;
      a.tinta -= dt;
      if (a.tinta <= 0) { rafagaTinta(e, furia ? 16 : 11, furia ? 175 : 150); a.tinta = furia ? 2.3 : 3.3; }
      a.carga -= dt;
      if (a.carga <= 0 && dist < 520) { a.estado = 'aviso'; a.t = 0.9; a.dx = dx / dist; a.dy = dy / dist; a.carga = furia ? 5 : 7; Snd.aviso(); e.mira = dx < 0 ? -1 : 1; }
      a.invoca -= dt;
      if (a.invoca <= 0) {
        for (let k = 0; k < 5; k++) { const n = crearEnemigo('anguila', e.x + rnd(-60, 60), e.y + rnd(-50, 50)); n.emerge = 0.4; }
        a.invoca = furia ? 8 : 11;
      }
    }
    const d0 = Math.hypot(e.x, e.y), ang = Math.atan2(e.y, e.x), lim = radioIsla(ang) + 60;
    if (d0 > lim) { e.x = Math.cos(ang) * lim; e.y = Math.sin(ang) * lim; }
  }

  // ---------------- Daño ----------------
  function danar(e, cantidad, nx, ny, empuje) {
    if (e.muerto) return;
    e.vida -= cantidad * G.multDano;
    e.flash = 0.1;
    if (empuje && e.tipo !== 'jefe') { const f = empuje / e.d.masa; e.kx += nx * f; e.ky += ny * f; }
    Snd.impacto();
    if (e.vida <= 0) matar(e, true);
  }
  function matar(e, conBotin) {
    e.muerto = true;
    estallido(e.x, e.y, COLOR_ENEMIGO[e.tipo], e.tipo === 'jefe' ? 60 : e.tipo === 'bruto' ? 16 : 8, e.tipo === 'jefe' ? 260 : 120);
    if (!conBotin) return;
    G.muertes++;
    Snd.muerte();
    if (e.tipo === 'jefe') { victoria(e); return; }
    soltarCristal(e.x, e.y, e.d.xp);
    const r = Math.random();
    if (r < 0.012) G.objetos.push({ tipo: 'pescado', x: e.x, y: e.y, t: 0 });
    else if (r < 0.022 && G.faro.luz < G.faro.luzMax * 0.8) G.objetos.push({ tipo: 'aceite', x: e.x, y: e.y, t: 0 });
    else if (r < 0.026) G.objetos.push({ tipo: 'brujula', x: e.x, y: e.y, t: 0 });
  }
  function soltarCristal(x, y, valor) {
    if (G.cristales.length >= MAX_CRISTALES) {
      const c = G.cristales[Math.floor(Math.random() * G.cristales.length)];
      c.valor += valor; return;
    }
    G.cristales.push({ x: x + rnd(-4, 4), y: y + rnd(-4, 4), valor, atraido: false, v: 0 });
  }
  function danarJugadora(c) {
    const j = G.jugador;
    if (j.invul > 0 || G.fin) return;
    j.vida -= c; j.invul = 0.55;
    G.temblor = Math.min(1, G.temblor + 0.45); G.flashDano = 0.3;
    Snd.dano();
    estallido(j.x, j.y, '#ff6070', 6, 90);
    if (j.vida <= 0) { j.vida = 0; finalizar('farera'); }
  }

  // ---------------- Final de partida ----------------
  function victoria(e) {
    Snd.explosion();
    G.temblor = 1.2;
    for (let i = 0; i < 3; i++) estallido(e.x + rnd(-40, 40), e.y + rnd(-30, 30), i ? '#ffe08a' : '#ffffff', 25, 300);
    for (const o of G.enemigos) if (!o.muerto) matar(o, false);
    G.proyE.length = 0;
    for (let i = 0; i < 25; i++) soltarCristal(e.x + rnd(-70, 70), e.y + rnd(-60, 60), 1);
    G.jefe = null;
    banner('¡Amanece!', 'El Devorador de Luz se hunde en el abismo', 4);
    finalizar('victoria');
  }
  function finalizar(motivo) {
    if (G.fin) return;
    G.fin = { motivo, t: motivo === 'victoria' ? 4.2 : 2.2 };
    Snd.musica(null);
    if (motivo === 'victoria') Snd.victoria(); else Snd.derrota();
    joy = null;
  }

  // ---------------- Mejoras ----------------
  function recalcular() {
    const p = G.pasivas, j = G.jugador, J = D.JUGADORA;
    j.vel = J.velocidad * (1 + 0.1 * (p.botas || 0));
    j.vidaMax = J.vida + 20 * (p.chubasquero || 0);
    j.regen = 0.5 * (p.te || 0);
    j.iman = J.iman * (1 + 0.3 * (p.brujula || 0));
    G.multDano = 1 + 0.1 * (p.lente || 0);
    G.multCd = Math.pow(0.92, p.engranaje || 0);
    G.faro.luzMax = D.FARO.luz + 25 * (p.mecha || 0);
  }
  function generarOpciones() {
    const cand = [];
    const nArmas = Object.keys(G.armas).length;
    for (const id in D.ARMAS) {
      const n = G.armas[id] || 0;
      if (n < 5) cand.push({ id, tipo: 'arma', nivel: n + 1, peso: n ? 1.2 : (nArmas < 3 ? 1.7 : 1) });
    }
    for (const id in D.PASIVAS) {
      const n = G.pasivas[id] || 0;
      if (n < D.PASIVAS[id].max) cand.push({ id, tipo: 'pasiva', nivel: n + 1, peso: 0.85 });
    }
    const ops = [];
    while (ops.length < 3 && cand.length) {
      let total = 0; for (const c of cand) total += c.peso;
      let x = Math.random() * total, i = 0;
      for (; i < cand.length - 1; i++) { x -= cand[i].peso; if (x <= 0) break; }
      ops.push(cand.splice(i, 1)[0]);
    }
    // Mientras tengas pocas armas, siempre se ofrece al menos una
    if (nArmas < 3 && !ops.some((o) => o.tipo === 'arma')) {
      const armas = cand.filter((c) => c.tipo === 'arma');
      if (armas.length) ops[ops.length - 1] = armas[Math.floor(Math.random() * armas.length)];
    }
    for (const id of ['caldo', 'aceite']) if (ops.length < 3) ops.push({ id, tipo: 'extra', nivel: 0 });
    return ops;
  }
  function aplicarMejora(op) {
    const j = G.jugador;
    if (op.tipo === 'arma') {
      G.armas[op.id] = op.nivel;
    } else if (op.tipo === 'pasiva') {
      G.pasivas[op.id] = op.nivel;
      recalcular();
      if (op.id === 'chubasquero') j.vida = Math.min(j.vidaMax, j.vida + 20);
      if (op.id === 'mecha') G.faro.luz = G.faro.luzMax;
    } else if (op.id === 'caldo') {
      j.vida = Math.min(j.vidaMax, j.vida + 30);
    } else if (op.id === 'aceite') {
      G.faro.luz = Math.min(G.faro.luzMax, G.faro.luz + 40);
    }
  }
  function datosOpcion(op) {
    if (op.tipo === 'arma') return { nombre: D.ARMAS[op.id].nombre, desc: D.ARMAS[op.id].descs[op.nivel - 1] };
    if (op.tipo === 'pasiva') return { nombre: D.PASIVAS[op.id].nombre, desc: D.PASIVAS[op.id].desc };
    return D.EXTRAS[op.id];
  }

  let opcionesActuales = [];
  let mejoraAbierta = 0;
  function abrirMejora() {
    G.estado = 'mejora';
    G.pendientes--;
    joy = null;
    opcionesActuales = generarOpciones();
    $('titulo-mejora').textContent = '¡Nivel ' + (G.nivel - G.pendientes) + '!';
    const cont = $('cartas');
    cont.innerHTML = '';
    opcionesActuales.forEach((op, i) => {
      const info = datosOpcion(op);
      const b = document.createElement('button');
      b.className = 'carta';
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const x = cv.getContext('2d');
      x.translate(64, 64); x.scale(2.5, 2.5);
      Gr.icono(x, op.id);
      const txt = document.createElement('div'); txt.className = 'texto';
      const nombre = document.createElement('div'); nombre.className = 'nombre'; nombre.textContent = info.nombre;
      const et = document.createElement('div'); et.className = 'etiqueta';
      if (op.tipo === 'extra') et.textContent = 'Recompensa';
      else if (op.nivel === 1) { et.textContent = '¡Nueva!'; et.classList.add('nueva'); }
      else et.textContent = 'Nivel ' + op.nivel;
      const desc = document.createElement('div'); desc.className = 'desc'; desc.textContent = info.desc;
      txt.append(nombre, et, desc);
      const num = document.createElement('div'); num.className = 'num'; num.textContent = esTactil ? '' : 'Tecla ' + (i + 1);
      b.append(cv, txt, num);
      b.addEventListener('click', () => elegirMejora(i));
      cont.appendChild(b);
    });
    cont.classList.add('bloqueadas');
    mejoraAbierta = performance.now();
    setTimeout(() => {
      cont.classList.remove('bloqueadas');
      const primera = cont.querySelector('.carta');
      if (primera && G && G.estado === 'mejora') primera.focus({ preventScroll: true });
    }, 350);
    mostrar('pantalla-mejora');
    Snd.nivel();
    Snd.atenuarMusica(true);
  }
  function elegirMejora(i) {
    if (!G || G.estado !== 'mejora' || performance.now() - mejoraAbierta < 350) return;
    const op = opcionesActuales[i];
    if (!op) return;
    aplicarMejora(op);
    Snd.elegir();
    if (G.pendientes > 0) { abrirMejora(); return; }
    G.estado = 'jugando';
    mostrar(null);
    Snd.atenuarMusica(false);
  }
  function ganarXP(v) {
    G.xp += v;
    while (G.xp >= G.xpSig) {
      G.xp -= G.xpSig; G.nivel++; G.pendientes++;
      G.xpSig = xpParaNivel(G.nivel);
    }
  }

  // ---------------- Armas ----------------
  function masCercano(x, y, alcance) {
    let mejor = null, md = alcance * alcance;
    for (const e of G.enemigos) {
      if (e.muerto || e.emerge > 0.2) continue;
      const dx = e.x - x, dy = e.y - y;
      let d = dx * dx + dy * dy;
      if (e.tipo === 'medusa' && Math.hypot(e.x, e.y) < 90) d *= 0.3; // defender el faro primero
      else if (e.tipo === 'jefe') d *= 0.4; // y apuntar al jefe
      if (d < md) { md = d; mejor = e; }
    }
    return mejor;
  }
  function actualizarArmas(dt) {
    const j = G.jugador, A = D.ARMAS;
    // Destello del candil
    let nv = G.armas.destello;
    if (nv) {
      G.cds.destello -= dt;
      if (G.cds.destello <= 0) {
        const i = nv - 1, oy = j.y - 6;
        const obj = masCercano(j.x, oy, 430);
        if (obj) {
          const base = Math.atan2(obj.y - oy, obj.x - j.x), n = A.destello.n[i];
          for (let k = 0; k < n; k++) {
            const ang = base + (k - (n - 1) / 2) * 0.16;
            G.proy.push({ t: 'destello', x: j.x + j.mira * 10, y: oy, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, vida: 1.1, dano: A.destello.dano[i], perfora: A.destello.perfora[i], r: 6, golpeados: [] });
          }
          Snd.disparo();
          G.cds.destello = A.destello.cd[i] * G.multCd;
        } else G.cds.destello = 0.1;
      }
    }
    // Arpón
    nv = G.armas.arpon;
    if (nv) {
      G.cds.arpon -= dt;
      if (G.cds.arpon <= 0) {
        const i = nv - 1, n = A.arpon.n[i], base = Math.atan2(j.dy, j.dx);
        for (let k = 0; k < n; k++) {
          const ang = base + (k - (n - 1) / 2) * 0.22;
          G.proy.push({ t: 'arpon', x: j.x, y: j.y - 4, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, vida: 1.0, dano: A.arpon.dano[i], perfora: 999, r: 10, golpeados: [] });
        }
        Snd.arpon();
        G.cds.arpon = A.arpon.cd[i] * G.multCd;
      }
    }
    // Gaviotas
    nv = G.armas.gaviotas;
    if (nv) {
      const i = nv - 1, n = A.gaviotas.n[i], rad = A.gaviotas.radio[i];
      G.gaviotasAng += A.gaviotas.vel[i] * dt;
      G.gaviotasPos.length = n;
      for (let k = 0; k < n; k++) {
        const a = G.gaviotasAng + (k / n) * TAU;
        const gx = j.x + Math.cos(a) * rad, gy = j.y - 6 + Math.sin(a) * rad * 0.85;
        const gv = G.gaviotasPos[k] || (G.gaviotasPos[k] = {});
        gv.x = gx; gv.y = gy; gv.a = a;
        for (const e of vecinos(gx, gy, 14)) {
          if (e.muerto || e.emerge > 0.2 || e.golpeG > G.t) continue;
          const dx = e.x - gx, dy = e.y - gy, rr = e.r + 10;
          if (dx * dx + dy * dy < rr * rr) {
            const d = Math.hypot(dx, dy) || 1;
            danar(e, A.gaviotas.dano[i], dx / d, dy / d, 70);
            e.golpeG = G.t + 0.4;
          }
        }
      }
    }
    // Haz del faro (el faro siempre gira; solo quema con el arma)
    nv = G.armas.haz;
    const velHaz = nv ? A.haz.vel[nv - 1] : 0.6;
    G.faro.ang += velHaz * dt;
    // Sin el arma, el haz solo quema (poco) a las medusas
    if (G.faro.luz > 0) {
      G.faro.hazT -= dt;
      if (G.faro.hazT <= 0) {
        G.faro.hazT = 0.15;
        const i = nv - 1, largo = nv ? A.haz.largo[i] : 560, dano = (nv ? A.haz.dps[i] : 12) * 0.15;
        for (let b = 0; b < (nv ? A.haz.haces[i] : 1); b++) {
          const ang = G.faro.ang + b * Math.PI;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          for (const e of G.enemigos) {
            if (e.muerto || e.emerge > 0.2 || (!nv && e.tipo !== 'medusa')) continue;
            const dx = e.x, dy = e.y - LAMPARA_Y;
            const a = dx * ca + dy * sa;
            if (a < 0 || a > largo) continue;
            const p = Math.abs(-dx * sa + dy * ca);
            if (p < 14 + a * 0.12 + e.r) danar(e, dano, ca, sa, 25);
          }
        }
      }
    }
    // Campana de niebla
    nv = G.armas.campana;
    if (nv) {
      G.cds.campana -= dt;
      if (G.cds.campana <= 0) {
        const i = nv - 1, rad = A.campana.radio[i];
        G.ondas.push({ x: j.x, y: j.y, r: 10, rMax: rad, t: 0 });
        for (const e of vecinos(j.x, j.y, rad)) {
          if (e.muerto || e.emerge > 0.2) continue;
          const dx = e.x - j.x, dy = e.y - j.y, d = Math.hypot(dx, dy) || 1;
          if (d < rad + e.r) danar(e, A.campana.dano[i], dx / d, dy / d, 260);
        }
        Snd.campana();
        G.cds.campana = A.campana.cd[i] * G.multCd;
      }
    }
  }

  // ---------------- Entrada ----------------
  const pruebas = window.__faro = { get G() { return G; }, bot: null };
  const teclas = new Set();
  let joy = null;
  const JOY_R = 56;

  function direccionEntrada() {
    if (pruebas.bot) return pruebas.bot(G);
    let x = 0, y = 0;
    if (teclas.has('KeyA') || teclas.has('ArrowLeft')) x -= 1;
    if (teclas.has('KeyD') || teclas.has('ArrowRight')) x += 1;
    if (teclas.has('KeyW') || teclas.has('ArrowUp')) y -= 1;
    if (teclas.has('KeyS') || teclas.has('ArrowDown')) y += 1;
    if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
    if (joy) {
      const dx = joy.x - joy.bx, dy = joy.y - joy.by, d = Math.hypot(dx, dy);
      if (d > JOY_R * 0.15) { const f = Math.min(1, d / JOY_R); return [(dx / d) * f, (dy / d) * f]; }
    }
    return [0, 0];
  }

  window.addEventListener('keydown', (e) => {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    Snd.iniciar();
    teclas.add(c);
    if (e.repeat) return;
    if (c === 'KeyM') alternarSonido();
    else if (c === 'KeyP' || c === 'Escape') {
      if (G && G.estado === 'jugando') pausar();
      else if (G && G.estado === 'pausa') reanudar();
    } else if (G && G.estado === 'mejora') {
      const m = /^(?:Digit|Numpad)([1-3])$/.exec(c);
      if (m) elegirMejora(parseInt(m[1], 10) - 1);
    }
  });
  window.addEventListener('keyup', (e) => teclas.delete(e.code));
  window.addEventListener('blur', () => { teclas.clear(); joy = null; if (G && G.estado === 'jugando') pausar(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G && G.estado === 'jugando') pausar();
    Snd.segundoPlano(document.hidden);
  });

  lienzo.addEventListener('pointerdown', (e) => {
    Snd.iniciar();
    if (!G || G.estado !== 'jugando' || G.fin || joy) return;
    joy = { id: e.pointerId, bx: e.clientX, by: e.clientY, x: e.clientX, y: e.clientY };
    try { lienzo.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    e.preventDefault();
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!joy || e.pointerId !== joy.id) return;
    joy.x = e.clientX; joy.y = e.clientY;
    const dx = joy.x - joy.bx, dy = joy.y - joy.by, d = Math.hypot(dx, dy);
    if (d > JOY_R) { joy.bx = joy.x - (dx / d) * JOY_R; joy.by = joy.y - (dy / d) * JOY_R; }
  });
  const soltar = (e) => { if (joy && e.pointerId === joy.id) joy = null; };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  function primerGesto() {
    document.removeEventListener('pointerdown', primerGesto);
    document.removeEventListener('keydown', primerGesto);
    Snd.iniciar();
    if (!G) Snd.musica('menu');
  }
  document.addEventListener('pointerdown', primerGesto);
  document.addEventListener('keydown', primerGesto);
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------------- Actualización ----------------
  function actualizar(dt) {
    const j = G.jugador;
    if (!G.fin) G.t += dt; // el tiempo aguantado no cuenta la animación final

    // Final en curso
    if (G.fin) {
      G.fin.t -= dt;
      if (G.fin.motivo === 'victoria') G.amanecer = Math.min(1, G.amanecer + dt / 3);
      if (G.fin.t <= 0) { mostrarFinal(); return; }
    }

    // Movimiento de la farera
    const [mx, my] = G.fin ? [0, 0] : direccionEntrada();
    j.mov = mx !== 0 || my !== 0;
    if (j.mov) {
      j.x += mx * j.vel * dt; j.y += my * j.vel * dt;
      const l = Math.hypot(mx, my);
      j.dx = mx / l; j.dy = my / l;
      if (Math.abs(mx) > 0.15) j.mira = mx < 0 ? -1 : 1;
      j.paso += dt * 12 * l;
    }
    const aj = Math.atan2(j.y, j.x), dj = Math.hypot(j.x, j.y), lim = radioIsla(aj) - 18;
    if (dj > lim) { j.x = Math.cos(aj) * lim; j.y = Math.sin(aj) * lim; }
    for (const o of OBSTACULOS) {
      const dx = j.x - o.x, dy = j.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + j.r;
      if (d < m) { j.x = o.x + (dx / d) * m; j.y = o.y + (dy / d) * m; }
    }
    if (!G.fin) j.vida = Math.min(j.vidaMax, j.vida + j.regen * dt);
    if (j.invul > 0) j.invul -= dt;
    if (G.flashDano > 0) G.flashDano -= dt;
    G.temblor = Math.max(0, G.temblor - dt * 2.2);

    if (!G.fin) director(dt);
    construirRejilla();
    if (!G.fin || G.fin.motivo === 'victoria') actualizarArmas(dt);

    // Proyectiles
    for (const p of G.proy) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= dt;
      if (p.vida <= 0) continue;
      if (p.t === 'destello' && Math.random() < 0.4) particula(p.x, p.y, 0, 0, 0.25, '#ffe9a0', 2.5);
      const vl = Math.hypot(p.vx, p.vy);
      for (const e of vecinos(p.x, p.y, p.r)) {
        if (e.muerto || e.emerge > 0.3 || p.golpeados.includes(e)) continue;
        const dx = e.x - p.x, dy = e.y - p.y, rr = e.r + p.r;
        if (dx * dx + dy * dy < rr * rr) {
          danar(e, p.dano, p.vx / vl, p.vy / vl, p.t === 'arpon' ? 110 : 60);
          p.golpeados.push(e);
          if (p.t === 'destello') estallido(p.x, p.y, '#ffe9a0', 3, 60);
          if (p.perfora-- <= 0) { p.vida = 0; break; }
        }
      }
    }
    compactar(G.proy, conVida);

    // Criaturas
    let drenando = false, nMed = 0;
    for (const e of G.enemigos) {
      if (e.muerto) continue;
      e.anim += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.emerge > 0) { e.emerge -= dt; continue; }
      if (e.tipo === 'jefe') actualizarJefe(e, dt);
      else {
        const haciaFaro = e.d.alFaro;
        const tx = haciaFaro ? 0 : j.x, ty = haciaFaro ? 0 : j.y;
        const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist, ny = dy / dist;
        let v = e.vel;
        if (e.tipo === 'medusa') {
          nMed++;
          v *= 0.45 + 0.55 * Math.max(0, Math.sin(e.anim * 3 + e.fase));
          if (dist < FARO_R + e.r + 3) {
            v = 0;
            if (!G.fin) { G.faro.luz -= e.d.drenaje * dt; drenando = true; }
          }
        }
        let vx = nx * v, vy = ny * v;
        if (e.tipo === 'anguila') { const w = Math.sin(e.anim * 5 + e.fase) * 0.7 * v; vx += -ny * w; vy += nx * w; }
        e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
        const dec = Math.exp(-7 * dt); e.kx *= dec; e.ky *= dec;
        if (Math.abs(vx) > 3) e.mira = vx < 0 ? -1 : 1;
        // separación entre criaturas
        let n = 0;
        for (const o of vecinos(e.x, e.y, e.r)) {
          if (o === e || o.muerto) continue;
          const sx = e.x - o.x, sy = e.y - o.y, md = e.r + o.r, d2 = sx * sx + sy * sy;
          if (d2 < md * md && d2 > 0.01) {
            const d = Math.sqrt(d2), w = Math.min(1, (2 * o.d.masa) / (e.d.masa + o.d.masa));
            const emp = (md - d) * 0.3 * w;
            e.x += (sx / d) * emp; e.y += (sy / d) * emp;
            if (++n > 5) break;
          }
        }
      }
      for (const o of OBSTACULOS) {
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + e.r;
        if (d < m) { e.x = o.x + (dx / d) * m; e.y = o.y + (dy / d) * m; }
      }
      if (!G.fin) {
        const dx = j.x - e.x, dy = j.y - e.y, rr = e.r + j.r - 3;
        if (dx * dx + dy * dy < rr * rr) danarJugadora(e.d.dano);
      }
    }
    compactar(G.enemigos, noMuerto);
    G.nMedusas = nMed;

    // Faro
    const f = G.faro;
    f.drenando = drenando;
    if (drenando) Snd.alertaFaro();
    else if (!G.fin) f.luz = Math.min(f.luzMax, f.luz + D.FARO.regeneracion * dt);
    if (f.luz <= 0 && !G.fin) { f.luz = 0; finalizar('faro'); }

    // Tinta del jefe
    for (const p of G.proyE) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= dt;
      const dx = j.x - p.x, dy = j.y - p.y, rr = p.r + j.r - 2;
      if (dx * dx + dy * dy < rr * rr) { danarJugadora(12); p.vida = 0; estallido(p.x, p.y, '#b04cff', 6, 80); }
    }
    compactar(G.proyE, conVida);

    // Cristales
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
    const iman2 = j.iman * j.iman;
    for (const c of G.cristales) {
      const dx = j.x - c.x, dy = j.y - c.y, d2 = dx * dx + dy * dy;
      if (!c.atraido && d2 < iman2) c.atraido = true;
      if (c.atraido) {
        const d = Math.sqrt(d2) || 1;
        c.v = Math.min(c.v + 900 * dt, 650);
        c.x += (dx / d) * c.v * dt; c.y += (dy / d) * c.v * dt;
        if (d < j.r + 8) {
          c.valor = -c.valor;
          ganarXP(-c.valor);
          Snd.cristal(G.combo); G.combo++; G.comboT = 0.7;
        }
      }
    }
    compactar(G.cristales, cristalVivo);

    // Objetos
    for (const o of G.objetos) {
      o.t += dt;
      if (Math.hypot(j.x - o.x, j.y - o.y) < j.r + 14) {
        o.t = -1;
        Snd.recoger();
        if (o.tipo === 'pescado') { j.vida = Math.min(j.vidaMax, j.vida + 25); texto(j.x, j.y - 30, '+25 vida', '#ff8a9a'); }
        else if (o.tipo === 'aceite') { f.luz = Math.min(f.luzMax, f.luz + 30); texto(j.x, j.y - 30, '+30 luz del faro', '#ffd36a'); }
        else { for (const c of G.cristales) c.atraido = true; texto(j.x, j.y - 30, '¡Todos los cristales!', '#8fe3ff'); }
      }
    }
    compactar(G.objetos, objetoVivo);

    // Ondas, partículas y textos
    for (const o of G.ondas) { o.t += dt; o.r = 10 + (o.rMax - 10) * Math.min(1, o.t / 0.35); }
    compactar(G.ondas, ondaViva);
    const fr = Math.exp(-3 * dt);
    for (const p of G.particulas) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fr; p.vy *= fr; p.vida -= dt; }
    compactar(G.particulas, conVida, reservaParticulas);
    for (const t of G.textos) { t.t -= dt; t.y -= 30 * dt; }
    compactar(G.textos, textoVivo);
    if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

    if (G.pendientes > 0 && !G.fin && G.estado === 'jugando') abrirMejora();
  }

  // ---------------- Dibujado ----------------
  let camX = 0, camY = 0;
  const marcaJug = { esp: 'jug', y: 0 }, marcaFaro = { esp: 'faro', y: 0 }, marcaCaseta = { esp: 'caseta', y: CASETA.y };
  const orden = [];

  function mundo() { ctx.setTransform(K, 0, 0, K, W / 2 - camX * K, H / 2 - camY * K); }
  function sx(x) { return W / 2 + (x - camX) * K; }
  function sy(y) { return H / 2 + (y - camY) * K; }
  function visible(x, y, m) { return Math.abs(x - camX) * K < W / 2 + m * K && Math.abs(y - camY) * K < H / 2 + m * K; }
  function sprite(s, x, y, flip = 1, esc = 1) {
    ctx.setTransform(flip * esc, 0, 0, esc, sx(x), sy(y));
    ctx.drawImage(s.c, -s.ax, -s.ay);
  }

  function dibujar(dt) {
    const j = G ? G.jugador : null;
    const faro = G ? G.faro : { luz: 100, luzMax: 100, ang: angMenu };
    if (!G) angMenu += dt * 0.6;
    const objetivoX = j ? j.x : (cssW >= 1000 ? -(cssW * 0.3) * dpr / K : 0), objetivoY = j ? j.y : -20;
    const s = Math.min(1, dt * 7);
    cam.x += (objetivoX - cam.x) * s; cam.y += (objetivoY - cam.y) * s;
    const tb = G && !calma ? G.temblor : 0;
    camX = cam.x + (Math.random() - 0.5) * tb * 12;
    camY = cam.y + (Math.random() - 0.5) * tb * 12;
    const luzF = faro.luz / faro.luzMax;

    // Mar: color liso y marcas de olas solo en la parte visible
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0d2742'; ctx.fillRect(0, 0, W, H);
    const CO = 110;
    const mx0 = Math.floor((camX - W / 2 / K) / CO) - 1, mx1 = Math.floor((camX + W / 2 / K) / CO) + 1;
    const my0 = Math.floor((camY - H / 2 / K) / CO) - 1, my1 = Math.floor((camY + H / 2 / K) / CO) + 1;
    for (let gy = my0; gy <= my1; gy++) for (let gx = mx0; gx <= mx1; gx++) {
      const h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
      const wx = gx * CO + (h % 60), wy = gy * CO + ((h >> 8) % 60);
      const rr = wx * wx + wy * wy;
      if (rr < 400 * 400) continue;
      if (rr < 700 * 700 && Math.sqrt(rr) < radioIsla(Math.atan2(wy, wx)) - 10) continue;
      const fase = (h % 628) / 100;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(tReal * 1.3 + fase);
      sprite(S.ola[h % 3], wx + Math.sin(tReal * 0.7 + fase) * 8, wy);
    }
    ctx.globalAlpha = 1;

    // Rocas en el mar
    for (const r of rocasMarinas) {
      if (!visible(r.x, r.y, 60)) continue;
      mundo();
      ctx.strokeStyle = 'rgba(220,240,255,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y + 2, 30 + Math.sin(tReal * 2 + r.x) * 3, 18 + Math.sin(tReal * 2 + r.x) * 2, 0, 0, TAU); ctx.stroke();
      sprite(S.rocaMarina[r.v], r.x, r.y);
    }

    // Isla
    mundo();
    ctx.fillStyle = 'rgba(70,150,170,.35)'; ctx.fill(P_BAJIO);
    ctx.strokeStyle = 'rgba(235,248,255,.55)'; ctx.lineWidth = 5 + Math.sin(tReal * 1.7) * 1.5;
    ctx.setLineDash([16, 12]); ctx.lineDashOffset = -tReal * 14; ctx.stroke(P_ESPUMA);
    ctx.setLineDash([]);
    ctx.fillStyle = '#c4a774'; ctx.fill(P_ARENA);
    ctx.fillStyle = '#3d6b3b'; ctx.fill(P_HIERBA);
    ctx.strokeStyle = 'rgba(120,90,55,.75)'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(90, 140, 40, 300, FIN_SENDERO.x, FIN_SENDERO.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,125,80,.6)'; ctx.lineWidth = 10; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CASETA.x + 6, CASETA.y + 4); ctx.quadraticCurveTo(-40, 60, -4, 14);
    ctx.strokeStyle = 'rgba(140,105,65,.6)'; ctx.lineWidth = 10; ctx.stroke();

    for (const d of decoracion) {
      if (!visible(d.x, d.y, 40)) continue;
      sprite(d.v < 0 ? S[d.s] : S[d.s][d.v], d.x, d.y);
    }

    // Objetos en el suelo
    if (G) {
      for (const o of G.objetos) {
        if (!visible(o.x, o.y, 30)) continue;
        if (o.t > 34 && (calma ? o.t % 1 > 0.5 : Math.floor(o.t * 8) % 2)) continue;
        sprite(S[o.tipo], o.x, o.y - 4 - Math.sin(tReal * 4 + o.x) * 2);
      }
      // Ondas de la campana
      mundo();
      for (const o of G.ondas) {
        const a = 1 - o.t / 0.55;
        ctx.strokeStyle = `rgba(190,225,255,${a * 0.8})`; ctx.lineWidth = 4 * a + 1;
        ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, o.r, o.r * 0.8, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = `rgba(190,225,255,${a * 0.08})`; ctx.fill();
      }
      // Agua removida donde emergen criaturas
      for (const e of G.enemigos) {
        if (e.emerge <= 0 || !visible(e.x, e.y, 60)) continue;
        const k = 1 - e.emerge / (e.tipo === 'jefe' ? 2 : 0.6);
        ctx.strokeStyle = `rgba(220,240,255,${0.7 * (1 - k)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.5, e.r * (0.8 + k * 1.2), e.r * (0.4 + k * 0.6), 0, 0, TAU); ctx.stroke();
      }
      // Aviso de embestida del jefe
      const jf = G.jefe;
      if (jf && jf.at && jf.at.estado === 'aviso') {
        const a = calma ? 0.35 : 0.25 + 0.25 * Math.sin(tReal * 30);
        ctx.strokeStyle = `rgba(255,60,80,${a})`; ctx.lineWidth = jf.r * 1.6;
        ctx.beginPath(); ctx.moveTo(jf.x, jf.y); ctx.lineTo(jf.x + jf.at.dx * 420, jf.y + jf.at.dy * 420); ctx.stroke();
      }
    }

    // Entidades ordenadas por profundidad
    orden.length = 0;
    if (G) for (const e of G.enemigos) if (visible(e.x, e.y, e.r + 40)) orden.push(e);
    marcaJug.y = j ? j.y + 4 : 40; orden.push(marcaJug);
    orden.push(marcaFaro); orden.push(marcaCaseta);
    orden.sort((a, b) => (a.y + (a.r || 0) * 0.6) - (b.y + (b.r || 0) * 0.6));
    let candil = null;
    for (const o of orden) {
      if (o.esp === 'jug') candil = dibujarFarera(j);
      else if (o.esp === 'faro') dibujarFaro(faro, luzF, j);
      else if (o.esp === 'caseta') {
        ctx.globalAlpha = j && j.y < CASETA.y && j.y > CASETA.y - 55 && Math.abs(j.x - CASETA.x) < 34 ? 0.55 : 1;
        sprite(S.caseta, CASETA.x, CASETA.y);
        ctx.globalAlpha = 1;
      } else dibujarEnemigo(o);
    }

    // Gaviotas
    if (G && G.gaviotasPos.length) {
      for (const g of G.gaviotasPos) sprite(S.gaviota[Math.floor(tReal * 10 + g.a) % 2], g.x, g.y - 10, Math.cos(g.a + Math.PI / 2) < 0 ? -1 : 1);
    } else if (!G) {
      for (let k = 0; k < 2; k++) {
        const a = tReal * 0.8 + k * Math.PI;
        sprite(S.gaviota[Math.floor(tReal * 8 + k) % 2], Math.cos(a) * 90, -150 + Math.sin(a) * 30, Math.sin(a) > 0 ? -1 : 1);
      }
    }

    // Arpones y partículas
    if (G) {
      mundo();
      for (const p of G.proy) {
        if (p.t !== 'arpon') continue;
        const l = Math.hypot(p.vx, p.vy), ux = p.vx / l, uy = p.vy / l;
        ctx.strokeStyle = '#a0683c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - ux * 26, p.y - uy * 26); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#e4e8f0';
        ctx.beginPath(); ctx.moveTo(p.x + ux * 9, p.y + uy * 9); ctx.lineTo(p.x - ux * 2 - uy * 5, p.y - uy * 2 + ux * 5); ctx.lineTo(p.x - ux * 2 + uy * 5, p.y - uy * 2 - ux * 5); ctx.closePath(); ctx.fill();
      }
      for (const p of G.particulas) {
        if (!visible(p.x, p.y, 10)) continue;
        ctx.globalAlpha = Math.max(0, p.vida / p.vidaMax);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.tam / 2, p.y - p.tam / 2, p.tam, p.tam);
      }
      ctx.globalAlpha = 1;
    }

    // Oscuridad de la noche
    let osc = 0.62 + (1 - luzF) * 0.25;
    if (G) osc *= 1 - G.amanecer;
    if (osc > 0.01) dibujarOscuridad(osc, faro, luzF, j, candil);

    // Luces por encima de la oscuridad
    dibujarHaz(faro, luzF);
    if (G) {
      for (const c of G.cristales) {
        if (!visible(c.x, c.y, 20)) continue;
        sprite(S.cristal[c.valor >= 20 ? 2 : c.valor >= 3 ? 1 : 0], c.x, c.y + Math.sin(tReal * 3 + c.x * 0.1) * 1.5);
      }
      for (const p of G.proy) if (p.t === 'destello') sprite(S.destello, p.x, p.y);
      for (const p of G.proyE) if (visible(p.x, p.y, 20)) sprite(S.tinta, p.x, p.y);
    }
    if (candil) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      const px = sx(candil.x), py = sy(candil.y), r = 22 * K;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,220,130,.5)'); g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (G) {
      // Textos flotantes
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 15px system-ui, sans-serif';
      for (const t of G.textos) {
        ctx.globalAlpha = Math.min(1, t.t * 2);
        const x = sx(t.x) / dpr, y = sy(t.y) / dpr;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(t.txt, x, y);
        ctx.fillStyle = t.color; ctx.fillText(t.txt, x, y);
      }
      ctx.globalAlpha = 1;
      if (G.estado !== 'inicio') dibujarHUD();
    }
  }

  function dibujarEnemigo(e) {
    const tipo = e.tipo;
    const fr = Math.floor(e.anim * (tipo === 'anguila' ? 8 : tipo === 'jefe' ? 2.5 : 6)) % 2;
    let y = e.y, esc = 1;
    if (tipo === 'medusa') y -= 4 + Math.sin(e.anim * 3 + e.fase) * 3;
    if (e.emerge > 0) {
      const k = 1 - e.emerge / (tipo === 'jefe' ? 2 : 0.6);
      ctx.globalAlpha = Math.max(0.05, k); esc = 0.6 + 0.4 * k; y += (1 - k) * e.r * 0.8;
    }
    sprite(S[tipo][fr], e.x, y, e.mira, esc);
    if (e.flash > 0) {
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.6;
      sprite(S[tipo + 'Blanco'], e.x, y, e.mira, esc);
      ctx.globalAlpha = a;
    }
    if (tipo === 'jefe') {
      if (e.at && e.at.estado === 'aviso' && (calma || parpadea(14))) {
        ctx.globalAlpha = calma ? 0.3 : 0.5; sprite(S.jefeBlanco, e.x, y, e.mira); ctx.globalAlpha = 1;
      }
    } else if (e.vida < e.vidaMax && (tipo === 'bruto')) {
      mundo();
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(e.x - 16, e.y + e.r + 2, 32, 4);
      ctx.fillStyle = '#ff7a5a'; ctx.fillRect(e.x - 16, e.y + e.r + 2, 32 * Math.max(0, e.vida / e.vidaMax), 4);
    }
    ctx.globalAlpha = 1;
  }

  function dibujarFarera(j) {
    if (!j) {
      ctx.setTransform(K, 0, 0, K, sx(46), sy(52));
      const c = Gr.farera(ctx, 0, false, -1);
      return { x: 46 + c.lx, y: 52 + c.ly };
    }
    if (j.invul > 0 && (calma || parpadea(20, j.invul))) ctx.globalAlpha = calma ? 0.7 : 0.45;
    ctx.setTransform(K, 0, 0, K, sx(j.x), sy(j.y + 13));
    const c = Gr.farera(ctx, j.paso, j.mov, j.mira);
    ctx.globalAlpha = 1;
    return { x: j.x + c.lx, y: j.y + 13 + c.ly };
  }

  function dibujarFaro(faro, luzF, j) {
    const detras = j && j.y < -4 && j.y > -150 && Math.abs(j.x) < 34;
    ctx.globalAlpha = detras ? 0.5 : 1;
    sprite(S.faro, 0, 0);
    mundo();
    const parpadeo = G && G.faro.drenando ? (calma ? 0.85 : 0.75 + 0.25 * Math.sin(tReal * 25)) : 1;
    const b = luzF * parpadeo;
    ctx.fillStyle = `rgb(${Math.round(60 + 195 * b)},${Math.round(54 + 186 * b)},${Math.round(40 + 136 * b)})`;
    ctx.fillRect(-11, -127, 22, 20);
    ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -127); ctx.lineTo(-4, -107); ctx.moveTo(4, -127); ctx.lineTo(4, -107); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function nivelHaz() { return G ? (G.armas.haz || 0) : 0; }
  function poligonoHaz(c, ox, oy, ang, largo, esc) {
    const ab = 0.13 + 0.03 * nivelHaz();
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(ox + Math.cos(ang - ab) * largo * esc, oy + Math.sin(ang - ab) * largo * esc);
    c.lineTo(ox + Math.cos(ang + ab) * largo * esc, oy + Math.sin(ang + ab) * largo * esc);
    c.closePath();
  }
  function largoHaz() { const n = nivelHaz(); return n ? D.ARMAS.haz.largo[n - 1] + 60 : 620; }
  function hacesFaro() { const n = nivelHaz(); return n ? D.ARMAS.haz.haces[n - 1] : 1; }

  function dibujarOscuridad(osc, faro, luzF, j, candil) {
    const lw = capaLuz.width, lh = capaLuz.height, f = lw / W;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(3,6,22,${osc})`;
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalCompositeOperation = 'destination-out';
    const agujero = (x, y, r, a) => {
      const px = sx(x) * f, py = sy(y) * f, rr = r * K * f;
      if (px < -rr || py < -rr || px > lw + rr || py > lh + rr) return;
      const g = lctx.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    };
    if (candil) agujero(candil.x, candil.y - 6, 210, 1);
    agujero(0, LAMPARA_Y + 40, 150 * (0.4 + 0.6 * luzF), luzF);
    agujero(0, 0, 110, 0.5 * luzF);
    if (luzF > 0) {
      const ox = sx(0) * f, oy = sy(LAMPARA_Y) * f, l = largoHaz() * K * f;
      for (let b = 0; b < hacesFaro(); b++) {
        const ang = faro.ang + b * Math.PI;
        const g = lctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * l, oy + Math.sin(ang) * l);
        g.addColorStop(0, `rgba(0,0,0,${0.95 * luzF})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g; poligonoHaz(lctx, ox, oy, ang, l, 1); lctx.fill();
      }
    }
    if (G) {
      if (G.jefe && G.jefe.emerge <= 0) {
        const e = G.jefe;
        agujero(e.x + e.mira * 60, e.y - 66, 90, 0.8);
      }
      let nLuces = 0;
      for (const p of G.proy) if (p.t === 'destello' && nLuces++ < 8) agujero(p.x, p.y, 40, 0.6);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(capaLuz, 0, 0, W, H);
  }

  function dibujarHaz(faro, luzF) {
    if (luzF <= 0) return;
    const n = nivelHaz();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    const ox = sx(0), oy = sy(LAMPARA_Y), l = largoHaz() * K;
    for (let b = 0; b < hacesFaro(); b++) {
      const ang = faro.ang + b * Math.PI;
      const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * l, oy + Math.sin(ang) * l);
      const a = (0.1 + n * 0.035) * luzF;
      g.addColorStop(0, n ? `rgba(255,220,130,${a * 2})` : `rgba(255,235,170,${a * 1.6})`);
      g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g; poligonoHaz(ctx, ox, oy, ang, l, 1); ctx.fill();
    }
    const r = (26 + 10 * Math.sin(tReal * 3)) * K * luzF;
    const g = ctx.createRadialGradient(ox, oy + 7 * K, 0, ox, oy + 7 * K, r + 1);
    g.addColorStop(0, `rgba(255,240,190,${0.6 * luzF})`); g.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = g; ctx.fillRect(ox - r, oy + 7 * K - r, r * 2, r * 2);
    if (G && G.jefe && G.jefe.emerge <= 0) {
      const e = G.jefe, bx = sx(e.x + e.mira * 60), by = sy(e.y - 66), rb = 28 * K;
      const gb = ctx.createRadialGradient(bx, by, 0, bx, by, rb);
      gb.addColorStop(0, 'rgba(190,250,255,.75)'); gb.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = gb; ctx.fillRect(bx - rb, by - rb, rb * 2, rb * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------- Interfaz en pantalla (HUD) ----------------
  function barra(x, y, w, h, frac, color, fondo = 'rgba(0,0,0,.55)') {
    ctx.fillStyle = fondo; redondo(x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fill();
    if (frac > 0) { ctx.fillStyle = color; redondo(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fill(); }
  }
  function redondo(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  function textoHUD(t, x, y, font, color, align = 'left', borde = 3) {
    ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = borde; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineJoin = 'round';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = color; ctx.fillText(t, x, y);
  }
  function corazon(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.9, y - s * 0.3, x - s * 0.35, y - s * 0.85, x, y - s * 0.3);
    ctx.bezierCurveTo(x + s * 0.35, y - s * 0.85, x + s * 0.9, y - s * 0.3, x, y + s * 0.35);
    ctx.fill();
  }
  function faroMini(x, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x - 4, y + 7); ctx.lineTo(x - 2.5, y - 3); ctx.lineTo(x + 2.5, y - 3); ctx.lineTo(x + 4, y + 7); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 3, y - 7, 6, 3);
  }

  function dibujarHUD() {
    const j = G.jugador, f = G.faro;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const top = margenArriba;
    // Experiencia
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, top, cssW, 8);
    const gx = ctx.createLinearGradient(0, 0, cssW, 0);
    gx.addColorStop(0, '#3fc6ff'); gx.addColorStop(1, '#9af7ff');
    ctx.fillStyle = gx; ctx.fillRect(0, top, cssW * (G.xp / G.xpSig), 8);

    const L = margenIzq, anchoUtil = cssW - margenIzq - margenDcha;
    const bw = Math.min(150, anchoUtil * 0.32);
    // Vida
    const y1 = top + 27;
    corazon(L + 20, y1 + 1, 14, '#ff5a6e');
    const bajo = j.vida / j.vidaMax < 0.3;
    barra(L + 34, y1 - 7, bw, 14, j.vida / j.vidaMax, bajo && parpadea(4) ? '#ff9aa6' : '#e8405a');
    textoHUD(Math.ceil(j.vida) + '/' + j.vidaMax, L + 34 + bw / 2, y1, '800 12px system-ui, sans-serif', '#fff', 'center', 3);
    // Luz del faro (en modo calma, en rojo fijo mientras la apagan)
    const y2 = y1 + 24;
    const alerta = f.drenando && (calma || parpadea(5));
    faroMini(L + 20, y2, alerta ? '#ff6a5a' : '#ffd36a');
    barra(L + 34, y2 - 5, bw, 10, f.luz / f.luzMax, alerta ? '#ff6a5a' : '#ffc94d');
    textoHUD('Nv. ' + G.nivel, L + 14, y2 + 23, '800 15px system-ui, sans-serif', '#9af7ff');
    if (G.demo) textoHUD('Demostración', L + 14, y2 + 43, '700 12px system-ui, sans-serif', '#a9b3cc');

    // Tiempo y oleada
    const cx = L + anchoUtil / 2;
    textoHUD(formatoTiempo(G.t), cx, top + 32, '700 27px Georgia, serif', '#fff4d6', 'center', 4);
    textoHUD(G.jefeSalio ? 'Jefe final' : 'Oleada ' + G.oleada, cx, top + 54, '700 14px system-ui, sans-serif', G.jefeSalio ? '#d2a8ff' : '#a9b3cc', 'center');
    // Derrotados
    textoHUD('Derrotados: ' + G.muertes, cssW - margenDcha - 14, top + 77, '700 14px system-ui, sans-serif', '#d4dbef', 'right');

    // Barra del jefe
    if (G.jefe && G.jefe.emerge <= 0) {
      const e = G.jefe, w = Math.min(anchoUtil - 40, 520), x = cx - w / 2, y = cssH - margenAbajo - 44;
      textoHUD(e.d.nombre, cx, y - 14, '700 15px Georgia, serif', '#e6d4ff', 'center');
      barra(x, y, w, 14, e.vida / e.vidaMax, e.at.furia ? '#ff4a8a' : '#9b6cff');
    }

    // Aviso del faro
    if (f.drenando && !G.fin) {
      textoHUD('¡Las medusas apagan el faro!', cx, top + 96, '800 15px system-ui, sans-serif', parpadea(4) ? '#ff8a7a' : '#ffd36a', 'center');
      const px = sx(0) / dpr, py = sy(-40) / dpr;
      if (px < 20 || px > cssW - 20 || py < 20 || py > cssH - 20) {
        const a = Math.atan2(py - cssH / 2, px - cssW / 2);
        const m = 34, rx = cssW / 2 - m, ry = cssH / 2 - m;
        const t = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
        const ax = cssW / 2 + Math.cos(a) * t, ay = cssH / 2 + Math.sin(a) * t;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
        ctx.fillStyle = '#ffc94d'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
        faroMini(ax - Math.cos(a) * 22, ay - Math.sin(a) * 22, '#ffd36a');
      }
    }

    // Pista inicial
    if (G.t < 7 && !G.fin) {
      ctx.globalAlpha = Math.min(1, (7 - G.t) / 1.5);
      textoHUD(esTactil ? 'Arrastra el dedo para moverte' : 'Muévete con WASD o las flechas', cx, cssH - margenAbajo - 60, '700 17px system-ui, sans-serif', '#fff4d6', 'center', 4);
      textoHUD('Atacas tú sola: esquiva y recoge cristales', cx, cssH - margenAbajo - 36, '600 14px system-ui, sans-serif', '#c9d2ea', 'center', 3);
      ctx.globalAlpha = 1;
    }

    // Cartel de oleada / evento
    if (G.banner) {
      const b = G.banner;
      const a = Math.min(1, (b.dur - b.t) * 4, b.t * 1.5);
      ctx.globalAlpha = clamp(a, 0, 1);
      const y = cssH * 0.3;
      const tam = Math.min(40, cssW / 13);
      textoHUD(b.titulo, cx, y, `700 ${tam}px Georgia, serif`, '#ffe08a', 'center', 5);
      if (b.sub) textoHUD(b.sub, cx, y + tam * 0.9, '600 15px system-ui, sans-serif', '#e6ebf7', 'center', 3);
      ctx.globalAlpha = 1;
    }

    // Joystick
    if (joy) {
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(joy.bx, joy.by, JOY_R, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,201,77,.55)';
      ctx.beginPath(); ctx.arc(joy.x, joy.y, 24, 0, TAU); ctx.fill();
    }

    // Destello rojo al recibir daño y viñeta de vida baja
    const rojo = Math.max(G.flashDano > 0 ? G.flashDano * (calma ? 0.35 : 1) : 0, bajo && !G.fin ? (calma ? 0.1 : 0.12 + 0.08 * Math.sin(tReal * 5)) : 0);
    if (rojo > 0) {
      const g = ctx.createRadialGradient(cx, cssH / 2, Math.min(cssW, cssH) * 0.3, cx, cssH / 2, Math.max(cssW, cssH) * 0.75);
      g.addColorStop(0, 'rgba(255,0,30,0)'); g.addColorStop(1, `rgba(255,0,30,${Math.min(0.6, rojo * 1.6)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
    }
    // Amanecer
    if (G.amanecer > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, cssH);
      g.addColorStop(0, `rgba(255,170,90,${0.35 * G.amanecer})`); g.addColorStop(1, `rgba(255,220,160,${0.1 * G.amanecer})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
    }
  }

  // ---------------- Pantallas ----------------
  const pantallas = ['pantalla-inicio', 'pantalla-pausa', 'pantalla-mejora', 'pantalla-final'];
  function mostrar(id) {
    for (const p of pantallas) $(p).classList.toggle('visible', p === id);
    $('btn-pausa').classList.toggle('oculto', !(G && (G.estado === 'jugando')));
    const foco = { 'pantalla-inicio': 'btn-jugar', 'pantalla-pausa': 'btn-continuar', 'pantalla-final': 'btn-otra' }[id];
    if (foco && !esTactil) setTimeout(() => $(foco).focus({ preventScroll: true }), 30);
  }

  function leerRecord() { try { return parseFloat(localStorage.getItem('ultimoFaro.record')) || 0; } catch (e) { return 0; } }
  function leerVictorias() { try { return parseInt(localStorage.getItem('ultimoFaro.victorias'), 10) || 0; } catch (e) { return 0; } }
  function guardar(clave, valor) { try { localStorage.setItem(clave, String(valor)); } catch (e) { /* nada */ } }
  function actualizarRecordInicio() {
    const r = leerRecord(), v = leerVictorias();
    $('record-inicio').textContent = r > 0 ? formatoTiempo(r) + (v > 0 ? ' · amaneceres: ' + v : '') : 'aún no hay';
  }

  function empezar() {
    Snd.iniciar();
    nuevaPartida();
    mostrar(null);
    $('btn-pausa').classList.remove('oculto');
    Snd.musica(G.t >= D.DURACION_NOCHE ? 'jefe' : 'noche');
    Snd.atenuarMusica(false);
    Snd.sirena();
  }
  function pausar() {
    if (!G || G.estado !== 'jugando' || G.fin) return;
    G.estado = 'pausa';
    joy = null;
    const eq = $('equipo'); eq.innerHTML = '';
    for (const id in G.armas) { const s = document.createElement('span'); s.innerHTML = `${D.ARMAS[id].nombre} <b>${G.armas[id]}</b>`; eq.appendChild(s); }
    for (const id in G.pasivas) { const s = document.createElement('span'); s.innerHTML = `${D.PASIVAS[id].nombre} <b>${G.pasivas[id]}</b>`; eq.appendChild(s); }
    mostrar('pantalla-pausa');
    Snd.atenuarMusica(true);
  }
  function reanudar() {
    if (!G || G.estado !== 'pausa') return;
    G.estado = 'jugando';
    mostrar(null);
    Snd.atenuarMusica(false);
  }
  function volverInicio() {
    G = null;
    mostrar('pantalla-inicio');
    actualizarRecordInicio();
    Snd.musica('menu');
    Snd.atenuarMusica(false);
  }
  function mostrarFinal() {
    const motivo = G.fin.motivo, t = G.t;
    G.estado = 'final';
    const anterior = leerRecord();
    const nuevo = !G.demo && t > anterior;
    if (nuevo) guardar('ultimoFaro.record', t.toFixed(1));
    if (motivo === 'victoria' && !G.demo) guardar('ultimoFaro.victorias', leerVictorias() + 1);
    const textos = {
      victoria: ['Victoria', '¡Ha amanecido!', 'El Devorador de Luz se hunde en el abismo y el sol asoma sobre el mar. El faro sigue en pie gracias a ti.'],
      faro: ['Fin de la noche', 'El faro se ha apagado', 'Las medusas apagaluces han ahogado la llama. La próxima vez, vigila la luz.'],
      farera: ['Fin de la noche', 'La farera ha caído', 'Las criaturas del abismo te han superado esta vez. Respira hondo y vuelve a intentarlo.']
    }[motivo];
    $('antetitulo-final').textContent = textos[0];
    $('titulo-final').textContent = textos[1];
    $('texto-final').textContent = textos[2];
    $('pantalla-final').classList.toggle('victoria', motivo === 'victoria');
    $('final-tiempo').textContent = formatoTiempo(t);
    $('final-record').textContent = formatoTiempo(nuevo ? t : anterior);
    $('final-nivel').textContent = G.nivel;
    $('final-muertes').textContent = G.muertes;
    $('nuevo-record').classList.toggle('oculto', !nuevo);
    $('aviso-demo').classList.toggle('oculto', !G.demo);
    mostrar('pantalla-final');
    Snd.musica('menu');
  }
  function alternarSonido() {
    Snd.iniciar();
    const s = Snd.alternarSilencio();
    $('btn-sonido').classList.toggle('silenciado', s);
    $('btn-sonido').setAttribute('aria-label', s ? 'Activar sonido' : 'Silenciar');
  }

  $('btn-jugar').addEventListener('click', empezar);
  $('btn-otra').addEventListener('click', empezar);
  $('btn-continuar').addEventListener('click', reanudar);
  $('btn-salir').addEventListener('click', volverInicio);
  $('btn-inicio').addEventListener('click', volverInicio);
  $('btn-pausa').addEventListener('click', pausar);
  $('btn-sonido').addEventListener('click', alternarSonido);
  $('btn-sonido').classList.toggle('silenciado', Snd.estaSilenciado());

  // Opciones (en el inicio y en la pausa)
  function pintarOpciones() {
    const estado = { musica: Snd.musicaActiva(), efectos: Snd.efectosActivos(), calma };
    const nombres = { musica: 'Música', efectos: 'Efectos de sonido', calma: 'Menos destellos y temblores' };
    for (const b of document.querySelectorAll('.opcion')) {
      const id = b.dataset.opcion;
      b.setAttribute('aria-pressed', String(estado[id]));
      b.textContent = nombres[id] + ': ' + (estado[id] ? 'sí' : 'no');
    }
    document.body.classList.toggle('calma', calma);
  }
  for (const b of document.querySelectorAll('.opcion')) {
    b.addEventListener('click', () => {
      Snd.iniciar();
      const id = b.dataset.opcion;
      if (id === 'musica') Snd.alternarMusica();
      else if (id === 'efectos') { if (Snd.alternarEfectos()) Snd.elegir(); }
      else { calma = !calma; calmaGuardada = calma ? '1' : '0'; guardar('ultimoFaro.calma', calmaGuardada); }
      pintarOpciones();
    });
  }
  pintarOpciones();

  // ---------------- Bucle principal ----------------
  let ultimo = performance.now();
  function bucle(ahora) {
    let dt = (ahora - ultimo) / 1000;
    ultimo = ahora;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    tReal += dt;
    if (G && G.estado === 'jugando') {
      if (dt > 0.034) { actualizar(dt / 2); if (G && G.estado === 'jugando') actualizar(dt / 2); }
      else actualizar(dt);
    }
    dibujar(dt);
    requestAnimationFrame(bucle);
  }

  redimensionar();
  actualizarRecordInicio();
  mostrar('pantalla-inicio');
  requestAnimationFrame(bucle);

  // Acceso para pruebas automáticas desde la consola
  pruebas.actualizar = (dt) => actualizar(dt);
  pruebas.elegirMejora = elegirMejora;
  pruebas.empezar = empezar;
})();
