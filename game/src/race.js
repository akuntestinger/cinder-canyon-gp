// Race state: grid, countdown, kart physics with drift, AI rivals, laps and places.
import { MAX_SPEED, SEG_LEN, LAPS_TO_WIN, RACERS } from './config.js';
import { buildTrack, segmentAt, wrapZ } from './track.js';
import { TRACKS } from './cup.js';
import { checkCratePickup, stepItems, usePlayerItem } from './items.js';

const ACCEL = MAX_SPEED / 4.2;
const BRAKE = -MAX_SPEED * 0.85;
const DECEL = -MAX_SPEED / 6;
const OFFROAD_LIMIT = MAX_SPEED * 0.34;
const CENTRIFUGAL = 0.16;

function makeRacer(index) {
  const spec = RACERS[index];
  return {
    index, name: spec.name, body: spec.body, trim: spec.trim, helmet: spec.helmet, crest: spec.crest,
    x: 0, z: 0, total: 0, lap: 1, speed: 0, steer: 0,
    item: null, shield: false, boostUntil: 0, spinUntil: 0, invulnerableUntil: 0, flashUntil: 0,
    driftCharge: 0, drifting: false, finishedAt: null, skill: 0.9 + index * 0.012,
    laneTarget: 0, laneTimer: 0, wobble: index * 1.7,
  };
}

export function createRace(trackDef = TRACKS[0]) {
  const track = buildTrack(trackDef);
  const racers = RACERS.map((_, i) => makeRacer(i));
  const race = {
    track, racers, player: racers[0], rivals: racers.slice(1),
    phase: 'title',           // title -> countdown -> racing -> finished
    countdown: 3.6, time: 0, raceTime: 0, position: 8, lap: 1,
    banner: '', bannerUntil: 0, events: [], hazards: [], projectiles: [],
    bestLap: null, lapStartedAt: 0, message: '',
    difficulty: 'pro', aiScale: 1, cup: null, cupRace: 0,
  };
  placeOnGrid(race);
  return race;
}

// Staggered grid behind the line: player starts 8th and earns every place.
export function placeOnGrid(race) {
  race.racers.forEach((racer, i) => {
    const slot = i === 0 ? 7 : i - 1;                 // player at the back
    const row = Math.floor(slot / 2);
    racer.x = slot % 2 === 0 ? -0.45 : 0.45;
    racer.z = wrapZ(race.track, -SEG_LEN * (4 + row * 3));
    racer.total = -(4 + row * 3) * SEG_LEN;
    racer.lap = 1; racer.speed = 0; racer.item = null; racer.shield = false;
    racer.finishedAt = null; racer.boostUntil = 0; racer.spinUntil = 0;
    racer.laneTarget = racer.x;
  });
  race.hazards = []; race.projectiles = [];
  race.lap = 1; race.position = 8; race.raceTime = 0; race.bestLap = null;
}

// Swap the circuit (cup progression / title selection) and reset to the grid.
export function setTrack(race, trackDef) {
  race.track = buildTrack(trackDef);
  race.shortcutWarnedLap = 0;
  placeOnGrid(race);
  race.phase = 'title';
  race.banner = ''; race.message = '';
}

export function startRace(race) {
  placeOnGrid(race);
  race.phase = 'countdown';
  race.countdown = 3.6;
  race.banner = ''; race.message = '';
}

function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function overlap(x1, w1, x2, w2, pct = 1) {
  const half = (w1 + w2) / 2 * pct;
  return !(x1 + half < x2 - half || x1 - half > x2 + half);
}

function updatePositions(race) {
  const sorted = [...race.racers].sort((a, b) => b.total - a.total);
  race.position = sorted.indexOf(race.player) + 1;
  sorted.forEach((racer, i) => { racer.place = i + 1; });
}

