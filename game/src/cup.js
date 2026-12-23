// The Cinder Cup: three circuits, one championship. Track definitions carry
// their own palette, roadside props and horizon so each biome reads at a
// glance; cup state tracks points and standings across the three races.
import { PALETTE } from './config.js';

export const CUP_POINTS = [15, 12, 10, 8, 6, 5, 4, 3];
export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', aiScale: 0.94 },
  { id: 'pro', label: 'PRO', aiScale: 1.0 },
  { id: 'legend', label: 'LEGEND', aiScale: 1.05 },
];

export const TRACKS = [
  {
    id: 'sunset',
    name: 'SUNSET CANYON',
    gantry: 'CINDER CANYON GP',
    tagline: 'Golden-hour mesas · the Serpentine',
    horizon: 'mesa',
    seed: 20261222,
    geometry: 'sunset',
    props: ['cactus', 'cactus', 'rock', 'shrub', 'bones', 'signpost'],
    feature: 'windmill',
    span: 'arch',
    palette: { ...PALETTE },
  },
  {
    id: 'neon',
    name: 'MIDNIGHT NEON',
    gantry: 'MIDNIGHT NEON GP',
    tagline: 'Neon pylons · moonlit hairpins',
    horizon: 'city',
    seed: 777001,
    geometry: 'neon',
    props: ['neonPylon', 'neonPylon', 'holoSign', 'lamp', 'crystal', 'neonPylon'],
    feature: 'neonTower',
    span: 'neonArch',
    palette: {
      skyTop: '#07031f', skyMid: '#1c0b4a', skyLow: '#4a1160', skyGlow: '#7b1e6e',
      sun: '#f4f1ff', mesaFar: '#140a38', mesaNear: '#1e0f4d',
      sandLight: '#191238', sandDark: '#130d30',
      asphaltLight: '#241a4d', asphaltDark: '#1e1542',
      kerbCream: '#22e6ee', kerbCoral: '#ff2e9a', lane: '#ffe95e',
      tealShadow: '#0b2a4a', ink: '#0a0620', cream: '#f2efff',
      fog: '90,40,180', shortcutLight: '#2c1c5e', shortcutDark: '#251852',
      gantryA: '#ff2e9a', gantryB: '#22e6ee',
    },
  },
  {
    id: 'river',
    name: 'RIVER DAWN',
    gantry: 'RIVER DAWN GP',
    tagline: 'Mist, pines, the old bridge',
    horizon: 'pines',
    seed: 424242,
    geometry: 'river',
    props: ['pine', 'pine', 'reed', 'rock', 'pine', 'signpost'],
    feature: 'lighthouse',
    span: 'bridge',
    palette: {
      skyTop: '#8fb8d8', skyMid: '#cfd9c8', skyLow: '#f6d9a8', skyGlow: '#ffe9bf',
      sun: '#fff3cf', mesaFar: '#5d7f72', mesaNear: '#44685c',
      sandLight: '#7fae6d', sandDark: '#6f9d60',
      asphaltLight: '#4c5a63', asphaltDark: '#43525b',
      kerbCream: '#fff6e0', kerbCoral: '#2a9d8f', lane: '#fff3d6',
      tealShadow: '#2c5f5a', ink: '#1c2b2e', cream: '#fffaf0',
      fog: '230,238,230', shortcutLight: '#d9c08a', shortcutDark: '#cbb07c',
      gantryA: '#2a9d8f', gantryB: '#f4a261',
    },
  },
];

export function createCup(startTrackIndex = 0) {
  return {
    order: [0, 1, 2].map((i) => TRACKS[(startTrackIndex + i) % TRACKS.length]),
    raceIndex: 0,               // 0..2, which cup race is next/current
    points: new Array(8).fill(0),
    wins: new Array(8).fill(0),
    awardedForRace: -1,
  };
}

// Award championship points for a finished race (once per cup race).
export function awardCupRace(cup, racersSortedByPlace) {
  if (cup.awardedForRace === cup.raceIndex) return false;
  cup.awardedForRace = cup.raceIndex;
  racersSortedByPlace.forEach((racer, i) => {
    cup.points[racer.index] += CUP_POINTS[i] || 0;
    if (i === 0) cup.wins[racer.index] += 1;
  });
  return true;
}

// Championship standings: points, then wins, then racer index.
export function cupStandings(cup, racers) {
  return [...racers].sort((a, b) =>
    cup.points[b.index] - cup.points[a.index]
    || cup.wins[b.index] - cup.wins[a.index]
    || a.index - b.index);
}

export function cupChampion(cup, racers) {
  return cupStandings(cup, racers)[0];
}
