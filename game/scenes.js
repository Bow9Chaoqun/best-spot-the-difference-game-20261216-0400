/* Mistletoe Market — scene painting.
 *
 * Every level is painted by ONE function. It receives `side` (0 = original,
 * 1 = changed) and a `pick(base, alt)` helper: pick returns `base` on the
 * original and `alt` on the changed picture. Because both pictures come from
 * the same code with the same seeded randomness, they are pixel-identical
 * everywhere except at the declared differences — each difference is a big
 * colour / presence / shape / count change, never a few stray pixels.
 *
 * Picture space is 600 x 440. Difference centres and hit radii live beside
 * each painter so the click test and the art can never drift apart.
 */
'use strict';

/* ---------- tiny drawing helpers (all take the 2d context first) ---------- */
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function circ(c, x, y, r, fill) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function ell(c, x, y, rx, ry, fill) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function rect(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function tri(c, x1, y1, x2, y2, x3, y3, fill) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath();
  c.fillStyle = fill; c.fill();
}
function line(c, x1, y1, x2, y2, stroke, w) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = stroke; c.lineWidth = w || 3; c.lineCap = 'round'; c.stroke();
}
function star(c, cx, cy, r, fill, points) {
  const n = points || 5;
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}
function heart(c, cx, cy, s, fill) {
  c.beginPath();
  c.moveTo(cx, cy + s * 0.85);
  c.bezierCurveTo(cx - s * 1.25, cy + s * 0.1, cx - s * 0.72, cy - s * 0.95, cx, cy - s * 0.32);
  c.bezierCurveTo(cx + s * 0.72, cy - s * 0.95, cx + s * 1.25, cy + s * 0.1, cx, cy + s * 0.85);
  c.fillStyle = fill; c.fill();
}
function text(c, str, x, y, size, fill, align, weight) {
  c.fillStyle = fill;
  c.font = (weight || 800) + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  c.textAlign = align || 'center'; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
/* Deterministic randomness: same seed on both sides => same snow and stars. */
function seeded(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function skyGradient(c, top, mid, bottom) {
  const g = c.createLinearGradient(0, 0, 0, 440);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, bottom);
  c.fillStyle = g; c.fillRect(0, 0, 600, 440);
}
function starfield(c, seed, count, maxY) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * 600, y = rnd() * maxY, r = 0.8 + rnd() * 1.7;
    circ(c, x, y, r, 'rgba(255,250,220,' + (0.45 + rnd() * 0.55).toFixed(2) + ')');
  }
}
function snowfall(c, seed, count) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    circ(c, rnd() * 600, rnd() * 440, 1 + rnd() * 2.4, 'rgba(255,255,255,0.75)');
  }
}
function snowGround(c, y, tint) {
  c.beginPath();
  c.moveTo(0, y + 14);
  c.bezierCurveTo(140, y - 8, 300, y + 20, 450, y + 2);
  c.bezierCurveTo(520, y - 6, 570, y + 6, 600, y + 10);
  c.lineTo(600, 440); c.lineTo(0, 440); c.closePath();
  c.fillStyle = tint || '#eef4fb'; c.fill();
  ell(c, 120, y + 52, 130, 13, 'rgba(180,205,235,0.35)');
  ell(c, 470, y + 66, 150, 14, 'rgba(180,205,235,0.30)');
}
function pineTree(c, cx, baseY, h, green, snow) {
  rect(c, cx - 5, baseY - 14, 10, 16, '#6b4632');
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const w = (h * 0.62) * (1 - i * 0.24);
    const yTop = baseY - 10 - (h * 0.82) * ((i + 1) / tiers);
    const yBot = baseY - 8 - (h * 0.82) * (i / tiers);
    tri(c, cx - w / 2, yBot, cx + w / 2, yBot, cx, yTop, green);
    if (snow) tri(c, cx - w * 0.30, yBot - (yBot - yTop) * 0.42, cx + w * 0.30, yBot - (yBot - yTop) * 0.42, cx, yTop + 3, 'rgba(255,255,255,0.85)');
  }
}
function lampPost(c, x, groundY, glow) {
  rect(c, x - 3, groundY - 118, 6, 118, '#263238');
  ell(c, x, groundY - 2, 16, 5, 'rgba(90,120,160,0.35)');
  circ(c, x, groundY - 132, 26, glow.replace(')', ',0.22)').replace('rgb', 'rgba'));
  rr(c, x - 11, groundY - 148, 22, 30, 6); c.fillStyle = '#263238'; c.fill();
  rr(c, x - 7, groundY - 144, 14, 22, 4); c.fillStyle = glow; c.fill();
  tri(c, x - 15, groundY - 148, x + 15, groundY - 148, x, groundY - 162, '#263238');
}
function giftBox(c, x, y, w, h, box, ribbon) {
  rect(c, x, y, w, h, box);
  rect(c, x - 2, y - 7, w + 4, 9, box);
  rect(c, x + w / 2 - 4, y - 7, 8, h + 7, ribbon);
  ell(c, x + w / 2 - 8, y - 13, 8, 5, ribbon);
  ell(c, x + w / 2 + 8, y - 13, 8, 5, ribbon);
}
function snowman(c, cx, groundY, s, scarf, hat) {
  ell(c, cx, groundY - 2, 34 * s, 7 * s, 'rgba(90,120,160,0.35)');
  circ(c, cx, groundY - 30 * s, 31 * s, '#ffffff');
  circ(c, cx, groundY - 78 * s, 22 * s, '#ffffff');
  circ(c, cx, groundY - 112 * s, 16 * s, '#ffffff');
  circ(c, cx - 5 * s, groundY - 116 * s, 2.2 * s, '#263238');
  circ(c, cx + 5 * s, groundY - 116 * s, 2.2 * s, '#263238');
  tri(c, cx, groundY - 111 * s, cx + 17 * s, groundY - 107 * s, cx, groundY - 104 * s, '#f2762e');
  circ(c, cx, groundY - 84 * s, 2.6 * s, '#263238');
  circ(c, cx, groundY - 72 * s, 2.6 * s, '#263238');
  rr(c, cx - 17 * s, groundY - 101 * s, 34 * s, 10 * s, 5 * s); c.fillStyle = scarf; c.fill();
  rr(c, cx + 7 * s, groundY - 94 * s, 10 * s, 30 * s, 4 * s); c.fillStyle = scarf; c.fill();
  line(c, cx - 20 * s, groundY - 82 * s, cx - 44 * s, groundY - 104 * s, '#6b4632', 4 * s);
  line(c, cx + 20 * s, groundY - 82 * s, cx + 42 * s, groundY - 66 * s, '#6b4632', 4 * s);
  if (hat === 'top') {
    rect(c, cx - 15 * s, groundY - 128 * s, 30 * s, 5 * s, '#263238');
    rect(c, cx - 10 * s, groundY - 150 * s, 20 * s, 23 * s, '#263238');
    rect(c, cx - 10 * s, groundY - 134 * s, 20 * s, 6 * s, '#c62828');
  } else if (hat === 'bobble') {
    c.beginPath(); c.arc(cx, groundY - 118 * s, 16.5 * s, Math.PI, 0); c.closePath();
    c.fillStyle = '#2e7d4f'; c.fill();
    circ(c, cx, groundY - 138 * s, 6 * s, '#ffffff');
  }
}
function stringLights(c, x1, y1, x2, y2, sag, seed, skipIndex) {
  const rnd = seeded(seed);
  const cols = ['#ffd54f', '#ef5350', '#66bb6a', '#42a5f5', '#ff9800', '#ec407a'];
  c.beginPath(); c.moveTo(x1, y1);
  c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2);
  c.strokeStyle = 'rgba(20,30,25,0.8)'; c.lineWidth = 2; c.stroke();
  const n = 11;
  for (let i = 1; i < n; i++) {
    if (i === skipIndex) continue;
    const t = i / n;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + sag) + t * t * y2;
    const col = cols[Math.floor(rnd() * cols.length)];
    circ(c, x, y + 7, 9, 'rgba(255,220,140,0.20)');
    circ(c, x, y + 7, 4.6, col);
    circ(c, x - 1.4, y + 5.4, 1.4, 'rgba(255,255,255,0.9)');
  }
}
function marketStall(c, x, groundY, w, awningA, awningB, goods) {
  const topY = groundY - 168;
  rect(c, x + 6, topY + 46, 8, 122, '#6b4632');
  rect(c, x + w - 14, topY + 46, 8, 122, '#6b4632');
  rect(c, x + 4, groundY - 62, w - 8, 62, '#8a5a3b');
  rect(c, x, groundY - 72, w, 13, '#a9714b');
  for (let i = 0; i < 5; i++) rect(c, x + 12 + i * ((w - 24) / 4), groundY - 56, 3, 50, 'rgba(0,0,0,0.18)');
  /* striped awning with scalloped edge */
  const stripes = 7, sw = (w + 22) / stripes;
  for (let i = 0; i < stripes; i++) {
    c.fillStyle = i % 2 === 0 ? awningA : awningB;
    c.beginPath();
    c.moveTo(x - 11 + i * sw, topY + 42);
    c.lineTo(x - 11 + i * sw + sw * 0.28, topY);
    c.lineTo(x - 11 + (i + 1) * sw + sw * 0.28, topY);
    c.lineTo(x - 11 + (i + 1) * sw, topY + 42);
    c.closePath(); c.fill();
    c.beginPath();
    c.arc(x - 11 + i * sw + sw / 2, topY + 42, sw / 2, 0, Math.PI);
    c.fillStyle = i % 2 === 0 ? awningA : awningB; c.fill();
  }
  rect(c, x - 8, topY - 5, w + 22, 7, 'rgba(255,255,255,0.9)');
  if (goods) goods(x, groundY - 72, w);
}
function wreath(c, cx, cy, r, bow, hole) {
  circ(c, cx, cy, r, '#2e7d4f');
  circ(c, cx, cy, r * 0.56, hole || '#4a2f22');
  const rnd = seeded(cx * 7 + cy);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    circ(c, cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, 3.2, i % 2 ? '#ef5350' : '#ffd54f');
  }
  tri(c, cx, cy + r * 0.78, cx - r * 0.55, cy + r * 0.45, cx - r * 0.5, cy + r * 1.05, bow);
  tri(c, cx, cy + r * 0.78, cx + r * 0.55, cy + r * 0.45, cx + r * 0.5, cy + r * 1.05, bow);
  circ(c, cx, cy + r * 0.78, r * 0.2, bow);
}
function person(c, cx, groundY, coat, hat, scarf, skin) {
  ell(c, cx, groundY - 1, 20, 5, 'rgba(90,120,160,0.35)');
  rr(c, cx - 15, groundY - 74, 30, 66, 12); c.fillStyle = coat; c.fill();
  rect(c, cx - 13, groundY - 14, 10, 14, '#37474f');
  rect(c, cx + 3, groundY - 14, 10, 14, '#37474f');
  circ(c, cx, groundY - 88, 14, skin || '#f2c49b');
  c.beginPath(); c.arc(cx, groundY - 92, 14.5, Math.PI, 0); c.closePath();
  c.fillStyle = hat; c.fill();
  circ(c, cx, groundY - 108, 5.5, '#ffffff');
  rr(c, cx - 13, groundY - 78, 26, 9, 4); c.fillStyle = scarf; c.fill();
  line(c, cx - 14, groundY - 62, cx - 26, groundY - 34, coat, 9);
  line(c, cx + 14, groundY - 62, cx + 26, groundY - 40, coat, 9);
}

