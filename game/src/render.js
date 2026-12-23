// All drawing: the coastal circuit, karts with helmets and shadows, item
// crates, boost chevrons, particles and the minimap. Pure canvas, no assets.
import { CENTER, ROAD_HALF, WORLD, TREES, FLOWERS, ROCKS, POND, CUT, PADS, STAND, TENTS, pointAt } from './track.js';

function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
}

function drawGround(ctx, cam, t) {
  const g = ctx.createLinearGradient(0, cam.y - 400, 0, cam.y + 900);
  g.addColorStop(0, '#7cc46a'); g.addColorStop(1, '#57a34e');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 800, cam.y - 500, 1600, 1000);
  // mown stripes
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = Math.floor((cam.x - 800) / 160) * 160; x < cam.x + 800; x += 320)
    ctx.fillRect(x, cam.y - 500, 160, 1000);
  // pond with a moving glint
  ctx.fillStyle = '#4fa8c9';
  ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#79c4de';
  ctx.beginPath(); ctx.ellipse(POND.x - 40, POND.y - 30, POND.rx * 0.72, POND.ry * 0.66, 0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, 60 + i * 55 + Math.sin(t * 1.4 + i) * 8, 34 + i * 30, 0.3, 0.4, 2.4);
    ctx.stroke();
  }
  // the clover cut (dirt shortcut)
  ctx.save();
  ctx.translate(CUT.x, CUT.y); ctx.rotate(CUT.rot);
  ctx.fillStyle = '#c9a15f';
  ctx.beginPath(); ctx.ellipse(0, 0, CUT.rx, CUT.ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#b98f4c';
  ctx.beginPath(); ctx.ellipse(0, 0, CUT.rx * 0.8, CUT.ry * 0.62, 0, 0, 7); ctx.fill();
  ctx.restore();
  for (const f of FLOWERS) {
    if (Math.abs(f.x - cam.x) > 760 || Math.abs(f.y - cam.y) > 470) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, 7); ctx.fill();
  }
  for (const r of ROCKS) {
    if (Math.abs(r.x - cam.x) > 760 || Math.abs(r.y - cam.y) > 470) continue;
    ctx.fillStyle = '#9aa0a3';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#b7bcbe';
    ctx.beginPath(); ctx.ellipse(r.x - r.r * 0.25, r.y - r.r * 0.25, r.r * 0.55, r.r * 0.4, 0.4, 0, 7); ctx.fill();
  }
}

