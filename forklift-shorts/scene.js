// 호이지게차 STAGE 01 — 경사로 하역 (motion graphic draft)
// render(t) is deterministic: same t -> same frame.
const W = 1080, H = 1920, DUR = 33;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const TEXTS = new Set();
const EVENTS = []; // sound cue events emitted by physics (real time)

const C = {
  bg: '#141722', bg2: '#0c0e15', yellow: '#FFC21A', yellowD: '#D99A00', red: '#FF3B4A',
  green: '#22E39A', white: '#FFFFFF', ink: '#10121a', panel: '#1e2333', line: '#3a4158',
  grey: '#8a90a3', orange: '#FF7A1A', skin: '#FFD7B0', box: '#D9A066', boxD: '#8a5a2b',
};

// ---------- math ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const p = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const eOut = k => 1 - Math.pow(1 - k, 3);
const eIn = k => k * k * k;
const eIO = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const eBack = k => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// in/out window: fade in over [a,a+fi], out over [b-fo,b]
const win = (t, a, b, fi = .25, fo = .25) => Math.min(p(t, a, a + fi), 1 - p(t, b - fo, b));

// ---------- timeline ----------
const T = {
  hook: [0, 2.8], intro: [2.8, 4.3], q: [4.3, 9.3], cd: [9.3, 12.6],
  wrong: [12.6, 19.5], exp: [19.5, 27], clear: [27, 33],
};
const DRIVE0 = 13.4, SLOW0 = 15.0, SLOW1 = 17.2, SLOWR = 0.33, GAMEOVER = 17.7;

// ---------- drawing primitives ----------
function font(f, size, weight = 900) { return f === 'BHS' ? `${size}px "Black Han Sans"` : `${weight} ${size}px "Noto Sans KR"`; }
function text(str, x, y, o = {}) {
  const { size = 60, f = 'BHS', color = C.white, stroke = null, sw = 0, align = 'center', base = 'middle', alpha = 1, weight = 900, shadow = 0 } = o;
  TEXTS.add(str);
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.font = font(f, size, weight); ctx.textAlign = align; ctx.textBaseline = base; ctx.lineJoin = 'round';
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.45)'; if (stroke) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = sw; ctx.strokeText(str, x, y + shadow); } ctx.fillText(str, x, y + shadow); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
  ctx.restore();
}
// segs: [[str,color],...] centered at x
function rich(segs, x, y, o = {}) {
  const { size = 60, f = 'BHS', weight = 900, align = 'center' } = o;
  ctx.save(); ctx.font = font(f, size, weight);
  const ws = segs.map(s => ctx.measureText(s[0]).width); const tot = ws.reduce((a, b) => a + b, 0);
  ctx.restore();
  let cx = align === 'center' ? x - tot / 2 : x;
  segs.forEach((s, i) => { text(s[0], cx, y, { ...o, align: 'left', color: s[1] }); cx += ws[i]; });
  return tot;
}
function rr(x, y, w, h, r, fill, stroke, sw) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke(); }
}
function circle(x, y, r, fill, stroke, sw) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke(); }
}
function line(x1, y1, x2, y2, color, w, cap = 'round') {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = cap; ctx.stroke();
}
function hazard(x, y, w, h, off = 0, a = C.yellow, b = C.ink, sz = 40) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = b; ctx.fillRect(x, y, w, h); ctx.fillStyle = a;
  for (let i = -h - sz * 2 + (off % (sz * 2)); i < w + h; i += sz * 2) {
    ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + sz, y + h); ctx.lineTo(x + i + sz + h, y); ctx.lineTo(x + i + h, y); ctx.fill();
  }
  ctx.restore();
}
function heart(x, y, s, fill, stroke) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100);
  ctx.beginPath(); ctx.moveTo(0, 35);
  ctx.bezierCurveTo(-60, -5, -45, -55, 0, -25);
  ctx.bezierCurveTo(45, -55, 60, -5, 0, 35); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 8; ctx.stroke(); }
  ctx.restore();
}
function star(x, y, r, fill, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rad = i % 2 ? r * .45 : r; const a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
}
function arrow(x1, y1, x2, y2, color, w = 16, head = 34) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  line(x1, y1, x2 - Math.cos(a) * head * .6, y2 - Math.sin(a) * head * .6, color, w, 'butt');
  ctx.save(); ctx.translate(x2, y2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-head, -head * .6); ctx.lineTo(-head, head * .6); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

// ---------- world geometry ----------
const TOPY = 1000, BOTY = 1260, EDGE0 = 430, EDGE1 = 980;
const SLOPE = Math.atan2(BOTY - TOPY, EDGE1 - EDGE0);
function g(x) { return x <= EDGE0 ? TOPY : x >= EDGE1 ? BOTY : TOPY + (x - EDGE0) / (EDGE1 - EDGE0) * (BOTY - TOPY); }
function gs(x) { let s = 0; for (let i = -6; i <= 6; i++) s += g(x + i * 12); return s / 13; }
function pose(x) { const y = gs(x); const ang = Math.atan2(gs(x + 2) - gs(x - 2), 4); return { x, y, ang }; }

