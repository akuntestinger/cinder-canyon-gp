// Items: comeback-weighted crate rolls, the four powers, hazards and spin-outs.
import { MAX_SPEED, SEG_LEN } from './config.js';
import { segmentAt, wrapZ } from './track.js';

// Trailing racers roll stronger comebacks; the leader mostly gets defence.
export function rollItem(position, fieldSize, rnd = Math.random) {
  const t = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leader .. 1 last
  const table = [
    ['shield', 0.34 - 0.22 * t],
    ['weed', 0.30 - 0.10 * t],
    ['pepper', 0.24 + 0.30 * t],
    ['devil', 0.12 + 0.34 * t],
  ];
  let roll = rnd();
  for (const [kind, weight] of table) { if ((roll -= weight) <= 0) return kind; }
  return 'pepper';
}

export function spinOut(racer, now) {
  if (racer.shield) { racer.shield = false; racer.flashUntil = now + 0.9; return 'blocked'; }
  if (now < racer.invulnerableUntil) return 'immune';
  racer.spinUntil = now + 1.15;              // exactly one full spin
  racer.invulnerableUntil = now + 2.2;
  racer.speed = Math.min(racer.speed, MAX_SPEED * 0.12);
  return 'spun';
}

// Fire the player's held item. Returns an event word for sound / banners.
export function usePlayerItem(race, now) {
  const p = race.player;
  if (!p.item || race.phase !== 'racing') return null;
  const kind = p.item; p.item = null;
  if (kind === 'pepper') { p.boostUntil = now + 1.6; return 'pepper'; }
  if (kind === 'shield') { p.shield = true; return 'shield'; }
  if (kind === 'weed') {
    race.hazards.push({ z: wrapZ(race.track, p.z - SEG_LEN * 2), lane: p.x, born: now, owner: 0 });
    return 'weed';
  }
  if (kind === 'devil') {
    race.projectiles.push({ z: p.z + SEG_LEN * 2, lane: p.x, speed: MAX_SPEED * 1.45, born: now });
    return 'devil';
  }
  return null;
}

// Advance dust devils and dropped tumbleweeds; resolve hits on rivals and player.
export function stepItems(race, dt, now) {
  const events = [];
  for (const proj of race.projectiles) {
    proj.z += proj.speed * dt;
    // Steer toward the nearest rival just ahead, so it reads as a homing hazard.
    let target = null, bestGap = SEG_LEN * 26;
    for (const rival of race.rivals) {
      let gap = rival.total - race.player.total - (proj.z - race.player.z);
      if (gap > -SEG_LEN && gap < bestGap) { bestGap = gap; target = rival; }
    }
    if (target) proj.lane += Math.max(-dt * 1.6, Math.min(dt * 1.6, target.x - proj.lane));
    if (target && bestGap < SEG_LEN * 1.2 && Math.abs(target.x - proj.lane) < 0.42) {
      const result = spinOut(target, now);
      events.push(result === 'spun' ? `devil-hit:${target.name}` : `devil-blocked:${target.name}`);
      proj.dead = true;
    }
    if (now - proj.born > 4) proj.dead = true;
  }
  race.projectiles = race.projectiles.filter((p) => !p.dead);

  for (const hz of race.hazards) {
    for (const racer of [race.player, ...race.rivals]) {
      if (racer.index === hz.owner) continue;
      const seg = segmentAt(race.track, racer.z);
      const hzSeg = segmentAt(race.track, hz.z);
      if (seg.index === hzSeg.index && Math.abs(racer.x - hz.lane) < 0.34 && racer.speed > MAX_SPEED * 0.2) {
        if (spinOut(racer, now) === 'spun') events.push(`weed-hit:${racer.name}`);
        hz.dead = true;
      }
    }
    if (now - hz.born > 22) hz.dead = true;
  }
  race.hazards = race.hazards.filter((h) => !h.dead);
  return events;
}

// Crate pickup for the player: drive through a floating crate to roll an item.
export function checkCratePickup(race, now) {
  const p = race.player;
  if (p.item) return null;
  const seg = segmentAt(race.track, p.z + SEG_LEN);
  for (const crate of seg.crates) {
    if (now < crate.takenUntil) continue;
    if (Math.abs(p.x - crate.lane) < 0.34) {
      crate.takenUntil = now + 9;
      p.item = rollItem(race.position, race.rivals.length + 1);
      return p.item;
    }
  }
  return null;
}