function drawRoad(ctx) {
  ctx.lineJoin = ctx.lineCap = 'round';
  // gravel shoulder, then red/white kerbs, then tarmac
  path(ctx, CENTER);
  ctx.strokeStyle = '#d8c493'; ctx.lineWidth = ROAD_HALF * 2 + 44; ctx.stroke();
  path(ctx, CENTER);
  ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = ROAD_HALF * 2 + 18; ctx.stroke();
  path(ctx, CENTER);
  ctx.strokeStyle = '#d63c2f'; ctx.lineWidth = ROAD_HALF * 2 + 18;
  ctx.setLineDash([46, 46]); ctx.stroke(); ctx.setLineDash([]);
  path(ctx, CENTER);
  ctx.strokeStyle = '#4b4f57'; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  path(ctx, CENTER);
  ctx.strokeStyle = '#565b64'; ctx.lineWidth = ROAD_HALF * 2 - 26; ctx.stroke();
  // edge lines + centre dashes
  for (const side of [-ROAD_HALF + 10, ROAD_HALF - 10]) {
    ctx.beginPath();
    CENTER.forEach((p, i) => {
      const q = CENTER[(i + 1) % CENTER.length];
      const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
      const x = p.x + Math.cos(a) * side, y = p.y + Math.sin(a) * side;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.stroke();
  }
  path(ctx, CENTER);
  ctx.strokeStyle = 'rgba(255,217,77,0.8)'; ctx.lineWidth = 6;
  ctx.setLineDash([34, 40]); ctx.stroke(); ctx.setLineDash([]);
  // start/finish checker band
  const p = pointAt(0), a = p.angle;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
  const cell = (ROAD_HALF * 2) / 8;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#20242a' : '#f5f2ea';
    ctx.fillRect(-cell / 2 + r * cell - cell / 2, -ROAD_HALF + c * cell, cell, cell);
  }
  ctx.restore();
  // boost pads
  for (const pad of PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(38,190,230,0.3)';
    ctx.fillRect(-52, -62, 104, 124);
    ctx.strokeStyle = '#37d5f2'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    for (const dx of [-30, 2, 34]) {
      ctx.beginPath();
      ctx.moveTo(dx - 16, -38); ctx.lineTo(dx + 16, 0); ctx.lineTo(dx - 16, 38);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawScenery(ctx, cam, t) {
  // grandstand: striped roof, crowd dots, banner
  ctx.save(); ctx.translate(STAND.x, STAND.y); ctx.rotate(STAND.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-176, -64, 360, 128);
  ctx.fillStyle = '#e8e0cd'; ctx.fillRect(-180, -72, 360, 128);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = ['#e8452c', '#2c7be8', '#ffd94d', '#37b06a', '#ff8fb2'][i % 5];
    ctx.beginPath();
    ctx.arc(-166 + (i % 30) * 11.5, -52 + Math.floor(i / 30) * 26 + Math.sin(t * 5 + i) * 2, 4.6, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#c93a2c'; ctx.fillRect(-190, -96, 380, 30);
  ctx.fillStyle = '#fff'; ctx.font = '900 21px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('PEPPERWIND GRAND PRIX', 0, -74);
  ctx.restore();
  // pit tents
  TENTS.forEach((tent, i) => {
    ctx.save(); ctx.translate(tent.x, tent.y); ctx.rotate(tent.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(6, 10, 74, 46, 0, 0, 7); ctx.fill();
    ctx.fillStyle = ['#2c7be8', '#e8a02c', '#37b06a'][i % 3];
    ctx.beginPath();
    ctx.moveTo(-72, 38); ctx.lineTo(0, -52); ctx.lineTo(72, 38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(-24, 38); ctx.lineTo(0, -52); ctx.lineTo(24, 38); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  for (const tree of TREES) {
    if (Math.abs(tree.x - cam.x) > 780 || Math.abs(tree.y - cam.y) > 490) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(tree.x + 10, tree.y + 12, tree.r, tree.r * 0.62, 0, 0, 7); ctx.fill();
    ctx.fillStyle = tree.tone > 0.9 ? '#e8873a' : tree.tone > 0.6 ? '#2f7d3c' : '#3c9448';
    ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.r, 0, 7); ctx.fill();
    ctx.fillStyle = tree.tone > 0.9 ? '#f2a65a' : '#55b364';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.32, tree.y - tree.r * 0.32, tree.r * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.45, tree.y - tree.r * 0.48, tree.r * 0.26, 0, 7); ctx.fill();
  }
}

export function drawCrates(ctx, crates, t) {
  for (const c of crates) {
    if (c.ready > 0) continue;
    const bob = Math.sin(t * 3.2 + c.x * 0.01) * 4;
    ctx.save(); ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 20 - bob, 24, 8, 0, 0, 7); ctx.fill();
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, 'rgba(255,225,120,0.85)');
    glow.addColorStop(1, 'rgba(255,225,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(t * 2 + c.y * 0.01) * 0.14);
    ctx.fillStyle = '#ffb52e';
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c93a2c';
    ctx.font = '1000 30px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function drawSlicks(ctx, slicks) {
  for (const s of slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(120,210,240,0.75)';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, s.rot, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, r] of [[-14, -6, 8], [8, 4, 11], [20, -8, 6], [-2, 10, 6]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawKart(ctx, k, t) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 34, 21, 0, 0, 7); ctx.fill();
  if (k.draft > 0.12) { // slipstream wind lines, longer as the charge builds
    const charge = Math.min(1, k.draft / 1.1);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + charge * 0.5})`;
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const side of [-30, -17, 17, 30]) {
      const len = 34 + charge * 58 + Math.sin(t * 30 + side) * 7;
      ctx.beginPath();
      ctx.moveTo(38, side);
      ctx.lineTo(38 - len, side * 1.12);
      ctx.stroke();
    }
  }
  if (k.boost > 0) { // pepper flames
    const fl = 26 + Math.sin(t * 42 + k.x) * 9;
    const fg = ctx.createLinearGradient(-30, 0, -30 - fl, 0);
    fg.addColorStop(0, '#fff3a0'); fg.addColorStop(0.45, '#ff9a2e'); fg.addColorStop(1, 'rgba(230,60,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-28, -9); ctx.lineTo(-30 - fl, 0); ctx.lineTo(-28, 9); ctx.closePath(); ctx.fill();
  }
  // tyres
  ctx.fillStyle = '#1d2026';
  for (const [x, y] of [[18, -19], [18, 19], [-19, -20], [-19, 20]]) {
    ctx.beginPath(); ctx.roundRect(x - 9, y - 6, 18, 12, 4); ctx.fill();
  }
  ctx.fillStyle = '#3c4149';
  for (const [x, y] of [[18, -19], [18, 19], [-19, -20], [-19, 20]]) {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  }
  // body, nose and side pods
  ctx.fillStyle = k.color;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(30, -13, 12, -15);
  ctx.lineTo(-14, -17); ctx.quadraticCurveTo(-30, -15, -30, 0);
  ctx.quadraticCurveTo(-30, 15, -14, 17); ctx.lineTo(12, 15);
  ctx.quadraticCurveTo(30, 13, 34, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(19, 0, 13, 7.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.font = '1000 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.number), 19, 1);
  // rear wing
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.roundRect(-36, -20, 9, 40, 3); ctx.fill();
  // seat + driver + helmet
  ctx.fillStyle = '#262a31';
  ctx.beginPath(); ctx.ellipse(-7, 0, 13, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.suit;
  ctx.beginPath(); ctx.ellipse(-3, 0, 9, 8.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(2, 0, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.ellipse(6.5, 0, 4.6, 6.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.roundRect(-2, -9.5, 5, 19, 2); ctx.fill();
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(120,220,255,0.9)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(120,220,255,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(t * 6) * 3, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (k.spin > 0) {
    ctx.fillStyle = '#ffd94d'; ctx.font = '20px system-ui';
    ctx.fillText('✦', -16, -26); ctx.fillText('✦', 14, -30); ctx.fillText('✦', 0, -38);
  }
  ctx.restore();
  if (k.isPlayer) { // bouncing marker so you never lose yourself in the pack
    const bob = Math.sin(t * 5) * 5;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - 52 + bob); ctx.lineTo(k.x - 12, k.y - 72 + bob);
    ctx.lineTo(k.x + 12, k.y - 72 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, state, t) {
  const cam = state.camera;
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, cam, t);
  drawRoad(ctx);
  drawSlicks(ctx, state.slicks);
  drawCrates(ctx, state.crates, t);
  drawScenery(ctx, cam, t);
  drawParticles(ctx, state.particles);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, t);
  ctx.restore();
  drawMinimap(ctx, state);
}

function drawMinimap(ctx, state) {
  const w = 196, h = 128, x0 = 1280 - w - 18, y0 = 720 - h - 104;
  ctx.save();
  ctx.fillStyle = 'rgba(16,34,24,0.66)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 14); ctx.fill();
  const sx = v => x0 + 10 + (v / WORLD.w) * (w - 20);
  const sy = v => y0 + 8 + (v / WORLD.h) * (h - 16);
  ctx.beginPath();
  CENTER.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath();
  ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#4b4f57'; ctx.lineWidth = 4; ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.isPlayer ? '#ffd94d' : k.color;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = k.isPlayer ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.4, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