// ---------- characters ----------
function drawHoi(x, y, sc, mood = 'normal', t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  circle(0, 0, 50, C.skin, C.ink, 6);
  ctx.fillStyle = 'rgba(255,110,110,.45)';
  ctx.beginPath(); ctx.ellipse(-30, 18, 9, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(30, 18, 9, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineCap = 'round'; ctx.lineWidth = 6;
  if (mood === 'happy') {
    for (const ex of [-18, 18]) { ctx.beginPath(); ctx.arc(ex, 6, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-15, 18); ctx.arc(0, 18, 15, 0, Math.PI); ctx.closePath(); ctx.fillStyle = '#7a2230'; ctx.fill(); ctx.stroke();
  } else if (mood === 'shock') {
    for (const ex of [-18, 18]) { circle(ex, 0, 14, '#fff', C.ink, 4); circle(ex, 1, 4.5, C.ink); }
    ctx.beginPath(); ctx.ellipse(0, 28, 9, 12, 0, 0, 7); ctx.fillStyle = '#5a1f1f'; ctx.fill();
  } else if (mood === 'dizzy') {
    for (const ex of [-18, 18]) {
      ctx.save(); ctx.translate(ex, 2); ctx.rotate(t * 8 * (ex > 0 ? 1 : -1)); ctx.beginPath();
      for (let a = 0; a < Math.PI * 4; a += .2) ctx.lineTo(Math.cos(a) * a * 1.1, Math.sin(a) * a * 1.1);
      ctx.lineWidth = 3.5; ctx.stroke(); ctx.restore();
    }
    ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(-15 + i * 5, 26 + (i % 2 ? -4 : 4)); ctx.lineWidth = 4; ctx.stroke();
  } else if (mood === 'smug') {
    for (const ex of [-18, 18]) { ctx.beginPath(); ctx.ellipse(ex, 2, 7, 9, 0, 0, 7); ctx.fill(); circle(ex + 2, -2, 2.5, '#fff'); line(ex - 10, -12, ex + 10, -10, C.ink, 5); }
    ctx.beginPath(); ctx.arc(4, 18, 13, 0.1 * Math.PI, 0.8 * Math.PI); ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke();
  } else {
    for (const ex of [-18, 18]) { ctx.beginPath(); ctx.ellipse(ex, 2, 7, 9.5, 0, 0, 7); ctx.fill(); circle(ex + 2, -2, 2.5, '#fff'); }
    ctx.beginPath(); ctx.arc(0, 18, 12, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 5; ctx.stroke();
  }
  // helmet
  ctx.beginPath(); ctx.arc(0, -12, 55, Math.PI, 0); ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = C.yellowD; ctx.fillRect(-7, -64, 14, 50);
  rr(-66, -18, 132, 15, 7, C.yellow, C.ink, 6);
  ctx.restore();
}
function drawHoiBust(x, y, sc, mood, t) { // standalone bust with vest
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  rr(-70, 48, 140, 120, 40, '#2a3350', C.ink, 6);
  rr(-70, 48, 140, 120, 40, null, null);
  ctx.save(); ctx.beginPath(); ctx.roundRect(-70, 48, 140, 120, 40); ctx.clip();
  ctx.fillStyle = C.orange; ctx.fillRect(-70, 48, 50, 130); ctx.fillRect(20, 48, 50, 130);
  ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-70, 105, 50, 14); ctx.fillRect(20, 105, 50, 14);
  ctx.restore();
  rr(-70, 48, 140, 120, 40, null, C.ink, 6);
  ctx.restore();
  drawHoi(x, y, sc, mood, t);
}
function drawBanjang(x, y, sc, talk = 0, t = 0, point = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  // body
  ctx.save(); ctx.beginPath(); ctx.roundRect(-100, 50, 200, 190, 50); ctx.clip();
  ctx.fillStyle = '#2a3350'; ctx.fillRect(-100, 50, 200, 190);
  ctx.fillStyle = C.orange; ctx.fillRect(-100, 50, 72, 200); ctx.fillRect(28, 50, 72, 200);
  ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-100, 130, 72, 16); ctx.fillRect(28, 130, 72, 16); ctx.fillRect(-100, 175, 72, 16); ctx.fillRect(28, 175, 72, 16);
  ctx.restore();
  rr(-100, 50, 200, 190, 50, null, C.ink, 6);
  if (point > 0) {
    ctx.save(); ctx.translate(78, 92); ctx.rotate(lerp(2.6, 0.55, eBack(point)));
    rr(-18, -120, 36, 130, 18, '#2a3350', C.ink, 6);
    circle(0, -128, 24, '#F2C28E', C.ink, 6);
    rr(-7, -175, 14, 45, 7, '#F2C28E', C.ink, 5);
    ctx.restore();
  }
  // head
  circle(0, 0, 54, '#F2C28E', C.ink, 6);
  ctx.strokeStyle = C.ink; ctx.lineCap = 'round';
  line(-36, -12, -9, -5, C.ink, 10); line(9, -5, 36, -12, C.ink, 10);
  circle(-20, 6, 5.5, C.ink); circle(20, 6, 5.5, C.ink);
  const mo = clamp(talk);
  ctx.beginPath(); ctx.ellipse(0, 40, 13, 3 + 9 * mo, 0, 0, 7); ctx.fillStyle = '#5a1f1f'; ctx.fill();
  ctx.fillStyle = '#3a2a20'; ctx.beginPath();
  ctx.moveTo(0, 22); ctx.bezierCurveTo(-20, 14, -42, 24, -38, 38); ctx.bezierCurveTo(-24, 30, -10, 34, 0, 30);
  ctx.bezierCurveTo(10, 34, 24, 30, 38, 38); ctx.bezierCurveTo(42, 24, 20, 14, 0, 22); ctx.fill();
  // white helmet
  ctx.beginPath(); ctx.arc(0, -14, 58, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#F4F5F7'; ctx.fill(); ctx.lineWidth = 6; ctx.stroke();
  rr(-70, -20, 140, 15, 7, '#F4F5F7', C.ink, 6);
  rr(-26, -56, 52, 30, 8, C.red);
  ctx.restore();
  text('반장', x, y - 41 * sc, { size: 21 * sc, f: 'N', color: '#fff' });
}
function bubble(x, y, w, h, tx, ty, lines, o = {}) {
  const { size = 46, k = 1, fill = '#fff', color = C.ink, hl = null } = o;
  if (k <= 0) return;
  ctx.save();
  const s = eBack(clamp(k)); ctx.translate(tx, ty); ctx.scale(s, s); ctx.translate(-tx, -ty);
  ctx.globalAlpha *= clamp(k * 3);
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 34);
  const bx = clamp(tx, x + 50, x + w - 50), by = ty < y ? y : y + h;
  ctx.moveTo(bx - 26, by); ctx.lineTo(tx, ty); ctx.lineTo(bx + 26, by);
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 30); ctx.fillStyle = fill; ctx.fill();
  const lh = size * 1.3, y0 = y + h / 2 - (lines.length - 1) * lh / 2;
  lines.forEach((ln, i) => {
    if (Array.isArray(ln)) rich(ln, x + w / 2, y0 + i * lh + 2, { size, f: 'N' });
    else text(ln, x + w / 2, y0 + i * lh + 2, { size, f: 'N', color });
  });
  ctx.restore();
}

// ---------- props ----------
function drawBox(cx, cy, w, h, ang = 0) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  rr(-w / 2, -h / 2, w, h, 6, C.box, '#6e4520', 5);
  ctx.fillStyle = '#c98d52'; ctx.fillRect(-w * .1, -h / 2 + 3, w * .2, h - 6);
  ctx.fillStyle = '#fff'; ctx.fillRect(w * .16, h * .05, w * .24, h * .22);
  ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w * .22, h * .22); ctx.lineTo(w * .28, h * .1); ctx.lineTo(w * .34, h * .22); ctx.stroke();
  ctx.restore();
}
const BOXES = [{ x: 162, y: -94 }, { x: 243, y: -94 }, { x: 162, y: -164 }, { x: 243, y: -164 }];
function wheel(x, y, r, rot) {
  circle(x, y, r, '#1d2029', C.ink, 5); circle(x, y, r * .55, '#9aa0b3', C.ink, 4);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); line(0, 0, r * .5, 0, '#5d6377', 5); }
  ctx.restore(); circle(x, y, r * .16, C.ink);
}
// forklift facing right (dir=1) with forks on the right. Origin = ground point between wheels.
function drawForklift(o) {
  const s = o.s ?? .85, dir = o.dir ?? 1, fh = o.forkH ?? 22, x = o.x, y = o.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.ang || 0); ctx.scale(s * dir, s);
  if (o.pitch) { ctx.translate(75, 0); ctx.rotate(o.pitch); ctx.translate(-75, 0); }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(40, 4, 230, 14, 0, 0, 7); ctx.fill();
  const steel = '#2b2f3c';
  line(-118, -160, -108, -338, steel, 15);
  // body
  ctx.beginPath(); ctx.moveTo(-190, -55); ctx.lineTo(-190, -128); ctx.quadraticCurveTo(-190, -172, -146, -172);
  ctx.lineTo(-70, -172); ctx.lineTo(-58, -152); ctx.lineTo(72, -152); ctx.lineTo(84, -132); ctx.lineTo(84, -55); ctx.closePath();
  ctx.fillStyle = C.yellow; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke();
  rr(-190, -132, 44, 72, 10, C.yellowD);
  ctx.fillStyle = steel; ctx.fillRect(-190, -78, 274, 30);
  circle(-105, -40, 54, '#151821'); circle(75, -44, 58, '#151821');
  // logo on body
  text('HOI', -10 * dir, -110, { size: 34, color: C.ink, alpha: dir > 0 ? 1 : 0 });
  // seat + driver
  rr(-100, -215, 42, 66, 12, '#333a4c', C.ink, 4);
  if (o.driver !== false) {
    rr(-78, -215, 64, 64, 22, C.orange, C.ink, 5);
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-76, -190, 60, 9);
    drawHoi(-44, -250, .62, o.mood || 'normal', o.t || 0);
  }
  line(30, -152, 4, -206, steel, 11); line(-14, -212, 22, -198, steel, 11);
  line(46, -152, 62, -338, steel, 15);
  line(-130, -338, 74, -338, steel, 17);
  for (let i = 0; i < 5; i++) line(-110 + i * 40, -338, -100 + i * 40, -330, '#4a5064', 4);
  // mast
  rr(88, -372, 26, 345, 4, '#3c4254', C.ink, 4);
  line(101, -360, 101, -40, '#5b6278', 4);
  rr(72, -300, 12, 240, 4, '#9aa0b3', C.ink, 3);
  // carriage / backrest
  const fy = -fh;
  rr(112, fy - 205, 16, 205, 3, '#2f3442', C.ink, 4);
  for (let i = 0; i < 3; i++) line(120, fy - 200 + i * 60, 120, fy - 160 + i * 60, '#555b6e', 3);
  // forks
  ctx.beginPath(); ctx.moveTo(116, fy - 13); ctx.lineTo(292, fy - 7); ctx.lineTo(296, fy); ctx.lineTo(116, fy); ctx.closePath();
  ctx.fillStyle = '#4a5064'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.stroke();
  rr(114, fy - 75, 12, 75, 2, '#4a5064', C.ink, 3);
  // load
  if (o.load) {
    rr(122, fy - 37, 168, 24, 3, '#9b6a3a', '#5a3a1a', 4);
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(140, fy - 29, 28, 10); ctx.fillRect(244, fy - 29, 28, 10);
    BOXES.forEach((b, i) => { if (!o.detached || !o.detached[i]) drawBox(b.x, fy + b.y + 22, 78, 70); });
  }
  if (o.extra) o.extra();
  const rot = o.wheelRot || 0;
  wheel(-105, -40, 40, rot); wheel(75, -44, 44, rot * 40 / 44);
  ctx.restore();
}
// local -> world for forklift transform
function f2w(o, lx, ly) {
  const s = o.s ?? .85, dir = o.dir ?? 1;
  let X = lx, Y = ly;
  if (o.pitch) { const c = Math.cos(o.pitch), sn = Math.sin(o.pitch); const dx = X - 75, dy = Y; X = 75 + dx * c - dy * sn; Y = dx * sn + dy * c; }
  const ca = Math.cos(o.ang || 0), sa = Math.sin(o.ang || 0);
  const px = s * dir * X, py = s * Y;
  return { x: o.x + ca * px - sa * py, y: o.y + sa * px + ca * py };
}