function stepPlayer(race, input, dt, now) {
  const p = race.player;
  const seg = segmentAt(race.track, p.z);
  const speedPct = p.speed / MAX_SPEED;
  const dx = dt * 2.4 * speedPct;
  const startPosition = p.z;

  const wantDrift = input.drift && Math.abs(input.steer) > 0 && p.speed > MAX_SPEED * 0.42 && now >= p.spinUntil;
  if (wantDrift) {
    p.drifting = true;
    p.driftCharge = Math.min(2.4, p.driftCharge + dt);
  } else if (p.drifting) {
    p.drifting = false;
    if (p.driftCharge > 0.55) { p.boostUntil = now + 0.7 + p.driftCharge * 0.55; race.events.push('drift-boost'); }
    p.driftCharge = 0;
  }
  const steerPower = p.drifting ? 1.55 : 1;
  p.x += dx * input.steer * steerPower;
  p.steer += ((input.steer || 0) - p.steer) * Math.min(1, dt * 9);
  p.x -= dx * speedPct * seg.curve * CENTRIFUGAL * (p.drifting ? 0.45 : 1);

  // The dry-riverbed shortcut: sandy chute right of the road, shorter but rough.
  const segIdx = seg.index;
  const inShortcut = segIdx >= race.track.shortcutStart && segIdx <= race.track.shortcutEnd && p.x > 1.02 && p.x < 2.05;
  race.inShortcut = inShortcut;
  if (segIdx === race.track.shortcutStart - 14 && race.shortcutWarnedLap !== race.lap) {
    race.shortcutWarnedLap = race.lap;
    showBanner(race, 'SHORTCUT \u2192', now, 2.4);
  }

  const offRoad = Math.abs(p.x) > 1 && !inShortcut;
  if (input.accelerate) p.speed += ACCEL * dt;
  else if (input.brake) p.speed += BRAKE * dt;
  else p.speed += DECEL * dt;
  if (now < p.boostUntil) p.speed += ACCEL * 1.5 * dt;
  if (now < p.spinUntil) p.speed = Math.min(p.speed, MAX_SPEED * 0.14);
  if (offRoad && p.speed > OFFROAD_LIMIT) p.speed += (OFFROAD_LIMIT - p.speed) * Math.min(1, dt * 2.4);
  const topSpeed = now < p.boostUntil ? MAX_SPEED * 1.22 : MAX_SPEED;
  p.speed = clamp(p.speed, 0, topSpeed);
  p.x = clamp(p.x, -2.35, 2.35);

  // Bump rivals: a nudge, never a full stop.
  for (const rival of race.rivals) {
    if (Math.abs(rival.total - p.total) < SEG_LEN * 1.1 && overlap(p.x, 0.62, rival.x, 0.62, 0.85)) {
      if (p.speed > rival.speed) { p.speed = Math.max(rival.speed * 0.985, p.speed - MAX_SPEED * dt * 0.55); race.events.push('bump'); }
      p.x += (p.x < rival.x ? -1 : 1) * dt * 2.2;
    }
  }

  const advance = p.speed * dt * (inShortcut ? 1.22 : 1);  // the chute cuts the bend
  p.z = increase(p.z, advance, race.track.length);
  p.total += advance;

  // Lap crossing: total distance passes each multiple of the track length.
  const newLap = Math.floor(Math.max(0, p.total) / race.track.length) + 1;
  if (newLap > race.lap && p.total > 0) {
    const lapTime = race.raceTime - race.lapStartedAt;
    if (race.lapStartedAt > 0 && (race.bestLap === null || lapTime < race.bestLap)) race.bestLap = lapTime;
    race.lapStartedAt = race.raceTime;
    race.lap = newLap;
    if (race.lap === LAPS_TO_WIN) showBanner(race, 'FINAL LAP!', now, 2.2);
    else if (race.lap <= LAPS_TO_WIN) showBanner(race, `LAP ${race.lap} / ${LAPS_TO_WIN}`, now, 1.8);
    race.events.push('lap');
  }
  if (p.total >= LAPS_TO_WIN * race.track.length && race.phase === 'racing') {
    race.phase = 'finished';
    p.finishedAt = race.raceTime;
    updatePositions(race);
    race.message = race.position === 1 ? 'YOU WIN THE CINDER CUP!' : `FINISHED ${ordinal(race.position)} OF 8`;
    race.events.push('finish');
  }
  void startPosition;
}

function stepRival(race, rival, dt, now) {
  const seg = segmentAt(race.track, rival.z);
  // Rubber-banding keeps the pack honest: far ahead eases off, far behind pushes.
  const gap = rival.total - race.player.total;
  const rubber = clamp(-gap / (SEG_LEN * 140), -0.06, 0.08);
  let target = MAX_SPEED * (0.735 + rival.skill * 0.055 + rubber) * (race.aiScale || 1);
  if (now < rival.spinUntil) target = MAX_SPEED * 0.1;
  if (Math.abs(seg.curve) >= 5) target *= 0.9;
  rival.speed += clamp(target - rival.speed, -MAX_SPEED * dt * 0.8, ACCEL * 0.72 * dt);

  rival.laneTimer -= dt;
  if (rival.laneTimer <= 0) {
    rival.laneTimer = 1.4 + Math.random() * 2.2;
    rival.laneTarget = clamp(-seg.curve * 0.09 + (Math.random() - 0.5) * 1.1, -0.78, 0.78);
  }
  rival.x += clamp(rival.laneTarget - rival.x, -dt * 0.85, dt * 0.85);
  rival.steer = clamp((rival.laneTarget - rival.x) * 1.6, -1, 1);
  rival.z = increase(rival.z, rival.speed * dt, race.track.length);
  rival.total += rival.speed * dt;
  rival.lap = Math.floor(Math.max(0, rival.total) / race.track.length) + 1;
  if (rival.total >= LAPS_TO_WIN * race.track.length && rival.finishedAt === null) {
    rival.finishedAt = race.raceTime;
  }
}

export function showBanner(race, text, now, seconds = 2) {
  race.banner = text; race.bannerUntil = now + seconds;
}
export function ordinal(n) { return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`; }

export function stepRace(race, input, dt, now) {
  race.time = now;
  race.events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (input.accelerate && race.countdown < 0.45 && race.countdown > 0) race.player.boostUntil = now + 0.9; // rocket start
    if (race.countdown <= 0) { race.phase = 'racing'; showBanner(race, 'GO!', now, 1.1); race.events.push('go'); }
    updatePositions(race);
    return race.events;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return race.events;
  race.raceTime += dt;
  if (input.useItem) { const used = usePlayerItem(race, now); if (used) race.events.push(`item:${used}`); }
  stepPlayer(race, race.phase === 'finished' ? { steer: 0, accelerate: true } : input, dt, now);
  for (const rival of race.rivals) stepRival(race, rival, dt, now);
  race.events.push(...stepItems(race, dt, now));
  const picked = checkCratePickup(race, now);
  if (picked) { race.events.push(`pickup:${picked}`); showBanner(race, 'ITEM!', now, 0.7); }
  updatePositions(race);
  return race.events;
}
