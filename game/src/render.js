// Rendering: sunset sky and mesas, the pseudo-3D canyon road, roadside scenery,
// rival karts, items, and the full race HUD (position, lap, item, speed, minimap).
import { VIEW, SEG_LEN, ROAD_WIDTH, DRAW_SEGMENTS, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, MAX_SPEED, PALETTE, ITEMS, LAPS_TO_WIN } from './config.js';
import { segmentAt, wrapZ } from './track.js';
import { drawKart, drawItemCrate, drawDustDevil, drawTumbleweed } from './karts.js';
import { ordinal } from './race.js';

const W = VIEW.width, H = VIEW.height;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * W / 2);
}
function percentRemaining(n, total) { return (n % total) / total; }
function interpolate(a, b, t) { return a + (b - a) * t; }

function drawSky(ctx, skyOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.8, PALETTE.skyLow);
  grad.addColorStop(1, '#ffb36b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // low sun with halo
  const sunX = W * 0.5 - (skyOffset * 0.35 % W), sunY = H * 0.335;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,217,122,0.95)');
  halo.addColorStop(0.25, 'rgba(255,160,80,0.55)');
  halo.addColorStop(1, 'rgba(255,140,66,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 60, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 47, 0, Math.PI * 2); ctx.fill();
  // birds
  ctx.strokeStyle = 'rgba(59,29,94,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 263 + time * 14) % (W + 120)) - 60;
    const by = 92 + i * 26 + Math.sin(time * 2 + i) * 5;
    const flap = Math.sin(time * 7 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
  drawMesaLayer(ctx, skyOffset * 0.55, H * 0.535, 96, PALETTE.mesaFar, 0);
  drawMesaLayer(ctx, skyOffset, H * 0.575, 68, PALETTE.mesaNear, 340);
}
function drawMesaLayer(ctx, offset, baseY, height, colour, seed) {
  ctx.fillStyle = colour;
  const widths = [300, 190, 420, 240, 350, 210, 460, 260];
  const heights = [0.72, 1, 0.58, 0.9, 0.66, 1, 0.52, 0.84];
  let x = -((offset + seed) % 640) - 320;
  let i = Math.floor((offset + seed) / 320) % widths.length;
  while (x < W + 80) {
    const w = widths[(i + widths.length) % widths.length];
    const h = height * heights[(i + heights.length) % heights.length];
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + w * 0.16, baseY - h);
    ctx.lineTo(x + w * 0.84, baseY - h);
    ctx.lineTo(x + w, baseY);
    ctx.closePath(); ctx.fill();
    // strata line
    ctx.fillStyle = 'rgba(255,179,107,0.20)';
    ctx.fillRect(x + w * 0.13, baseY - h * 0.62, w * 0.74, 5);
    ctx.fillStyle = colour;
    x += w * 0.82; i++;
  }
}

