// Cinder Canyon GP — shared constants: palette, racers, item catalogue.
export const VIEW = { width: 1280, height: 800 };
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per kerb stripe
export const ROAD_WIDTH = 2100;      // half-width of the asphalt in world units
export const DRAW_SEGMENTS = 86;     // how far ahead the road is drawn
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;    // 1 / tan(fov/2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const MAX_SPEED = SEG_LEN * 62;
export const LAPS_TO_WIN = 3;

export const PALETTE = {
  skyTop: '#3b1d5e', skyMid: '#b83a5e', skyLow: '#ff8c42', sun: '#ffd97a',
  mesaFar: '#7a2e52', mesaNear: '#93355a', sandLight: '#e8955a', sandDark: '#d97f47',
  asphaltLight: '#4a3a5e', asphaltDark: '#443556', kerbCream: '#ffe8c9', kerbCoral: '#e64545',
  lane: '#ffd97a', tealShadow: '#1d5e63', ink: '#241128', cream: '#fff3d6',
};

// Eight racers, each a colour + helmet silhouette you can tell apart at a glance.
export const RACERS = [
  { name: 'YOU',   body: '#e63946', trim: '#ffd166', helmet: '#fff3d6', crest: 'fin' },
  { name: 'MESA',  body: '#2a9d8f', trim: '#e9f5db', helmet: '#ffd166', crest: 'horns' },
  { name: 'DUSTY', body: '#f4a261', trim: '#264653', helmet: '#264653', crest: 'cap' },
  { name: 'VIOLET',body: '#7b2cbf', trim: '#ff8fab', helmet: '#ff8fab', crest: 'fin' },
  { name: 'COBALT',body: '#277da1', trim: '#f9c74f', helmet: '#f9c74f', crest: 'horns' },
  { name: 'CACTUS',body: '#43aa8b', trim: '#f94144', helmet: '#f1fa8c', crest: 'cap' },
  { name: 'ROSE',  body: '#ef476f', trim: '#118ab2', helmet: '#118ab2', crest: 'fin' },
  { name: 'EMBER', body: '#fb8500', trim: '#023047', helmet: '#023047', crest: 'horns' },
];

export const ITEMS = {
  pepper:  { label: 'SUN PEPPER',    icon: '🌶', blurb: 'instant boost' },
  devil:   { label: 'DUST DEVIL',    icon: '🌪', blurb: 'spins the kart ahead' },
  weed:    { label: 'TUMBLEWEED',    icon: '🌀', blurb: 'dropped hazard behind you' },
  shield:  { label: 'MIRAGE SHIELD', icon: '🛡', blurb: 'blocks one hit' },
};
