// Vector karts drawn from behind: fat rear tyres, spoiler, driver helmet with a
// distinct crest per racer, exhaust flames when boosting, stars when spun.
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Draw one kart centred at (x, groundY); w is its on-screen width in pixels.
export function drawKart(ctx, racer, x, groundY, w, opts = {}) {
  const h = w * 0.78;
  const lean = (opts.steer || 0) * w * 0.09;
  const bounce = opts.bounce || 0;
  const spin = opts.spinAngle || 0;
  ctx.save();
  ctx.translate(x, groundY + bounce);
  if (spin) ctx.rotate(Math.sin(spin) * 0.5);
  if (opts.tilt) ctx.rotate(opts.tilt);
  // contact shadow
  ctx.fillStyle = 'rgba(10,6,20,0.55)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.015, w * 0.62, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(10,6,20,0.45)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.01, w * 0.44, h * 0.085, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(lean, 0);
  if (opts.flash) ctx.globalAlpha = 0.55;

  // boost flames
  if (opts.boosting) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20, fy = -h * 0.20;
      const len = w * (0.52 + 0.16 * Math.sin((opts.time || 0) * 42 + side));
      const grad = ctx.createLinearGradient(fx, fy, fx, fy + len);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.22, '#7bf1ff');
      grad.addColorStop(0.5, '#ffb703'); grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.11, fy); ctx.lineTo(fx + w * 0.11, fy);
      ctx.quadraticCurveTo(fx + w * 0.05, fy + len * 0.6, fx, fy + len);
      ctx.quadraticCurveTo(fx - w * 0.05, fy + len * 0.6, fx - w * 0.11, fy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(fx, fy + len * 0.16, w * 0.05, len * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // rear tyres
  for (const side of [-1, 1]) {
    const tx = side * w * 0.40;
    ctx.fillStyle = '#1c1426';
    roundRect(ctx, tx - w * 0.13, -h * 0.46, w * 0.26, h * 0.46, w * 0.07); ctx.fill();
    ctx.fillStyle = '#342a44';
    roundRect(ctx, tx - w * 0.09, -h * 0.42, w * 0.18, h * 0.38, w * 0.05); ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath(); ctx.arc(tx, -h * 0.23, w * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  // chassis + seat
  ctx.fillStyle = shade(racer.body, 0.72);
  roundRect(ctx, -w * 0.42, -h * 0.52, w * 0.84, h * 0.34, w * 0.09); ctx.fill();
  ctx.fillStyle = racer.body;
  roundRect(ctx, -w * 0.38, -h * 0.62, w * 0.76, h * 0.36, w * 0.10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -w * 0.38, -h * 0.62, w * 0.76, h * 0.10, w * 0.05); ctx.fill();
  // exhausts
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#5a4a6a';
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.24, w * 0.062, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241128';
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.24, w * 0.04, 0, Math.PI * 2); ctx.fill();
  }
  // spoiler on struts
  ctx.fillStyle = shade(racer.body, 0.6);
  ctx.fillRect(-w * 0.30, -h * 0.86, w * 0.07, h * 0.26);
  ctx.fillRect(w * 0.23, -h * 0.86, w * 0.07, h * 0.26);
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.50, -h * 0.98, w * 1.0, h * 0.15, w * 0.05); ctx.fill();
  ctx.fillStyle = shade(racer.trim, 0.75);
  roundRect(ctx, -w * 0.50, -h * 0.88, w * 1.0, h * 0.05, w * 0.02); ctx.fill();
  // driver torso + arms to the wheel
  ctx.fillStyle = shade(racer.body, 1.18);
  roundRect(ctx, -w * 0.17, -h * 0.86, w * 0.34, h * 0.34, w * 0.09); ctx.fill();
  ctx.strokeStyle = shade(racer.body, 0.85);
  ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.78);
    ctx.lineTo(side * w * 0.27, -h * 0.62);
    ctx.stroke();
  }
  // helmet + crest
  const hy = -h * 1.0, hr = w * 0.165;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-hr * 0.35, hy - hr * 0.4, hr * 0.42, hr * 0.26, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.fillRect(-hr, hy + hr * 0.42, hr * 2, hr * 0.34);
  ctx.fillStyle = racer.trim;
  if (racer.crest === 'fin') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.035, hy - hr * 0.55); ctx.lineTo(w * 0.035, hy - hr * 0.55);
    ctx.lineTo(0, hy - hr * 1.55); ctx.closePath(); ctx.fill();
  } else if (racer.crest === 'horns') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * hr * 0.75, hy - hr * 0.45);
      ctx.lineTo(side * hr * 1.55, hy - hr * 1.25);
      ctx.lineTo(side * hr * 0.45, hy - hr * 0.95);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.beginPath(); ctx.arc(0, hy - hr * 0.72, hr * 0.55, Math.PI, 0); ctx.fill();
    ctx.fillRect(-hr * 0.9, hy - hr * 0.78, hr * 1.8, hr * 0.22);
  }
  // mirage shield bubble
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(140,240,255,0.95)';
    ctx.lineWidth = Math.max(2.5, w * 0.03);
    ctx.fillStyle = 'rgba(140,240,255,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.58, w * 0.74, h * 0.82, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1.5, w * 0.014);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.58, w * 0.74, h * 0.30, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.34, -h * 1.08, w * 0.13, h * 0.07, -0.7, 0, Math.PI * 2); ctx.fill();
  }
  // spin stars
  if (opts.spinning) {
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = Math.max(1.5, w * 0.012);
    for (let i = 0; i < 5; i++) {
      const a = (opts.time || 0) * 7 + i * (Math.PI * 2 / 5);
      const sx = Math.cos(a) * w * 0.36, sy = hy - hr * 1.65 + Math.sin(a) * h * 0.09;
      const r = w * 0.085;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const ang = k * Math.PI / 5 - Math.PI / 2;
        const rad = k % 2 === 0 ? r : r * 0.45;
        const px = sx + Math.cos(ang) * rad, py = sy + Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

// Floating item crate: a glowing teal cube with a sun emblem, bobbing and spinning.
export function drawItemCrate(ctx, x, y, size, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * size * 0.10;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = 'rgba(64,224,208,0.85)';
  ctx.shadowBlur = size * 0.35;
  const s = size * (0.92 + 0.08 * Math.sin(time * 5));
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  grad.addColorStop(0, '#7bf1d3'); grad.addColorStop(0.55, '#1d9e8f'); grad.addColorStop(1, '#0f6e63');
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#eafff8'; ctx.lineWidth = Math.max(1.5, s * 0.055);
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.stroke();
  // sun emblem
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, s * 0.06); ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + time * 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.20, Math.sin(a) * s * 0.20);
    ctx.lineTo(Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.32);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawDustDevil(ctx, x, groundY, w, time) {
  ctx.save();
  ctx.translate(x, groundY);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const sway = Math.sin(time * 11 + i * 1.3) * w * 0.20 * t;
    ctx.fillStyle = `rgba(255,176,102,${0.55 + t * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(sway, -w * t * 1.7, w * (0.15 + t * 0.46), w * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(160,95,45,${0.35 + t * 0.3})`;
    ctx.lineWidth = Math.max(1.5, w * 0.03);
    ctx.beginPath();
    ctx.ellipse(sway, -w * t * 1.7, w * (0.15 + t * 0.46), w * 0.19, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(180,120,70,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.42, w * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawTumbleweed(ctx, x, groundY, w, time) {
  ctx.save();
  ctx.translate(x, groundY - w * 0.5);
  ctx.strokeStyle = '#a9743f';
  ctx.lineWidth = Math.max(1.5, w * 0.05);
  for (let i = 0; i < 9; i++) {
    const a = time * 2.4 + i * (Math.PI * 2 / 9);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * w * 0.12, Math.sin(a) * w * 0.12, w * 0.4, a, a + 2.2);
    ctx.stroke();
  }
  ctx.restore();
}