function drawScenery(ctx, kind, x, groundY, scale, time) {
  const s = scale * 300000; // a rough world-size unit in pixels
  if (s < 3) return;
  ctx.save();
  ctx.translate(x, groundY);
  if (kind === 'cactus') {
    ctx.fillStyle = '#1e7a5a';
    const w = s * 0.16, h = s * 1.05;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, w / 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-w * 1.5, -h * 0.72, w * 0.8, h * 0.34, w * 0.4); ctx.fill();
    ctx.beginPath(); ctx.roundRect(w * 0.7, -h * 0.86, w * 0.8, h * 0.4, w * 0.4); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -h - s * 0.02, s * 0.05, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8a4b3a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0); ctx.lineTo(-s * 0.24, -s * 0.5); ctx.lineTo(s * 0.12, -s * 0.66);
    ctx.lineTo(s * 0.44, -s * 0.22); ctx.lineTo(s * 0.4, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,150,0.35)';
    ctx.beginPath();
    ctx.moveTo(-s * 0.24, -s * 0.5); ctx.lineTo(s * 0.12, -s * 0.66); ctx.lineTo(s * 0.1, -s * 0.2); ctx.lineTo(-s * 0.16, -s * 0.14);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'shrub') {
    ctx.strokeStyle = '#5c6e35'; ctx.lineWidth = Math.max(1.5, s * 0.045); ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(i * s * 0.14, -s * 0.3, i * s * 0.24, -s * (0.42 - Math.abs(i) * 0.05));
      ctx.stroke();
    }
  } else if (kind === 'bones') {
    ctx.strokeStyle = '#f3e5cf'; ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc((i - 1.5) * s * 0.2, 0, s * 0.3, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  } else if (kind === 'signpost') {
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-s * 0.035, -s * 0.78, s * 0.07, s * 0.78);
    ctx.fillStyle = '#a9743f';
    ctx.save(); ctx.rotate(-0.06);
    ctx.fillRect(-s * 0.34, -s * 0.82, s * 0.68, s * 0.2);
    ctx.restore();
    ctx.fillStyle = '#fff3d6';
    ctx.font = `bold ${Math.max(6, s * 0.13)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('GP →', 0, -s * 0.67);
  } else if (kind === 'windmill') {
    ctx.strokeStyle = '#4a2c3a'; ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, 0); ctx.lineTo(0, -s * 1.7); ctx.lineTo(s * 0.3, 0);
    ctx.moveTo(-s * 0.18, -s * 0.85); ctx.lineTo(s * 0.18, -s * 0.85);
    ctx.stroke();
    ctx.save(); ctx.translate(0, -s * 1.7); ctx.rotate(time * 0.9);
    ctx.fillStyle = 'rgba(255,232,201,0.92)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(s * 0.09, -s * 0.52); ctx.lineTo(-s * 0.09, -s * 0.52);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'arch') {
    const w = s * 3.1, h = s * 1.55;
    ctx.fillStyle = '#9c4a34';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h * 0.72);
    ctx.quadraticCurveTo(0, -h * 1.28, w / 2, -h * 0.72);
    ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.36, 0);
    ctx.lineTo(w * 0.36, -h * 0.62);
    ctx.quadraticCurveTo(0, -h * 0.98, -w * 0.36, -h * 0.62);
    ctx.lineTo(-w * 0.36, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,150,0.28)';
    ctx.fillRect(-w / 2, -h * 0.72, w, s * 0.07);
  } else if (kind === 'gantry') {
    const w = s * 3.3, h = s * 1.62;
    ctx.fillStyle = '#241128';
    ctx.fillRect(-w / 2 - s * 0.07, -h, s * 0.14, h);
    ctx.fillRect(w / 2 - s * 0.07, -h, s * 0.14, h);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#e63946'); grad.addColorStop(0.5, '#fb8500'); grad.addColorStop(1, '#e63946');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-w / 2 - s * 0.14, -h - s * 0.34, w + s * 0.28, s * 0.4, s * 0.06); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.font = `900 ${Math.max(8, s * 0.24)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('CINDER CANYON GP', 0, -h - s * 0.045);
    // chequered bunting under the banner
    const cell = s * 0.13;
    for (let i = 0; i < Math.floor(w / cell); i++) {
      ctx.fillStyle = i % 2 ? '#241128' : '#fff3d6';
      ctx.fillRect(-w / 2 + i * cell, -h + s * 0.06, cell, cell * 0.8);
    }
  } else if (kind === 'shortcutSign') {
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-s * 0.04, -s * 0.9, s * 0.08, s * 0.9);
    ctx.fillStyle = '#1d9e8f';
    ctx.beginPath(); ctx.roundRect(-s * 0.52, -s * 1.28, s * 1.04, s * 0.42, s * 0.06); ctx.fill();
    ctx.strokeStyle = '#eafff8'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.max(7, s * 0.19)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SHORTCUT →', 0, -s * 0.99);
  }
  ctx.restore();
}

