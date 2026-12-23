// The three Cinder Cup circuits: loops of road segments with curves, hills,
// kerbs, biome scenery, item-crate rows and the signed shortcut chute.
import { SEG_LEN, RUMBLE } from './config.js';

const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 5, medium: 11, high: 19 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}
function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [], crates: [], fog: 0, clip: 0, looped: false,
    colour: Math.floor(n / RUMBLE) % 2,
  });
}
function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}
const straight = (s, n = 25) => addRoad(s, n, n, n, CURVE.none, HILL.none);
const hill = (s, n, h) => addRoad(s, n, n, n, CURVE.none, h);
const curveRoad = (s, n, c, h) => addRoad(s, n, n, n, c, h);
const sCurves = (s) => {
  addRoad(s, 22, 22, 22, -CURVE.easy, HILL.none);
  addRoad(s, 22, 22, 22, CURVE.medium, HILL.low);
  addRoad(s, 22, 22, 22, CURVE.easy, -HILL.low);
  addRoad(s, 22, 22, 22, -CURVE.medium, HILL.medium);
  addRoad(s, 22, 22, 22, -CURVE.easy, -HILL.medium);
};

// Deterministic scatter so every visit (and every screenshot) sees the same canyon.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const GEOMETRIES = {
  // Sunset Canyon: the original circuit, unchanged.
  sunset(segments) {
    straight(segments, 30);                                   // start / finish straight
    curveRoad(segments, 34, CURVE.medium, HILL.low);          // Sunset Sweeper (right)
    sCurves(segments);                                        // the Serpentine
    hill(segments, 26, HILL.high);                            // climb to the mesa top
    curveRoad(segments, 30, -CURVE.hard, -HILL.medium);       // Hairpin of Echoes (left)
    straight(segments, 22);                                   // riverbed straight (shortcut)
    curveRoad(segments, 34, CURVE.easy, HILL.medium);         // Archway Bend
    addRoad(segments, 26, 26, 26, -CURVE.medium, -HILL.high); // plunge back to the start
    curveRoad(segments, 28, -CURVE.easy, HILL.none);          // final kink onto the straight
  },
  // Midnight Neon: tighter, flatter, mirrored — hairpins and switchbacks.
  neon(segments) {
    straight(segments, 26);
    curveRoad(segments, 28, -CURVE.hard, HILL.none);          // Neon Hairpin (left)
    addRoad(segments, 18, 18, 18, CURVE.medium, HILL.low);
    addRoad(segments, 18, 18, 18, -CURVE.medium, -HILL.low);
    addRoad(segments, 18, 18, 18, CURVE.hard, HILL.none);     // switchback pair
    addRoad(segments, 18, 18, 18, -CURVE.hard, HILL.low);
    hill(segments, 22, HILL.medium);
    curveRoad(segments, 30, CURVE.medium, -HILL.medium);      // pylon sweeper
    straight(segments, 22);                                   // shortcut straight
    curveRoad(segments, 26, -CURVE.easy, HILL.low);
    addRoad(segments, 24, 24, 24, CURVE.medium, -HILL.low);
    curveRoad(segments, 26, CURVE.easy, HILL.none);
  },
  // River Dawn: long flowing straights and gentle bends along the water.
  river(segments) {
    straight(segments, 36);                                   // bridge straight
    curveRoad(segments, 40, CURVE.easy, HILL.low);            // riverside bend
    hill(segments, 30, HILL.medium);
    curveRoad(segments, 36, -CURVE.medium, -HILL.low);        // pinewood curve
    straight(segments, 30);                                   // mist straight (shortcut)
    sCurves(segments);
    curveRoad(segments, 34, CURVE.medium, HILL.medium);
    addRoad(segments, 26, 26, 26, -CURVE.easy, -HILL.high);
    curveRoad(segments, 30, -CURVE.easy, HILL.none);
  },
};

export function buildTrack(def) {
  const segments = [];
  GEOMETRIES[def.geometry](segments);

  // Flatten the join so the loop closes at the start line's height.
  const total = segments.length;
  const joinY = segments[total - 1].p2.world.y;
  for (let n = 0; n < 24; n++) {
    const seg = segments[total - 24 + n];
    seg.p2.world.y = easeInOut(joinY, 0, (n + 1) / 24);
    if (n + 1 < 24) segments[total - 24 + n + 1].p1.world.y = seg.p2.world.y;
  }

  const rnd = seededRandom(def.seed);
  const kinds = def.props;
  for (let n = 8; n < total; n += 2) {
    if (rnd() < 0.82) segments[n].sprites.push({ kind: kinds[Math.floor(rnd() * kinds.length)], offset: -(2.4 + rnd() * 3.4) });
    if (rnd() < 0.82) segments[n].sprites.push({ kind: kinds[Math.floor(rnd() * kinds.length)], offset: 2.4 + rnd() * 3.4 });
    if (n % 46 === 0 && n > 60 && n < total - 60) segments[n].sprites.push({ kind: def.feature, offset: -4.6 });
    if (n % 58 === 20 && n > 80 && n < total - 80) segments[n].sprites.push({ kind: def.span, offset: 0 });
  }
  // Item-crate rows across the racing line, five per lap.
  const crateRows = [0.06, 0.17, 0.30, 0.44, 0.60, 0.74, 0.88];
  for (const f of crateRows) {
    const at = Math.floor(total * f);
    for (const lane of [-0.62, -0.21, 0.21, 0.62]) {
      segments[at].crates.push({ lane, takenUntil: 0 });
    }
  }
  // The dry-riverbed shortcut: a sandy chute on the right of the riverbed straight.
  const shortcutStart = Math.floor(total * 0.565);
  const shortcutEnd = Math.floor(total * 0.665);
  segments[shortcutStart - 4].sprites.push({ kind: 'shortcutSign', offset: 1.9 });
  segments[shortcutStart].sprites.push({ kind: 'shortcutSign', offset: 2.2 });
  segments[shortcutStart + 24].sprites.push({ kind: 'shortcutSign', offset: 2.3 });
  segments[shortcutStart + 52].sprites.push({ kind: 'shortcutSign', offset: 2.3 });

  // Start gantry + chequered line live on segment 0; grid slots behind it wrap the loop.
  segments[2].sprites.push({ kind: 'gantry', offset: 0 });

  // Minimap outline: integrate heading from curvature into a closed-ish loop.
  const outline = [];
  const curveSum = segments.reduce((a, s2) => a + s2.curve, 0);
  const headingScale = curveSum !== 0 ? (Math.PI * 2) / curveSum : 0.0016;
  let heading = -Math.PI / 2, mx = 0, my = 0;
  for (const seg of segments) {
    heading += seg.curve * headingScale;
    mx += Math.cos(heading); my += Math.sin(heading);
    outline.push({ x: mx, y: my });
  }
  const xs = outline.map((p) => p.x), ys = outline.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  for (const p of outline) { p.x = (p.x - minX) / (maxX - minX); p.y = (p.y - minY) / (maxY - minY); }

  return { def, segments, length: total * SEG_LEN, shortcutStart, shortcutEnd, outline };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}
export function wrapZ(track, z) {
  const len = track.length;
  return ((z % len) + len) % len;
}

// Back-compat: the original Sunset Canyon circuit on its own.
export function buildCinderCanyonTrack() {
  return buildTrack({
    id: 'sunset', geometry: 'sunset', seed: 20261222,
    props: ['cactus', 'cactus', 'rock', 'shrub', 'bones', 'signpost'],
    feature: 'windmill', span: 'arch',
  });
}