// ---------- background ----------
function drawBG(t) {
  const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1b1f2e'); gr.addColorStop(1, C.bg2);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  // warehouse racks
  const off = -(t * 8) % 300;
  ctx.save(); ctx.globalAlpha = .55;
  for (let x = off - 300; x < W + 300; x += 300) {
    ctx.fillStyle = '#232839'; ctx.fillRect(x, 520, 16, 520); ctx.fillRect(x + 284, 520, 16, 520);
    for (let yy = 560; yy < 1040; yy += 160) {
      ctx.fillStyle = '#2d3348'; ctx.fillRect(x, yy, 300, 12);
      const r = rng(Math.floor((x - off) / 300) * 7 + yy);
      for (let b = 0; b < 3; b++) if (r() > .3) { const bw = 60 + r() * 30, bh = 50 + r() * 60; ctx.fillStyle = '#262b3d'; ctx.fillRect(x + 30 + b * 85, yy - bh, bw, bh); }
    }
  }
  ctx.restore();
  // dot grid
  ctx.fillStyle = 'rgba(255,255,255,.04)';
  for (let yy = 40; yy < H; yy += 60) for (let xx = 30; xx < W; xx += 60) ctx.fillRect(xx, yy, 4, 4);
}
function vignette(a = .55) {
  const gr = ctx.createRadialGradient(W / 2, H / 2, 400, W / 2, H / 2, 1200);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
}
function drawGround(t) {
  ctx.beginPath(); ctx.moveTo(-200, TOPY); ctx.lineTo(EDGE0, TOPY); ctx.lineTo(EDGE1, BOTY); ctx.lineTo(W + 200, BOTY); ctx.lineTo(W + 200, H + 200); ctx.lineTo(-200, H + 200); ctx.closePath();
  const gr = ctx.createLinearGradient(0, TOPY, 0, H); gr.addColorStop(0, '#343b50'); gr.addColorStop(1, '#171a24');
  ctx.fillStyle = gr; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-200, TOPY); ctx.lineTo(EDGE0, TOPY); ctx.lineTo(EDGE1, BOTY); ctx.lineTo(W + 200, BOTY);
  ctx.strokeStyle = '#5a6380'; ctx.lineWidth = 8; ctx.stroke();
  // slope chevrons
  for (let i = 0; i < 4; i++) {
    const x = EDGE0 + 90 + i * 120, y = g(x) + 50;
    ctx.save(); ctx.translate(x, y); ctx.rotate(SLOPE); ctx.globalAlpha = .55;
    ctx.beginPath(); ctx.moveTo(-18, -16); ctx.lineTo(8, 0); ctx.lineTo(-18, 16); ctx.strokeStyle = C.yellow; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
}
function drawSign(x, t) {
  const y = g(x);
  line(x, y, x, y - 170, '#8a90a3', 10);
  ctx.save(); ctx.translate(x, y - 215);
  ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(62, 46); ctx.lineTo(-62, 46); ctx.closePath();
  ctx.fillStyle = C.yellow; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-36, 10); ctx.lineTo(36, 34); ctx.lineTo(-36, 34); ctx.closePath(); ctx.fillStyle = C.ink; ctx.fill();
  text('!', 0, -12, { size: 50, color: C.ink });
  ctx.restore();
}

