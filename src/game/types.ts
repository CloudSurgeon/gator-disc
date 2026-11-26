export type OrientationPref = 'auto' | 'portrait' | 'landscape';
export type LayoutMode = 'portrait' | 'landscape';
export type GameMode = 'course' | 'endless';
export type GamePhase =
  | 'title'
  | 'aim'
  | 'flight'
  | 'wade'
  | 'wipeout'
  | 'holeClear'
  | 'shop'
  | 'gameOver'
  | 'victory';

export type FashionId = 'crocs' | 'pitVipers' | 'floatie' | 'retriever' | 'cape';

export type SabotageType =
  | 'palmKick'
  | 'pelicanSwat'
  | 'windGust'
  | 'gripLock'
  | 'turtleBounce';

export type GatorKind = 'cruiser' | 'submarine' | 'bull' | 'boss';
export type GatorState =
  | 'patrol'
  | 'chase'
  | 'submerged'
  | 'surfacing'
  | 'telegraph'
  | 'charge'
  | 'stunned'
  | 'tailWhip';

export interface Vec2 {
  x: number;
  y: number;
}

export interface FashionItem {
  id: FashionId;
  name: string;
  emoji: string;
  cost: number;
  shortTag: string;
  description: string;
  accentColor: string;
  consumableShield?: boolean;
}

export interface TerrainZone {
  kind: 'lilypad' | 'sandbar' | 'stump';
  x: number;
  y: number;
  r: number;
  seed: number;
}

export interface HoleConfig {
  holeNumber: number;
  name: string;
  subtitle: string;
  par: number;
  discCount: number;
  sabotage: SabotageType;
  sabotageQuip: string;
  windX: number;
  windY: number;
  hasRain: boolean;
  isDusk: boolean;
  hasPelicans: boolean;
  turtleCount: number;
  isBoss: boolean;
  waterTint: string;
  deepTint: string;
  gators: Array<{
    kind: GatorKind;
    x: number;
    y: number;
    speed: number;
  }>;
  terrain: TerrainZone[];
}

export interface DiscEntity {
  id: number;
  x: number;
  y: number;
  z: number; // height above water during flight
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  color: string;
  rimColor: string;
  moldName: string;
  isGolden: boolean;
  state: 'tee' | 'flying' | 'sabotaged' | 'pond' | 'collected';
  riskMultiplier: number;
  bobPhase: number;
  sabotageTimer: number;
}

export interface GatorEntity {
  id: number;
  kind: GatorKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  baseSpeed: number;
  state: GatorState;
  stateTimer: number;
  jawOpen: number;
  tailPhase: number;
  targetX: number;
  targetY: number;
  chargeDirX: number;
  chargeDirY: number;
  submergeAlpha: number;
  bossCycle: number;
  shockwaveRadius: number;
}

export interface TurtleEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  swimPhase: number;
}

export interface PelicanEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  altitude: number;
  wingPhase: number;
  active: boolean;
  isSabotageBird: boolean;
  cooldown: number;
  hasHit: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'splash' | 'ring' | 'star' | 'cloth' | 'bubble' | 'sparkle' | 'dust';
  rotation: number;
  vRot: number;
}

export interface ComicCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingAngle: number;
  hp: number; // 3 = Red Fleece, 2 = Flamingo Tank, 1 = Heart Boxers, 0 = Wipeout
  maxHp: number;
  hasFloatieShield: boolean;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashCooldownMax: number;
  dashDirX: number;
  dashDirY: number;
  wadePhase: number;
  inWater: boolean;
  onSandbar: boolean;
  inLilies: boolean;
  spinTimer: number;
  wipeoutTimer: number;
}

export interface HoleBreakdown {
  holeNumber: number;
  holeName: string;
  discsSaved: number;
  discPoints: number;
  riskBonus: number;
  speedBonus: number;
  styleBonus: number;
  bucksEarned: number;
  totalHolePoints: number;
  clearTimeSec: number;
}

export interface SavedProfile {
  playerName: string;
  bestScore: number;
  bestHole: number;
  endlessUnlocked: boolean;
  unlockedFashion: FashionId[];
  sfxEnabled: boolean;
  musicEnabled: boolean;
  orientationPref: OrientationPref;
}
