// Turkey Run — Great Thanksgiving Escape: every tuning number and colour in one place.
// Side-view endless runner on a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels the turkey covers per metre of escape distance. */
export const PX_PER_METRE = 40;
/** Reach the farm gate at this distance and the turkey escapes (the run ends a winner). */
export const ESCAPE_METRES = 1000;

export const PLAYER = {
  /** Screen x of the turkey; it runs in place while the farm scrolls past. */
  x: 300,
  width: 64,
  height: 56,
  /** Gravity and jump: a full jump clears the tallest fence, a double jump the oven. */
  gravity: 2000,
  jumpVelocity: 950,
  doubleJumpVelocity: 800,
  maxFall: 1200,
  /** Hits the turkey can take before the farmer catches it. */
  lives: 3,
  /** Seconds of mercy after a hit, while the turkey blinks. */
  invulnerable: 1.6,
  /** Seconds a golden feather's protection lasts. */
  featherTime: 4,
};

export const RUN = {
  speed0: 330,
  speedPerLevel: 26,
  maxSpeed: 720,
  /** Seconds of running per level; speed and spawn density stop growing at the last level. */
  secondsPerLevel: 14,
  maxLevel: 10,
};

/** Ground obstacles the turkey must jump over. width/height are the collision box. */
export const OBSTACLES = {
  fence: { width: 46, height: 52, weight: 3, minGap: 300 },
  hay: { width: 74, height: 64, weight: 3, minGap: 330 },
  pumpkin: { width: 52, height: 40, weight: 2, minGap: 280 },
  knife: { width: 26, height: 72, weight: 2, minGap: 340 },
  oven: { width: 96, height: 76, weight: 2, minGap: 380 },
};
export const OBSTACLE_KINDS = ['fence', 'hay', 'pumpkin', 'knife', 'oven'];

/** Spawn pacing, in seconds of running between obstacle groups. */
export const SPAWN = {
  interval0: 1.15,
  intervalScale: 0.94,
  minInterval: 0.55,
  /** Chance a group is a pair of obstacles instead of one. */
  pairChance: 0.3,
  /** Chance a group carries corn above or beside it. */
  cornChance: 0.55,
};

export const CORN = {
  size: 26,
  points: 10,
  /** Corn flies in short arcs of this many cobs. */
  arc: 4,
  interval: 1.7,
  jitter: 0.9,
};

export const FEATHER = {
  size: 34,
  points: 50,
  /** One golden feather about this often, in seconds of running. */
  interval: 17,
};

export const PIE = {
  size: 30,
  points: 25,
  /** One pie slice about this often, in seconds of running. */
  interval: 23,
};

export const SCORE = {
  perMetre: 1,
  escapeBonus: 500,
};

/** How many obstacles, pickups and particles can exist at once; pools are allocated once. */
export const POOL_SIZE = 48;
export const PARTICLE_POOL = 90;

/** The farmer: how far behind the turkey he starts, and how much closer each hit brings him. */
export const FARMER = {
  gap0: 190,
  gapPerHit: 52,
  width: 58,
  height: 96,
};

export const PALETTE = {
  backdrop: '#1c1030',
  skyTop: '#2b1b4d',
  skyMid: '#b34a2e',
  skyLow: '#f2a541',
  sun: '#ffd97a',
  sunGlow: 'rgba(255, 217, 122, 0.35)',
  cloud: 'rgba(255, 226, 196, 0.75)',
  hillFar: '#5d3a5e',
  hillNear: '#4a2c44',
  barn: '#3a2333',
  barnRoof: '#2c1826',
  silo: '#4a2c44',
  fence: '#6b4423',
  cornStalk: '#7a8c2f',
  cornLeaf: '#5d7024',
  ground: '#6b4a26',
  groundTop: '#8a6a35',
  grass: '#a8894a',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a3b', '#8a5a2b'],
  turkeyHead: '#e8dcc8',
  turkeyBeak: '#e8912d',
  turkeyWattle: '#e5534b',
  turkeyLeg: '#e8912d',
  farmerShirt: '#7a8c9e',
  farmerOveralls: '#3f5a78',
  farmerHat: '#d9c27a',
  farmerSkin: '#e8b98a',
  farmerCleaver: '#c9ced6',
  knifeBlade: '#dfe3ea',
  knifeHandle: '#3a2a1a',
  ovenBody: '#241f26',
  ovenDoor: '#ff7a2d',
  flame: ['#ffd23e', '#ff8c1a', '#ff5a1a'],
  hay: '#d9a441',
  hayBand: '#8a6a35',
  pumpkin: '#e8722a',
  pumpkinDark: '#b9541a',
  corn: '#f2c94c',
  cornHusk: '#7a8c2f',
  feather: '#ffd23e',
  pie: '#e8a33c',
  pieCrust: '#c98a3b',
  panel: 'rgba(28, 16, 48, 0.92)',
  panelEdge: '#f2a541',
  text: '#fdf3dd',
  muted: '#d9b48a',
  heart: '#e5534b',
  heartEmpty: '#5d3a5e',
  dust: 'rgba(222, 196, 150, 0.5)',
  leaf: ['#e8a33c', '#d2691e', '#c96a3b', '#7a8c2f'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