function renderSegment(ctx, race, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const light = seg.colour === 0;
  // sand
  ctx.fillStyle = light ? PALETTE.sandLight : PALETTE.sandDark;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w / 7.5, r2 = p2.w / 7.5;
  // dry-riverbed shortcut chute on the right
  if (seg.index >= race.track.shortcutStart && seg.index <= race.track.shortcutEnd) {
    polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 2.05, p1.y, p2.x + p2.w * 2.05, p2.y, p2.x + p2.w, p2.y,
      light ? '#f2c184' : '#eab078');
    polygon(ctx, p1.x + p1.w * 2.05, p1.y, p1.x + p1.w * 2.16, p1.y, p2.x + p2.w * 2.16, p2.y, p2.x + p2.w * 2.05, p2.y, '#8a4b3a');
  }
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y,
    light ? PALETTE.kerbCream : PALETTE.kerbCoral);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y,
    light ? PALETTE.kerbCream : PALETTE.kerbCoral);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    light ? PALETTE.asphaltLight : PALETTE.asphaltDark);
  // start / finish chequers
  if (seg.index <= 1) {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * c) / cols, fx2 = p1.x - p1.w + (2 * p1.w * (c + 1)) / cols;
      const gx1 = p2.x - p2.w + (2 * p2.w * c) / cols, gx2 = p2.x - p2.w + (2 * p2.w * (c + 1)) / cols;
      polygon(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, (c + seg.index) % 2 ? '#241128' : '#fff3d6');
    }
  } else if (light) {
    const l1 = p1.w / 42, l2 = p2.w / 42;
    polygon(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, PALETTE.lane);
    for (const lane of [-0.5, 0.5]) {
      polygon(ctx, p1.x + lane * p1.w - l1 * 0.7, p1.y, p1.x + lane * p1.w + l1 * 0.7, p1.y,
        p2.x + lane * p2.w + l2 * 0.7, p2.y, p2.x + lane * p2.w - l2 * 0.7, p2.y, 'rgba(255,243,214,0.55)');
    }
  }
  if (seg.fog > 0) {
    ctx.fillStyle = `rgba(255,150,90,${seg.fog})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

export function renderRace(ctx, race, view) {
  const { time, skyOffset, particles } = view;
  const player = race.player;
  drawSky(ctx, skyOffset, time);

  const camZ = wrapZ(race.track, player.z - PLAYER_Z);
  const baseSegment = segmentAt(race.track, camZ);
  const basePercent = percentRemaining(camZ, SEG_LEN);
  const playerSegment = segmentAt(race.track, player.z);
  const playerPercent = percentRemaining(player.z, SEG_LEN);
  const playerY = interpolate(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  let maxY = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const segments = race.track.segments;
  const total = segments.length;

  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = segments[(baseSegment.index + n) % total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_SEGMENTS, 2.4) * 0.62;
    seg.clip = maxY;
    project(seg.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ - (seg.looped ? race.track.length : 0));
    project(seg.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ - (seg.looped ? race.track.length : 0));
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, race, seg);
    maxY = seg.p1.screen.y;
  }

  // Sprites, crates, hazards, rivals — far to near, clipped by hill crests.
  for (let n = DRAW_SEGMENTS - 1; n >= 0; n--) {
    const seg = segments[(baseSegment.index + n) % total];
    const scale = seg.p1.screen.scale;
    if (!scale || seg.p1.camera.z <= CAMERA_DEPTH) continue;
    const clipH = seg.clip;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, clipH); ctx.clip();
    for (const sprite of seg.sprites) {
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * W / 2;
      drawScenery(ctx, sprite.kind, destX, seg.p1.screen.y, scale, time);
    }
    for (const crate of seg.crates) {
      if (time < crate.takenUntil) continue;
      const destX = seg.p1.screen.x + scale * crate.lane * ROAD_WIDTH * W / 2;
      const size = scale * 150000;
      if (size > 4) drawItemCrate(ctx, destX, seg.p1.screen.y - size * 0.85, size, time + crate.lane);
    }
    for (const hz of race.hazards) {
      if (segmentAt(race.track, hz.z).index !== seg.index) continue;
      const destX = seg.p1.screen.x + scale * hz.lane * ROAD_WIDTH * W / 2;
      drawTumbleweed(ctx, destX, seg.p1.screen.y, scale * 120000, time);
    }
    for (const proj of race.projectiles) {
      if (segmentAt(race.track, wrapZ(race.track, proj.z)).index !== seg.index) continue;
      const destX = seg.p1.screen.x + scale * proj.lane * ROAD_WIDTH * W / 2;
      drawDustDevil(ctx, destX, seg.p1.screen.y, scale * 170000, time);
    }
    for (const rival of race.rivals) {
      if (segmentAt(race.track, rival.z).index !== seg.index) continue;
      const pct = percentRemaining(rival.z, SEG_LEN);
      const scaleR = interpolate(seg.p1.screen.scale, seg.p2.screen.scale, pct);
      const destX = interpolate(seg.p1.screen.x, seg.p2.screen.x, pct) + scaleR * rival.x * ROAD_WIDTH * W / 2;
      const destY = interpolate(seg.p1.screen.y, seg.p2.screen.y, pct);
      const kartW = scaleR * 330000;
      if (kartW < 6) continue;
      drawKart(ctx, rival, destX, destY, kartW, {
        steer: rival.steer, time,
        spinning: time < rival.spinUntil,
        spinAngle: time < rival.spinUntil ? (rival.spinUntil - time) * 9 : 0,
        shield: rival.shield, flash: time < rival.flashUntil && Math.floor(time * 14) % 2 === 0,
        bounce: Math.sin(time * 17 + rival.wobble) * kartW * 0.008 * (rival.speed / MAX_SPEED),
      });
      if (kartW > 96) {
        ctx.font = `900 ${Math.min(19, kartW * 0.11)}px Verdana, "DejaVu Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(36,17,40,0.75)';
        const label = `${rival.place || ''} ${rival.name}`;
        ctx.strokeText(label, destX, destY - kartW * 0.98);
        ctx.fillStyle = '#fff3d6';
        ctx.fillText(label, destX, destY - kartW * 0.98);
      }
    }
    ctx.restore();
  }

  // Particles (drift sparks, dust, confetti) in screen space.
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.fillStyle = pt.colour;
    if (pt.shape === 'rect') {
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Player kart, large in the lower centre.
  const speedPct = player.speed / MAX_SPEED;
  const kartW = 288;
  const kartX = W / 2 + player.steer * 26;
  const kartY = H - 26 + Math.sin(time * 19) * 2.2 * speedPct;
  drawKart(ctx, player, kartX, kartY, kartW, {
    steer: player.steer * (player.drifting ? 1.7 : 1), time, tilt: player.drifting ? player.steer * 0.11 : player.steer * 0.03,
    boosting: time < player.boostUntil,
    spinning: time < player.spinUntil,
    spinAngle: time < player.spinUntil ? (player.spinUntil - time) * 9 : 0,
    shield: player.shield,
    flash: time < player.invulnerableUntil && time >= player.spinUntil && Math.floor(time * 14) % 2 === 0,
  });

  drawHud(ctx, race, view);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(36,17,40,0.66)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, race, view) {
  const { time } = view;
  if (race.phase === 'title') { drawTitle(ctx, time); return; }
  const player = race.player;
  ctx.textAlign = 'left';
  // Position + lap, top left — readable shrunk.
  panel(ctx, 22, 20, 252, 118);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 54px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText(`${ordinal(race.position)}`, 40, 76);
  ctx.font = '700 24px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('/ 8', 148, 76);
  ctx.font = '900 31px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillStyle = race.lap >= LAPS_TO_WIN ? '#ff8fab' : '#7bf1d3';
  ctx.fillText(`LAP ${Math.min(race.lap, LAPS_TO_WIN)} / ${LAPS_TO_WIN}`, 40, 120);

  // Minimap + clock, top right.
  panel(ctx, W - 238, 20, 216, 196);
  const outline = race.track.outline;
  const mx = W - 216, my = 40, mw = 172, mh = 128;
  ctx.strokeStyle = 'rgba(255,243,214,0.9)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((p, i) => {
    const px = mx + p.x * mw, py = my + p.y * mh;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a3a5e'; ctx.lineWidth = 3.4; ctx.stroke();
  for (const racer of race.racers) {
    const p = outline[segmentAt(race.track, racer.z).index];
    ctx.fillStyle = racer.body;
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = racer.index === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.arc(mx + p.x * mw, my + p.y * mh, racer.index === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 21px Verdana, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(formatTime(race.raceTime), W - 130, 202);
  ctx.textAlign = 'left';

  // Item slot, bottom left.
  panel(ctx, 22, H - 138, 196, 116);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 19px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText('ITEM  [E]', 40, H - 104);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.font = '52px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(item.icon, 40, H - 42);
    ctx.fillStyle = '#fff3d6';
    ctx.font = '900 17px Verdana, "DejaVu Sans", sans-serif';
    const words = item.label.split(' ');
    ctx.fillText(words[0], 108, H - 66);
    if (words[1]) ctx.fillText(words.slice(1).join(' '), 108, H - 44);
  } else {
    ctx.fillStyle = 'rgba(255,243,214,0.55)';
    ctx.font = '700 20px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(player.shield ? '🛡 SHIELD UP' : 'grab a crate!', 40, H - 52);
  }

  // Speed + drift meter, bottom right.
  panel(ctx, W - 250, H - 138, 228, 116);
  const kmh = Math.round((player.speed / MAX_SPEED) * 168);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 52px Verdana, "DejaVu Sans", sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, W - 96, H - 72);
  ctx.font = '700 20px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('km/h', W - 40, H - 72);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,243,214,0.25)';
  ctx.beginPath(); ctx.roundRect(W - 230, H - 52, 188, 15, 7); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.6);
  ctx.fillStyle = charge < 0.4 ? '#7bf1d3' : charge < 0.75 ? '#ffd166' : '#ff5d8f';
  if (charge > 0.01) { ctx.beginPath(); ctx.roundRect(W - 230, H - 52, 188 * charge, 15, 7); ctx.fill(); }
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 15px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText(player.drifting ? 'DRIFT! release for boost' : 'DRIFT [Space]', W - 230, H - 60 + 0);
  if (race.inShortcut) {
    ctx.fillStyle = '#7bf1d3'; ctx.font = '900 22px Verdana, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('RIVERBED SHORTCUT!', W / 2, H - 168);
    ctx.textAlign = 'left';
  }

  // Centre banner / countdown.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = race.countdown < 0.6 ? '#2a9d8f' : race.countdown < 3.6 - i ? '#e63946' : 'rgba(36,17,40,0.6)';
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 90, 178, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.font = '900 92px Verdana, "DejaVu Sans", sans-serif';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(36,17,40,0.8)';
    const label = n >= 1 ? `${n}` : 'GO!';
    ctx.strokeText(label, W / 2, 330);
    ctx.fillStyle = '#ffd97a'; ctx.fillText(label, W / 2, 330);
    ctx.font = '700 24px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#fff3d6';
    ctx.fillText('Hold W — release on GO for a rocket start!', W / 2, 372);
    ctx.textAlign = 'left';
  } else if (race.banner && time < race.bannerUntil) {
    ctx.textAlign = 'center';
    ctx.font = '900 76px Verdana, "DejaVu Sans", sans-serif';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(36,17,40,0.85)';
    ctx.strokeText(race.banner, W / 2, 210);
    ctx.fillStyle = race.banner.includes('FINAL') ? '#ff8fab' : '#ffd97a';
    ctx.fillText(race.banner, W / 2, 210);
    ctx.textAlign = 'left';
  }

  if (race.phase === 'finished') drawResults(ctx, race);
  if (view.paused) {
    ctx.fillStyle = 'rgba(36,17,40,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.font = '900 64px Verdana, "DejaVu Sans", sans-serif'; ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '700 24px Verdana, "DejaVu Sans", sans-serif'; ctx.fillText('P or Esc to resume · R to restart', W / 2, H / 2 + 48);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(36,17,40,0.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 104px Verdana, "DejaVu Sans", sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(36,17,40,0.9)';
  ctx.strokeText('CINDER CANYON', W / 2, 196);
  const grad = ctx.createLinearGradient(0, 110, 0, 210);
  grad.addColorStop(0, '#ffd97a'); grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  ctx.fillText('CINDER CANYON', W / 2, 196);
  ctx.font = '900 58px Verdana, "DejaVu Sans", sans-serif';
  ctx.strokeText('G R A N D   P R I X', W / 2, 264);
  ctx.fillStyle = '#7bf1d3';
  ctx.fillText('G R A N D   P R I X', W / 2, 264);
  ctx.font = '700 27px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText('8 karts · 3 laps · drift the Serpentine · cut the riverbed', W / 2, 316);
  const pulse = 1 + Math.sin(time * 4) * 0.035;
  ctx.save(); ctx.translate(W / 2, 640); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(-230, -42, 460, 84, 20); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 38px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText('▶  START RACE', 0, 14);
  ctx.restore();
  ctx.font = '700 23px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText('WASD / Arrows drive · Space drift · E or Click item · R restart · P pause', W / 2, 722);
  ctx.textAlign = 'left';
}