/* ================= Level 1 — Christmas Market ================= */
function paintMarket(c, pick) {
  skyGradient(c, '#16294d', '#274b73', '#7d9bbd');
  starfield(c, 11, 70, 210);
  /* moon: full golden disc vs crescent */
  if (pick(true, false)) {
    circ(c, 528, 58, 30, 'rgba(255,236,170,0.25)');
    circ(c, 528, 58, 23, '#ffe9a8');
    circ(c, 520, 50, 4.5, '#f0d48a'); circ(c, 536, 66, 3.4, '#f0d48a');
  } else {
    circ(c, 528, 58, 30, 'rgba(255,236,170,0.18)');
    c.beginPath(); c.arc(528, 58, 23, 0, Math.PI * 2); c.fillStyle = '#ffe9a8'; c.fill();
    c.beginPath(); c.arc(541, 50, 19, 0, Math.PI * 2); c.fillStyle = '#1d3557'; c.fill();
    star(c, 500, 88, 8, '#fff3c4');
  }
  /* distant rooftops */
  const roofs = [[-10, 238, 120], [96, 252, 110], [392, 246, 118], [496, 232, 118]];
  for (const [x, y, w] of roofs) {
    rect(c, x, y, w, 130, '#22364f');
    tri(c, x - 6, y, x + w + 6, y, x + w / 2, y - 42, '#182a40');
    tri(c, x + w * 0.18, y - 25, x + w * 0.82, y - 25, x + w / 2, y - 42, 'rgba(255,255,255,0.75)');
    for (let i = 0; i < 3; i++) rect(c, x + 16 + i * (w / 3), y + 26, 15, 20, 'rgba(255,205,110,0.85)');
  }
  snowGround(c, 352);
  stringLights(c, 6, 66, 300, 40, 56, 21, -1);
  stringLights(c, 300, 40, 594, 70, 56, 22, -1);

  /* left stall — awning stripes change colour */
  marketStall(c, 26, 404, 168, pick('#c62828', '#00838f'), '#fff8e1', (x, counterY) => {
    const jarCols = ['#ef5350', '#ffb300', '#66bb6a', '#ab47bc', '#42a5f5'];
    for (let i = 0; i < 5; i++) {
      rr(c, x + 14 + i * 31, counterY - 30, 22, 30, 5); c.fillStyle = 'rgba(230,245,255,0.9)'; c.fill();
      rr(c, x + 16 + i * 31, counterY - 20, 18, 18, 4); c.fillStyle = jarCols[i]; c.fill();
      rect(c, x + 14 + i * 31, counterY - 35, 22, 6, '#8a5a3b');
    }
    text(c, 'SWEETS', x + 84, counterY + 34, 17, '#ffe9b8');
  });
  /* right stall — hanging gingerbread sign appears / vanishes */
  marketStall(c, 406, 404, 168, '#2e7d4f', '#fff8e1', (x, counterY) => {
    for (let i = 0; i < 4; i++) {
      circ(c, x + 26 + i * 40, counterY - 16, 15, '#d7a05a');
      circ(c, x + 26 + i * 40, counterY - 16, 9, '#f3d9ae');
      circ(c, x + 26 + i * 40, counterY - 16, 3.4, '#c62828');
    }
    text(c, 'HOT COCOA', x + 84, counterY + 34, 16, '#ffe9b8');
  });
  if (pick(true, false)) {
    line(c, 490, 282, 490, 300, '#4e342e', 3);
    circ(c, 490, 312, 13, '#a9714b');               /* gingerbread head */
    rr(c, 478, 322, 24, 30, 10); c.fillStyle = '#a9714b'; c.fill();
    line(c, 480, 330, 464, 342, '#a9714b', 10);
    line(c, 500, 330, 516, 342, '#a9714b', 10);
    circ(c, 485, 310, 2.2, '#fff'); circ(c, 495, 310, 2.2, '#fff');
    circ(c, 490, 332, 3, '#ef5350'); circ(c, 490, 342, 3, '#66bb6a');
  }

  /* the big tree in the middle */
  pineTree(c, 300, 408, 300, '#1e5c38', false);
  pineTree(c, 300, 408, 252, '#2e7d4f', false);
  const rnd = seeded(31);
  const baubles = ['#ef5350', '#ffd54f', '#42a5f5', '#ec407a', '#ff9800'];
  for (let i = 0; i < 26; i++) {
    const t = rnd();
    const y = 150 + t * 230;
    const half = 16 + t * 62;
    circ(c, 300 + (rnd() * 2 - 1) * half, y, 5.5, baubles[i % baubles.length]);
  }
  /* one hero bauble changes colour */
  circ(c, 300, 252, 17, 'rgba(255,255,255,0.35)');
  circ(c, 300, 252, 14, pick('#e53935', '#1e88e5'));
  circ(c, 295, 247, 4.5, 'rgba(255,255,255,0.85)');
  /* tree topper: gold star vs red bow */
  if (pick(true, false)) {
    circ(c, 300, 104, 26, 'rgba(255,213,79,0.30)');
    star(c, 300, 104, 21, '#ffd54f');
    star(c, 300, 104, 10, '#ffb300');
  } else {
    tri(c, 300, 104, 268, 84, 272, 124, '#c62828');
    tri(c, 300, 104, 332, 84, 328, 124, '#c62828');
    circ(c, 300, 104, 10, '#8e1414');
  }
  /* gifts at the tree foot: the tall parcel changes colour */
  giftBox(c, 216, 386, 44, 34, '#6a1b9a', '#ffd54f');
  giftBox(c, 252, 362, 40, 58, pick('#c62828', '#1565c0'), '#fff8e1');
  giftBox(c, 322, 390, 40, 30, '#2e7d4f', '#ef5350');
  /* snowman with a scarf that changes colour, plus shoppers */
  snowman(c, 368, 422, 0.78, pick('#c62828', '#7b1fa2'), 'top');
  person(c, 206, 430, '#1565c0', '#c62828', '#ffd54f');
  person(c, 404, 432, '#ad1457', '#2e7d4f', '#fff8e1');
  snowfall(c, 41, 46);
}

