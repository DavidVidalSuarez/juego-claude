'use strict';
// Sonido: todos los efectos y la música se generan aquí con la Web Audio API.
// No se descarga ningún archivo de audio.
window.Sonido = (() => {
  let ac = null, maestro, busMusica, busEfectos, busAmbiente, ruidoBuf;
  let silenciado = false, musicaOn = true, efectosOn = true, atenuada = false;
  try {
    silenciado = localStorage.getItem('ultimoFaro.silencio') === '1';
    musicaOn = localStorage.getItem('ultimoFaro.musica') !== '0';
    efectosOn = localStorage.getItem('ultimoFaro.efectos') !== '0';
  } catch (e) { /* sin almacenamiento */ }
  function guardar(clave, si) { try { localStorage.setItem(clave, si ? '1' : '0'); } catch (e) { /* nada */ } }
  const ultimos = {};
  const VOL_MUSICA = 0.3;

  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function iniciar() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      maestro = ac.createGain();
      maestro.gain.value = silenciado ? 0 : 0.9;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      maestro.connect(comp); comp.connect(ac.destination);
      busMusica = ac.createGain(); busMusica.gain.value = musicaOn ? VOL_MUSICA : 0; busMusica.connect(maestro);
      busEfectos = ac.createGain(); busEfectos.gain.value = efectosOn ? 0.55 : 0; busEfectos.connect(maestro);
      busAmbiente = ac.createGain(); busAmbiente.gain.value = musicaOn ? 0.5 : 0; busAmbiente.connect(maestro);
      ruidoBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = ruidoBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      olas();
      if (mus.pendiente !== undefined) { const m = mus.pendiente; mus.pendiente = undefined; musica(m); }
    }
    if (ac.state !== 'running' && !enSegundoPlano) ac.resume();
  }

  function puede(nombre, ms) {
    const t = performance.now();
    if (ultimos[nombre] && t - ultimos[nombre] < ms) return false;
    ultimos[nombre] = t;
    return true;
  }

  // Oscilador con envolvente
  function tono(f, dur, o = {}) {
    if (!ac) return;
    const t = o.en !== undefined ? o.en : ac.currentTime + (o.retraso || 0);
    const osc = ac.createOscillator();
    osc.type = o.tipo || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.fFin) osc.frequency.exponentialRampToValueAtTime(o.fFin, t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ac.createGain();
    const vol = o.vol || 0.2, ataque = o.ataque || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    if (o.sostener) g.gain.setValueAtTime(vol, t + Math.max(ataque, dur - o.sostener));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let nodo = osc;
    if (o.filtro) {
      const fl = ac.createBiquadFilter();
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.filtro, t);
      if (o.filtroFin) fl.frequency.exponentialRampToValueAtTime(o.filtroFin, t + dur);
      osc.connect(fl); nodo = fl;
    }
    nodo.connect(g); g.connect(o.destino || busEfectos);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  // Ráfaga de ruido filtrado
  function ruido(dur, o = {}) {
    if (!ac) return;
    const t = o.en !== undefined ? o.en : ac.currentTime + (o.retraso || 0);
    const src = ac.createBufferSource();
    src.buffer = ruidoBuf;
    const fl = ac.createBiquadFilter();
    fl.type = o.tipo || 'bandpass';
    fl.frequency.setValueAtTime(o.f || 1000, t);
    if (o.fFin) fl.frequency.exponentialRampToValueAtTime(o.fFin, t + dur);
    fl.Q.value = o.q || 1;
    const g = ac.createGain();
    const vol = o.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.ataque || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(o.destino || busEfectos);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  // Rumor del mar de fondo
  function olas() {
    const src = ac.createBufferSource();
    src.buffer = ruidoBuf; src.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 420;
    const g = ac.createGain(); g.gain.value = 0.07;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.11;
    const lfoG = ac.createGain(); lfoG.gain.value = 0.055;
    lfo.connect(lfoG); lfoG.connect(g.gain);
    src.connect(fl); fl.connect(g); g.connect(busAmbiente);
    src.start(); lfo.start();
  }

  // ---------------- Efectos ----------------
  const E = {
    disparo() { if (puede('disparo', 45)) tono(1250, 0.09, { tipo: 'triangle', vol: 0.05, fFin: 620 }); },
    arpon() { if (puede('arpon', 60)) { ruido(0.22, { f: 900, fFin: 300, vol: 0.12, q: 0.8 }); tono(220, 0.15, { tipo: 'sawtooth', vol: 0.03, fFin: 110, filtro: 900 }); } },
    impacto() { if (puede('impacto', 35)) ruido(0.05, { f: 2200, vol: 0.06, q: 1.5 }); },
    muerte() {
      if (!puede('muerte', 40)) return;
      ruido(0.14, { tipo: 'lowpass', f: 2400, fFin: 300, vol: 0.12 });
      tono(180 + Math.random() * 60, 0.12, { tipo: 'sine', vol: 0.08, fFin: 60 });
    },
    cristal(paso) {
      if (!puede('cristal', 28)) return;
      const escala = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
      const m = 76 + escala[Math.min(paso, escala.length - 1)];
      tono(midi(m), 0.09, { tipo: 'sine', vol: 0.07 });
      tono(midi(m + 12), 0.05, { tipo: 'triangle', vol: 0.02 });
    },
    nivel() {
      [62, 66, 69, 74, 78].forEach((m, i) => tono(midi(m + 12), 0.35, { tipo: 'triangle', vol: 0.09, retraso: i * 0.07 }));
      tono(midi(86), 0.6, { tipo: 'sine', vol: 0.05, retraso: 0.35 });
    },
    elegir() { tono(midi(81), 0.12, { tipo: 'triangle', vol: 0.08 }); tono(midi(88), 0.2, { tipo: 'sine', vol: 0.06, retraso: 0.06 }); },
    dano() { if (puede('dano', 120)) { tono(240, 0.22, { tipo: 'square', vol: 0.07, fFin: 70, filtro: 1400 }); ruido(0.1, { f: 600, vol: 0.08 }); } },
    campana() {
      if (!puede('campana', 200)) return;
      tono(392, 1.4, { tipo: 'sine', vol: 0.12 });
      tono(392 * 2.76, 0.8, { tipo: 'sine', vol: 0.04 });
      tono(392 * 5.4, 0.4, { tipo: 'sine', vol: 0.015 });
    },
    sirena() {
      // sirena de niebla: dos dientes de sierra graves y ligeramente desafinados
      tono(98, 1.6, { tipo: 'sawtooth', vol: 0.09, ataque: 0.15, sostener: 1.0, filtro: 420 });
      tono(98.8, 1.6, { tipo: 'sawtooth', vol: 0.07, ataque: 0.15, sostener: 1.0, filtro: 380 });
      tono(49, 1.6, { tipo: 'sine', vol: 0.1, ataque: 0.15, sostener: 1.0 });
    },
    rugido() {
      tono(70, 2.0, { tipo: 'sawtooth', vol: 0.16, ataque: 0.2, fFin: 38, filtro: 600, filtroFin: 150 });
      tono(73, 2.0, { tipo: 'sawtooth', vol: 0.12, ataque: 0.3, fFin: 40, filtro: 500 });
      ruido(1.8, { tipo: 'lowpass', f: 500, fFin: 120, vol: 0.18, ataque: 0.3 });
    },
    tinta() { if (puede('tinta', 150)) { tono(300, 0.25, { tipo: 'sine', vol: 0.08, fFin: 90 }); ruido(0.2, { f: 400, vol: 0.06 }); } },
    aviso() { tono(midi(57), 0.18, { tipo: 'square', vol: 0.05, filtro: 1200 }); tono(midi(57), 0.18, { tipo: 'square', vol: 0.05, filtro: 1200, retraso: 0.22 }); },
    carga() { ruido(0.6, { f: 300, fFin: 1500, vol: 0.12 }); },
    recoger() { tono(midi(72), 0.1, { tipo: 'triangle', vol: 0.08 }); tono(midi(79), 0.18, { tipo: 'triangle', vol: 0.08, retraso: 0.08 }); },
    salpicar() { if (puede('salpicar', 90)) ruido(0.25, { f: 1400, fFin: 500, vol: 0.035, q: 0.7 }); },
    alertaFaro() { if (puede('alertaFaro', 1600)) { tono(midi(69), 0.25, { tipo: 'triangle', vol: 0.06 }); tono(midi(65), 0.35, { tipo: 'triangle', vol: 0.06, retraso: 0.2 }); } },
    explosion() { ruido(1.2, { tipo: 'lowpass', f: 1800, fFin: 80, vol: 0.3 }); tono(90, 1.0, { tipo: 'sine', vol: 0.2, fFin: 30 }); },
    victoria() {
      const n = [62, 66, 69, 74, 69, 74, 78, 81];
      n.forEach((m, i) => tono(midi(m), 0.4, { tipo: 'triangle', vol: 0.1, retraso: i * 0.13 }));
      [74, 78, 81, 86].forEach((m) => tono(midi(m), 2.2, { tipo: 'sine', vol: 0.06, retraso: 1.05, ataque: 0.05 }));
    },
    derrota() {
      [69, 65, 62, 57].forEach((m, i) => tono(midi(m), 0.6, { tipo: 'triangle', vol: 0.1, retraso: i * 0.32 }));
      tono(midi(50), 2.0, { tipo: 'sine', vol: 0.09, retraso: 1.25 });
    }
  };

  // ---------------- Música ----------------
  const mus = { modo: null, paso: 0, sig: 0, timer: null, intensidad: 0, pendiente: undefined };

  // Noche: re menor, progresión Rem - Sib - Fa - Do
  const N_BAJO = [50, 46, 53, 48];
  const N_ARP = [[62, 65, 69, 74], [62, 65, 70, 74], [60, 65, 69, 72], [60, 64, 67, 72]];
  const N_PATRON = [0, 1, 2, 3, 2, 1, 2, 1];
  const _ = null;
  const N_MELODIA = [
    [69, _, _, 67, 65, _, 62, _],
    [65, _, _, 67, 69, _, 70, _],
    [72, _, _, 69, 65, _, 69, _],
    [67, _, _, _, 64, _, _, _],
    [69, _, _, 67, 65, _, 62, _],
    [65, _, 67, _, 69, _, 74, _],
    [72, _, 69, _, 65, _, 67, _],
    [64, _, _, 67, 64, _, _, _]
  ];
  // Jefe: más rápido y oscuro
  const J_BAJO = [38, 39, 38, 37];
  const J_ACORDES = [[62, 65, 69], [63, 67, 70], [62, 65, 69], [61, 64, 67]];
  const J_MELODIA = [
    [74, _, _, 74, 77, _, 76, 74],
    [75, _, _, 75, 79, _, 77, 75],
    [74, _, _, 74, 77, _, 79, 81],
    [73, _, 76, _, 79, _, 76, 73]
  ];

  function bpm() { return mus.modo === 'jefe' ? 138 : mus.modo === 'menu' ? 84 : 96 + Math.min(mus.intensidad, 10) * 2; }

  function tocarPaso(n, t, d) {
    const i = n % 8, compas = Math.floor(n / 8), acorde = compas % 4, seccion = Math.floor(compas / 8) % 2;
    const B = busMusica;
    if (mus.modo === 'jefe') {
      const raiz = J_BAJO[acorde];
      tono(midi(raiz + (i % 2 ? 12 : 0)), d * 0.9, { en: t, tipo: 'sawtooth', vol: 0.12, filtro: 750, destino: B });
      if (i % 2 === 0) tono(120, 0.18, { en: t, tipo: 'sine', vol: 0.4, fFin: 38, destino: B });
      if (i === 2 || i === 6) ruido(0.13, { en: t, f: 1800, vol: 0.13, q: 0.8, destino: B });
      ruido(0.03, { en: t, tipo: 'highpass', f: 7000, vol: 0.03, destino: B });
      if (i === 0 || i === 3) J_ACORDES[acorde].forEach((m) => tono(midi(m), 0.16, { en: t, tipo: 'square', vol: 0.025, filtro: 2200, destino: B }));
      const nota = J_MELODIA[acorde][i];
      if (nota && seccion === 1) tono(midi(nota), d * 1.6, { en: t, tipo: 'square', vol: 0.045, filtro: 2400, destino: B });
      return;
    }
    const menu = mus.modo === 'menu';
    if (i === 0) {
      N_ARP[acorde].slice(0, 3).forEach((m) => tono(midi(m - 12), d * 8, { en: t, tipo: 'sine', vol: 0.03, ataque: 0.4, destino: B }));
    }
    if (i === 0 || i === 3 || i === 6) tono(midi(N_BAJO[acorde] - 12), d * (i === 0 ? 2.8 : 1.8), { en: t, tipo: 'triangle', vol: 0.2, filtro: 900, destino: B });
    tono(midi(N_ARP[acorde][N_PATRON[i]] + (menu ? 12 : 0)), 0.35, { en: t, tipo: 'triangle', vol: menu ? 0.04 : 0.05, destino: B });
    const nota = N_MELODIA[compas % 8][i];
    if (nota && seccion === 1) {
      tono(midi(nota), d * 1.9, { en: t, tipo: 'triangle', vol: 0.09, ataque: 0.02, destino: B });
      tono(midi(nota + 12), d * 1.5, { en: t, tipo: 'sine', vol: 0.025, ataque: 0.02, destino: B });
    }
    if (!menu) {
      if (i === 0 || i === 4) tono(110, 0.18, { en: t, tipo: 'sine', vol: 0.3, fFin: 40, destino: B });
      if (i % 2 === 1) ruido(0.04, { en: t, tipo: 'highpass', f: 7000, vol: 0.012 + Math.min(mus.intensidad, 8) * 0.003, destino: B });
      if (mus.intensidad >= 5 && (i === 2 || i === 6)) ruido(0.1, { en: t, f: 1600, vol: 0.05, destino: B });
    }
  }

  function programar() {
    if (!ac || !mus.modo) return;
    const d = 60 / bpm() / 2;
    if (mus.sig < ac.currentTime - 0.05) mus.sig = ac.currentTime + 0.05;
    while (mus.sig < ac.currentTime + 0.15) {
      tocarPaso(mus.paso, mus.sig, d);
      mus.sig += d; mus.paso++;
    }
  }

  function musica(modo) {
    if (!ac) { mus.pendiente = modo; return; }
    if (mus.modo === modo) return;
    mus.modo = modo; mus.paso = 0; mus.sig = ac.currentTime + 0.1;
    if (modo && !mus.timer) mus.timer = setInterval(programar, 25);
    if (!modo && mus.timer) { clearInterval(mus.timer); mus.timer = null; }
  }

  function aplicarVolumenes() {
    if (!ac) return;
    const t = ac.currentTime;
    busMusica.gain.setTargetAtTime(musicaOn ? (atenuada ? VOL_MUSICA * 0.35 : VOL_MUSICA) : 0, t, 0.1);
    busAmbiente.gain.setTargetAtTime(musicaOn ? 0.5 : 0, t, 0.1);
    busEfectos.gain.setTargetAtTime(efectosOn ? 0.55 : 0, t, 0.05);
  }
  function atenuarMusica(si) { atenuada = si; aplicarVolumenes(); }
  function alternarMusica() { musicaOn = !musicaOn; guardar('ultimoFaro.musica', musicaOn); aplicarVolumenes(); return musicaOn; }
  function alternarEfectos() { efectosOn = !efectosOn; guardar('ultimoFaro.efectos', efectosOn); aplicarVolumenes(); return efectosOn; }

  // Al salir de la pestaña o de la aplicación, el audio se detiene del todo
  let enSegundoPlano = false;
  function segundoPlano(si) {
    enSegundoPlano = si;
    if (!ac) return;
    if (si) ac.suspend(); else ac.resume();
  }

  function alternarSilencio() {
    silenciado = !silenciado;
    guardar('ultimoFaro.silencio', silenciado);
    if (ac) maestro.gain.setTargetAtTime(silenciado ? 0 : 0.9, ac.currentTime, 0.03);
    return silenciado;
  }

  return {
    iniciar, musica, atenuarMusica, alternarSilencio, alternarMusica, alternarEfectos, segundoPlano,
    estaSilenciado: () => silenciado,
    musicaActiva: () => musicaOn,
    efectosActivos: () => efectosOn,
    intensidad: (n) => { mus.intensidad = n; },
    ...E
  };
})();