// ---------- box physics (precomputed) ----------
let SIM = null;
function physTime(rt) {
  if (rt < SLOW0) return (rt - SLOW0);
  if (rt < SLOW1) return (rt - SLOW0) * SLOWR;
  return (SLOW1 - SLOW0) * SLOWR + (rt - SLOW1);
}
function realTime(pt) {
  const pS = (SLOW1 - SLOW0) * SLOWR;
  return pt < pS ? SLOW0 + pt / SLOWR : SLOW1 + (pt - pS);
}
const BRAKE_PT = .02, V0 = 2 * (560 - 220) / Math.pow(SLOW0 - DRIVE0, 2) * (SLOW0 - DRIVE0), DECEL = 2600;
function wrongForklift(rt) {
  let x, pitch = 0, wr;
  if (rt < DRIVE0) x = 220;
  else if (rt < SLOW0) { const k = rt - DRIVE0; x = 220 + .5 * (V0 / (SLOW0 - DRIVE0)) * k * k; }
  else {
    const pt = physTime(rt);
    if (pt < BRAKE_PT) x = 560 + V0 * pt;
    else { const tb = Math.min(pt - BRAKE_PT, V0 / DECEL); x = 560 + V0 * BRAKE_PT + V0 * tb - .5 * DECEL * tb * tb; }
    const k = (pt - BRAKE_PT) / .5;
    if (k > 0 && k < 1) pitch = .24 * Math.sin(Math.PI * k);
    else if (k >= 1) pitch = -.03 * Math.exp(-(k - 1) * 6) * Math.sin((k - 1) * 30);
  }
  const ps = pose(x);
  return { ...ps, pitch, wheelRot: (x - 220) / 34 };
}
function buildSim() {
  const st = wrongForklift(realTime(BRAKE_PT));
  const o = { ...st, s: .85, dir: 1 };
  const vAlong = V0 / Math.cos(SLOPE);
  const ca = Math.cos(st.ang), sa = Math.sin(st.ang);
  const spec = [[.75, 1.6], [.95, 2.6], [1.1, 4.2], [1.32, 5.4]];
  const bodies = BOXES.map((b, i) => {
    const w = f2w(o, b.x, -22 + b.y + 22);
    return { x: w.x, y: w.y, a: st.ang, vx: ca * vAlong * spec[i][0], vy: sa * vAlong * spec[i][0] - 60 * i, va: spec[i][1], hit: 0 };
  });
  const dt = 1 / 240, frames = [];
  const G = 2600, R = 30;
  for (let k = 0; k < 240 * 7; k++) {
    if (k % 4 === 0) frames.push(bodies.map(b => ({ x: b.x, y: b.y, a: b.a })));
    for (const b of bodies) {
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      if (b.x > 1030) { b.x = 1030; b.vx = -Math.abs(b.vx) * .3; }
      const gy = g(b.x);
      if (b.y + R > gy) {
        b.y = gy - R;
        if (b.vy > 250 && k * dt - b.hit > .08) { EVENTS.push({ type: 'box', t: realTime(BRAKE_PT + k * dt), v: Math.min(1, b.vy / 1400) }); b.hit = k * dt; }
        if (b.vy > 0) b.vy = -b.vy * .28;
        const onSlope = b.x > EDGE0 && b.x < EDGE1;
        if (onSlope) b.vx += G * Math.sin(SLOPE) * Math.cos(SLOPE) * .55 * dt;
        b.vx *= onSlope ? .992 : .975; b.va = lerp(b.va, b.vx / R * .5, .05);
        if (Math.abs(b.vx) < 25 && !onSlope) { const n = Math.round(b.a / (Math.PI / 2)) * Math.PI / 2; b.a = lerp(b.a, n, .08); b.va *= .8; }
      }
    }
  }
  SIM = { frames };
}
function simAt(rt) {
  if (!SIM) buildSim();
  const pt = physTime(rt) - BRAKE_PT; const i = clamp(Math.floor(pt * 60), 0, SIM.frames.length - 1);
  return SIM.frames[i];
}

