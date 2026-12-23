// Boot and game loop: fixed-step race simulation, particles, the Cinder Cup
// championship flow (title track/difficulty choice, three races, points),
// and staged screenshot scenes (?shot=cover|grid|item|finish) that play the
// real rules into a moment on each biome.
import { VIEW, SEG_LEN, MAX_SPEED } from './config.js';
import { createRace, startRace, stepRace, showBanner, setTrack } from './race.js';
import { renderRace, TITLE_LAYOUT, RESULTS_LAYOUT } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { segmentAt } from './track.js';
import { TRACKS, DIFFICULTIES, createCup, awardCupRace } from './cup.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');

const race = createRace(TRACKS[0]);
const audio = createAudio();
let paused = false;
let skyOffset = 0;
const particles = [];

// ---- championship state ----
let selectedTrack = 0;
let cup = createCup(0);
race.cup = cup;
race.cupRace = 0;

function chooseTrack(index) {
  selectedTrack = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
  cup = createCup(selectedTrack);
  race.cup = cup;
  race.cupRace = 0;
  setTrack(race, TRACKS[selectedTrack]);
}
function chooseDifficulty(index) {
  const diff = DIFFICULTIES[((index % DIFFICULTIES.length) + DIFFICULTIES.length) % DIFFICULTIES.length];
  race.difficulty = diff.id;
  race.aiScale = diff.aiScale;
}
function beginCupRace() {
  cup.raceIndex = race.cupRace;
  setTrack(race, cup.order[race.cupRace]);
  startRace(race);
}
function advanceCup() {
  if (race.cupRace >= 2) {          // cup done: back to title for a new cup
    race.cupRace = 0;
    chooseTrack(selectedTrack);
    return;
  }
  race.cupRace += 1;
  beginCupRace();
}
function confirm() {
  audio.unlock();
  if (race.phase === 'title') { race.cupRace = 0; cup = createCup(selectedTrack); race.cup = cup; beginCupRace(); }
  else if (race.phase === 'finished') advanceCup();
}
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * VIEW.width / rect.width,
    y: (e.clientY - rect.top) * VIEW.height / rect.height,
  };
}
const inside = (pt, r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;

const input = createInput(canvas, {
  onConfirm: confirm,
  onRestart() {
    audio.unlock();
    if (race.phase === 'title') { confirm(); return; }
    // Restarting a cup race re-runs that race; points already awarded stand
    // only if the race had finished, so un-award by rebuilding when needed.
    if (race.phase === 'finished' && cup.awardedForRace === race.cupRace) return;
    beginCupRace();
    paused = false;
  },
  onPause() { if (race.phase === 'racing') paused = !paused; },
  onMute() { audio.toggleMute(); },
  onKey(code) {
    if (race.phase !== 'title') return;
    if (code === 'ArrowLeft' || code === 'KeyA') chooseTrack(selectedTrack - 1);
    else if (code === 'ArrowRight' || code === 'KeyD') chooseTrack(selectedTrack + 1);
    else if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyW' || code === 'KeyS') {
      const cur = DIFFICULTIES.findIndex((d) => d.id === race.difficulty);
      chooseDifficulty(cur + (code === 'ArrowUp' || code === 'KeyW' ? -1 : 1));
    }
  },
  onPointer(e) {
    audio.unlock();
    const pt = canvasPoint(e);
    if (race.phase === 'title') {
      const card = TITLE_LAYOUT.cards.findIndex((r) => inside(pt, r));
      if (card >= 0) { chooseTrack(card); return; }
      const pill = TITLE_LAYOUT.difficulties.findIndex((r) => inside(pt, r));
      if (pill >= 0) { chooseDifficulty(pill); return; }
      if (inside(pt, TITLE_LAYOUT.start)) confirm();
    } else if (race.phase === 'finished') {
      if (inside(pt, RESULTS_LAYOUT.next)) advanceCup();
    }
  },
});