function drawResults(ctx, race) {
  panel(ctx, W / 2 - 330, 150, 660, 430);
  ctx.textAlign = 'center';
  ctx.font = '900 54px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillStyle = race.position === 1 ? '#ffd97a' : '#fff3d6';
  ctx.fillText(race.message, W / 2, 232);
  ctx.font = '700 26px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#7bf1d3';
  ctx.fillText(`Time ${formatTime(race.player.finishedAt)}   ·   Best lap ${formatTime(race.bestLap)}`, W / 2, 278);
  const sorted = [...race.racers].sort((a, b) => b.total - a.total);
  ctx.font = '900 27px Verdana, "DejaVu Sans", sans-serif';
  sorted.forEach((racer, i) => {
    const y = 330 + i * 40;
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.roundRect(W / 2 - 250, y - 24, 34, 26, 6); ctx.fill();
    ctx.fillStyle = racer.index === 0 ? '#ffd97a' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${racer.name}`, W / 2 - 196, y);
    ctx.textAlign = 'right';
    ctx.fillText(racer.finishedAt ? formatTime(racer.finishedAt) : `Lap ${Math.min(racer.lap, LAPS_TO_WIN)}`, W / 2 + 250, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(W / 2 - 210, 640, 420, 72, 18); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 32px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText('↻  RACE AGAIN  [R]', W / 2, 686);
  ctx.textAlign = 'left';
}
