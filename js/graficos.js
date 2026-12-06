'use strict';
// Gráficos: todo se dibuja con código. Los sprites se "hornean" una vez en lienzos
// pequeños a la escala de la pantalla, y luego se copian rápidamente en cada fotograma.
window.Graficos = (() => {
  const TAU = Math.PI * 2;
  let K = 1;
  const S = {};

  // ---------- Utilidades de dibujo ----------
  function lienzo(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function hornear(w, h, ax, ay, fn, escala = K) {
    const c = lienzo(w * escala, h * escala);
    const x = c.getContext('2d');
    const ex = c.width / w, ey = c.height / h;
    x.scale(ex, ey); x.translate(ax, ay);
    x.lineJoin = 'round'; x.lineCap = 'round';
    fn(x);
    return { c, ax: ax * ex, ay: ay * ey };
  }
  function blanco(s) {
    const c = lienzo(s.c.width, s.c.height);
    const x = c.getContext('2d');
    x.drawImage(s.c, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    return { c, ax: s.ax, ay: s.ay };
  }
  function el(x, cx, cy, rx, ry, rot = 0) { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, TAU); }
  function ci(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); }
  function li(x, a, b, c, d) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  function brillo(x, cx, cy, r, rgb, a) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; ci(x, cx, cy, r); x.fill();
  }
  function sombra(x, cy, rx, ry, a = 0.32) { x.fillStyle = `rgba(0,0,0,${a})`; el(x, 0, cy, rx, ry); x.fill(); }
  function azar(semilla) {
    let a = semilla >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- Criaturas ----------
  function dibCangrejo(x, f) {
    sombra(x, 9, 15, 5);
    x.strokeStyle = '#3d1a28'; x.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const yy = -1 + i * 3.5, d = ((i + f) % 2) ? 2.5 : -1.5;
      x.beginPath(); x.moveTo(-8, yy); x.lineTo(-14, yy - 2); x.lineTo(-17, yy + 5 + d); x.stroke();
      x.beginPath(); x.moveTo(8, yy); x.lineTo(14, yy - 2); x.lineTo(17, yy + 5 - d); x.stroke();
    }
    const ab = f ? 1.5 : 0;
    for (const s of [-1, 1]) {
      x.strokeStyle = '#3d1a28'; x.lineWidth = 2.6;
      li(x, s * 7, -4, s * 12, -9);
      x.fillStyle = '#b05a70'; el(x, s * 13, -12 - ab, 5.2, 4.2, s * 0.5); x.fill();
      x.lineWidth = 1.2; x.stroke();
      x.fillStyle = '#3d1a28';
      x.beginPath(); x.moveTo(s * 13, -13 - ab); x.lineTo(s * 18, -18 + ab); x.lineTo(s * 16, -11 - ab); x.closePath(); x.fill();
    }
    const g = x.createLinearGradient(0, -10, 0, 9);
    g.addColorStop(0, '#b55a73'); g.addColorStop(1, '#5e2638');
    x.fillStyle = g; el(x, 0, 0, 12, 9); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = '#3d1a28'; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.18)'; el(x, -3, -4, 5, 2.5); x.fill();
    x.fillStyle = '#cbbcae';
    ci(x, -5, 3, 1.6); x.fill(); ci(x, 4, 4, 1.3); x.fill(); ci(x, 6, -1, 1.1); x.fill();
    x.lineWidth = 1.6; li(x, -3, -7, -4, -12); li(x, 3, -7, 4, -12);
    brillo(x, -4, -12, 5, '255,210,90', 0.55); brillo(x, 4, -12, 5, '255,210,90', 0.55);
    x.fillStyle = '#ffe27a'; ci(x, -4, -12, 2); x.fill(); ci(x, 4, -12, 2); x.fill();
    x.fillStyle = '#2a0d14'; ci(x, -4, -12, 0.9); x.fill(); ci(x, 4, -12, 0.9); x.fill();
  }

  function dibAnguila(x, f) {
    sombra(x, 8, 16, 4, 0.25);
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      pts.push([-19 + u * 32, Math.sin(u * 5.2 + f * Math.PI) * 4.2 * (1 - u * 0.7)]);
    }
    for (const [color, extra] of [['#0f3337', 2.4], ['#2c7c74', 0]]) {
      x.strokeStyle = color;
      for (let i = 0; i < pts.length - 1; i++) {
        x.lineWidth = 2.5 + (i / pts.length) * 7 + extra;
        li(x, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      }
    }
    x.strokeStyle = '#7fd3b5'; x.lineWidth = 1.1;
    x.beginPath(); x.moveTo(pts[3][0], pts[3][1] - 3);
    for (let i = 4; i < 12; i++) x.lineTo(pts[i][0], pts[i][1] - 2 - (i / 14) * 3);
    x.stroke();
    const cab = pts[pts.length - 1];
    x.fillStyle = '#2c7c74'; el(x, cab[0] + 2, cab[1], 7, 5); x.fill();
    x.strokeStyle = '#0f3337'; x.lineWidth = 1.2; x.stroke();
    x.strokeStyle = '#0f3337'; li(x, cab[0] + 4, cab[1] + 2, cab[0] + 9, cab[1] + 1.5);
    brillo(x, cab[0] + 4, cab[1] - 2, 5, '200,255,110', 0.6);
    x.fillStyle = '#e4ff7a'; ci(x, cab[0] + 4, cab[1] - 2, 1.7); x.fill();
  }

  function dibMedusa(x, f) {
    sombra(x, 19, 11, 3.5, 0.22);
    x.strokeStyle = 'rgba(225,170,255,.8)'; x.lineWidth = 1.7;
    for (let i = 0; i < 5; i++) {
      const bx = -9 + i * 4.5, fase = f * Math.PI + i;
      x.beginPath(); x.moveTo(bx, 3);
      x.quadraticCurveTo(bx + Math.sin(fase) * 4, 9, bx - Math.sin(fase) * 2, 13);
      x.quadraticCurveTo(bx - Math.sin(fase) * 4, 16, bx + Math.sin(fase) * 2, 19);
      x.stroke();
    }
    brillo(x, 0, -3, 17, '220,150,255', 0.35);
    const g = x.createRadialGradient(-3, -8, 1, 0, -2, 16);
    g.addColorStop(0, '#f6dcff'); g.addColorStop(0.5, '#a866e0'); g.addColorStop(1, '#5b2c8e');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(-14, 3);
    x.arc(0, 2, 14, Math.PI, 0);
    for (let i = 0; i < 5; i++) {
      const xa = 14 - i * 5.6;
      x.quadraticCurveTo(xa - 2.8, 6 + (f ? 1 : 0), xa - 5.6, 3);
    }
    x.closePath(); x.fill();
    x.strokeStyle = 'rgba(70,30,110,.8)'; x.lineWidth = 1.1; x.stroke();
    x.fillStyle = '#fff2ff';
    ci(x, -5, -4, 1.8); x.fill(); ci(x, 4, -7, 1.5); x.fill(); ci(x, 1, -1, 1.3); x.fill(); ci(x, 7, -1, 1); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; el(x, -5, -8, 4, 2, -0.5); x.fill();
  }

  function dibBruto(x, f) {
    sombra(x, 19, 28, 8);
    x.strokeStyle = '#5a2418'; x.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const bx = 2 + i * 7, d = ((i + f) % 2) ? 3 : -2;
      x.beginPath(); x.moveTo(bx, 10); x.lineTo(bx + 3, 15); x.lineTo(bx + 1 + d, 20); x.stroke();
    }
    x.fillStyle = '#b0583e'; el(x, 13, 6, 11, 8.5); x.fill();
    x.lineWidth = 1.5; x.stroke();
    x.fillStyle = '#d6704a'; el(x, 24, 1 + (f ? 1 : 0), 9, 6.5, -0.3); x.fill(); x.stroke();
    x.fillStyle = '#5a2418';
    x.beginPath(); x.moveTo(26, 0); x.lineTo(34, -3 + (f ? 2 : 0)); x.lineTo(31, 3); x.closePath(); x.fill();
    x.lineWidth = 1.8; li(x, 15, -2, 16, -9); li(x, 19, -1, 21, -8);
    brillo(x, 16, -9, 5, '150,255,255', 0.6); brillo(x, 21, -8, 5, '150,255,255', 0.6);
    x.fillStyle = '#c9ffff'; ci(x, 16, -9, 1.8); x.fill(); ci(x, 21, -8, 1.8); x.fill();
    // concha en espiral
    const g = x.createRadialGradient(-8, -10, 2, -5, -3, 22);
    g.addColorStop(0, '#ffc7a3'); g.addColorStop(0.55, '#e0705a'); g.addColorStop(1, '#7e3029');
    x.fillStyle = '#f2b896';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 1.05 + i * 0.2;
      const cx = -5 + Math.cos(a) * 19, cy = -3 + Math.sin(a) * 19;
      x.beginPath(); x.moveTo(cx - 3.5 * Math.sin(a), cy + 3.5 * Math.cos(a));
      x.lineTo(-5 + Math.cos(a) * 27, -3 + Math.sin(a) * 27);
      x.lineTo(cx + 3.5 * Math.sin(a), cy - 3.5 * Math.cos(a)); x.closePath(); x.fill();
    }
    x.fillStyle = g; ci(x, -5, -3, 20); x.fill();
    x.strokeStyle = '#6a2622'; x.lineWidth = 1.6; x.stroke();
    x.strokeStyle = 'rgba(110,35,30,.75)'; x.lineWidth = 2;
    x.beginPath();
    for (let t = 0; t < Math.PI * 3.6; t += 0.2) {
      const r = 2 + t * 1.45, px = -5 + Math.cos(t) * r, py = -3 + Math.sin(t) * r;
      if (t === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.fillStyle = '#9fe8d8'; ci(x, -16, 4, 2.2); x.fill(); ci(x, -12, 10, 1.6); x.fill();
  }

  function dibJefe(x, f) {
    sombra(x, 54, 66, 14, 0.4);
    const abre = f ? 9 : 2;
    // aleta de cola
    x.fillStyle = '#2a2140';
    x.beginPath(); x.moveTo(-50, 0); x.lineTo(-82, -30); x.quadraticCurveTo(-70, 0, -82, 30); x.closePath(); x.fill();
    // aleta dorsal
    x.beginPath(); x.moveTo(-30, -40); x.lineTo(-20, -62); x.lineTo(-5, -48); x.lineTo(5, -60); x.lineTo(12, -46); x.closePath(); x.fill();
    // cuerpo
    const g = x.createRadialGradient(-15, -18, 5, 0, 0, 66);
    g.addColorStop(0, '#5a4884'); g.addColorStop(0.5, '#2a1f46'); g.addColorStop(1, '#110b1f');
    x.fillStyle = g; el(x, 0, 0, 62, 50); x.fill();
    x.strokeStyle = '#0a0612'; x.lineWidth = 2.5; x.stroke();
    x.fillStyle = 'rgba(160,140,230,.35)';
    for (const [a, b, r] of [[-30, -10, 3], [-20, 14, 2.5], [-40, 8, 2], [-8, -28, 2.5], [-36, -20, 2]]) { ci(x, a, b, r); x.fill(); }
    // boca
    x.fillStyle = '#2b0612';
    x.beginPath(); x.moveTo(10, 6); x.lineTo(62, -14 - abre); x.quadraticCurveTo(70, 5, 62, 24 + abre); x.closePath(); x.fill();
    x.strokeStyle = '#0a0612'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#efe6cf';
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6;
      const ux = 10 + u * 52, uy = 6 + u * (-20 - abre);
      x.beginPath(); x.moveTo(ux - 3, uy); x.lineTo(ux + 3, uy - 1); x.lineTo(ux + 1, uy + 7); x.closePath(); x.fill();
      const lx = 10 + u * 52, ly = 6 + u * (18 + abre);
      x.beginPath(); x.moveTo(lx - 3, ly); x.lineTo(lx + 3, ly + 1); x.lineTo(lx + 1, ly - 6); x.closePath(); x.fill();
    }
    // aleta lateral
    x.fillStyle = '#3a2c5c'; el(x, -10, 24, 18, 8, 0.5); x.fill();
    // ojo
    x.fillStyle = '#0b0612'; ci(x, 24, -22, 8); x.fill();
    brillo(x, 24, -22, 11, '255,70,70', 0.7);
    x.fillStyle = '#ffd6d6'; ci(x, 25, -23, 2.6); x.fill();
    // antena con señuelo (el bulbo brilla y se dibuja aparte)
    x.strokeStyle = '#3a2c58'; x.lineWidth = 3.5;
    x.beginPath(); x.moveTo(8, -46); x.quadraticCurveTo(30, -96, 60, -70); x.stroke();
    x.fillStyle = '#d9fbff'; ci(x, 60, -66, 6); x.fill();
  }

  // ---------- Faro ----------
  function dibFaro(x) {
    sombra(x, 6, 46, 14, 0.4);
    x.fillStyle = '#4f5562'; el(x, 0, 2, 40, 15); x.fill();
    x.fillStyle = '#6b7280';
    for (const [a, b, rx, ry] of [[-26, 2, 12, 7], [22, 4, 13, 7], [-6, 8, 14, 6], [10, -4, 10, 5], [-18, -4, 9, 5]]) { el(x, a, b, rx, ry); x.fill(); }
    x.save();
    x.beginPath(); x.moveTo(-24, 0); x.lineTo(-16, -100); x.lineTo(16, -100); x.lineTo(24, 0); x.closePath();
    x.fillStyle = '#f2efe6'; x.fill();
    x.clip();
    x.fillStyle = '#b8323a';
    x.fillRect(-30, -44, 60, 16); x.fillRect(-30, -82, 60, 15);
    const sh = x.createLinearGradient(-24, 0, 24, 0);
    sh.addColorStop(0, 'rgba(40,50,90,.35)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(20,25,60,.55)');
    x.fillStyle = sh; x.fillRect(-30, -110, 60, 115);
    x.restore();
    x.strokeStyle = '#2b2f3a'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(-24, 0); x.lineTo(-16, -100); x.lineTo(16, -100); x.lineTo(24, 0); x.stroke();
    // puerta y ventana
    x.fillStyle = '#3a2a24';
    x.beginPath(); x.moveTo(-6, 0); x.lineTo(-6, -11); x.arc(0, -11, 6, Math.PI, 0); x.lineTo(6, 0); x.closePath(); x.fill();
    x.fillStyle = '#ffd77a'; x.fillRect(-3, -60, 6, 8);
    // galería
    x.fillStyle = '#2b2f3a'; x.fillRect(-23, -106, 46, 6);
    x.strokeStyle = '#2b2f3a'; x.lineWidth = 1.2;
    li(x, -22, -115, 22, -115);
    for (let i = -21; i <= 21; i += 6) li(x, i, -115, i, -106);
    // sala de la lámpara (el cristal se ilumina aparte)
    x.fillStyle = '#3d3628'; x.fillRect(-12, -128, 24, 22);
    // tejado
    x.fillStyle = '#a82a32';
    x.beginPath(); x.moveTo(-17, -127); x.quadraticCurveTo(0, -150, 17, -127); x.closePath(); x.fill();
    x.strokeStyle = '#5a141a'; x.lineWidth = 1.2; x.stroke();
    x.fillStyle = '#2b2f3a'; ci(x, 0, -145, 2.6); x.fill();
  }

  // ---------- La farera ----------
  // Se dibuja en vivo (solo hay una). Origen: los pies.
  function farera(x, paso, moviendo, mira) {
    sombra(x, 1, 11, 4, 0.35);
    const s = moviendo ? Math.sin(paso) : 0;
    const bote = moviendo ? Math.abs(Math.cos(paso)) * 1.5 : 0;
    x.fillStyle = '#24404f';
    x.fillRect(-6, -9 - Math.max(0, s) * 3, 4.5, 9);
    x.fillRect(1.5, -9 - Math.max(0, -s) * 3, 4.5, 9);
    x.save(); x.translate(0, -bote);
    // brazo trasero
    x.strokeStyle = '#d9a91e'; x.lineWidth = 3.5;
    li(x, -mira * 6, -20, -mira * (8 + s * 2), -13);
    // chubasquero
    x.fillStyle = '#f2c230';
    x.beginPath(); x.moveTo(-10, -7); x.lineTo(-7.5, -22); x.quadraticCurveTo(0, -26, 7.5, -22); x.lineTo(10, -7);
    x.quadraticCurveTo(0, -5, -10, -7); x.closePath(); x.fill();
    x.strokeStyle = '#9a6f10'; x.lineWidth = 1.2; x.stroke();
    x.fillStyle = '#9a6f10'; ci(x, mira * 1.5, -18, 1); x.fill(); ci(x, mira * 1.5, -13, 1); x.fill();
    // cabeza con capucha
    x.fillStyle = '#e0ad22'; ci(x, 0, -28.5, 9.5); x.fill();
    x.fillStyle = '#f1c9a5'; ci(x, mira * 1.5, -27.5, 7); x.fill();
    x.fillStyle = '#a4482a'; el(x, mira * 1.5 - mira * 3.5, -32, 5, 2.5, mira * 0.4); x.fill();
    x.strokeStyle = '#f2c230'; x.lineWidth = 3;
    x.beginPath(); x.arc(0, -28.5, 8.5, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
    x.fillStyle = '#2a1a14';
    ci(x, mira * 1.5 + mira * 2 - 2.6, -27, 1.15); x.fill(); ci(x, mira * 1.5 + mira * 2 + 2.6, -27, 1.15); x.fill();
    x.fillStyle = 'rgba(230,110,110,.45)';
    ci(x, mira * 3.5 - 4.5, -24.5, 1.6); x.fill(); ci(x, mira * 3.5 + 4.5, -24.5, 1.6); x.fill();
    // brazo delantero con el candil
    x.strokeStyle = '#f2c230'; x.lineWidth = 3.5;
    const cx = mira * (11 + s), cy = -12;
    li(x, mira * 6, -20, cx, cy - 4);
    x.strokeStyle = '#3b3328'; x.lineWidth = 1;
    li(x, cx, cy - 4, cx, cy - 2);
    x.fillStyle = '#3b3328'; x.fillRect(cx - 3, cy - 2, 6, 8);
    x.fillStyle = '#ffe08a'; x.fillRect(cx - 2, cy - 1, 4, 5);
    x.restore();
    return { lx: cx, ly: cy + 2 - bote };
  }

  function dibGaviota(x, f) {
    const alas = f ? -5 : 3;
    x.fillStyle = 'rgba(0,0,0,.18)'; el(x, 0, 12, 7, 2); x.fill();
    x.strokeStyle = '#f4f6fa'; x.lineWidth = 2.6;
    x.beginPath(); x.moveTo(-11, alas); x.quadraticCurveTo(-5, -3, 0, 0); x.quadraticCurveTo(5, -3, 11, alas); x.stroke();
    x.strokeStyle = '#4d5566'; x.lineWidth = 2.6;
    li(x, -11, alas, -9, alas - 1); li(x, 11, alas, 9, alas - 1);
    x.fillStyle = '#ffffff'; el(x, 0, 1, 3.5, 2.6); x.fill();
    x.fillStyle = '#ffb02e'; x.beginPath(); x.moveTo(2.5, 1); x.lineTo(6, 1.8); x.lineTo(2.5, 2.6); x.closePath(); x.fill();
  }

  // ---------- Proyectiles, cristales y objetos ----------
  function dibDestello(x) {
    brillo(x, 0, 0, 11, '255,225,120', 0.75);
    x.fillStyle = '#fffbe6'; ci(x, 0, 0, 3.6); x.fill();
  }
  function dibTinta(x) {
    brillo(x, 0, 0, 12, '200,60,255', 0.55);
    x.fillStyle = '#1a0526'; ci(x, 0, 0, 7); x.fill();
    x.strokeStyle = '#d65cff'; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.4)'; ci(x, -2.5, -2.5, 1.6); x.fill();
  }
  const COLORES_CRISTAL = [['#7fe9ff', '#1f8fb8', '120,230,255'], ['#86ffae', '#1f9a52', '130,255,170'], ['#ffc65a', '#b8641c', '255,200,90']];
  function dibCristal(x, nivel) {
    const [claro, oscuro, rgb] = COLORES_CRISTAL[nivel];
    const t = 1 + nivel * 0.25;
    brillo(x, 0, 0, 10 * t, rgb, 0.45);
    x.fillStyle = oscuro;
    x.beginPath(); x.moveTo(0, -7 * t); x.lineTo(4.5 * t, 0); x.lineTo(0, 7 * t); x.lineTo(-4.5 * t, 0); x.closePath(); x.fill();
    x.fillStyle = claro;
    x.beginPath(); x.moveTo(0, -7 * t); x.lineTo(4.5 * t, 0); x.lineTo(0, 1 * t); x.lineTo(-4.5 * t, 0); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.8)';
    x.beginPath(); x.moveTo(0, -5 * t); x.lineTo(1.5 * t, -1 * t); x.lineTo(-1.5 * t, -1 * t); x.closePath(); x.fill();
  }
  function dibPescado(x) {
    brillo(x, 0, 0, 15, '255,180,100', 0.35);
    x.strokeStyle = '#7a5532'; x.lineWidth = 1.8; li(x, -12, 8, 10, -6);
    x.fillStyle = '#d88a4a'; el(x, -1, 1, 9, 5, -0.55); x.fill();
    x.strokeStyle = '#8a4a22'; x.lineWidth = 1.2; x.stroke();
    x.fillStyle = '#d88a4a';
    x.beginPath(); x.moveTo(-8, 6); x.lineTo(-13, 4); x.lineTo(-10, 11); x.closePath(); x.fill();
    x.strokeStyle = '#6b3215'; x.lineWidth = 1; li(x, -3, 0, 0, 4); li(x, 0, -2, 3, 2);
    x.fillStyle = '#fff'; ci(x, 5, -3, 1.4); x.fill();
  }
  function dibAceite(x) {
    brillo(x, 0, 0, 15, '255,200,80', 0.4);
    x.fillStyle = '#4a6b8a'; x.fillRect(-7, -4, 12, 12);
    x.strokeStyle = '#22364a'; x.lineWidth = 1.2; x.strokeRect(-7, -4, 12, 12);
    x.fillStyle = '#4a6b8a'; x.beginPath(); x.moveTo(2, -4); x.lineTo(9, -10); x.lineTo(10, -8); x.lineTo(5, -3); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#ffc94d'; x.beginPath(); x.moveTo(-1, -2); x.quadraticCurveTo(3, 3, -1, 6); x.quadraticCurveTo(-5, 3, -1, -2); x.fill();
  }
  function dibBrujula(x) {
    brillo(x, 0, 0, 15, '140,220,255', 0.45);
    x.fillStyle = '#c9a24a'; ci(x, 0, 0, 8); x.fill();
    x.fillStyle = '#f4ecd8'; ci(x, 0, 0, 6); x.fill();
    x.fillStyle = '#c0392b'; x.beginPath(); x.moveTo(0, -5); x.lineTo(2, 0); x.lineTo(-2, 0); x.closePath(); x.fill();
    x.fillStyle = '#2b2f3a'; x.beginPath(); x.moveTo(0, 5); x.lineTo(2, 0); x.lineTo(-2, 0); x.closePath(); x.fill();
  }

  // ---------- Decoración ----------
  function dibMata(x, r) {
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 1.6;
      x.strokeStyle = i % 2 ? '#5d9450' : '#4a7c40'; x.lineWidth = 1.8;
      li(x, 0, 0, Math.cos(a) * (8 + r() * 4), Math.sin(a) * (8 + r() * 4));
    }
  }
  function dibFlores(x, r) {
    const cols = ['#f4d35e', '#ee964b', '#f2f2f2', '#c38fd6'];
    const c = cols[Math.floor(r() * cols.length)];
    for (let i = 0; i < 3; i++) {
      const px = (r() - 0.5) * 14, py = (r() - 0.5) * 8;
      x.strokeStyle = '#3f6b3c'; x.lineWidth = 1; li(x, px, py + 4, px, py);
      x.fillStyle = c; ci(x, px, py, 2); x.fill();
      x.fillStyle = '#fff6c0'; ci(x, px, py, 0.8); x.fill();
    }
  }
  function dibPiedra(x, r) {
    x.fillStyle = 'rgba(0,0,0,.25)'; el(x, 1, 3, 9, 4); x.fill();
    x.fillStyle = '#7d8492'; el(x, 0, 0, 8 + r() * 3, 5 + r() * 2); x.fill();
    x.fillStyle = '#9aa1ad'; el(x, -2, -2, 4, 2); x.fill();
  }
  function dibRocaMarina(x, r) {
    x.fillStyle = '#2f3644';
    x.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, rr = 18 + r() * 10;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.7;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath(); x.fill();
    x.fillStyle = '#4a5364'; el(x, -4, -5, 10, 6); x.fill();
    x.fillStyle = '#2e5e46'; el(x, 6, 4, 6, 3); x.fill();
  }
  function dibBarca(x) {
    x.fillStyle = 'rgba(0,0,0,.3)'; el(x, 2, 4, 26, 9); x.fill();
    x.fillStyle = '#7b4a2a';
    x.beginPath(); x.moveTo(-26, 0); x.quadraticCurveTo(0, 14, 26, -2); x.quadraticCurveTo(0, -12, -26, 0); x.fill();
    x.fillStyle = '#3c2414';
    x.beginPath(); x.moveTo(-20, 0); x.quadraticCurveTo(0, 8, 21, -2); x.quadraticCurveTo(0, -7, -20, 0); x.fill();
    x.strokeStyle = '#a0683c'; x.lineWidth = 2; li(x, -4, -6, -2, 6); li(x, 8, -7, 10, 4);
    x.strokeStyle = '#c9a070'; x.lineWidth = 1.5; li(x, -10, -12, 4, 10);
  }
  function dibCaseta(x) {
    x.fillStyle = 'rgba(0,0,0,.3)'; el(x, 0, 4, 30, 9); x.fill();
    x.fillStyle = '#d8d2c2'; x.fillRect(-22, -26, 44, 28);
    x.fillStyle = '#5a6a8a'; x.fillRect(-14, -14, 8, 8); x.fillRect(6, -14, 8, 8);
    x.fillStyle = '#ffd77a'; x.fillRect(-13, -13, 6, 6);
    x.fillStyle = '#4a3226'; x.fillRect(-3, -14, 7, 16);
    x.fillStyle = '#8f2a2f';
    x.beginPath(); x.moveTo(-27, -24); x.lineTo(0, -42); x.lineTo(27, -24); x.closePath(); x.fill();
    x.fillStyle = '#6e6e6e'; x.fillRect(12, -40, 5, 10);
  }

  // ---------- Detalles de suelo y mar (pequeños, se dibujan solo donde se ven) ----------
  function dibOla(x, r) {
    x.strokeStyle = 'rgba(150,205,245,.55)'; x.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const px = (r() - 0.5) * 70, py = (r() - 0.5) * 50, w = 7 + r() * 9;
      x.beginPath(); x.moveTo(px - w, py); x.quadraticCurveTo(px, py + 4, px + w, py); x.stroke();
    }
  }
  function dibMancha(x, r) {
    for (let i = 0; i < 3; i++) {
      x.fillStyle = r() < 0.6 ? 'rgba(28,62,34,.2)' : 'rgba(110,160,90,.14)';
      el(x, (r() - 0.5) * 30, (r() - 0.5) * 14, 10 + r() * 14, 5 + r() * 6); x.fill();
    }
    for (let i = 0; i < 10; i++) {
      x.strokeStyle = r() < 0.5 ? 'rgba(30,70,35,.55)' : 'rgba(120,170,95,.45)'; x.lineWidth = 1.2;
      const px = (r() - 0.5) * 50, py = (r() - 0.5) * 22;
      li(x, px, py, px + (r() - 0.5) * 2, py - 2 - r() * 4);
    }
  }
  function dibConcha(x, r) {
    x.fillStyle = r() < 0.5 ? '#f0e0d0' : '#e8b8a0';
    x.beginPath(); x.moveTo(0, 2); x.arc(0, 2, 4, Math.PI, 0); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(120,80,60,.5)'; x.lineWidth = 0.7; li(x, 0, 2, 0, -1.5); li(x, 0, 2, -2.5, -0.5); li(x, 0, 2, 2.5, -0.5);
    x.fillStyle = 'rgba(110,85,55,.35)';
    for (let i = 0; i < 5; i++) x.fillRect((r() - 0.5) * 22, (r() - 0.5) * 12, 1.3, 1.3);
  }

  // ---------- Iconos de las mejoras ----------
  function icono(x, id) {
    // coordenadas de -24 a 24
    x.lineJoin = 'round'; x.lineCap = 'round';
    const fondo = x.createRadialGradient(0, -4, 2, 0, 0, 26);
    fondo.addColorStop(0, 'rgba(255,210,110,.28)'); fondo.addColorStop(1, 'rgba(255,210,110,0)');
    x.fillStyle = fondo; ci(x, 0, 0, 26); x.fill();
    switch (id) {
      case 'destello': {
        x.strokeStyle = '#ffe08a'; x.lineWidth = 2;
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; li(x, Math.cos(a) * 13, Math.sin(a) * 13 + 2, Math.cos(a) * 19, Math.sin(a) * 19 + 2); }
        x.strokeStyle = '#3b3328'; x.lineWidth = 2; x.beginPath(); x.arc(0, -10, 4, Math.PI, 0); x.stroke();
        x.fillStyle = '#3b3328'; x.fillRect(-8, -8, 16, 20);
        x.fillStyle = '#ffe08a'; x.fillRect(-5.5, -5, 11, 14);
        x.fillStyle = '#fff'; x.fillRect(-2, -2, 4, 7);
        break;
      }
      case 'arpon': {
        x.save(); x.rotate(-0.75);
        x.strokeStyle = '#a0683c'; x.lineWidth = 3.5; li(x, -20, 0, 10, 0);
        x.fillStyle = '#d8dde6'; x.beginPath(); x.moveTo(22, 0); x.lineTo(9, -6); x.lineTo(12, 0); x.lineTo(9, 6); x.closePath(); x.fill();
        x.strokeStyle = '#e8e2d0'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-20, 0); x.quadraticCurveTo(-24, 10, -14, 14); x.stroke();
        x.restore(); break;
      }
      case 'gaviotas': x.save(); x.scale(1.6, 1.6); dibGaviota(x, 0); x.restore(); break;
      case 'haz': {
        x.fillStyle = 'rgba(255,220,120,.55)';
        x.beginPath(); x.moveTo(0, -12); x.lineTo(24, -22); x.lineTo(24, -4); x.closePath(); x.fill();
        x.save(); x.translate(0, 20); x.scale(0.27, 0.27); dibFaro(x); x.restore();
        x.fillStyle = '#ffe08a'; x.fillRect(-3, -14, 6, 6);
        break;
      }
      case 'campana': {
        x.strokeStyle = 'rgba(180,220,255,.7)'; x.lineWidth = 1.6;
        x.beginPath(); x.arc(0, 2, 19, -0.6, 0.6); x.stroke(); x.beginPath(); x.arc(0, 2, 19, Math.PI - 0.6, Math.PI + 0.6); x.stroke();
        x.fillStyle = '#d2a63c';
        x.beginPath(); x.moveTo(-13, 10); x.quadraticCurveTo(-11, -14, 0, -14); x.quadraticCurveTo(11, -14, 13, 10); x.closePath(); x.fill();
        x.fillStyle = '#a77d22'; x.fillRect(-15, 9, 30, 4);
        x.fillStyle = '#6b4c12'; ci(x, 0, 15, 3); x.fill();
        x.strokeStyle = '#6b4c12'; x.lineWidth = 2; x.beginPath(); x.arc(0, -16, 3, Math.PI, 0); x.stroke();
        break;
      }
      case 'botas': {
        x.fillStyle = '#2f6a7a';
        x.beginPath(); x.moveTo(-8, -16); x.lineTo(4, -16); x.lineTo(4, 6); x.lineTo(16, 8); x.lineTo(16, 14); x.lineTo(-8, 14); x.closePath(); x.fill();
        x.fillStyle = '#1e4552'; x.fillRect(-8, 10, 24, 4);
        x.fillStyle = '#5aa0b0'; x.fillRect(-8, -16, 12, 4);
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; li(x, -18, -2, -12, -2); li(x, -20, 4, -12, 4);
        break;
      }
      case 'chubasquero': {
        x.fillStyle = '#f2c230';
        x.beginPath(); x.moveTo(-14, 16); x.lineTo(-10, -6); x.quadraticCurveTo(0, -24, 10, -6); x.lineTo(14, 16); x.closePath(); x.fill();
        x.strokeStyle = '#9a6f10'; x.lineWidth = 1.5; x.stroke();
        x.fillStyle = '#e04050';
        x.beginPath(); x.moveTo(0, 12); x.bezierCurveTo(-10, 4, -6, -4, 0, 1); x.bezierCurveTo(6, -4, 10, 4, 0, 12); x.fill();
        break;
      }
      case 'te': {
        x.strokeStyle = 'rgba(220,240,230,.7)'; x.lineWidth = 1.8;
        for (const ox of [-5, 2]) { x.beginPath(); x.moveTo(ox, -8); x.quadraticCurveTo(ox + 4, -13, ox, -18); x.quadraticCurveTo(ox - 3, -22, ox + 1, -24); x.stroke(); }
        x.fillStyle = '#e8e2d0';
        x.beginPath(); x.moveTo(-13, -5); x.lineTo(11, -5); x.lineTo(8, 14); x.lineTo(-10, 14); x.closePath(); x.fill();
        x.strokeStyle = '#e8e2d0'; x.lineWidth = 3; x.beginPath(); x.arc(13, 3, 5, -1.3, 1.3); x.stroke();
        x.fillStyle = '#5f9a4a'; el(x, -1, -3, 10, 2); x.fill();
        break;
      }
      case 'brujula': x.save(); x.scale(2, 2); dibBrujula(x); x.restore(); break;
      case 'mecha': {
        brillo(x, 0, -4, 18, '255,180,60', 0.6);
        x.fillStyle = '#ff9a2e';
        x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(12, -4, 6, 6); x.quadraticCurveTo(0, 10, -6, 6); x.quadraticCurveTo(-12, -4, 0, -20); x.fill();
        x.fillStyle = '#ffe9a0';
        x.beginPath(); x.moveTo(0, -9); x.quadraticCurveTo(6, 0, 3, 5); x.quadraticCurveTo(0, 7, -3, 5); x.quadraticCurveTo(-6, 0, 0, -9); x.fill();
        x.fillStyle = '#e8e2d0'; x.fillRect(-7, 8, 14, 10);
        break;
      }
      case 'lente': {
        x.strokeStyle = '#c9a24a'; x.lineWidth = 4; ci(x, -3, -3, 12); x.stroke();
        x.fillStyle = 'rgba(170,220,255,.4)'; ci(x, -3, -3, 10); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2; x.beginPath(); x.arc(-3, -3, 7, Math.PI * 1.1, Math.PI * 1.5); x.stroke();
        x.strokeStyle = '#7a5532'; x.lineWidth = 5; li(x, 6, 6, 16, 16);
        break;
      }
      case 'engranaje': {
        x.fillStyle = '#9aa4b8';
        x.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = i * TAU / 16, r = i % 2 ? 13 : 18;
          x.lineTo(Math.cos(a - 0.15) * r, Math.sin(a - 0.15) * r); x.lineTo(Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r);
        }
        x.closePath(); x.fill();
        x.fillStyle = '#0a1028'; ci(x, 0, 0, 5); x.fill();
        x.fillStyle = 'rgba(40,40,30,.6)'; el(x, 8, 12, 3, 4); x.fill();
        break;
      }
      case 'caldo': {
        x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.8;
        x.beginPath(); x.moveTo(-3, -6); x.quadraticCurveTo(1, -12, -3, -18); x.stroke();
        x.fillStyle = '#c87a3a'; el(x, 0, -2, 17, 5); x.fill();
        x.fillStyle = '#e8e2d0'; x.beginPath(); x.moveTo(-18, -2); x.quadraticCurveTo(0, 26, 18, -2); x.closePath(); x.fill();
        x.fillStyle = '#e8a060'; el(x, 4, -3, 5, 2); x.fill();
        break;
      }
      case 'aceite': x.save(); x.scale(1.8, 1.8); dibAceite(x); x.restore(); break;
    }
  }

  // ---------- Preparación (se repite al cambiar el tamaño de la ventana) ----------
  function preparar(k) {
    K = k;
    S.cangrejo = [0, 1].map((f) => hornear(40, 36, 20, 19, (x) => dibCangrejo(x, f)));
    S.anguila = [0, 1].map((f) => hornear(46, 26, 22, 13, (x) => dibAnguila(x, f)));
    S.medusa = [0, 1].map((f) => hornear(38, 46, 19, 24, (x) => dibMedusa(x, f)));
    S.bruto = [0, 1].map((f) => hornear(72, 64, 34, 32, (x) => dibBruto(x, f)));
    S.jefe = [0, 1].map((f) => hornear(174, 156, 86, 84, (x) => dibJefe(x, f)));
    for (const t of ['cangrejo', 'anguila', 'medusa', 'bruto', 'jefe']) S[t + 'Blanco'] = blanco(S[t][0]);
    S.faro = hornear(100, 172, 50, 152, dibFaro);
    S.gaviota = [0, 1].map((f) => hornear(28, 20, 14, 8, (x) => dibGaviota(x, f)));
    S.destello = hornear(24, 24, 12, 12, dibDestello);
    S.tinta = hornear(26, 26, 13, 13, dibTinta);
    S.cristal = [0, 1, 2].map((n) => hornear(32, 32, 16, 16, (x) => dibCristal(x, n)));
    S.pescado = hornear(32, 32, 16, 16, dibPescado);
    S.aceite = hornear(32, 32, 16, 16, dibAceite);
    S.brujula = hornear(32, 32, 16, 16, dibBrujula);
    const r = azar(42);
    S.mata = [0, 1, 2].map(() => hornear(24, 16, 12, 13, (x) => dibMata(x, r)));
    S.flores = [0, 1, 2, 3].map(() => hornear(22, 16, 11, 9, (x) => dibFlores(x, r)));
    S.piedra = [0, 1].map(() => hornear(26, 18, 13, 9, (x) => dibPiedra(x, r)));
    S.rocaMarina = [0, 1, 2].map(() => hornear(64, 50, 32, 25, (x) => dibRocaMarina(x, r)));
    S.barca = hornear(60, 34, 30, 17, dibBarca);
    S.caseta = hornear(60, 54, 30, 44, dibCaseta);
    S.ola = [0, 1, 2].map(() => hornear(90, 64, 45, 32, (x) => dibOla(x, r)));
    S.mancha = [0, 1, 2, 3].map(() => hornear(64, 34, 32, 17, (x) => dibMancha(x, r)));
    S.concha = [0, 1, 2].map(() => hornear(26, 16, 13, 8, (x) => dibConcha(x, r)));
  }

  return { S, preparar, farera, icono, hornear, TAU };
})();