/* ================= Level 2 — Toy Workshop ================= */
function paintWorkshop(c, pick) {
  rect(c, 0, 0, 600, 440, '#5d4037');
  const wall = c.createLinearGradient(0, 0, 0, 440);
  wall.addColorStop(0, '#7a4a35'); wall.addColorStop(1, '#5d3a2a');
  c.fillStyle = wall; c.fillRect(0, 0, 600, 340);
  for (let x = 0; x < 600; x += 60) rect(c, x, 0, 3, 340, 'rgba(0,0,0,0.16)');
  rect(c, 0, 340, 600, 100, '#4a2f22');
  for (let x = -40; x < 640; x += 72) line(c, x, 440, x + 46, 340, 'rgba(0,0,0,0.22)', 3);
  ell(c, 300, 404, 240, 30, '#7a2436');
  ell(c, 300, 404, 210, 24, '#93304a');

  /* window with the night outside; a snowman may be peeking in */
  rr(c, 36, 44, 150, 176, 10); c.fillStyle = '#3e2723'; c.fill();
  rr(c, 46, 54, 130, 156, 6); c.fillStyle = '#1d3557'; c.fill();
  starfield(c, 51, 26, 150);
  circ(c, 148, 84, 17, '#ffe9a8');
  tri(c, 46, 210, 110, 138, 176, 210, '#274b73');
  rect(c, 46, 188, 130, 22, '#eef4fb');
  rect(c, 106, 54, 8, 156, '#3e2723'); rect(c, 46, 128, 130, 8, '#3e2723');
  if (pick(false, true)) {
    circ(c, 76, 196, 17, '#ffffff');
    circ(c, 76, 168, 12, '#ffffff');
    circ(c, 72, 165, 1.8, '#263238'); circ(c, 80, 165, 1.8, '#263238');
    tri(c, 76, 169, 90, 172, 76, 175, '#f2762e');
    rr(c, 63, 178, 26, 8, 4); c.fillStyle = '#c62828'; c.fill();
  }
  stringLights(c, 200, 34, 580, 30, 44, 52, -1);

  /* wall clock — the hands tell a different time */
  circ(c, 512, 108, 46, '#3e2723');
  circ(c, 512, 108, 39, '#fff8e1');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    circ(c, 512 + Math.sin(a) * 31, 108 - Math.cos(a) * 31, i % 3 === 0 ? 3.4 : 1.8, '#5d4037');
  }
  const hourA = pick(-2.2, 0.9), minA = pick(0.5, 3.4);
  line(c, 512, 108, 512 + Math.sin(hourA) * 20, 108 - Math.cos(hourA) * 20, '#263238', 6);
  line(c, 512, 108, 512 + Math.sin(minA) * 29, 108 - Math.cos(minA) * 29, '#c62828', 4);
  circ(c, 512, 108, 4.5, '#263238');

  /* shelves of toys */
  function shelf(y) {
    rect(c, 216, y, 252, 10, '#3e2723');
    tri(c, 228, y + 10, 244, y + 10, 228, y + 30, '#3e2723');
    tri(c, 452, y + 10, 468, y + 10, 468, y + 30, '#3e2723');
  }
  shelf(150); shelf(238);
  /* teddy bear — its bow changes colour */
  circ(c, 252, 96, 12, '#a9714b'); circ(c, 286, 96, 12, '#a9714b');
  circ(c, 252, 96, 6, '#e8c39a'); circ(c, 286, 96, 6, '#e8c39a');
  ell(c, 269, 128, 24, 22, '#b9835a');
  circ(c, 269, 104, 19, '#b9835a');
  ell(c, 269, 132, 13, 14, '#e8c39a');
  circ(c, 262, 101, 2.6, '#263238'); circ(c, 276, 101, 2.6, '#263238');
  ell(c, 269, 109, 5, 3.6, '#5d4037');
  const bow = pick('#c62828', '#1565c0');
  tri(c, 269, 122, 250, 112, 252, 133, bow);
  tri(c, 269, 122, 288, 112, 286, 133, bow);
  circ(c, 269, 122, 5, bow);
  /* striped ball — its stripes change colour */
  circ(c, 340, 120, 29, pick('#ef5350', '#26a69a'));
  c.save();
  c.beginPath(); c.arc(340, 120, 29, 0, Math.PI * 2); c.clip();
  rect(c, 311, 108, 58, 9, '#fff8e1'); rect(c, 311, 130, 58, 9, '#fff8e1');
  c.restore();
  circ(c, 330, 108, 6, 'rgba(255,255,255,0.65)');
  /* toy drum and blocks */
  ell(c, 412, 104, 27, 10, '#c62828');
  rect(c, 385, 104, 54, 40, '#e8e3d5');
  ell(c, 412, 144, 27, 10, '#c62828');
  tri(c, 385, 112, 412, 136, 439, 112, 'rgba(198,40,40,0.55)');
  line(c, 392, 84, 414, 104, '#d7a05a', 5); circ(c, 390, 82, 6, '#d7a05a');
  line(c, 434, 84, 414, 104, '#d7a05a', 5); circ(c, 436, 82, 6, '#d7a05a');
  /* a nutcracker soldier guarding the second shelf */
  rr(c, 232, 196, 26, 42, 6); c.fillStyle = '#c62828'; c.fill();
  rect(c, 232, 196, 26, 8, '#ffd54f');
  circ(c, 245, 186, 13, '#f2c49b');
  rect(c, 231, 160, 28, 16, '#263238');
  rect(c, 231, 172, 28, 5, '#ffd54f');
  circ(c, 240, 184, 2.2, '#263238'); circ(c, 250, 184, 2.2, '#263238');
  rr(c, 238, 192, 14, 12, 4); c.fillStyle = '#ffffff'; c.fill();
  line(c, 232, 206, 218, 226, '#c62828', 8);
  line(c, 258, 206, 272, 222, '#c62828', 8);
  /* toy train — the last carriage changes colour and cargo */
  rect(c, 386, 208, 52, 30, '#2e7d4f');
  rect(c, 420, 188, 20, 24, '#1e5c38');
  rect(c, 392, 190, 12, 20, '#37474f');
  tri(c, 438, 238, 456, 238, 438, 218, '#c62828');
  rect(c, 330, 212, 48, 26, '#1565c0');
  rect(c, 336, 196, 36, 18, '#ffd54f');
  if (pick(true, false)) {
    rect(c, 274, 212, 48, 26, '#c62828');
    giftBox(c, 286, 192, 26, 20, '#6a1b9a', '#ffd54f');
  } else {
    rect(c, 274, 212, 48, 26, '#ef6c00');
    circ(c, 298, 200, 13, '#66bb6a');
    star(c, 298, 200, 7, '#fff8e1');
  }
  for (const wx of [288, 312, 344, 366, 398, 426]) {
    circ(c, wx, 242, 8, '#263238'); circ(c, wx, 242, 3, '#90a4ae');
  }
  /* workbench with a lamp whose shade changes colour */
  rect(c, 60, 318, 480, 16, '#6b4632');
  rect(c, 84, 334, 16, 76, '#4a2f22'); rect(c, 500, 334, 16, 76, '#4a2f22');
  line(c, 118, 318, 142, 262, '#37474f', 7);
  line(c, 142, 262, 176, 244, '#37474f', 7);
  const shade = pick('#2e7d4f', '#c62828');
  tri(c, 150, 268, 204, 268, 188, 226, shade);
  tri(c, 150, 268, 204, 268, 166, 226, shade);
  circ(c, 177, 272, 30, 'rgba(255,224,150,0.28)');
  circ(c, 177, 266, 9, '#ffe9a8');
  /* half-built rocking horse on the bench */
  ell(c, 330, 282, 62, 30, '#d7a05a');
  tri(c, 376, 268, 412, 226, 428, 240, '#d7a05a');
  ell(c, 420, 238, 22, 13, '#d7a05a');
  tri(c, 402, 228, 408, 208, 418, 226, '#b9835a');
  circ(c, 424, 234, 3, '#263238');
  for (let i = 0; i < 5; i++) line(c, 392 - i * 4, 238 + i * 7, 378 - i * 4, 252 + i * 7, '#6d4c41', 5);
  rr(c, 306, 248, 48, 20, 8); c.fillStyle = pick('#6a1b9a', '#00838f'); c.fill();
  line(c, 292, 306, 284, 332, '#b9835a', 9);
  line(c, 368, 306, 378, 332, '#b9835a', 9);
  c.beginPath(); c.arc(330, 306, 74, Math.PI * 0.12, Math.PI * 0.88);
  c.strokeStyle = '#8a5a3b'; c.lineWidth = 8; c.stroke();
  /* letter blocks and paint pots along the bench */
  const blockCols = ['#ef5350', '#42a5f5', '#66bb6a'];
  const letters = ['A', 'B', 'C'];
  for (let i = 0; i < 3; i++) {
    rr(c, 436 + i * 44, 280, 38, 38, 6); c.fillStyle = blockCols[i]; c.fill();
    text(c, letters[i], 455 + i * 44, 300, 24, '#ffffff');
  }
  const potCols = ['#ef5350', '#ffd54f', '#42a5f5'];
  for (let i = 0; i < 3; i++) {
    rr(c, 452 + i * 34, 392, 27, 30, 4); c.fillStyle = '#eceff1'; c.fill();
    rect(c, 452 + i * 34, 392, 27, 9, potCols[i]);
  }
  giftBox(c, 196, 282, 42, 36, '#ad1457', '#ffd54f');
  giftBox(c, 96, 388, 46, 38, '#1565c0', '#ffd54f');
  circ(c, 196, 408, 20, '#66bb6a');
  c.save();
  c.beginPath(); c.arc(196, 408, 20, 0, Math.PI * 2); c.clip();
  rect(c, 176, 400, 40, 7, '#fff8e1');
  c.restore();
  wreath(c, 542, 214, 29, '#ffd54f', '#6d4630');
}

