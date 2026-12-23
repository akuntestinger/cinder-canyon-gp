// Rendering: three biome skies (sunset mesas, neon city, river dawn), the
// pseudo-3D road, biome scenery, rival karts, items, and the full race HUD
// (position, standings tower, lap, item, speed, minimap, cup results).
import { VIEW, SEG_LEN, ROAD_WIDTH, DRAW_SEGMENTS, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, MAX_SPEED, PALETTE, ITEMS, LAPS_TO_WIN } from './config.js';
import { segmentAt, wrapZ } from './track.js';
import { drawKart, drawItemCrate, drawDustDevil, drawTumbleweed } from './karts.js';
import { ordinal } from './race.js';
import { TRACKS, DIFFICULTIES, CUP_POINTS, cupStandings, cupChampion } from './cup.js';

const W = VIEW.width, H = VIEW.height;

// Clickable layout shared with main.js hit-testing.
export const TITLE_LAYOUT = {
  cards: TRACKS.map((_, i) => ({ x: 96 + i * 368, y: 336, w: 336, h: 158 })),
  difficulties: DIFFICULTIES.map((_, i) => ({ x: 376 + i * 184, y: 522, w: 168, h: 52 })),
  start: { x: 430, y: 600, w: 420, h: 84 },
};
export const RESULTS_LAYOUT = {
  panel: { x: 742, y: 104, w: 500, h: 572 },
  next: { x: 792, y: 596, w: 400, h: 64 },
};

function pal(race) { return (race.track.def && race.track.def.palette) || PALETTE; }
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

