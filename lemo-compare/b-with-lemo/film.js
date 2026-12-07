// Waiting Weather — a 15 s Watercolor Brush film (see TREATMENT.md).
// Stroke engine: engine.js (from the library's watercolor demo, MIT). Everything here is a pure function of t.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const DUR = 15, BEAT = .75;               // 80 bpm; cues land on beats (TREATMENT.md §6)
const RAIN = '#5f7486', SKY = '#9fb4c4', ACC = '#c8442a', WARM = '#e3a256', WOOD = '#7a573b', FUR = '#3b3a4a', FUR2 = '#5d5b6c';
const GX0 = 560, GX1 = 1360, GY0 = 150, GY1 = 780, MUL = 960;     // the glass
const CAT = { x: 1130, y: 792 };                                    // cat root on the sill (world)
const NOTE_X = 1478;

// ---------- timeline (beats) ----------
const B = n => n * BEAT;
const T = {
  frame: [B(0), B(1.2)], wall: [B(.4), B(1.6)], glass: [B(.8), B(2)], street: [B(1.6), B(2.8)], lamps: [B(2.2), B(3)],
  cat: [B(2.6), B(4)], note1: B(4), note2: B(7),
  hush: B(10), umbrella: B(11), crouch: B(12), rise: B(13), ears: B(14), breath: 10.8,
  latch: B(15), bloom: [B(15) + .15, B(17.4)], strike: 11.5, note3: 11.62, lift: B(19.4),
};

// ---------- camera (one world → screen function) ----------
const camZ = monotone([[0, 1], [3, 1], [7.5, 1.14], [8.7, 1.16], [9.4, 1.18], [11.25, 1.18], [13.4, 1.0], [15, 1.0]]);
const camX = monotone([[0, 960], [3, 960], [7.5, 1060], [8.7, 935], [9.4, 1030], [11.25, 1030], [13.4, 1000], [15, 1000]]);
const camY = monotone([[0, 540], [3, 540], [7.5, 545], [8.7, 525], [9.4, 560], [11.25, 560], [13.4, 520], [15, 520]]);
const cam = t => ({ z: camZ(t), x: camX(t), y: camY(t) });
const toScreen = (c, x, y) => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];
function applyCam(c) { ctx.setTransform(c.z, 0, 0, c.z, W / 2 - c.x * c.z, H / 2 - c.y * c.z); }

// ---------- helpers ----------
function layerCanvas(draw) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); draw(g); return c; }
function washPoly(c, pts, fill, a, passes = 3, jit = 6) {
  for (let p = 0; p < passes; p++) {
    c.beginPath(); pts.forEach(([x, y], i) => { const xx = x + rnd(-jit, jit), yy = y + rnd(-jit, jit); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); });
    c.closePath(); c.globalAlpha = a / passes * 1.6; c.fillStyle = fill; c.fill();
  }
  c.globalAlpha = 1;
}
// a ragged rectangle, so washes end in a soft painted edge, not a ruled one
function ragged(x0, y0, x1, y1, step = 26, amp = 14) {
  const P = [];
  for (let x = x0; x < x1; x += step) P.push([x, y0 + rnd(-amp, amp)]);
  for (let y = y0; y < y1; y += step) P.push([x1 + rnd(-amp, amp), y]);
  for (let x = x1; x > x0; x -= step) P.push([x, y1 + rnd(-amp, amp)]);
  for (let y = y1; y > y0; y -= step) P.push([x0 + rnd(-amp, amp), y]);
  return P;
}
// brush-edge wipe: a wavy edge sweeping across [x0,x1] (dir 1 = left→right, -1 = right→left)
function wipeClip(c, p, x0, x1, dir = 1, seed = 1, amp = 40) {
  const e = lerp(x0 - amp * 2, x1 + amp * 2, p);
  c.beginPath();
  if (dir > 0) { c.moveTo(-4000, -4000); for (let y = -200; y <= H + 200; y += 30) c.lineTo(e + amp * (fbm(seed + y * .006) * 2 - 1), y); c.lineTo(-4000, 4000); }
  else { const e2 = x1 + x0 - e; c.moveTo(6000, -4000); for (let y = -200; y <= H + 200; y += 30) c.lineTo(e2 + amp * (fbm(seed + y * .006) * 2 - 1), y); c.lineTo(6000, 4000); }
  c.closePath(); c.clip();
}