/* ================= Level 3 — Gingerbread Bakery ================= */
function paintBakery(c, pick) {
  skyGradient(c, '#3a2a52', '#6d4a7a', '#c98a7d');
  starfield(c, 61, 40, 150);
  circ(c, 66, 56, 21, '#ffe9a8');
  circ(c, 59, 49, 4, '#f0d48a');
  snowGround(c, 368);
  pineTree(c, 36, 392, 150, '#1e5c38', true);
  pineTree(c, 570, 396, 170, '#1e5c38', true);
  stringLights(c, 8, 92, 300, 44, 40, 62, -1);
  stringLights(c, 300, 44, 592, 96, 40, 63, -1);

  /* the shop */
  rect(c, 130, 150, 340, 252, '#f3d9ae');
  rect(c, 130, 150, 340, 252, 'rgba(160,90,50,0.10)');
  for (let y = 176; y < 400; y += 30) rect(c, 130, y, 340, 2, 'rgba(140,90,55,0.25)');
  tri(c, 112, 152, 488, 152, 300, 58, '#8a4a3a');
  tri(c, 150, 130, 450, 130, 300, 58, 'rgba(255,255,255,0.92)');
  tri(c, 196, 108, 404, 108, 300, 58, '#8a4a3a');
  /* sign board — the cookie emblem changes shape */
  rr(c, 196, 118, 208, 52, 14); c.fillStyle = '#5d3423'; c.fill();
  rr(c, 202, 124, 196, 40, 10); c.fillStyle = '#7a4a2e'; c.fill();
  text(c, 'GINGERBREAD', 300, 138, 21, '#ffe9b8');
  text(c, 'B A K E R Y', 300, 157, 13, '#f3c98a');
  if (pick(true, false)) star(c, 222, 144, 14, '#ffd54f');
  else heart(c, 222, 144, 13, '#ef5350');
  if (pick(true, false)) star(c, 378, 144, 14, '#ffd54f');
  else heart(c, 378, 144, 13, '#ef5350');
  /* striped awning over the window */
  const stripes = 9, aw = 312 / stripes;
  for (let i = 0; i < stripes; i++) {
    c.fillStyle = i % 2 === 0 ? '#c62828' : '#fff8e1';
    c.beginPath();
    c.moveTo(144 + i * aw, 216); c.lineTo(150 + i * aw, 186);
    c.lineTo(150 + (i + 1) * aw, 186); c.lineTo(144 + (i + 1) * aw, 216);
    c.closePath(); c.fill();
    c.beginPath(); c.arc(144 + i * aw + aw / 2, 216, aw / 2, 0, Math.PI); c.fill();
  }
  /* display window */
  rr(c, 152, 226, 296, 118, 8); c.fillStyle = '#4a2f22'; c.fill();
  rr(c, 160, 234, 280, 102, 5); c.fillStyle = '#ffedb8'; c.fill();
  rect(c, 160, 292, 280, 7, '#8a5a3b');
  /* gingerbread house in the window */
  rect(c, 196, 262, 74, 62, '#a9714b');
  tri(c, 188, 264, 278, 264, 233, 224, '#7a4a2e');
  tri(c, 206, 248, 260, 248, 233, 224, '#ffffff');
  rr(c, 222, 290, 22, 34, 9); c.fillStyle = '#5d3423'; c.fill();
  circ(c, 238, 308, 2.6, '#ffd54f');
  rr(c, 202, 272, 15, 15, 3); c.fillStyle = '#ffe082'; c.fill();
  rr(c, 250, 272, 15, 15, 3); c.fillStyle = '#ffe082'; c.fill();
  for (let i = 0; i < 6; i++) circ(c, 198 + i * 14, 262, 4, ['#ef5350', '#66bb6a', '#42a5f5'][i % 3]);
  /* cupcakes — one frosting changes colour */
  function cupcake(cx, baseY, frosting) {
    tri(c, cx - 17, baseY, cx + 17, baseY, cx + 12, baseY - 26, '#8a5a3b');
    tri(c, cx - 17, baseY, cx + 17, baseY, cx - 12, baseY - 26, '#a9714b');
    circ(c, cx - 11, baseY - 28, 10, frosting);
    circ(c, cx + 11, baseY - 28, 10, frosting);
    circ(c, cx, baseY - 38, 11, frosting);
    circ(c, cx, baseY - 50, 5.5, '#c62828');
  }
  cupcake(316, 292, pick('#ec407a', '#26a69a'));
  cupcake(366, 292, '#ffd54f');
  cupcake(414, 292, '#ab47bc');
  /* jars on the lower shelf — one jar's sweets change colour */
  const jarFill = ['#ef5350', pick('#66bb6a', '#7b1fa2'), '#ffb300', '#42a5f5'];
  for (let i = 0; i < 4; i++) {
    const jx = 182 + i * 62;
    rr(c, jx, 306, 38, 30, 7); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill();
    rr(c, jx + 3, 314, 32, 19, 5); c.fillStyle = jarFill[i]; c.fill();
    rect(c, jx - 2, 300, 42, 8, '#c62828');
  }
  /* a cat in the window appears / vanishes */
  if (pick(true, false)) {
    ell(c, 424, 322, 17, 12, '#37474f');
    circ(c, 410, 306, 11, '#37474f');
    tri(c, 402, 300, 404, 288, 411, 298, '#37474f');
    tri(c, 413, 298, 420, 288, 421, 301, '#37474f');
    circ(c, 406, 305, 1.9, '#a8d86e'); circ(c, 414, 305, 1.9, '#a8d86e');
    c.beginPath(); c.arc(440, 316, 12, -0.4, 1.8);
    c.strokeStyle = '#37474f'; c.lineWidth = 6; c.stroke();
  }
  /* door with wreath, candy canes either side — one cane may vanish */
  rr(c, 486, 252, 62, 150, 8); c.fillStyle = '#5d3423'; c.fill();
  rr(c, 494, 262, 46, 62, 6); c.fillStyle = '#ffe082'; c.fill();
  rect(c, 514, 262, 5, 62, '#5d3423');
  wreath(c, 517, 356, 21, '#ef5350', '#5d3423');
  circ(c, 540, 340, 4, '#ffd54f');
  function candyCane(cx, baseY, h) {
    c.beginPath();
    c.moveTo(cx, baseY); c.lineTo(cx, baseY - h + 16);
    c.arc(cx + 13, baseY - h + 16, 13, Math.PI, 0);
    c.strokeStyle = '#ffffff'; c.lineWidth = 13; c.lineCap = 'round'; c.stroke();
    c.save();
    c.beginPath(); c.rect(cx - 8, baseY - h - 4, 42, h + 6); c.clip();
    for (let i = 0; i < 7; i++) {
      line(c, cx - 9, baseY - i * 20, cx + 9, baseY - i * 20 - 12, '#d8434f', 7);
    }
    c.restore();
  }
  candyCane(112, 404, 118);
  if (pick(true, false)) candyCane(470, 404, 118);
  /* gingerbread person waving by the door — buttons change colour */
  const gx = 92, gy = 424;
  circ(c, gx, gy - 96, 17, '#a9714b');
  rr(c, gx - 16, gy - 80, 32, 52, 14); c.fillStyle = '#a9714b'; c.fill();
  line(c, gx - 14, gy - 66, gx - 38, gy - 88, '#a9714b', 13);
  line(c, gx + 14, gy - 66, gx + 36, gy - 48, '#a9714b', 13);
  line(c, gx - 9, gy - 30, gx - 14, gy - 2, '#a9714b', 14);
  line(c, gx + 9, gy - 30, gx + 15, gy - 2, '#a9714b', 14);
  circ(c, gx - 6, gy - 99, 2.6, '#fff'); circ(c, gx + 6, gy - 99, 2.6, '#fff');
  c.beginPath(); c.arc(gx, gy - 92, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.stroke();
  const btn = pick('#ef5350', '#42a5f5');
  circ(c, gx, gy - 64, 4.6, btn); circ(c, gx, gy - 50, 4.6, btn); circ(c, gx, gy - 36, 4.6, btn);
  snowfall(c, 71, 40);
}

/* ================= Level 4 — Snowy Village ================= */
function paintVillage(c, pick) {
  skyGradient(c, '#0e2140', '#1d3a63', '#5d7ea6');
  starfield(c, 81, 90, 240);
  /* aurora ribbons */
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-20, 66 + i * 26);
    c.bezierCurveTo(160, 6 + i * 20, 380, 96 + i * 18, 620, 30 + i * 24);
    c.lineTo(620, 62 + i * 24);
    c.bezierCurveTo(380, 128 + i * 18, 160, 40 + i * 20, -20, 98 + i * 26);
    c.closePath();
    c.fillStyle = 'rgba(90,230,170,' + (0.16 - i * 0.04) + ')';
    c.fill();
  }
  circ(c, 74, 62, 24, '#f4f7ff');
  circ(c, 66, 55, 5, '#d5deee'); circ(c, 82, 70, 4, '#d5deee');
  /* far hills and pines */
  c.beginPath();
  c.moveTo(0, 300); c.bezierCurveTo(150, 238, 320, 292, 470, 252);
  c.bezierCurveTo(540, 234, 580, 248, 600, 258);
  c.lineTo(600, 440); c.lineTo(0, 440); c.closePath();
  c.fillStyle = '#33506e'; c.fill();
  pineTree(c, 30, 330, 120, '#173d2a', true);
  pineTree(c, 572, 336, 140, '#173d2a', true);
  pineTree(c, 520, 318, 96, '#1e4d34', true);
  snowGround(c, 344);

  function house(x, groundY, w, h, wallCol, roofCol, litCount) {
    rect(c, x, groundY - h, w, h, wallCol);
    tri(c, x - 10, groundY - h, x + w + 10, groundY - h, x + w / 2, groundY - h - 52, roofCol);
    tri(c, x + w * 0.22, groundY - h - 30, x + w * 0.78, groundY - h - 30, x + w / 2, groundY - h - 52, 'rgba(255,255,255,0.9)');
    rr(c, x + w / 2 - 14, groundY - 52, 28, 52, 10); c.fillStyle = '#4a2f22'; c.fill();
    circ(c, x + w / 2 + 8, groundY - 27, 3, '#ffd54f');
    const wins = [[x + 14, groundY - h + 20], [x + w - 36, groundY - h + 20], [x + 14, groundY - 78], [x + w - 36, groundY - 78]];
    wins.forEach(([wx, wy], i) => {
      rr(c, wx, wy, 22, 26, 3);
      c.fillStyle = i < litCount ? '#ffd97a' : '#274b73'; c.fill();
      rect(c, wx + 9, wy, 3, 26, 'rgba(60,40,25,0.8)');
    });
  }
  /* left house: one more window lights up; its chimney may smoke */
  house(52, 402, 128, 118, '#8a5a6b', '#5d3423', pick(2, 3));
  rect(c, 140, 222, 20, 44, '#6d4c41');
  rect(c, 136, 216, 28, 9, '#eceff1');
  if (pick(true, false)) {
    circ(c, 152, 200, 11, 'rgba(240,245,255,0.85)');
    circ(c, 164, 182, 14, 'rgba(240,245,255,0.7)');
    circ(c, 180, 162, 17, 'rgba(240,245,255,0.55)');
  }
  /* church in the middle — tower clock / window */
  rect(c, 252, 292, 110, 110, '#e8ddc8');
  tri(c, 242, 294, 372, 294, 307, 240, '#7a2436');
  tri(c, 272, 268, 342, 268, 307, 240, 'rgba(255,255,255,0.85)');
  rect(c, 282, 168, 50, 140, '#e8ddc8');
  tri(c, 274, 170, 340, 170, 307, 104, '#2e5c4a');
  line(c, 307, 104, 307, 84, '#ffd54f', 4);
  line(c, 296, 92, 318, 92, '#ffd54f', 4);
  circ(c, 307, 196, 19, '#fff8e1');
  circ(c, 307, 196, 19, 'rgba(0,0,0,0)');
  c.beginPath(); c.arc(307, 196, 19, 0, Math.PI * 2);
  c.strokeStyle = '#5d4037'; c.lineWidth = 3.4; c.stroke();
  const chA = pick(0.4, 2.6);
  line(c, 307, 196, 307 + Math.sin(chA) * 11, 196 - Math.cos(chA) * 11, '#263238', 4.4);
  line(c, 307, 196, 307, 196 - 15, '#c62828', 3.2);
  rr(c, 294, 232, 26, 44, 12); c.fillStyle = pick('#ffd97a', '#42a5f5'); c.fill();
  rect(c, 304, 232, 4, 44, 'rgba(60,40,25,0.8)');
  rr(c, 292, 348, 30, 54, 13); c.fillStyle = '#4a2f22'; c.fill();
  wreath(c, 307, 368, 13, '#ffd54f', '#4a2f22');
  /* right house */
  house(420, 402, 128, 104, '#5d7a8a', '#37474f', 3);
  /* decorated pine between church and right house — baubles may vanish */
  pineTree(c, 398, 416, 150, '#1e5c38', false);
  if (pick(true, false)) {
    const cols = ['#ef5350', '#ffd54f', '#42a5f5', '#ec407a'];
    const spots = [[398, 318], [382, 344], [414, 346], [390, 372], [408, 374], [398, 396]];
    spots.forEach(([x, y], i) => circ(c, x, y, 6, cols[i % 4]));
    star(c, 398, 292, 11, '#ffd54f');
  }
  /* frozen pond with a skater whose scarf changes colour, and a red sled */
  ell(c, 168, 420, 128, 17, '#bcd9f2');
  ell(c, 168, 418, 104, 12, '#d6eafb');
  person(c, 150, 424, '#6a1b9a', '#ffd54f', pick('#ef5350', '#26a69a'));
  rr(c, 159, 350, 12, 38, 5); c.fillStyle = pick('#ef5350', '#26a69a'); c.fill();
  rect(c, 159, 380, 12, 4, 'rgba(255,255,255,0.8)');
  line(c, 132, 424, 168, 424, 'rgba(70,110,150,0.6)', 2.4);
  const sled = pick('#c62828', '#1565c0');
  rr(c, 228, 404, 64, 10, 5); c.fillStyle = sled; c.fill();
  line(c, 234, 420, 296, 420, '#78909c', 4);
  line(c, 240, 414, 240, 420, '#78909c', 4);
  line(c, 284, 414, 284, 420, '#78909c', 4);
  c.beginPath(); c.arc(298, 414, 8, -Math.PI / 2, Math.PI / 2);
  c.strokeStyle = '#78909c'; c.lineWidth = 4; c.stroke();
  giftBox(c, 246, 380, 34, 26, '#2e7d4f', '#ffd54f');
  lampPost(c, 222, 402, 'rgb(255,205,110)');
  lampPost(c, 392, 402, pick('rgb(255,205,110)', 'rgb(120,220,255)'));
  snowman(c, 70, 434, 0.62, '#1565c0', 'bobble');
  snowfall(c, 91, 52);
}