function drawSky(ctx, race, skyOffset, time) {
  const P = pal(race);
  const horizon = (race.track.def && race.track.def.horizon) || 'mesa';
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, P.skyTop);
  grad.addColorStop(0.45, P.skyMid);
  grad.addColorStop(0.8, P.skyLow);
  grad.addColorStop(1, P.skyGlow || '#ffb36b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (horizon === 'city') {
    // stars + crescent moon over a neon skyline
    for (let i = 0; i < 110; i++) {
      const sx = (i * 173 + 41) % W, sy = (i * 97 + 23) % 300;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + ((i * 37) % 10) / 16})`;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
    }
    const moonX = W * 0.78 - (skyOffset * 0.2 % W), moonY = 118;
    const glow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 150);
    glow.addColorStop(0, 'rgba(180,200,255,0.5)'); glow.addColorStop(1, 'rgba(180,200,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(moonX - 160, moonY - 160, 320, 320);
    ctx.fillStyle = '#f4f1ff';
    ctx.beginPath(); ctx.arc(moonX, moonY, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.skyMid;
    ctx.beginPath(); ctx.arc(moonX + 24, moonY - 12, 40, 0, Math.PI * 2); ctx.fill();
    drawCityLayer(ctx, skyOffset * 0.5, H * 0.575, 150, P.mesaFar, 7);
    drawCityLayer(ctx, skyOffset, H * 0.595, 104, P.mesaNear, 3);
    return;
  }
  if (horizon === 'pines') {
    // pale dawn sun, mist bands, layered pine hills
    const sunX = W * 0.72 - (skyOffset * 0.3 % W), sunY = H * 0.30;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
    halo.addColorStop(0, 'rgba(255,243,207,0.95)');
    halo.addColorStop(0.4, 'rgba(255,220,160,0.45)');
    halo.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = halo; ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
    ctx.fillStyle = P.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
    drawPineLayer(ctx, skyOffset * 0.55, H * 0.545, 92, P.mesaFar, 11);
    drawPineLayer(ctx, skyOffset, H * 0.585, 66, P.mesaNear, 5);
    ctx.fillStyle = 'rgba(245,250,245,0.35)';
    for (let i = 0; i < 4; i++) {
      const my = H * (0.47 + i * 0.035);
      const mx = ((i * 397 + time * 9) % (W + 420)) - 210;
      ctx.beginPath(); ctx.ellipse(mx, my, 300, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(mx + 520, my + 6, 240, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
    drawBirds(ctx, time, 'rgba(44,80,80,0.75)');
    return;
  }
  // sunset canyon (original)
  const sunX = W * 0.5 - (skyOffset * 0.35 % W), sunY = H * 0.335;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,217,122,0.95)');
  halo.addColorStop(0.25, 'rgba(255,160,80,0.55)');
  halo.addColorStop(1, 'rgba(255,140,66,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = P.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 60, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 47, 0, Math.PI * 2); ctx.fill();
  drawBirds(ctx, time, 'rgba(59,29,94,0.8)');
  drawMesaLayer(ctx, skyOffset * 0.55, H * 0.535, 96, P.mesaFar, 0);
  drawMesaLayer(ctx, skyOffset, H * 0.575, 68, P.mesaNear, 340);
}
function drawBirds(ctx, time, colour) {
  ctx.strokeStyle = colour; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 263 + time * 14) % (W + 120)) - 60;
    const by = 92 + i * 26 + Math.sin(time * 2 + i) * 5;
    const flap = Math.sin(time * 7 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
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
    ctx.fillStyle = 'rgba(255,179,107,0.20)';
    ctx.fillRect(x + w * 0.13, baseY - h * 0.62, w * 0.74, 5);
    ctx.fillStyle = colour;
    x += w * 0.82; i++;
  }
}
function drawCityLayer(ctx, offset, baseY, height, colour, seed) {
  const widths = [120, 84, 150, 96, 132, 76, 168, 104];
  const heights = [0.8, 1, 0.62, 0.92, 0.7, 1, 0.55, 0.86];
  let x = -((offset + seed * 131) % 512) - 200;
  let i = Math.floor((offset + seed * 131) / 128) % widths.length;
  while (x < W + 60) {
    const idx = (i + widths.length * 4) % widths.length;
    const w = widths[idx], h = height * heights[idx];
    ctx.fillStyle = colour;
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillRect(x + w * 0.3, baseY - h - 12, w * 0.4, 12);
    // lit windows + one neon edge per tower
    for (let wy = 0; wy < 5; wy++) {
      for (let wx = 0; wx < 4; wx++) {
        if ((idx * 13 + wy * 7 + wx * 3 + seed) % 3 === 0) continue;
        ctx.fillStyle = (wx + wy) % 4 === 0 ? 'rgba(34,230,238,0.85)' : 'rgba(255,220,130,0.8)';
        ctx.fillRect(x + 10 + wx * (w - 20) / 4, baseY - h + 14 + wy * (h - 24) / 5, 7, 9);
      }
    }
    ctx.fillStyle = idx % 2 ? 'rgba(255,46,154,0.9)' : 'rgba(34,230,238,0.9)';
    ctx.fillRect(x, baseY - h, 4, h);
    x += w + 14; i++;
  }
}
function drawPineLayer(ctx, offset, baseY, height, colour, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 64) {
    ctx.lineTo(x + 32, baseY - height * (0.55 + 0.3 * Math.sin((x + offset + seed * 90) * 0.004)));
    ctx.lineTo(x + 64, baseY - height * 0.35);
  }
  ctx.lineTo(W, baseY); ctx.closePath(); ctx.fill();
  // pine silhouettes along the ridge
  let x = -((offset + seed * 77) % 96) - 48;
  let i = 0;
  while (x < W + 48) {
    const h = height * (0.75 + ((i * 29 + seed) % 10) / 22);
    const w = h * 0.42;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY); ctx.lineTo(x, baseY - h); ctx.lineTo(x + w / 2, baseY);
    ctx.closePath(); ctx.fill();
    x += 72 + ((i * 17) % 40); i++;
  }
}

function drawScenery(ctx, race, kind, x, groundY, scale, time) {
  const s = scale * 300000; // a rough world-size unit in pixels
  if (s < 3) return;
  const P = pal(race);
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
  } else if (kind === 'neonPylon') {
    const hue = Math.sin(x * 0.37) > 0 ? '#22e6ee' : '#ff2e9a';
    ctx.fillStyle = '#120a30';
    ctx.fillRect(-s * 0.09, -s * 1.5, s * 0.18, s * 1.5);
    ctx.shadowColor = hue; ctx.shadowBlur = s * 0.22;
    ctx.fillStyle = hue;
    ctx.fillRect(-s * 0.045, -s * 1.46, s * 0.09, s * 1.34);
    ctx.beginPath(); ctx.arc(0, -s * 1.58, s * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-s * 0.018, -s * 1.46, s * 0.036, s * 1.34);
  } else if (kind === 'holoSign') {
    ctx.fillStyle = '#120a30';
    ctx.fillRect(-s * 0.04, -s * 0.95, s * 0.08, s * 0.95);
    ctx.shadowColor = '#ff2e9a'; ctx.shadowBlur = s * 0.18;
    ctx.fillStyle = 'rgba(255,46,154,0.28)';
    ctx.beginPath(); ctx.roundRect(-s * 0.55, -s * 1.5, s * 1.1, s * 0.58, s * 0.07); ctx.fill();
    ctx.strokeStyle = '#ff2e9a'; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe3f4';
    ctx.font = `900 ${Math.max(7, s * 0.3)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('GP »', 0, -s * 1.08);
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#241a4d'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.45); ctx.quadraticCurveTo(0, -s * 1.6, s * 0.34, -s * 1.6); ctx.stroke();
    ctx.shadowColor = '#ffe95e'; ctx.shadowBlur = s * 0.3;
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath(); ctx.arc(s * 0.38, -s * 1.58, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,233,94,0.13)';
    ctx.beginPath();
    ctx.moveTo(s * 0.38, -s * 1.58); ctx.lineTo(s * 0.95, 0); ctx.lineTo(-s * 0.2, 0);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'crystal') {
    const shards = [[-0.28, 0.7, '#7b2cbf'], [0, 1.05, '#22e6ee'], [0.3, 0.55, '#ff2e9a']];
    for (const [off, hh, col] of shards) {
      ctx.shadowColor = col; ctx.shadowBlur = s * 0.14;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(s * (off - 0.14), 0); ctx.lineTo(s * off, -s * hh); ctx.lineTo(s * (off + 0.14), 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else if (kind === 'neonTower') {
    ctx.fillStyle = '#140a38';
    ctx.fillRect(-s * 0.34, -s * 2.3, s * 0.68, s * 2.3);
    ctx.fillRect(-s * 0.05, -s * 2.75, s * 0.1, s * 0.45);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(34,230,238,0.9)' : 'rgba(255,46,154,0.9)';
      ctx.fillRect(-s * 0.34, -s * (0.4 + i * 0.34), s * 0.68, s * 0.07);
    }
    ctx.shadowColor = '#ff2e9a'; ctx.shadowBlur = s * 0.25;
    ctx.fillStyle = Math.floor(time * 2) % 2 ? '#ff2e9a' : '#ffd6ee';
    ctx.beginPath(); ctx.arc(0, -s * 2.8, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (kind === 'neonArch') {
    const w = s * 3.2, h = s * 1.7;
    ctx.fillStyle = '#120a30';
    ctx.fillRect(-w / 2 - s * 0.08, -h, s * 0.16, h);
    ctx.fillRect(w / 2 - s * 0.08, -h, s * 0.16, h);
    ctx.shadowColor = '#22e6ee'; ctx.shadowBlur = s * 0.2;
    ctx.strokeStyle = '#22e6ee'; ctx.lineWidth = Math.max(2.5, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h * 0.55);
    ctx.quadraticCurveTo(0, -h * 1.35, w / 2, -h * 0.55);
    ctx.stroke();
    ctx.shadowColor = '#ff2e9a'; ctx.strokeStyle = '#ff2e9a';
    ctx.lineWidth = Math.max(2, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h * 0.42);
    ctx.quadraticCurveTo(0, -h * 1.16, w / 2, -h * 0.42);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe95e';
    ctx.beginPath(); ctx.arc(0, -h * 1.02, s * 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'pine') {
    ctx.fillStyle = '#5a3d26';
    ctx.fillRect(-s * 0.045, -s * 0.3, s * 0.09, s * 0.3);
    const layers = [[0.52, 0.95], [0.4, 1.3], [0.27, 1.62]];
    for (const [wHalf, top] of layers) {
      ctx.fillStyle = '#2e5d4b';
      ctx.beginPath();
      ctx.moveTo(-s * wHalf, -s * (top - 0.55)); ctx.lineTo(0, -s * top); ctx.lineTo(s * wHalf, -s * (top - 0.55));
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, -s * top); ctx.lineTo(s * wHalf, -s * (top - 0.55)); ctx.lineTo(s * wHalf * 0.3, -s * (top - 0.55));
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'reed') {
    ctx.strokeStyle = '#4a7a52'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const sway = Math.sin(time * 2 + i) * s * 0.03;
      ctx.beginPath(); ctx.moveTo(i * s * 0.09, 0);
      ctx.quadraticCurveTo(i * s * 0.11, -s * 0.5, i * s * 0.14 + sway, -s * (0.8 - Math.abs(i) * 0.06));
      ctx.stroke();
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath(); ctx.ellipse(i * s * 0.14 + sway, -s * (0.86 - Math.abs(i) * 0.06), s * 0.035, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'lighthouse') {
    ctx.fillStyle = '#f6f1e3';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.2, -s * 1.9); ctx.lineTo(s * 0.2, -s * 1.9); ctx.lineTo(s * 0.3, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d64545';
    for (const yy of [0.45, 1.05, 1.6]) ctx.fillRect(-s * (0.3 - yy * 0.05), -s * (yy + 0.3), s * (0.6 - yy * 0.1), s * 0.3);
    ctx.fillStyle = '#2c3e46';
    ctx.fillRect(-s * 0.24, -s * 2.18, s * 0.48, s * 0.3);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(-s * 0.15, -s * 2.12, s * 0.3, s * 0.18);
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 2.18); ctx.lineTo(0, -s * 2.48); ctx.lineTo(s * 0.3, -s * 2.18);
    ctx.closePath(); ctx.fillStyle = '#d64545'; ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.20)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 2.03); ctx.lineTo(s * 2.1, -s * 1.55); ctx.lineTo(s * 2.1, -s * 2.45);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'bridge') {
    const w = s * 3.3, h = s * 1.5;
    ctx.fillStyle = '#6e4a2f';
    ctx.fillRect(-w / 2 - s * 0.1, -h, s * 0.2, h);
    ctx.fillRect(w / 2 - s * 0.1, -h, s * 0.2, h);
    ctx.fillStyle = '#8a5f3a';
    ctx.fillRect(-w / 2 - s * 0.16, -h - s * 0.16, w + s * 0.32, s * 0.2);
    ctx.strokeStyle = '#5a3d26'; ctx.lineWidth = Math.max(2, s * 0.07);
    for (let i = 0; i < 6; i++) {
      const bx = -w / 2 + (w * i) / 6;
      ctx.beginPath();
      ctx.moveTo(bx, -h + s * 0.04); ctx.lineTo(bx + w / 6, -h - s * 0.62);
      ctx.lineTo(bx + w / 6, -h + s * 0.04);
      ctx.stroke();
    }
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(-w / 2 - s * 0.16, -h - s * 0.72, w + s * 0.32, s * 0.12);
    ctx.fillStyle = '#fff3d6';
    ctx.font = `900 ${Math.max(7, s * 0.17)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('RIVER DAWN', 0, -h - s * 0.62);
  } else if (kind === 'gantry') {
    const w = s * 3.3, h = s * 1.62;
    const neon = race.track.def && race.track.def.id === 'neon';
    ctx.fillStyle = neon ? '#120a30' : '#241128';
    ctx.fillRect(-w / 2 - s * 0.07, -h, s * 0.14, h);
    ctx.fillRect(w / 2 - s * 0.07, -h, s * 0.14, h);
    if (neon) {
      ctx.shadowColor = '#22e6ee'; ctx.shadowBlur = s * 0.16;
      ctx.fillStyle = '#22e6ee';
      ctx.fillRect(-w / 2 - s * 0.02, -h, s * 0.04, h);
      ctx.fillRect(w / 2 - s * 0.02, -h, s * 0.04, h);
      ctx.shadowBlur = 0;
    }
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, P.gantryA || '#e63946');
    grad.addColorStop(0.5, P.gantryB || '#fb8500');
    grad.addColorStop(1, P.gantryA || '#e63946');
    if (neon) { ctx.shadowColor = '#ff2e9a'; ctx.shadowBlur = s * 0.22; }
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-w / 2 - s * 0.14, -h - s * 0.34, w + s * 0.28, s * 0.4, s * 0.06); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    ctx.font = `900 ${Math.max(8, s * 0.24)}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText((race.track.def && race.track.def.gantry) || 'CINDER CANYON GP', 0, -h - s * 0.045);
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
  const P = pal(race);
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const light = seg.colour === 0;
  ctx.fillStyle = light ? P.sandLight : P.sandDark;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w / 7.5, r2 = p2.w / 7.5;
  // River Dawn: the river runs alongside the left of the road.
  if (race.track.def && race.track.def.id === 'river') {
    polygon(ctx, p1.x - p1.w * 3.6, p1.y, p1.x - p1.w * 1.28, p1.y,
      p2.x - p2.w * 1.28, p2.y, p2.x - p2.w * 3.6, p2.y, light ? '#4fa8c9' : '#4398ba');
    polygon(ctx, p1.x - p1.w * 2.5, p1.y, p1.x - p1.w * 2.38, p1.y,
      p2.x - p2.w * 2.38, p2.y, p2.x - p2.w * 2.5, p2.y, 'rgba(255,255,255,0.5)');
    polygon(ctx, p1.x - p1.w * 1.28, p1.y, p1.x - p1.w * 1.16, p1.y,
      p2.x - p2.w * 1.16, p2.y, p2.x - p2.w * 1.28, p2.y, '#cbb07c');
  }
  // Shortcut chute on the right: a visibly different dirt branch.
  if (seg.index >= race.track.shortcutStart && seg.index <= race.track.shortcutEnd) {
    polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 2.05, p1.y, p2.x + p2.w * 2.05, p2.y, p2.x + p2.w, p2.y,
      light ? (P.shortcutLight || '#f2c184') : (P.shortcutDark || '#eab078'));
    polygon(ctx, p1.x + p1.w * 1.30, p1.y, p1.x + p1.w * 1.42, p1.y, p2.x + p2.w * 1.42, p2.y, p2.x + p2.w * 1.30, p2.y,
      'rgba(120,80,40,0.55)');
    polygon(ctx, p1.x + p1.w * 1.68, p1.y, p1.x + p1.w * 1.80, p1.y, p2.x + p2.w * 1.80, p2.y, p2.x + p2.w * 1.68, p2.y,
      'rgba(120,80,40,0.55)');
    // teal chevrons painted on the dirt so the branch reads as a route
    if (seg.index % 6 === 0) {
      const cx1 = p1.x + p1.w * 1.52, cx2 = p2.x + p2.w * 1.52;
      ctx.fillStyle = 'rgba(29,158,143,0.9)';
      ctx.beginPath();
      ctx.moveTo(cx1 - p1.w * 0.20, p1.y);
      ctx.lineTo(cx2, p2.y);
      ctx.lineTo(cx1 + p1.w * 0.20, p1.y);
      ctx.lineTo(cx1, p1.y - (p1.y - p2.y) * 0.45);
      ctx.closePath(); ctx.fill();
    }
    polygon(ctx, p1.x + p1.w * 2.05, p1.y, p1.x + p1.w * 2.16, p1.y, p2.x + p2.w * 2.16, p2.y, p2.x + p2.w * 2.05, p2.y, '#8a4b3a');
    if (seg.index === race.track.shortcutStart || seg.index === race.track.shortcutEnd) {
      polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 2.05, p1.y, p2.x + p2.w * 2.05, p2.y, p2.x + p2.w, p2.y,
        'rgba(29,158,143,0.55)');
    }
  }
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y,
    light ? P.kerbCream : P.kerbCoral);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y,
    light ? P.kerbCream : P.kerbCoral);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    light ? P.asphaltLight : P.asphaltDark);
  if (seg.index <= 1) {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * c) / cols, fx2 = p1.x - p1.w + (2 * p1.w * (c + 1)) / cols;
      const gx1 = p2.x - p2.w + (2 * p2.w * c) / cols, gx2 = p2.x - p2.w + (2 * p2.w * (c + 1)) / cols;
      polygon(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, (c + seg.index) % 2 ? '#241128' : '#fff3d6');
    }
  } else if (light) {
    const l1 = p1.w / 42, l2 = p2.w / 42;
    polygon(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, P.lane);
    for (const lane of [-0.5, 0.5]) {
      polygon(ctx, p1.x + lane * p1.w - l1 * 0.7, p1.y, p1.x + lane * p1.w + l1 * 0.7, p1.y,
        p2.x + lane * p2.w + l2 * 0.7, p2.y, p2.x + lane * p2.w - l2 * 0.7, p2.y, 'rgba(255,243,214,0.55)');
    }
  }
  if (seg.fog > 0) {
    ctx.fillStyle = `rgba(${P.fog || '255,150,90'},${seg.fog})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

export function renderRace(ctx, race, view) {
  const { time, skyOffset, particles } = view;
  const player = race.player;
  drawSky(ctx, race, skyOffset, time);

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
  const misty = race.track.def && race.track.def.id === 'river';

  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = segments[(baseSegment.index + n) % total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_SEGMENTS, 2.4) * (misty ? 0.5 : 0.62);
    seg.clip = maxY;
    project(seg.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ - (seg.looped ? race.track.length : 0));
    project(seg.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ - (seg.looped ? race.track.length : 0));
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, race, seg);
    maxY = seg.p1.screen.y;
  }

  // Only the three nearest rivals get name labels, and labels never collide.
  const nearest = new Set([...race.rivals]
    .sort((a, b) => Math.abs(a.total - player.total) - Math.abs(b.total - player.total))
    .slice(0, 3).map((r) => r.index));
  const labels = [];

  for (let n = DRAW_SEGMENTS - 1; n >= 0; n--) {
    const seg = segments[(baseSegment.index + n) % total];
    const scale = seg.p1.screen.scale;
    if (!scale || seg.p1.camera.z <= CAMERA_DEPTH) continue;
    const clipH = seg.clip;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, clipH); ctx.clip();
    for (const sprite of seg.sprites) {
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * W / 2;
      drawScenery(ctx, race, sprite.kind, destX, seg.p1.screen.y, scale, time);
    }
    for (const crate of seg.crates) {
      if (time < crate.takenUntil) continue;
      const destX = seg.p1.screen.x + scale * crate.lane * ROAD_WIDTH * W / 2;
      const size = scale * 175000;
      if (size > 4) drawItemCrate(ctx, destX, seg.p1.screen.y - size * 0.85, size, time + crate.lane);
    }
    for (const hz of race.hazards) {
      if (segmentAt(race.track, hz.z).index !== seg.index) continue;
      const destX = seg.p1.screen.x + scale * hz.lane * ROAD_WIDTH * W / 2;
      drawTumbleweed(ctx, destX, seg.p1.screen.y, scale * 140000, time);
    }
    for (const proj of race.projectiles) {
      if (segmentAt(race.track, wrapZ(race.track, proj.z)).index !== seg.index) continue;
      const destX = seg.p1.screen.x + scale * proj.lane * ROAD_WIDTH * W / 2;
      drawDustDevil(ctx, destX, seg.p1.screen.y, scale * 260000, time);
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
      if (kartW > 92 && nearest.has(rival.index)) {
        labels.push({
          x: destX, y: destY - kartW * 1.02,
          text: `${rival.place || ''} ${rival.name}`,
          size: Math.min(19, kartW * 0.11),
        });
      }
    }
    ctx.restore();
  }
  // Draw labels nearest-first, nudging up until the box is free.
  const placed = [];
  for (const label of labels.sort((a, b) => b.y - a.y)) {
    ctx.font = `900 ${label.size}px Verdana, "DejaVu Sans", sans-serif`;
    const wHalf = ctx.measureText(label.text).width / 2 + 6;
    let y = label.y;
    for (let tries = 0; tries < 6; tries++) {
      const clash = placed.some((p) => Math.abs(p.x - label.x) < p.wHalf + wHalf && Math.abs(p.y - y) < label.size + 8);
      if (!clash) break;
      y -= label.size + 10;
    }
    placed.push({ x: label.x, y, wHalf });
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,10,30,0.8)';
    ctx.strokeText(label.text, label.x, y);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label.text, label.x, y);
  }
  ctx.textAlign = 'left';

  // Particles (drift sparks, dust, confetti) in screen space.
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.fillStyle = pt.colour;
    if (pt.shape === 'rect') {
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      ctx.restore();
    } else if (pt.shape === 'spark') {
      ctx.strokeStyle = pt.colour;
      ctx.lineWidth = pt.size * 0.55; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.055, pt.y - pt.vy * 0.055);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * 0.32, 0, Math.PI * 2); ctx.fill();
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
  ctx.fillStyle = 'rgba(24,14,38,0.72)';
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
  if (race.phase === 'title') { drawTitle(ctx, race, time); return; }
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

  if (race.phase === 'finished') {
    drawResults(ctx, race);
    return;
  }

  // Standings tower: all 8 racers, track name, cup race number.
  const towerX = 22, towerY = 150, towerW = 188;
  panel(ctx, towerX, towerY, towerW, 238);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 16px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText((race.track.def && race.track.def.name) || 'SUNSET CANYON', towerX + 14, towerY + 26);
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  ctx.font = '700 13px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText(`CUP RACE ${(race.cupRace || 0) + 1} / 3`, towerX + 14, towerY + 46);
  const sorted = [...race.racers].sort((a, b) => (a.place || 99) - (b.place || 99) || b.total - a.total);
  sorted.forEach((racer, i) => {
    const y = towerY + 72 + i * 23;
    if (racer.index === 0) {
      ctx.fillStyle = 'rgba(255,209,102,0.28)';
      ctx.beginPath(); ctx.roundRect(towerX + 8, y - 16, towerW - 16, 21, 6); ctx.fill();
    }
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.roundRect(towerX + 14, y - 13, 18, 14, 4); ctx.fill();
    ctx.fillStyle = racer.index === 0 ? '#ffd97a' : '#fff3d6';
    ctx.font = '900 15px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(`${i + 1}  ${racer.name}`, towerX + 40, y);
  });

  // Minimap + clock, top right. Player dot is big with a white ring.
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
    if (racer.index === 0) continue;
    const p = outline[segmentAt(race.track, racer.z).index];
    ctx.fillStyle = racer.body;
    ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx + p.x * mw, my + p.y * mh, 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  const pp = outline[segmentAt(race.track, player.z).index];
  ctx.fillStyle = player.body;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(mx + pp.x * mw, my + pp.y * mh, 10, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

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

  // Speed + drift meter, bottom right — number, label and bar on separate
  // lines so nothing ever overlaps.
  panel(ctx, W - 250, H - 150, 228, 128);
  const kmh = Math.round((player.speed / MAX_SPEED) * 168);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 50px Verdana, "DejaVu Sans", sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, W - 100, H - 88);
  ctx.font = '700 20px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('km/h', W - 40, H - 88);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 15px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText(player.drifting ? 'DRIFT! release for boost' : 'DRIFT [Space]', W - 230, H - 58);
  ctx.fillStyle = 'rgba(255,243,214,0.25)';
  ctx.beginPath(); ctx.roundRect(W - 230, H - 46, 188, 15, 7); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.6);
  ctx.fillStyle = charge < 0.4 ? '#7bf1d3' : charge < 0.75 ? '#ffd166' : '#ff5d8f';
  if (charge > 0.01) { ctx.beginPath(); ctx.roundRect(W - 230, H - 46, 188 * charge, 15, 7); ctx.fill(); }
  if (race.inShortcut) {
    ctx.fillStyle = '#7bf1d3'; ctx.font = '900 22px Verdana, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SHORTCUT!', W / 2, H - 168);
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

  if (view.paused) {
    ctx.fillStyle = 'rgba(36,17,40,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.font = '900 64px Verdana, "DejaVu Sans", sans-serif'; ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '700 24px Verdana, "DejaVu Sans", sans-serif'; ctx.fillText('P or Esc to resume · R to restart', W / 2, H / 2 + 48);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, race, time) {
  ctx.fillStyle = 'rgba(20,10,34,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 88px Verdana, "DejaVu Sans", sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(36,17,40,0.9)';
  ctx.strokeText('CINDER CANYON', W / 2, 128);
  const grad = ctx.createLinearGradient(0, 50, 0, 140);
  grad.addColorStop(0, '#ffd97a'); grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  ctx.fillText('CINDER CANYON', W / 2, 128);
  ctx.font = '900 44px Verdana, "DejaVu Sans", sans-serif';
  ctx.strokeText('G R A N D   P R I X   C U P', W / 2, 190);
  ctx.fillStyle = '#7bf1d3';
  ctx.fillText('G R A N D   P R I X   C U P', W / 2, 190);
  ctx.font = '700 25px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText('8 karts · 3 tracks · 3 laps each · most points takes the cup', W / 2, 238);
  ctx.font = '900 22px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('CHOOSE YOUR FIRST TRACK  (← → or click)', W / 2, 318);

  const selectedId = race.track.def && race.track.def.id;
  TRACKS.forEach((def, i) => {
    const card = TITLE_LAYOUT.cards[i];
    const selected = def.id === selectedId;
    const sky = ctx.createLinearGradient(0, card.y, 0, card.y + card.h);
    sky.addColorStop(0, def.palette.skyTop);
    sky.addColorStop(0.55, def.palette.skyMid);
    sky.addColorStop(1, def.palette.skyLow);
    ctx.fillStyle = sky;
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 18); ctx.fill();
    // mini horizon silhouette per biome
    ctx.fillStyle = def.palette.mesaNear;
    ctx.beginPath();
    ctx.moveTo(card.x + 8, card.y + 104);
    if (def.horizon === 'city') {
      for (let b = 0; b < 6; b++) {
        const bx = card.x + 18 + b * 52, bh = 34 + ((b * 29) % 40);
        ctx.lineTo(bx, card.y + 104 - bh); ctx.lineTo(bx + 38, card.y + 104 - bh); ctx.lineTo(bx + 38, card.y + 104);
      }
    } else if (def.horizon === 'pines') {
      for (let b = 0; b < 7; b++) {
        const bx = card.x + 26 + b * 46;
        ctx.lineTo(bx, card.y + 44 + (b % 3) * 10); ctx.lineTo(bx + 22, card.y + 104);
      }
    } else {
      ctx.lineTo(card.x + 60, card.y + 52); ctx.lineTo(card.x + 170, card.y + 52);
      ctx.lineTo(card.x + 220, card.y + 104); ctx.lineTo(card.x + 268, card.y + 64);
      ctx.lineTo(card.x + card.w - 14, card.y + 64); ctx.lineTo(card.x + card.w - 8, card.y + 104);
    }
    ctx.lineTo(card.x + card.w - 8, card.y + 104);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,10,34,0.78)';
    ctx.beginPath(); ctx.roundRect(card.x, card.y + 104, card.w, card.h - 104, 18); ctx.fill();
    ctx.fillRect(card.x, card.y + 104, card.w, 18);
    ctx.fillStyle = selected ? '#ffd97a' : '#fff3d6';
    ctx.font = '900 27px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(def.name, card.x + card.w / 2, card.y + 134);
    ctx.fillStyle = 'rgba(255,243,214,0.8)';
    ctx.font = '700 15px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(def.tagline, card.x + card.w / 2, card.y + 152);
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,243,214,0.4)';
    ctx.lineWidth = selected ? 5 : 2;
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 18); ctx.stroke();
    if (selected) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(card.x + card.w - 26, card.y + 26, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#241128'; ctx.font = '900 18px Verdana, "DejaVu Sans", sans-serif';
      ctx.fillText('✓', card.x + card.w - 26, card.y + 33);
    }
  });

  DIFFICULTIES.forEach((diff, i) => {
    const pill = TITLE_LAYOUT.difficulties[i];
    const selected = race.difficulty === diff.id;
    ctx.fillStyle = selected ? '#e63946' : 'rgba(24,14,38,0.75)';
    ctx.beginPath(); ctx.roundRect(pill.x, pill.y, pill.w, pill.h, 26); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd97a' : 'rgba(255,243,214,0.45)';
    ctx.lineWidth = selected ? 4 : 2; ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.font = '900 22px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillText(diff.label, pill.x + pill.w / 2, pill.y + 35);
  });

  const pulse = 1 + Math.sin(time * 4) * 0.025;
  const btn = TITLE_LAYOUT.start;
  ctx.save();
  ctx.translate(btn.x + btn.w / 2, btn.y + btn.h / 2); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(-btn.w / 2, -btn.h / 2, btn.w, btn.h, 20); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 36px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillText('▶  START THE CUP', 0, 13);
  ctx.restore();
  ctx.font = '700 22px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText('WASD / Arrows drive · Space drift · E or Click item · R restart · P pause', W / 2, 742);
  ctx.textAlign = 'left';
}

function drawResults(ctx, race) {
  const { panel: box, next } = RESULTS_LAYOUT;
  panel(ctx, box.x, box.y, box.w, box.h);
  const cx = box.x + box.w / 2;
  ctx.textAlign = 'center';
  ctx.font = '900 46px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillStyle = race.position === 1 ? '#ffd97a' : '#fff3d6';
  ctx.fillText(race.position === 1 ? '🏆 FINISH 1st!' : `FINISHED ${ordinal(race.position)}`, cx, box.y + 62);
  ctx.font = '700 22px Verdana, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#7bf1d3';
  const trackName = (race.track.def && race.track.def.name) || '';
  ctx.fillText(`${trackName} · CUP RACE ${(race.cupRace || 0) + 1} / 3`, cx, box.y + 96);
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`Time ${formatTime(race.player.finishedAt)}   ·   Best lap ${formatTime(race.bestLap)}`, cx, box.y + 128);

  const sorted = [...race.racers].sort((a, b) => (a.place || 99) - (b.place || 99) || b.total - a.total);
  ctx.font = '900 16px Verdana, "DejaVu Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,217,122,0.85)';
  ctx.textAlign = 'left'; ctx.fillText('RACE RESULT', box.x + 36, box.y + 162);
  ctx.textAlign = 'right'; ctx.fillText('+PTS', box.x + box.w - 140, box.y + 162);
  ctx.fillText('CUP TOTAL', box.x + box.w - 36, box.y + 162);
  ctx.font = '900 24px Verdana, "DejaVu Sans", sans-serif';
  sorted.forEach((racer, i) => {
    const y = box.y + 194 + i * 34;
    if (racer.index === 0) {
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      ctx.beginPath(); ctx.roundRect(box.x + 22, y - 26, box.w - 44, 34, 8); ctx.fill();
    }
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.roundRect(box.x + 36, y - 22, 30, 24, 6); ctx.fill();
    ctx.fillStyle = racer.index === 0 ? '#ffd97a' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${racer.name}`, box.x + 80, y);
    ctx.textAlign = 'right';
    ctx.fillText(`+${CUP_POINTS[i]}`, box.x + box.w - 140, y);
    ctx.fillText(race.cup ? `${race.cup.points[racer.index]}` : `${CUP_POINTS[i]}`, box.x + box.w - 36, y);
  });

  const lastRace = (race.cupRace || 0) >= 2;
  ctx.textAlign = 'center';
  if (lastRace && race.cup) {
    const champ = cupChampion(race.cup, race.racers);
    ctx.font = '900 27px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(champ.index === 0 ? '🏆 YOU WIN THE CINDER CUP!' : `${champ.name} WINS THE CINDER CUP`, cx, box.y + 464);
  } else if (race.cup) {
    const leader = cupStandings(race.cup, race.racers)[0];
    ctx.font = '700 21px Verdana, "DejaVu Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.fillText(`Cup leader: ${leader.name} (${race.cup.points[leader.index]} pts)`, cx, box.y + 464);
  }
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(next.x, next.y, next.w, next.h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 27px Verdana, "DejaVu Sans", sans-serif';
  const nextName = race.cup && !lastRace ? race.cup.order[(race.cupRace || 0) + 1].name : '';
  ctx.fillText(lastRace ? '↻  NEW CUP  [Enter]' : `NEXT RACE: ${nextName}  ▶`, cx, next.y + 42);
  ctx.textAlign = 'left';
}