// ---------- assets built once ----------
let PAPER_IMG, WALL, GLASS, STREET, WARMC, FRAME = [], LAMPS = [], CATB = [], CATH = [], EARL = [], EARR = [], UMB = [], SPR = {};

function build() {
  WALL = layerCanvas(g => withSeed(11, () => {
    washPoly(g, ragged(330, 70, 1440, 930, 30, 18), '#d8c6a6', .5, 4, 8);
    washPoly(g, ragged(380, 520, 1420, 920, 30, 14), '#c9b08c', .35, 3, 8);   // lower wall, a second pass
  }));
  GLASS = layerCanvas(g => withSeed(12, () => {
    g.save(); g.beginPath(); g.rect(GX0, GY0, GX1 - GX0, GY1 - GY0); g.clip();
    washPoly(g, ragged(GX0 - 20, GY0 - 20, GX1 + 20, 560, 34, 12), SKY, .75, 4, 10);
    washPoly(g, ragged(GX0 - 20, 380, GX1 + 20, GY1 + 20, 34, 12), '#7d93a6', .55, 3, 10);
    g.restore();
  }));
  STREET = layerCanvas(g => withSeed(13, () => {
    g.save(); g.beginPath(); g.rect(GX0, GY0, GX1 - GX0, GY1 - GY0); g.clip();
    // far row, lighter; near row, darker (depth by layers)
    for (let i = 0; i < 7; i++) { const x = GX0 + 10 + i * 118 + rnd(-10, 10), h = rnd(150, 230); washPoly(g, ragged(x, 470 - h, x + rnd(80, 110), 540, 20, 6), '#7189a0', .55, 3, 4); }
    for (let i = 0; i < 5; i++) { const x = GX0 - 30 + i * 180 + rnd(-14, 14), h = rnd(190, 290); washPoly(g, ragged(x, 560 - h, x + rnd(120, 160), 600, 22, 7), RAIN, .7, 3, 5); }
    washPoly(g, ragged(GX0 - 20, 590, GX1 + 20, GY1 + 20, 30, 8), '#4f6375', .7, 3, 6);    // wet street
    // reflections: vertical drags under the near buildings
    for (let i = 0; i < 14; i++) { const x = GX0 + 30 + i * 56; g.globalAlpha = .18; g.fillStyle = '#3e5062'; g.fillRect(x, 605, rnd(8, 18), rnd(40, 120)); }
    g.restore(); g.globalAlpha = 1;
  }));
  WARMC = layerCanvas(g => withSeed(14, () => {
    washPoly(g, ragged(330, 70, 1440, 930, 30, 18), WARM, .55, 4, 8);
    washPoly(g, ragged(1160, 90, 1440, 920, 30, 16), '#e7b46c', .45, 3, 8);   // the door side, brightest
  }));
  withSeed(21, () => {
    const fr = (x0, y0, x1, y1, w) => FRAME.push(mk(qcurve(x0, y0, x1, y1, rnd(-3, 3), 18), w, WOOD, { prof: 'even', nb: 6, a: .9 }));
    fr(GX0 - 14, GY0 - 6, GX0 - 14, GY1 + 8, 30); fr(GX0 - 30, GY0 - 14, GX1 + 30, GY0 - 14, 30);
    fr(GX1 + 14, GY0 - 6, GX1 + 14, GY1 + 8, 30); fr(MUL, GY0, MUL, GY1, 18);
    fr(GX0 - 80, GY1 + 26, GX1 + 80, GY1 + 26, 46);                                   // sill
    FRAME.push(edgeOf(FRAME[4], 1, 4, INK2, .7));
    for (let i = 0; i < 4; i++) FRAME.push(edgeOf(FRAME[i], i % 2 ? 1 : -1, 2.5, INK2, .55));
  });
  withSeed(22, () => { for (let i = 0; i < 9; i++) { const x = GX0 + 60 + i * 86 + rnd(-12, 12), y = rnd(380, 500); LAMPS.push(mk(qcurve(x, y, x + rnd(-2, 2), y + rnd(8, 14), 2, 5), rnd(9, 13), '#e9b55c', { prof: 'leaf', nb: 0, a: .9 })); } });
  // the cat, from behind, local coordinates: root on the sill at (0,0), y up = negative
  withSeed(31, () => {
    for (let i = 0; i < 9; i++) {
      const s = i / 8 - .5, x0 = s * 150, x1 = s * 70;
      CATB.push(mk(qctrl(x0, -6, x0 * 1.35, -110, x1, -200, 14), 62 - Math.abs(s) * 40, i % 3 ? FUR : FUR2, { prof: 'leaf', nb: 6, a: .82, rough: .3 }));
    }
    CATB.push(mk(qcurve(-78, -4, 82, -4, 6, 12), 26, FUR, { prof: 'even', nb: 4, a: .85 }));      // haunches on the sill
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i / 6 - .5) * 2.6;
      CATH.push(mk(qcurve(Math.cos(a) * 8, -8 + Math.sin(a) * 8, Math.cos(a) * 54, -8 + Math.sin(a) * 50, 4, 8), 34, i % 2 ? FUR : FUR2, { prof: 'leaf', nb: 4, a: .85 }));
    }
    CATH.push(mk(qcurve(-46, -4, 46, -4, -18, 12), 40, FUR, { prof: 'even', nb: 5, a: .8 }));     // the head's lower mass
    EARL.push(mk(qcurve(0, 0, -8, -56, -6, 8), 34, FUR, { prof: 'tip', nb: 4, a: .9 }));
    EARR.push(mk(qcurve(0, 0, 8, -56, 6, 8), 34, FUR, { prof: 'tip', nb: 4, a: .9 }));
    EARL.push(mk(qcurve(-2, -6, -6, -40, -4, 6), 10, '#8a6d70', { prof: 'tip', nb: 0, a: .6 }));
    EARR.push(mk(qcurve(2, -6, 6, -40, 4, 6), 10, '#8a6d70', { prof: 'tip', nb: 0, a: .6 }));
  });
  withSeed(41, () => {                                                         // umbrella + figure, local, root at feet
    for (let i = 0; i < 4; i++) UMB.push(mk(qcurve(-44 + i * 2, -66 + i * 4, 44 - i * 2, -66 + i * 4, -30 + i * 6, 14), 16 - i * 2, ACC, { prof: 'even', nb: 4, a: .9 }));
    UMB.push(mk(qcurve(0, -70, 0, -40, 0, 6), 3, INK, { prof: 'even', nb: 0, a: .8 }));
    UMB.push(mk(qcurve(-10, -40, -12, 0, 2, 6), 9, '#2f3440', { prof: 'even', nb: 0, a: .8 }));
    UMB.push(mk(qcurve(10, -40, 14, 0, -2, 6), 9, '#2f3440', { prof: 'even', nb: 0, a: .8 }));
  });
  SPR.frame = sprite(FRAME); SPR.body = sprite(CATB); SPR.head = sprite(CATH); SPR.earL = sprite(EARL); SPR.earR = sprite(EARR); SPR.umb = sprite(UMB);
}