// ---------- UI blocks ----------
function optionCard(x, y, w, h, letter, label, state, k, dirIcon, t) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 2);
  ctx.translate((1 - eOut(clamp(k))) * -900, 0);
  let border = C.line, fill = C.panel, bw = 6;
  if (state === 'sel') { border = C.yellow; bw = 10; fill = '#2b2a1e'; }
  if (state === 'wrong') { border = C.red; bw = 10; fill = '#3a1a22'; }
  if (state === 'right') { border = C.green; bw = 10; fill = '#123327'; }
  if (state === 'sel' || state === 'right') { ctx.shadowColor = border; ctx.shadowBlur = 40; }
  rr(x, y, w, h, 30, fill, border, bw); ctx.shadowBlur = 0;
  circle(x + 80, y + h / 2, 48, state === 'wrong' ? C.red : state === 'right' ? C.green : C.yellow, C.ink, 6);
  text(letter, x + 80, y + h / 2 + 3, { size: 64, color: C.ink });
  text(label, x + 150, y + h / 2 + 2, { size: 54, f: 'N', align: 'left' });
  // mini forklift + motion arrow
  const ix = x + w - 130, iy = y + h / 2 + 34;
  drawForklift({ x: ix, y: iy, s: .2, dir: dirIcon === 'fwd' ? 1 : -1, load: true, driver: false });
  if (dirIcon === 'fwd') arrow(ix - 10, iy - 88, ix + 70, iy - 88, C.yellow, 9, 22);
  else arrow(ix + 10, iy - 88, ix - 70, iy - 88, C.yellow, 9, 22);
  ctx.restore();
}
function qPanel(t, k) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 1.5);
  const s = lerp(.85, 1, eBack(clamp(k))); ctx.translate(540, 400); ctx.scale(s, s); ctx.translate(-540, -400);
  rr(60, 270, 960, 260, 36, 'rgba(16,18,26,.92)', C.yellow, 8);
  rr(90, 246, 150, 56, 16, C.yellow, C.ink, 5);
  text('QUIZ', 165, 276, { size: 40, color: C.ink });
  rich([['화물 싣고 ', C.white], ['내리막', C.yellow], [' 길!', C.white]], 540, 355, { size: 74 });
  text('어떻게 내려가야 안전할까?', 540, 455, { size: 66 });
  ctx.restore();
}
function hud(t) {
  const k = eOut(p(t, 2.8, 3.25));
  if (k <= 0) return;
  ctx.save(); ctx.translate(0, (1 - k) * -200);
  rr(50, 120, 300, 88, 22, C.yellow, C.ink, 6);
  text('STAGE 01', 200, 166, { size: 54, color: C.ink });
  for (let i = 0; i < 3; i++) {
    const x = 790 + i * 82, y = 164;
    if (i === 2 && t > GAMEOVER) {
      const b = p(t, GAMEOVER, GAMEOVER + .9);
      heart(x, y, 70, 'rgba(255,255,255,.08)', '#555b6e');
      if (b < 1) {
        const pop = b < .25 ? 1 + b * 1.6 : 1.4;
        for (const side of [-1, 1]) {
          ctx.save(); ctx.globalAlpha *= 1 - p(b, .3, 1);
          const fall = Math.max(0, b - .25); ctx.translate(x + side * fall * 70, y + fall * fall * 400); ctx.rotate(side * fall * 1.5);
          ctx.beginPath(); ctx.rect(side < 0 ? -60 : 0, -60, 60, 120); ctx.clip();
          heart(0, 0, 70 * pop, C.red, C.ink); ctx.restore();
        }
      }
    } else heart(x, y, 70, C.red, C.ink);
  }
  ctx.restore();
}
function logo(x, y, s = 1, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(s, s);
  rr(-200, -50, 400, 100, 50, C.ink, C.yellow, 6);
  ctx.save(); ctx.translate(-145, 8); ctx.beginPath(); ctx.arc(0, 0, 30, Math.PI, 0); ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); ctx.fillRect(-38, -2, 76, 9); ctx.restore();
  text('호이지게차', 25, 3, { size: 52 });
  ctx.restore();
}
function shakeAt(t) {
  const ev = [[.32, .35, 16], [.75, .3, 12], [16.0, .3, 8], [realTime(BRAKE_PT + .5), .55, 30], [GAMEOVER, .3, 12], [27.45, .35, 22]];
  for (const e of EVENTS) if (e.type === 'box') ev.push([e.t, .2, 10 * e.v]);
  let x = 0, y = 0;
  for (const [t0, d, a] of ev) { const k = p(t, t0, t0 + d); if (k > 0 && k < 1) { const amp = a * (1 - k); x += Math.sin(t * 91 + t0) * amp; y += Math.cos(t * 77 + t0 * 3) * amp; } }
  return { x, y };
}
function camera(cx, cy, z, fn) {
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy); fn(); ctx.restore();
}

// ---------- scenes ----------
function worldBase(t, fk, opts = {}) {
  drawGround(t);
  drawSign(560, t);
  drawForklift(fk);
  if (opts.boxes) for (const b of opts.boxes) drawBox(b.x, b.y, 78 * .85, 70 * .85, b.a);
}

function sceneMain(t) {
  // camera
  let cx = 540, cy = 960, z = 1;
  if (t < 2.6) { const k = eIO(p(t, 0, 2.6)); cx = lerp(340, 540, k); cy = lerp(940, 960, k); z = lerp(1.35, 1, k); }
  if (t > SLOW0 - .2 && t < 19.5) { const k = eIO(p(t, SLOW0 - .2, SLOW0 + .5)) * (1 - eIO(p(t, 17.4, 18.2))); cx = lerp(540, 680, k); cy = lerp(960, 1060, k); z = lerp(1, 1.22, k); }

  let fk, boxes = null, mood = 'normal';
  if (t < DRIVE0) { fk = { ...pose(220), load: true, t }; if (t > 5.9) mood = 'smug'; }
  else {
    const st = wrongForklift(t);
    const pt = physTime(t);
    const det = pt >= BRAKE_PT;
    mood = t < SLOW0 ? 'happy' : t < 16.9 ? 'shock' : 'dizzy';
    fk = { ...st, load: true, detached: det ? [1, 1, 1, 1] : null, t };
    if (det) boxes = simAt(t);
  }
  fk.mood = mood;
  camera(cx, cy, z, () => {
    // speed lines while driving
    worldBase(t, fk, { boxes });
    if (t > DRIVE0 + .5 && t < SLOW0 + .1) {
      const r = rng(Math.floor(t * 20));
      ctx.save(); ctx.globalAlpha = .5;
      for (let i = 0; i < 6; i++) { const yy = fk.y - 40 - r() * 260, xx = fk.x - 220 - r() * 200; ctx.save(); ctx.translate(xx, yy); ctx.rotate(fk.ang); line(0, 0, -120 - r() * 80, 0, '#fff', 5); ctx.restore(); }
      ctx.restore();
    }
    if (false) {
      const hp = f2w(fk, -44, -250), k = eBack(p(t, 1.1, 1.4)) * (1 - p(t, 2.55, 2.8));
      ctx.save(); ctx.translate(hp.x + 75, hp.y - 75); ctx.scale(k, k); circle(0, 0, 40, '#fff', C.ink, 6); text('?', 0, 4, { size: 58, color: C.ink }); ctx.restore();
    }
    if (t > 16.9 && t < 19.5) { // dizzy stars over head
      const hp = f2w(fk, -44, -330);
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; star(hp.x + Math.cos(a) * 55, hp.y + Math.sin(a) * 16, 14, C.yellow, a); }
    }
  });
  return fk;
}