function spawnParticles(kind, count) {
  const p = race.player;
  for (let i = 0; i < count; i++) {
    const base = { x: VIEW.width / 2 + p.steer * 26, y: VIEW.height - 60, life: 0, maxLife: 0.7, size: 4, shape: 'dot', colour: '#ffd166', vx: 0, vy: 0, rot: 0 };
    if (kind === 'sparks') {
      const tier = p.driftCharge < 0.55 ? '#7bf1d3' : p.driftCharge < 1.2 ? '#ffd166' : '#ff5d8f';
      const side = Math.random() < 0.5 ? -1 : 1;
      Object.assign(base, {
        shape: 'spark',
        x: base.x + side * (118 + Math.random() * 26), y: VIEW.height - 34 - Math.random() * 16,
        vx: side * (140 + Math.random() * 300) - p.steer * 160, vy: -Math.random() * 260 - 60,
        size: 6 + Math.random() * 7, colour: tier, maxLife: 0.6,
      });
    } else if (kind === 'dust') {
      Object.assign(base, {
        x: base.x + (Math.random() - 0.5) * 240, y: VIEW.height - 30,
        vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 90,
        size: 9 + Math.random() * 16, colour: 'rgba(244,196,140,0.75)', maxLife: 0.9,
      });
    } else if (kind === 'confetti') {
      Object.assign(base, {
        x: Math.random() * VIEW.width, y: -20 - Math.random() * 260,
        vx: (Math.random() - 0.5) * 70, vy: 130 + Math.random() * 150,
        size: 9 + Math.random() * 8, shape: 'rect', rot: Math.random() * 6,
        colour: ['#e63946', '#ffd166', '#2a9d8f', '#7b2cbf', '#fb8500'][i % 5], maxLife: 3.4,
      });
    }
    base.life = base.maxLife;
    particles.push(base);
  }
}
function stepParticles(dt) {
  for (const pt of particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.shape === 'rect') { pt.rot += dt * 5; pt.vy += 60 * dt; }
    else pt.vy += 420 * dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
}

// ---- staged screenshot scenes: real state, real renderer, frozen at the moment ----
function stageShot(name) {
  const now = 100;
  const place = (racer, totalDist, x, speedPct = 0.92) => {
    const trackLen = race.track.length;
    racer.total = totalDist;
    racer.z = ((totalDist % trackLen) + trackLen) % trackLen;
    racer.x = x;
    racer.speed = MAX_SPEED * speedPct;
    racer.lap = Math.floor(Math.max(0, totalDist) / trackLen) + 1;
  };
  const setupCup = (startIdx, cupRaceIdx) => {
    selectedTrack = startIdx;
    cup = createCup(startIdx);
    race.cup = cup;
    race.cupRace = cupRaceIdx;
    cup.raceIndex = cupRaceIdx;
    setTrack(race, cup.order[cupRaceIdx]);
    startRace(race);
    race.phase = 'racing';
  };

  if (name === 'grid') {
    // Midnight Neon starting grid: 8 karts under the neon gantry, countdown 2.
    setupCup(1, 0);
    race.phase = 'countdown';
    race.countdown = 2.55;
    race.raceTime = 0;
    race.rivals.forEach((r, i) => { r.speed = 0; r.place = i + 1; });
    race.player.speed = 0; race.position = 8; race.lap = 1; race.player.place = 8;
    race.player.total = -SEG_LEN * 16.5;
    race.player.x = 0;
    race.player.z = ((race.player.total % race.track.length) + race.track.length) % race.track.length;
    return now;
  }
  if (name === 'cover') {
    // Sunset Canyon drift battle on the Sweeper curve, final lap, 2nd of 8:
    // leader ahead, two rivals flanking in the foreground, pink drift sparks.
    setupCup(0, 0);
    const trackLen = race.track.length;
    const base = trackLen * 2 + trackLen * 0.147;
    place(race.player, base, 0.10, 0.97);
    race.player.drifting = true; race.player.driftCharge = 1.45; race.player.steer = 0.85;
    race.player.item = 'devil';
    race.player.place = 2;
    place(race.rivals[0], base + SEG_LEN * 11, -0.40);            // leader (MESA)
    place(race.rivals[1], base + SEG_LEN * 3.0, -0.60);           // foreground left
    place(race.rivals[2], base + SEG_LEN * 4.6, 0.62);            // foreground right
    place(race.rivals[3], base + SEG_LEN * 20, 0.45);
    place(race.rivals[4], base + SEG_LEN * 29, -0.15);
    place(race.rivals[5], base - SEG_LEN * 9, 0.4);
    place(race.rivals[6], base - SEG_LEN * 14, -0.45);
    race.rivals.forEach((r, i) => { r.place = [1, 3, 4, 5, 6, 7, 8][i]; r.steer = 0.7; });
    race.lap = 3; race.position = 2; race.raceTime = 58.4;
    showBanner(race, '', now, 0);
    for (let batch = 0; batch < 7; batch++) { spawnParticles('sparks', 34); stepParticles(0.045); }
    return now;
  }
  if (name === 'item') {
    // River Dawn: crate row in the foreground, a Dust Devil spinning a rival
    // out ahead, Mirage Shield up, and the dirt shortcut branching right.
    setupCup(2, 0);
    const trackLen = race.track.length;
    const crateSeg = race.track.segments.findIndex((s) => s.index > race.track.shortcutStart && s.crates.length);
    const base = (crateSeg - 14) * SEG_LEN;
    place(race.player, base, -0.42, 0.94);
    race.player.place = 4;
    race.player.item = 'pepper';
    race.player.shield = true;
    place(race.rivals[0], base + SEG_LEN * 17, 0.52);
    race.rivals[0].spinUntil = now + 0.8; race.rivals[0].speed = MAX_SPEED * 0.16;
    place(race.rivals[1], base + SEG_LEN * 27, -0.55);
    place(race.rivals[2], base + SEG_LEN * 37, 0.55);
    race.rivals.slice(3).forEach((r, i) => place(r, base - SEG_LEN * (8 + i * 6), i % 2 ? 0.45 : -0.45));
    race.projectiles.push({ z: race.player.z + SEG_LEN * 12.5, lane: 0.05, speed: 0, born: now });
    race.hazards.push({ z: race.player.z + SEG_LEN * 22, lane: -0.35, born: now, owner: 0 });
    race.lap = 2; race.position = 4; race.raceTime = 44.9;
    race.rivals.forEach((r, i) => { r.place = [3, 1, 2, 5, 6, 7, 8][i]; });
    showBanner(race, '', now, 0);
    void trackLen;
    return now;
  }
  if (name === 'finish') {
    // Midnight Neon cup finale: crossing the chequered line 1st on lap 3,
    // confetti falling, results + cup points table beside the finish line.
    // Cup order river -> sunset -> neon, so the finale is Midnight Neon.
    selectedTrack = 2;
    cup = createCup(2);
    race.cup = cup; race.cupRace = 2; cup.raceIndex = 2;
    // Points from the first two cup races (player leads narrowly).
    cup.points = [27, 25, 19, 22, 14, 11, 8, 6];
    cup.wins = [1, 1, 0, 0, 0, 0, 0, 0];
    setTrack(race, TRACKS[1]);
    startRace(race);
    const trackLen = race.track.length;
    const base = trackLen * 3 - SEG_LEN * 3.2;
    place(race.player, base, -0.28, 1.02);
    race.player.boostUntil = now + 1;
    race.player.item = 'shield';
    race.player.finishedAt = 61.8;
    place(race.rivals[0], base - SEG_LEN * 6.5, 0.55);
    place(race.rivals[1], base - SEG_LEN * 10, -0.7);
    race.rivals.slice(2).forEach((r, i) => place(r, base - SEG_LEN * (26 + i * 9), i % 2 ? 0.4 : -0.4));
    race.lap = 3; race.position = 1; race.raceTime = 61.8; race.bestLap = 19.6;
    race.rivals.forEach((r, i) => { r.place = i + 2; });
    race.player.place = 1;
    race.phase = 'finished';
    race.message = 'YOU WIN THE CINDER CUP!';
    awardCupRace(cup, [race.player, ...race.rivals]);
    showBanner(race, '', now, 0);
    spawnParticles('confetti', 150);
    stepParticles(0.9);
    return now;
  }
  race.phase = 'title';
  return now;
}