// ---------- the cat rig ----------
// crouch → rise (overshoot) → settle; ears perk; tail lifts; head turns toward the door (right)
function catPose(t) {
  const crouch = ss(seg(t, T.crouch, T.crouch + .4)) * (1 - ss(seg(t, T.rise - .1, T.rise + .2)));
  const rise = spr(seg(t, T.rise - .1, T.rise + .9));
  const ears = spr(seg(t, T.ears - .2, T.ears + .5));
  const turn = ss(seg(t, T.ears, T.ears + .9));
  const breathe = Math.sin(t * 2.4) * .012 * (1 - rise);
  return { sy: 1 - .07 * crouch + .07 * rise + breathe, sx: 1 + .05 * crouch - .03 * rise, ears, turn, tail: ss(seg(t, T.rise, T.rise + 1)) };
}
function spr(u) { if (u <= 0) return 0; if (u >= 1) return 1; return 1 - Math.exp(-6 * u) * Math.cos(9 * u); }   // overshoot and settle

function drawCat(t, p) {
  ctx.save(); ctx.translate(CAT.x, CAT.y);
  if (p < 1) {
    const all = CATB.concat(CATH.map(s => shift(s, 0, -238)), EARL.map(s => shift(s, -34, -276)), EARR.map(s => shift(s, 34, -276)));
    drawList(ctx, all, p); ctx.restore(); return;
  }
  const q = catPose(t);
  drawTail(t, q.tail);
  ctx.save(); ctx.scale(q.sx, q.sy); ctx.drawImage(SPR.body.cv, SPR.body.x0, SPR.body.y0); ctx.restore();
  // head rides the top of the body
  ctx.translate(q.turn * 14, -238 * q.sy - q.ears * 6); ctx.rotate(q.turn * .1);
  for (const [s, ex, dir] of [[SPR.earL, -34, -1], [SPR.earR, 34, 1]]) {
    ctx.save(); ctx.translate(ex, -38); ctx.rotate(dir * (.32 - .32 * q.ears)); ctx.drawImage(s.cv, s.x0, s.y0); ctx.restore();
  }
  ctx.drawImage(SPR.head.cv, SPR.head.x0, SPR.head.y0);
  ctx.restore();
}
function shift(s, dx, dy) { return { ...s, pts: s.pts.map(([x, y]) => [x + dx, y + dy]) }; }
function drawTail(t, u) {
  const sway = Math.sin(t * 1.6) * 6 * (1 - u) + Math.sin(t * 3) * 8 * u;
  const tail = withSeed(55, () => mk(qctrl(70, -10, 170 + sway, lerp(10, -60, u), lerp(200, 150, u), lerp(-4, -170, u) + sway, 14), 26, FUR, { prof: 'tip', nb: 5, a: .88 }));
  drawS(ctx, tail);
}