/* ================= Level 5 — Reindeer Stable ================= */
function paintStable(c, pick) {
  skyGradient(c, '#1b2a4a', '#33507a', '#8aa8c4');
  starfield(c, 101, 60, 180);
  circ(c, 540, 54, 22, '#ffe9a8');
  circ(c, 532, 47, 4.4, '#f0d48a');
  pineTree(c, 36, 360, 170, '#173d2a', true);
  pineTree(c, 570, 366, 190, '#173d2a', true);
  snowGround(c, 356);

  /* the barn */
  rect(c, 92, 168, 416, 238, '#a93226');
  for (let x = 112; x < 508; x += 34) rect(c, x, 168, 3, 238, 'rgba(0,0,0,0.18)');
  c.beginPath();
  c.moveTo(76, 172); c.lineTo(168, 92); c.lineTo(432, 92); c.lineTo(524, 172);
  c.lineTo(492, 172); c.lineTo(416, 116); c.lineTo(184, 116); c.lineTo(108, 172);
  c.closePath(); c.fillStyle = '#6d2b20'; c.fill();
  c.beginPath();
  c.moveTo(168, 92); c.lineTo(432, 92); c.lineTo(416, 116); c.lineTo(184, 116);
  c.closePath(); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();
  rect(c, 184, 116, 232, 54, '#b03a2a');
  /* loft window with a star that may turn into a heart */
  rr(c, 272, 122, 56, 44, 6); c.fillStyle = '#4a2f22'; c.fill();
  rr(c, 278, 128, 44, 32, 4); c.fillStyle = '#ffd97a'; c.fill();
  if (pick(true, false)) star(c, 300, 144, 13, '#c62828');
  else heart(c, 300, 144, 12, '#c62828');
  stringLights(c, 100, 182, 500, 182, 40, 102, -1);
  /* big wreath on the barn wall — its bow changes colour */
  wreath(c, 300, 216, 27, pick('#ffd54f', '#42a5f5'), '#a93226');

  /* three stalls, each with a reindeer looking out */
  function reindeer(cx, topY, nose, bells) {
    /* antlers */
    for (const s of [-1, 1]) {
      line(c, cx + s * 12, topY + 16, cx + s * 34, topY - 26, '#8a6a4a', 5);
      line(c, cx + s * 24, topY - 8, cx + s * 42, topY - 14, '#8a6a4a', 4);
      line(c, cx + s * 30, topY - 18, cx + s * 34, topY - 38, '#8a6a4a', 4);
    }
    ell(c, cx - 26, topY + 26, 13, 8, '#a9714b');
    ell(c, cx + 26, topY + 26, 13, 8, '#a9714b');
    ell(c, cx, topY + 44, 27, 34, '#b9835a');
    ell(c, cx, topY + 62, 17, 17, '#e8c39a');
    circ(c, cx - 11, topY + 36, 4, '#263238');
    circ(c, cx + 11, topY + 36, 4, '#263238');
    circ(c, cx - 12.4, topY + 34.4, 1.4, '#fff');
    circ(c, cx + 9.6, topY + 34.4, 1.4, '#fff');
    circ(c, cx, topY + 56, 8.5, nose);
    circ(c, cx - 2.6, topY + 53, 2.6, 'rgba(255,255,255,0.8)');
    /* collar with bells — the bell count changes */
    c.beginPath(); c.arc(cx, topY + 66, 24, Math.PI * 0.15, Math.PI * 0.85);
    c.strokeStyle = '#c62828'; c.lineWidth = 9; c.stroke();
    for (let i = 0; i < bells; i++) {
      const a = Math.PI * (0.28 + 0.44 * (bells === 1 ? 0.5 : i / (bells - 1)));
      circ(c, cx + Math.cos(a) * 24, topY + 66 + Math.sin(a) * 24, 6, '#ffd54f');
      circ(c, cx + Math.cos(a) * 24, topY + 69 + Math.sin(a) * 24, 1.8, '#8a6410');
    }
  }
  const stallX = [118, 242, 366];
  stallX.forEach((x, i) => {
    rr(c, x, 252, 116, 118, 8); c.fillStyle = '#4a2f22'; c.fill();
    rr(c, x + 7, 259, 102, 104, 5); c.fillStyle = '#3a2a20'; c.fill();
    rect(c, x + 7, 330, 102, 33, '#c9a227');
    for (let k = 0; k < 7; k++) line(c, x + 14 + k * 15, 360, x + 22 + k * 15, 334, '#a8841c', 3);
  });
  reindeer(176, 262, pick('#e53935', '#5d4037'), 3);   /* red nose or plain */
  reindeer(300, 262, '#5d4037', pick(3, 1));           /* bell count */
  reindeer(424, 262, '#5d4037', 3);
  stallX.forEach((x) => {
    rect(c, x - 3, 344, 122, 13, '#6b4632');
    line(c, x, 344, x + 116, 370, '#6b4632', 7);
    line(c, x + 116, 344, x, 370, '#6b4632', 7);
  });
  /* name plates */
  text(c, 'DASHER', 176, 386, 14, '#ffe9b8');
  text(c, 'PRANCER', 300, 386, 14, '#ffe9b8');
  text(c, 'VIXEN', 424, 386, 14, '#ffe9b8');

  /* sleigh in front — the big parcel changes colour */
  ell(c, 150, 428, 110, 10, 'rgba(90,120,160,0.35)');
  c.beginPath();
  c.moveTo(66, 392); c.quadraticCurveTo(150, 414, 238, 390);
  c.lineTo(230, 366); c.quadraticCurveTo(150, 386, 76, 368);
  c.closePath(); c.fillStyle = '#7a2436'; c.fill();
  rect(c, 70, 360, 164, 10, '#ffd54f');
  line(c, 66, 424, 244, 424, '#90a4ae', 5);
  c.beginPath(); c.arc(248, 414, 11, -Math.PI / 2, Math.PI * 0.6);
  c.strokeStyle = '#90a4ae'; c.lineWidth = 5; c.stroke();
  line(c, 92, 398, 92, 424, '#78909c', 5);
  line(c, 208, 398, 208, 424, '#78909c', 5);
  giftBox(c, 94, 332, 48, 36, pick('#1565c0', '#ef6c00'), '#ffd54f');
  giftBox(c, 150, 338, 40, 30, '#2e7d4f', '#ef5350');
  giftBox(c, 122, 306, 34, 28, '#6a1b9a', '#fff8e1');
  /* hay bales — one may vanish */
  function hayBale(cx, cy) {
    ell(c, cx, cy, 34, 24, '#d9b23c');
    ell(c, cx, cy, 24, 16, '#c9a227');
    ell(c, cx, cy, 13, 9, '#b8911f');
    line(c, cx - 30, cy - 12, cx + 30, cy + 12, 'rgba(120,90,20,0.5)', 3);
  }
  hayBale(482, 414);
  if (pick(true, false)) hayBale(420, 424);
  /* lantern by the door — lit or dark */
  line(c, 516, 330, 516, 404, '#263238', 6);
  const lit = pick(true, false);
  if (lit) circ(c, 516, 318, 30, 'rgba(255,210,110,0.28)');
  rr(c, 503, 300, 26, 36, 6); c.fillStyle = '#263238'; c.fill();
  rr(c, 508, 306, 16, 24, 4); c.fillStyle = lit ? '#ffd97a' : '#546e7a'; c.fill();
  tri(c, 500, 302, 532, 302, 516, 288, '#263238');
  snowfall(c, 111, 44);
}