function sceneHookOverlay(t) {
  const a = 1 - p(t, 2.55, 2.85);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  logo(540, 260, .9 * eBack(p(t, 0, .3)), 1);
  const k1 = p(t, .15, .45), k2 = p(t, .55, .85);
  if (k1 > 0) { ctx.save(); ctx.translate(540, 450); const s = lerp(1.6, 1, eOut(k1)); ctx.scale(s, s); text('짐 싣고 내리막 갈 때', 0, 0, { size: 84, stroke: C.ink, sw: 16, alpha: k1 }); ctx.restore(); }
  if (k2 > 0) {
    ctx.save(); ctx.translate(540, 600); const s = lerp(2.2, 1, eBack(k2)); ctx.scale(s, s); ctx.rotate(-.03);
    rr(-400, -95, 800, 190, 26, C.red, C.ink, 8);
    rich([['90%', C.yellow], ['가 틀립니다', C.white]], 0, 6, { size: 118, stroke: C.ink, sw: 14 });
    ctx.restore();
  }
  // question mark above driver
  ctx.restore();
}

function sceneIntro(t) {
  const k = p(t, 2.8, 4.3);
  if (k <= 0 || k >= 1) return;
  const din = eOut(p(t, 2.8, 3.15)), dout = eIn(p(t, 3.95, 4.3));
  ctx.fillStyle = `rgba(0,0,0,${.55 * Math.min(din, 1 - dout)})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate((1 - din) * -1200 + dout * 1200, 0);
  ctx.save(); ctx.translate(540, 820); ctx.rotate(-.05);
  hazard(-700, -190, 1400, 34, t * 200); hazard(-700, 156, 1400, 34, -t * 200);
  ctx.fillStyle = C.ink; ctx.fillRect(-700, -156, 1400, 312);
  text('STAGE 01', 0, -50, { size: 150, color: C.yellow });
  text('경사로 하역', 0, 82, { size: 84 });
  ctx.restore(); ctx.restore();
}

function sceneQuestion(t, fk) {
  const show = t >= T.q[0] && t < 13.8;
  if (!show) return;
  const out = eIn(p(t, 13.3, 13.75));
  ctx.save(); ctx.globalAlpha = 1 - out;
  qPanel(t, p(t, 4.35, 4.75));
  ctx.restore();
  // options
  ctx.save(); ctx.translate(0, out * 700);
  let sa = null, sb = null;
  if (t > 12.9) sa = 'sel';
  optionCard(60, 1300, 900, 150, 'A', '전진으로 내려간다', sa, p(t, 5.1, 5.45), 'fwd', t);
  optionCard(60, 1475, 900, 150, 'B', '후진으로 내려간다', sb, p(t, 5.45, 5.8), 'back', t);
  // pointer click
  if (t > 12.6 && t < 13.4) {
    const k = eOut(p(t, 12.6, 12.9)); const px = lerp(700, 300, k), py = lerp(1700, 1390, k);
    const press = t > 12.9 && t < 13.05 ? .85 : 1;
    ctx.save(); ctx.translate(px, py); ctx.scale(press, press); ctx.rotate(-.4);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 70); ctx.lineTo(18, 54); ctx.lineTo(32, 84); ctx.lineTo(44, 78); ctx.lineTo(30, 50); ctx.lineTo(52, 48); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    if (t > 12.9) { const r = p(t, 12.9, 13.3); circle(300, 1390, 30 + r * 80, null, `rgba(255,194,26,${1 - r})`, 8); }
  }
  ctx.restore();
  // Hoi bubble
  if (t > 5.9 && t < 13.4) {
    const hp = f2w(fk, -44, -250);
    const txt = t < 12.6 ? [['당연히 ', C.ink], ['앞으로', C.red], [' 가죠~', C.ink]] : [['A! 가즈아~!', C.ink]];
    const k = t < 12.6 ? p(t, 5.9, 6.2) : p(t, 12.6, 12.85);
    bubble(130, 610, 520, 120, hp.x + 20, hp.y - 60, [txt], { size: 46, k });
  }
}

function sceneCountdown(t) {
  if (t < T.cd[0] || t > T.cd[1] + .3) return;
  const a = 1 - p(t, 12.6, 12.85);
  ctx.save(); ctx.globalAlpha = a;
  const cx = 800, cy = 770;
  const n = 3 - Math.floor((t - 9.3) / 1.1); const kk = ((t - 9.3) % 1.1) / 1.1;
  circle(cx, cy, 140, 'rgba(16,18,26,.92)', C.line, 10);
  ctx.beginPath(); ctx.arc(cx, cy, 140, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p(t, 9.3, 12.6))); ctx.strokeStyle = n === 1 ? C.red : C.yellow; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke();
  if (n >= 1 && t < 12.6) { const s = lerp(1.7, 1, eBack(clamp(kk * 4))); ctx.save(); ctx.translate(cx, cy + 6); ctx.scale(s, s); text(String(n), 0, 0, { size: 170, color: n === 1 ? C.red : C.white }); ctx.restore(); }
  // comment tag
  const tk = eBack(p(t, 9.4, 9.75));
  ctx.save(); ctx.translate(540, 1205); ctx.scale(tk, tk); ctx.rotate(-.02);
  rr(-360, -52, 720, 104, 52, C.red, C.ink, 7);
  text('댓글로 먼저 정답 쓰고 보기!', 0, 3, { size: 50 });
  ctx.restore();
  ctx.restore();
}

function sceneWrongFX(t) {
  // slow motion label
  if (t > SLOW0 && t < SLOW1 + .2) {
    const a = win(t, SLOW0, SLOW1 + .2, .15, .2);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,.9)'; ctx.fillRect(0, 0, W, 90 * a); ctx.fillRect(0, H - 90 * a, W, 90 * a);
    rr(60, 260, 400, 84, 16, 'rgba(0,0,0,.6)');
    if (Math.floor(t * 3) % 2 === 0) circle(105, 302, 16, C.red);
    text('SLOW MOTION', 140, 304, { size: 46, align: 'left' });
    ctx.restore();
  }
  // impact flash
  const imp = realTime(BRAKE_PT + .5);
  const fl = 1 - p(t, imp, imp + .25);
  if (t > imp && fl > 0) { ctx.fillStyle = `rgba(255,255,255,${fl * .6})`; ctx.fillRect(0, 0, W, H); }
  if (t > 15.9 && t < GAMEOVER + .1) {
    const k = eBack(p(t, 15.9, 16.15));
    ctx.save(); ctx.translate(800, 560); ctx.rotate(.12); ctx.scale(k, k);
    star(0, 0, 150, C.red, 0);
    text('와르르!', 0, 8, { size: 66, stroke: C.ink, sw: 10 });
    ctx.restore();
  }
  // game over
  if (t > GAMEOVER && t < 19.6) {
    const a = win(t, GAMEOVER, 19.6, .2, .2);
    ctx.fillStyle = `rgba(80,0,10,${.55 * a})`; ctx.fillRect(0, 0, W, H);
    const k = eBack(p(t, GAMEOVER, GAMEOVER + .35));
    ctx.save(); ctx.globalAlpha = a; ctx.translate(540, 720); ctx.scale(k, k);
    const gl = Math.floor(t * 12) % 3 === 0 ? 8 : 0;
    text('GAME OVER', -gl, 0, { size: 170, color: '#00e5ff', alpha: .7 });
    text('GAME OVER', gl, 0, { size: 170, color: C.red, alpha: .8 });
    text('GAME OVER', 0, 0, { size: 170, color: '#fff', stroke: C.ink, sw: 14 });
    ctx.restore();
    const k2 = p(t, 18.2, 18.5);
    rich([['화물이 앞으로 ', '#fff'], ['와르르', C.yellow], ['...', '#fff']], 540, 880, { size: 62, alpha: k2 * a, stroke: C.ink, sw: 12 });
    const k3 = eBack(p(t, 18.7, 19.0));
    if (k3 > 0) { ctx.save(); ctx.globalAlpha = a; ctx.translate(540, 1010); ctx.scale(k3, k3); rr(-210, -50, 420, 100, 50, C.yellow, C.ink, 7); text('왜 그럴까?', 0, 3, { size: 60, color: C.ink }); ctx.restore(); }
  }
}

// explanation mini diagram
function miniDiagram(x, y, w, h, ok, t, k) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 2);
  const s = eBack(clamp(k)); ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-x - w / 2, -y - h / 2);
  rr(x, y, w, h, 30, '#171b28', ok ? C.green : C.red, 8);
  rr(x + 24, y + 24, 210, 70, 18, ok ? C.green : C.red);
  text(ok ? '후진 O' : '전진 X', x + 129, y + 61, { size: 50, color: C.ink });
  // slope
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 30); ctx.clip();
  const sx0 = x - 20, sy0 = y + 300, sx1 = x + w + 20, sy1 = y + h - 10;
  const ang = Math.atan2(sy1 - sy0, sx1 - sx0);
  ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.lineTo(sx1, y + h + 10); ctx.lineTo(sx0, y + h + 10); ctx.closePath(); ctx.fillStyle = '#2c3346'; ctx.fill();
  line(sx0, sy0, sx1, sy1, '#5a6380', 7);
  const wob = Math.sin(t * 3) * 6;
  const fx = x + w * .42 + wob, fy = sy0 + (fx - sx0) * Math.tan(ang);
  const o = { x: fx, y: fy, ang, s: .6, dir: ok ? -1 : 1, load: true, driver: true, mood: ok ? 'happy' : 'shock', t };
  const lean = ok ? 0 : .12 + .06 * Math.sin(t * 6);
  if (!ok) {
    o.load = false;
    o.extra = () => {
      ctx.save(); ctx.translate(122, -22); ctx.rotate(lean); ctx.translate(-122, 22);
      rr(122, -22 - 37, 168, 24, 3, '#9b6a3a', '#5a3a1a', 4);
      BOXES.forEach(b => drawBox(b.x + 12 * (b.y < -100 ? 1 : 0), -22 + b.y + 22, 78, 70, 0));
      ctx.restore();
    };
  }
  drawForklift(o);
  // force arrow (gravity on load, along slope)
  const c = f2w(o, 205, -120);
  const L = 120, dx = Math.cos(ang) * L, dy = Math.sin(ang) * L;
  const pulse = 1 + .08 * Math.sin(t * 8);
  if (ok) { arrow(c.x + dx * .1, c.y + dy * .1 - 20, c.x + dx * .1 + dx * .8 * pulse, c.y + dy * .1 - 20 + dy * .8 * pulse, C.green, 14, 32); }
  else { arrow(c.x + 30, c.y - 30, c.x + 30 + dx * pulse, c.y - 30 + dy * pulse, C.red, 14, 32); }
  ctx.restore();
  text(ok ? '화물이 백레스트에 기대서' : '화물 무게가 앞으로 쏠려서', x + w / 2, y + h + 50, { size: 38, f: 'N', color: '#d6dae6' });
  text(ok ? '안정 그 자체' : '포크 밖으로 쏟아짐', x + w / 2, y + h + 100, { size: 46, color: ok ? C.green : C.red });
  ctx.restore();
}
function sceneExplain(t) {
  if (t < T.exp[0] - .2 || t > T.exp[1] + .4) return;
  const a = win(t, T.exp[0] - .2, T.exp[1] + .4, .35, .4);
  ctx.save(); ctx.globalAlpha = a;
  // blueprint board bg
  ctx.fillStyle = '#10162a'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(80,140,255,.08)'; ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // header tag
  const hk = eBack(p(t, 19.6, 19.9));
  ctx.save(); ctx.translate(540, 300); ctx.scale(hk, hk);
  rr(-230, -48, 460, 96, 48, '#F4F5F7', C.ink, 6); text('반장님 해설', 0, 3, { size: 56, color: C.ink });
  ctx.restore();
  miniDiagram(50, 390, 470, 520, false, t, p(t, 21.0, 21.4));
  miniDiagram(560, 390, 470, 520, true, t, p(t, 22.4, 22.8));
  // rule summary
  const r1 = p(t, 24.0, 24.3), r2 = p(t, 24.5, 24.8);
  const row = (yy, k, label, val, col) => {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= k; ctx.translate((1 - eOut(k)) * 300, 0);
    rr(60, yy - 52, 900, 104, 26, 'rgba(255,255,255,.06)', col, 5);
    text(label, 100, yy + 2, { size: 46, f: 'N', align: 'left', color: '#d6dae6' });
    text(val, 920, yy + 4, { size: 56, align: 'right', color: col });
    ctx.restore();
  };
  row(1130, r1, '짐 실었을 때', '포크는 오르막 쪽', C.yellow);
  row(1250, r2, '빈 차일 때', '포크는 내리막 쪽', '#9ad0ff');
  // banjang
  const bk = eOut(p(t, 19.7, 20.1));
  const talk = (t > 20 && t < 23) || (t > 25.4 && t < 26.6) ? Math.abs(Math.sin(t * 14)) : 0;
  const point = eOut(p(t, 23.6, 24.0)) * (1 - eOut(p(t, 26.3, 26.7)));
  drawBanjang(190, 1520 + (1 - bk) * 500, 1.15, talk, t, point);
  const b1 = t < 25.3 ? p(t, 20.05, 20.35) : 0;
  bubble(370, 1395, 610, 190, 300, 1490, [[['짐 실었으면', C.ink]], [['포크는 ', C.ink], ['무조건 오르막!', C.red]]], { size: 52, k: b1 });
  const b2 = p(t, 25.35, 25.65);
  bubble(370, 1405, 610, 170, 300, 1490, [[['모르면 ', C.ink], ['다친다~!', C.red]]], { size: 62, k: b2 });
  ctx.restore();
}

function sceneClear(t) {
  if (t < T.clear[0] - .35) return;
  const a = p(t, T.clear[0] - .35, T.clear[0]);
  ctx.save(); ctx.globalAlpha = a;
  drawBG(t); vignette(.4);
  const k = eIO(p(t, 27.6, 30.2));
  const x = lerp(300, 770, k);
  const fk = { ...pose(x), dir: -1, load: true, mood: t > 29.6 ? 'happy' : 'normal', t, wheelRot: -(x - 300) / 34 };
  drawGround(t); drawSign(560, t); drawForklift(fk);
  // reverse beeper waves
  if (t > 27.7 && t < 30.2 && Math.floor((t - 27.7) * 2) % 2 === 0) {
    const rp = f2w(fk, -190, -120);
    for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.arc(rp.x, rp.y, 22 * i, -.6, .6); ctx.strokeStyle = C.yellow; ctx.lineWidth = 6; ctx.stroke(); }
    text('삐-삐-', rp.x + 90, rp.y - 40, { size: 40, color: C.yellow, stroke: C.ink, sw: 8 });
  }
  // answer stamp
  const sk = p(t, 27.3, 27.5);
  if (sk > 0) {
    const s = lerp(2.6, 1, eIn(sk)) * (t > 27.5 ? 1 + .05 * Math.exp(-(t - 27.5) * 8) : 1);
    ctx.save(); ctx.translate(540, 470); ctx.rotate(-.08); ctx.scale(s, s); ctx.globalAlpha *= clamp(sk * 3) * (1 - p(t, 29.4, 29.65));
    rr(-360, -130, 720, 260, 30, 'rgba(16,18,26,.92)', C.green, 12);
    text('정답', -205, 2, { size: 92, color: C.green });
    circle(-35, 0, 62, C.green, C.ink, 6); text('B', -35, 5, { size: 86, color: C.ink });
    text('후진!', 175, 2, { size: 110, color: '#fff' });
    ctx.restore();
  }
  // stage clear
  const ck = p(t, 29.6, 29.95);
  if (ck > 0 && t < 31.2) {
    const ca = 1 - p(t, 30.9, 31.2);
    ctx.save(); ctx.globalAlpha *= ca;
    // confetti
    const r = rng(11);
    for (let i = 0; i < 90; i++) {
      const vx = (r() - .5) * 1400, vy = -600 - r() * 900, col = [C.yellow, C.green, '#ff5fa2', '#3ba7ff', '#fff'][i % 5];
      const tt = t - 29.6; if (tt < 0) break;
      const px = 540 + vx * tt * .7, py = 520 + vy * tt + 1100 * tt * tt;
      ctx.save(); ctx.translate(px, py); ctx.rotate(tt * (r() * 10 - 5)); ctx.fillStyle = col; ctx.fillRect(-10, -5, 20, 10); ctx.restore();
    }
    ctx.save(); ctx.translate(540, 540); const s = eBack(ck); ctx.scale(s, s);
    text('STAGE CLEAR!', 0, 0, { size: 128, color: C.yellow, stroke: C.ink, sw: 18, shadow: 10 });
    ctx.restore();
    for (let i = 0; i < 3; i++) { const sk2 = eBack(p(t, 29.8 + i * .15, 30.05 + i * .15)); if (sk2 > 0) star(380 + i * 160, 390 - (i === 1 ? 30 : 0), 56 * sk2, C.yellow, 0); }
    ctx.restore();
  }
  // next stage card
  const nk = p(t, 31.0, 31.4);
  if (nk > 0) {
    ctx.fillStyle = `rgba(0,0,0,${.55 * nk})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(0, (1 - eOut(nk)) * 900);
    ctx.save(); ctx.translate(540, 760); ctx.rotate(-.04);
    hazard(-700, -230, 1400, 30, t * 200); hazard(-700, 200, 1400, 30, -t * 200);
    ctx.fillStyle = C.ink; ctx.fillRect(-700, -200, 1400, 400);
    text('NEXT STAGE 02', 0, -110, { size: 72, color: C.yellow });
    text('사각지대 보행자', 0, 0, { size: 104 });
    text('호이는 이번엔 살아남을까?', 0, 110, { size: 44, f: 'N', color: '#c9cfdd' });
    ctx.restore();
    logo(540, 1080, .95);
    const ck2 = eBack(p(t, 31.6, 31.9));
    ctx.save(); ctx.translate(540, 1250); ctx.scale(ck2, ck2);
    rr(-340, -58, 680, 116, 58, C.red, C.ink, 7);
    text('구독하고 다음 스테이지 도전!', 0, 3, { size: 50 });
    ctx.restore();
    drawHoiBust(540, 1480, 1.4 * eBack(p(t, 31.8, 32.1)), 'happy', t);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- main ----------
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (!SIM) buildSim();
  const sh = shakeAt(t);
  ctx.save(); ctx.translate(sh.x, sh.y);
  if (t < T.exp[1]) {
    drawBG(t);
    const fk = sceneMain(t);
    vignette(.5);
    sceneHookOverlay(t);
    sceneIntro(t);
    sceneQuestion(t, fk);
    sceneCountdown(t);
    sceneWrongFX(t);
  }
  sceneExplain(t);
  sceneClear(t);
  ctx.restore();
  if (t >= 2.8 && !(t > T.exp[0] && t < T.clear[0])) hud(t);
  // wipe transitions
  for (const tw of [19.5, 27.0]) {
    const k = p(t, tw - .3, tw + .3);
    if (k > 0 && k < 1) { const x = lerp(-1500, 1500, eIO(k)); ctx.save(); ctx.translate(x, 0); ctx.rotate(.1); hazard(-200, -300, 1500, 2600, 0, C.yellow, C.ink, 70); ctx.restore(); }
  }
}

window.render = render; window.DUR = DUR; window.TEXTS = TEXTS; window.EVENTS = EVENTS;
window.ALLTEXT = () => Array.from(TEXTS).join('');
// live preview when opened directly
if (!location.search.includes('render')) {
  const t0 = performance.now();
  const loop = () => { const t = ((performance.now() - t0) / 1000) % DUR; render(t); requestAnimationFrame(loop); };
  document.fonts.ready.then(loop);
}