const shot = new URLSearchParams(location.search).get('shot');
let shotTime = null;
if (shot) shotTime = stageShot(shot);

let last = performance.now() / 1000;
let accumulator = 0;
const STEP = 1 / 60;
function frame() {
  requestAnimationFrame(frame);
  const nowMs = performance.now() / 1000;
  let dt = Math.min(0.1, nowMs - last);
  last = nowMs;
  if (shotTime !== null) {
    renderRace(ctx, race, { time: shotTime, skyOffset: 240, particles, paused: false });
    return;
  }
  const now = nowMs;
  if (!paused) {
    accumulator += dt;
    const controls = input.poll();
    while (accumulator >= STEP) {
      const events = stepRace(race, controls, STEP, now);
      for (const ev of events) {
        audio.event(ev);
        if (ev === 'finish') {
          const sorted = [...race.racers].sort((a, b) => b.total - a.total);
          sorted.forEach((r, i) => { r.place = i + 1; });
          awardCupRace(cup, sorted);
          if (race.position === 1) spawnParticles('confetti', 160);
        }
      }
      accumulator -= STEP;
    }
    const p = race.player;
    if (p.drifting) spawnParticles('sparks', 6);
    if (Math.abs(p.x) > 1 && p.speed > MAX_SPEED * 0.3) spawnParticles('dust', 2);
    if (race.phase === 'finished' && race.position === 1 && Math.random() < 0.3) spawnParticles('confetti', 3);
    stepParticles(dt);
    const seg = segmentAt(race.track, p.z);
    skyOffset += seg.curve * (p.speed / MAX_SPEED) * dt * 26;
    audio.engine(p.speed / MAX_SPEED, race.phase === 'racing');
    status.textContent = race.phase === 'racing'
      ? `${race.position} of 8, lap ${race.lap} of 3${p.item ? `, holding ${p.item}` : ''}`
      : race.phase;
  }
  renderRace(ctx, race, { time: now, skyOffset, particles, paused });
}
requestAnimationFrame(frame);