/* ================= Level 6 — Ice Rink Carnival ================= */
function paintRink(c, pick) {
  skyGradient(c, '#241b4d', '#45307a', '#9a6aa8');
  starfield(c, 121, 80, 200);
  circ(c, 70, 58, 22, '#f4f7ff');
  circ(c, 62, 51, 4.6, '#d5deee');
  /* Ferris wheel behind the rink */
  const fx = 478, fy = 168, fr = 104;
  line(c, fx, fy, fx - 58, 330, '#2b2350', 9);
  line(c, fx, fy, fx + 58, 330, '#2b2350', 9);
  c.beginPath(); c.arc(fx, fy, fr, 0, Math.PI * 2);
  c.strokeStyle = '#ffd54f'; c.lineWidth = 5; c.stroke();
  c.beginPath(); c.arc(fx, fy, fr * 0.66, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,213,79,0.55)'; c.lineWidth = 3; c.stroke();
  const cabinCols = ['#ef5350', '#42a5f5', '#66bb6a', '#ec407a', '#ffb300', '#26a69a', '#ab47bc', '#ef6c00'];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.4;
    const x = fx + Math.cos(a) * fr, y = fy + Math.sin(a) * fr;
    line(c, fx, fy, x, y, 'rgba(255,240,200,0.5)', 2.4);
    rr(c, x - 15, y - 4, 30, 24, 7); c.fillStyle = cabinCols[i]; c.fill();
    rr(c, x - 9, y + 1, 18, 10, 3); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
  }
  circ(c, fx, fy, 13, '#ef5350');
  star(c, fx, fy, 8, '#fff8e1');
  /* carousel on the left — its roof stripes change colour */
  const cx0 = 128;
  rect(c, cx0 - 6, 196, 12, 128, '#5d4037');
  const roofA = pick('#c62828', '#1565c0');
  for (let i = 0; i < 8; i++) {
    const x1 = cx0 - 104 + i * 26;
    tri(c, x1, 202, x1 + 26, 202, cx0, 116, i % 2 === 0 ? roofA : '#fff8e1');
  }
  rect(c, cx0 - 106, 198, 212, 9, '#ffd54f');
  star(c, cx0, 104, 14, '#ffd54f');
  ell(c, cx0, 330, 108, 16, '#7a2436');
  ell(c, cx0, 324, 108, 15, '#93304a');
  function carouselHorse(hx, hy, body, mane) {
    line(c, hx, 207, hx, 322, '#c9a227', 4);
    ell(c, hx, hy, 30, 16, body);
    tri(c, hx + 20, hy - 8, hx + 42, hy - 34, hx + 50, hy - 22, body);
    ell(c, hx + 46, hy - 26, 13, 8, body);
    for (let i = 0; i < 4; i++) line(c, hx + 30 - i * 3, hy - 30 + i * 6, hx + 18 - i * 3, hy - 18 + i * 6, mane, 5);
    line(c, hx - 18, hy + 12, hx - 28, hy + 34, body, 7);
    line(c, hx + 18, hy + 12, hx + 30, hy + 30, body, 7);
    rr(c, hx - 14, hy - 18, 28, 13, 5); c.fillStyle = mane; c.fill();
    circ(c, hx + 48, hy - 29, 2.4, '#263238');
  }
  carouselHorse(72, 268, '#f5f0e6', '#c62828');
  carouselHorse(168, 282, pick('#8d6e63', '#26a69a'), '#ffd54f');
  /* bunting across the top — flag colours swap */
  const flagCols = pick(['#ef5350', '#ffd54f', '#66bb6a', '#42a5f5'], ['#42a5f5', '#ec407a', '#ffb300', '#26a69a']);
  c.beginPath(); c.moveTo(0, 36);
  c.quadraticCurveTo(300, 96, 600, 30);
  c.strokeStyle = 'rgba(20,16,40,0.8)'; c.lineWidth = 2.4; c.stroke();
  for (let i = 0; i < 15; i++) {
    const t = (i + 0.5) / 15;
    const x = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * 300 + t * t * 600;
    const y = (1 - t) * (1 - t) * 36 + 2 * (1 - t) * t * 96 + t * t * 30;
    tri(c, x - 13, y, x + 13, y, x, y + 30, flagCols[i % 4]);
  }
  /* the rink */
  snowGround(c, 330, '#e8eefb');
  ell(c, 300, 392, 272, 44, '#a9cdec');
  ell(c, 300, 390, 252, 38, '#cfe6fa');
  c.beginPath(); c.ellipse(300, 390, 180, 26, 0, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.ellipse(300, 390, 96, 14, 0, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke();
  /* skaters */
  function skater(sx, sy, dress, scarfCol) {
    ell(c, sx, sy + 2, 24, 5, 'rgba(90,130,180,0.4)');
    tri(c, sx - 19, sy - 26, sx + 19, sy - 26, sx, sy - 66, dress);
    circ(c, sx, sy - 78, 12.5, '#f2c49b');
    c.beginPath(); c.arc(sx, sy - 82, 13, Math.PI, 0); c.closePath();
    c.fillStyle = dress; c.fill();
    circ(c, sx, sy - 97, 5, '#ffffff');
    rr(c, sx - 11, sy - 68, 22, 8, 4); c.fillStyle = scarfCol; c.fill();
    line(c, sx - 6, sy - 56, sx - 30, sy - 40, dress, 8);
    line(c, sx + 6, sy - 56, sx + 28, sy - 68, dress, 8);
    line(c, sx - 7, sy - 26, sx - 16, sy - 2, '#eceff1', 7);
    line(c, sx + 7, sy - 26, sx + 20, sy - 8, '#eceff1', 7);
    line(c, sx - 24, sy, sx - 6, sy, '#90a4ae', 3);
    line(c, sx + 12, sy - 6, sx + 30, sy - 6, '#90a4ae', 3);
  }
  skater(238, 402, pick('#ad1457', '#1565c0'), '#ffd54f');
  skater(392, 416, '#2e7d4f', '#fff8e1');
  person(c, 120, 428, '#ef6c00', '#37474f', '#fff8e1');
  /* balloon bunch — one balloon changes colour */
  line(c, 512, 392, 492, 322, 'rgba(40,30,60,0.7)', 2);
  line(c, 512, 392, 516, 310, 'rgba(40,30,60,0.7)', 2);
  line(c, 512, 392, 540, 326, 'rgba(40,30,60,0.7)', 2);
  ell(c, 490, 300, 19, 24, pick('#ef5350', '#7b1fa2'));
  ell(c, 518, 286, 20, 25, '#42a5f5');
  ell(c, 542, 304, 18, 23, '#66bb6a');
  ell(c, 483, 290, 5, 9, 'rgba(255,255,255,0.55)');
  ell(c, 511, 276, 5, 9, 'rgba(255,255,255,0.55)');
  /* cocoa booth sign in the middle distance */
  rect(c, 282, 322, 8, 34, '#4a2f22'); rect(c, 338, 322, 8, 34, '#4a2f22');
  rr(c, 268, 268, 92, 58, 8); c.fillStyle = '#5d3423'; c.fill();
  rr(c, 274, 274, 80, 46, 6); c.fillStyle = '#7a4a2e'; c.fill();
  text(c, 'COCOA', 314, 290, 19, '#ffe9b8');
  if (pick(true, false)) {
    rr(c, 300, 300, 24, 16, 4); c.fillStyle = '#fff8e1'; c.fill();
    c.beginPath(); c.arc(328, 308, 7, -Math.PI / 2, Math.PI / 2);
    c.strokeStyle = '#fff8e1'; c.lineWidth = 4; c.stroke();
    rect(c, 300, 300, 24, 5, '#6d4c41');
  } else {
    star(c, 312, 308, 11, '#ffd54f');
  }
  pineTree(c, 36, 430, 130, '#1e4d34', true);
  snowman(c, 566, 434, 0.66, '#ad1457', 'bobble');
  snowfall(c, 131, 42);
}

/* ---------- level catalogue: painter + difference list ---------- */
/* x, y = centre in picture space; r = generous click radius. */
const LEVELS = [
  {
    name: 'Christmas Market', seconds: 100, paint: paintMarket,
    diffs: [
      { x: 300, y: 104, r: 40, label: 'The tree topper: gold star or red bow' },
      { x: 110, y: 252, r: 52, label: 'The sweets stall awning changes colour' },
      { x: 490, y: 322, r: 42, label: 'A gingerbread sign hangs on the cocoa stall' },
      { x: 300, y: 252, r: 36, label: 'The big bauble in the tree changes colour' },
      { x: 272, y: 388, r: 42, label: 'The tall parcel by the tree changes colour' },
      { x: 368, y: 360, r: 42, label: "The snowman's scarf changes colour" },
      { x: 528, y: 58, r: 40, label: 'Full moon or crescent moon' },
    ],
  },
  {
    name: 'Toy Workshop', seconds: 105, paint: paintWorkshop,
    diffs: [
      { x: 76, y: 182, r: 42, label: 'A snowman peeks through the window' },
      { x: 269, y: 118, r: 44, label: "The teddy bear's bow changes colour" },
      { x: 340, y: 120, r: 42, label: 'The striped ball changes colour' },
      { x: 512, y: 108, r: 48, label: 'The wall clock tells a different time' },
      { x: 298, y: 218, r: 44, label: 'The last train carriage and its cargo change' },
      { x: 177, y: 248, r: 44, label: 'The desk lamp shade changes colour' },
      { x: 330, y: 262, r: 46, label: "The rocking horse's saddle changes colour" },
    ],
  },
  {
    name: 'Gingerbread Bakery', seconds: 105, paint: paintBakery,
    diffs: [
      { x: 222, y: 144, r: 36, label: 'The left sign emblem: star or heart' },
      { x: 378, y: 144, r: 36, label: 'The right sign emblem: star or heart' },
      { x: 316, y: 262, r: 42, label: 'A cupcake frosting changes colour' },
      { x: 263, y: 320, r: 42, label: 'A jar of sweets changes colour' },
      { x: 420, y: 312, r: 42, label: 'A cat sits in the bakery window' },
      { x: 470, y: 348, r: 44, label: 'A candy cane stands by the door' },
      { x: 92, y: 376, r: 46, label: "The gingerbread person's buttons change colour" },
    ],
  },
  {
    name: 'Snowy Village', seconds: 110, paint: paintVillage,
    diffs: [
      { x: 166, y: 182, r: 44, label: 'Chimney smoke drifts over the pink house' },
      { x: 94, y: 330, r: 50, label: 'One more window lights up in the pink house' },
      { x: 307, y: 196, r: 40, label: 'The church clock tells a different time' },
      { x: 307, y: 254, r: 40, label: 'The church window glows gold or blue' },
      { x: 398, y: 352, r: 50, label: 'The village pine is decorated, or bare' },
      { x: 150, y: 352, r: 44, label: "The skater's scarf changes colour" },
      { x: 260, y: 400, r: 46, label: 'The sled changes colour' },
    ],
  },
  {
    name: 'Reindeer Stable', seconds: 110, paint: paintStable,
    diffs: [
      { x: 300, y: 144, r: 40, label: 'The loft window shows a star or a heart' },
      { x: 300, y: 216, r: 42, label: 'The barn wreath bow changes colour' },
      { x: 176, y: 318, r: 46, label: 'Dasher has a glowing red nose, or not' },
      { x: 300, y: 344, r: 44, label: "Prancer's collar bells: three or one" },
      { x: 118, y: 350, r: 44, label: 'The big sleigh parcel changes colour' },
      { x: 420, y: 424, r: 42, label: 'An extra hay bale by the stable' },
      { x: 516, y: 318, r: 42, label: 'The yard lantern is lit, or dark' },
    ],
  },
  {
    name: 'Ice Rink Carnival', seconds: 115, paint: paintRink,
    diffs: [
      { x: 128, y: 162, r: 58, label: 'The carousel roof stripes change colour' },
      { x: 168, y: 282, r: 48, label: 'A carousel horse changes colour' },
      { x: 300, y: 66, r: 54, label: 'The bunting flags change colours' },
      { x: 238, y: 356, r: 48, label: "The skater's dress changes colour" },
      { x: 314, y: 296, r: 46, label: 'The cocoa sign shows a mug or a star' },
      { x: 490, y: 300, r: 42, label: 'A balloon changes colour' },
    ],
  },
];