// ---------- rain on the glass ----------
function drawRain(t, k) {
  ctx.save(); ctx.beginPath(); ctx.rect(GX0, GY0, GX1 - GX0, GY1 - GY0); ctx.clip();
  const n = Math.round(56 * k);
  for (let i = 0; i < n; i++) {
    const x = GX0 + hash(i + .1) * (GX1 - GX0), v = 40 + hash(i + .2) * 110, len = 20 + hash(i + .3) * 46;
    const y = GY0 - 60 + ((hash(i + .4) * 700 + t * v) % 720);
    const s = withSeed(1000 + i, () => mk(qcurve(x, y - len, x + (hash(i + .5) - .5) * 6, y, 2, 6), 3.2 + hash(i + .6) * 2.5, '#4a5f74', { prof: 'tip', nb: 0, a: .5, rough: .35 }));
    s.pts.reverse(); s.ws.reverse(); s.nx = s.nx.map(v => -v).reverse(); s.ny = s.ny.map(v => -v).reverse();   // bead at the bottom
    drawS(ctx, s);
  }
  // still drops: little beads that sit on the glass
  for (let i = 0; i < 40 * k; i++) { const x = GX0 + hash(i + 9.1) * (GX1 - GX0), y = GY0 + hash(i + 9.2) * (GY1 - GY0); ctx.fillStyle = rgba('#4a5f74', .35); ctx.beginPath(); ctx.arc(x, y, 2 + hash(i + 9.3) * 2.5, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---------- hand-written notes ----------
const NOTES = [
  { id: 'n1', time: '6:40', word: 'waiting', y: 430, t0: T.note1 },
  { id: 'n2', time: '6:47', word: 'still', y: 505, t0: T.note2 },
  { id: 'n3', time: '6:52', word: 'home.', y: 600, t0: T.note3 },
];
function noteWidth(n) { ctx.save(); ctx.font = '400 22px "IBM Plex Mono"'; const a = ctx.measureText(n.time + '  ').width; ctx.font = '600 46px Caveat'; const b = ctx.measureText('— ' + n.word).width; ctx.restore(); return [a, b]; }
function drawNote(n, t) {
  const p = seg(t, n.t0 + .25, n.t0 + 1.05); if (t < n.t0) return;
  const [a, b] = noteWidth(n), x = NOTE_X, y = n.y;
  // pen leader to the cat's head (grows first)
  const head = [CAT.x + 46, CAT.y - 250];
  if (n.id !== 'n2') {
    const L = qcurve(x - 10, y + 2, head[0] + 8, head[1] + (n.id === 'n3' ? 30 : 0), n.id === 'n3' ? -30 : 24, 16), m = Math.round(16 * seg(t, n.t0, n.t0 + .5));
    if (m > 0) { ctx.beginPath(); for (let i = 0; i <= m; i++) i ? ctx.lineTo(L[i][0], L[i][1]) : ctx.moveTo(L[i][0], L[i][1]); ctx.strokeStyle = rgba(INK, .7); ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke(); }
  }
  if (p <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(x - 6, y - 40, (a + b + 16) * eo(p), 80); ctx.clip();
  ctx.shadowColor = rgba(PAPER, .95); ctx.shadowBlur = 12; ctx.textBaseline = 'middle';
  ctx.font = '400 22px "IBM Plex Mono"'; ctx.fillStyle = rgba(INK2, .75); ctx.fillText(n.time, x, y + 3);
  ctx.font = '600 46px Caveat'; ctx.fillStyle = rgba(INK, .9); ctx.fillText('— ' + n.word, x + a, y); ctx.fillText('— ' + n.word, x + a, y);
  ctx.restore();
  if (n.id === 'n1') {                                                       // the strike-through: a pen line across "waiting"
    const sp = seg(t, T.strike, T.strike + .45); if (sp <= 0) return;
    ctx.save(); ctx.font = '600 46px Caveat'; const wx = x + a + ctx.measureText('— ').width, ww = ctx.measureText('waiting').width; ctx.restore();
    const s = withSeed(77, () => mk(qcurve(wx - 6, y + 2, wx + ww + 8, y - 4, 3, 10), 4.5, INK, { prof: 'even', nb: 0, a: .85, rough: .3 }));
    drawS(ctx, s, eo(sp));
  }
}
window.TEXTS = t => {
  const c = cam(t), out = [];
  for (const n of NOTES) {
    if (t < n.t0 + 1.05) continue;
    const [a, b] = noteWidth(n), [x0, y0] = toScreen(c, NOTE_X - 6, n.y - 30), [x1, y1] = toScreen(c, NOTE_X + a + b + 10, n.y + 30);
    out.push({ id: n.id, text: n.time + ' — ' + n.word, x0, y0, x1, y1 });
  }
  return out;
};

// ---------- sound and cue events (for mix.py) ----------
window.EV = [
  { t: T.frame[0], type: 'brush', d: 1.0, pan: -.3 }, { t: T.wall[0], type: 'brush', d: 1.0, pan: -.5 }, { t: T.glass[0], type: 'brush', d: .9, pan: 0 },
  { t: T.street[0], type: 'brush', d: .9, pan: -.2 }, { t: T.lamps[0], type: 'dab', n: 9 }, { t: T.cat[0], type: 'brush', d: 1.0, pan: .2 },
  { t: T.note1, type: 'pencil', d: 1.0 }, { t: T.note2, type: 'pencil', d: .9 },
  { t: T.umbrella, type: 'brush', d: .6, pan: -.4 },
  { t: T.crouch, type: 'cloth' }, { t: T.rise + .1, type: 'paw' },
  { t: T.latch, type: 'latch' }, { t: T.latch + .35, type: 'keys' },
  { t: T.strike, type: 'strike' }, { t: T.note3, type: 'pencil', d: .9 },
  { t: T.hush, type: 'music_out' }, { t: T.breath, type: 'breath' }, { t: T.lift, type: 'lift' },
];

// ---------- the frame ----------
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(PAPER_IMG, 0, 0);
  const c = cam(t); applyCam(c);
  const P = k => seg(t, T[k][0], T[k][1]);

  // wall, glass and street each arrive by a brush-edge wipe
  for (const [img, p, dir, seed] of [[WALL, P('wall'), 1, 3], [GLASS, P('glass'), 1, 5], [STREET, P('street'), -1, 7]]) {
    if (p <= 0) continue; ctx.save(); if (p < 1) wipeClip(ctx, eio(p), 300, 1460, dir, seed); ctx.drawImage(img, 0, 0); ctx.restore();
  }
  drawList(ctx, LAMPS, P('lamps'));

  // native move: a warm wash floods in from the door side, right to left, under the frame and the cat
  const bp = seg(t, T.bloom[0], T.bloom[1]);
  if (bp > 0) {
    ctx.save(); wipeClip(ctx, eio(bp), 330, 1440, -1, 11, 70);
    ctx.globalAlpha = .62; ctx.drawImage(WARMC, 0, 0);                    // the room
    ctx.beginPath(); ctx.rect(GX0, GY0, GX1 - GX0, GY1 - GY0); ctx.clip();
    ctx.globalAlpha = .75; ctx.drawImage(GLASS, 0, 0); ctx.drawImage(STREET, 0, 0);   // glass keeps its blue under a thin glaze
    ctx.globalAlpha = .22; ctx.fillStyle = WARM; ctx.fillRect(GX0, GY0, GX1 - GX0, GY1 - GY0);
    ctx.restore();
  }

  // the red umbrella, far down the street, walking closer
  if (t >= T.umbrella) {
    ctx.save(); ctx.beginPath(); ctx.rect(GX0, GY0, GX1 - GX0, GY1 - GY0); ctx.clip();
    const w = seg(t, T.umbrella, DUR), sc = lerp(.55, 1.05, ss(w)), bob = Math.abs(Math.sin(t * 5.5)) * 3;
    ctx.translate(lerp(660, 840, w), lerp(615, 660, ss(w)) - bob); ctx.scale(sc, sc);
    const up = seg(t, T.umbrella, T.umbrella + .6);
    if (up < 1) drawList(ctx, UMB, up); else ctx.drawImage(SPR.umb.cv, SPR.umb.x0, SPR.umb.y0);
    ctx.restore();
  }
  const rk = 1 - .65 * ss(seg(t, T.latch, T.bloom[1]));
  if (t > T.glass[0] + .4) drawRain(t, rk * ss(seg(t, T.glass[0] + .4, T.glass[1] + .6)));

  // frame and sill paint in first (the hook), then hold as a sprite
  const fp = P('frame'); if (fp < 1) drawList(ctx, FRAME, fp); else ctx.drawImage(SPR.frame.cv, SPR.frame.x0, SPR.frame.y0);
  const cp = P('cat'); if (cp > 0) drawCat(t, cp);

  for (const n of NOTES) drawNote(n, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
window.DUR = DUR; window.render = render;
(async () => {
  PAPER_IMG = new Image(); PAPER_IMG.src = 'paper.jpg'; await PAPER_IMG.decode();
  await Promise.all(['400 22px "IBM Plex Mono"', '600 46px Caveat'].map(f => document.fonts.load(f, '0123456789:—waitingstillhome.')));
  build();
  window.READY = true;
})();
