import type { GatorKind, HoleConfig, SabotageType, TerrainZone } from './types';

// Canonical arena dimensions (Portrait upright; Landscape rotates 90 deg CCW cleanly)
export const ARENA_W = 520;
export const ARENA_H = 860;

export const POND_BOUNDS = {
  left: 34,
  right: 486,
  top: 126,
  bottom: 726,
};

export const TEE_POS = { x: 260, y: 794 };
export const BASKET_POS = { x: 260, y: 66 };

export const DISC_MOLDS: Array<{ name: string; color: string; rim: string }> = [
  { name: 'Destroyer', color: '#ff6b1a', rim: '#ffe066' },
  { name: 'Buzzz', color: '#ff2e88', rim: '#ffffff' },
  { name: 'Wraith', color: '#00d9ff', rim: '#073b4c' },
  { name: 'Firebird', color: '#ff3b30', rim: '#ffca3a' },
  { name: 'Zone', color: '#a3ff12', rim: '#1d4d2b' },
];

const HANDCRAFTED_HOLES: HoleConfig[] = [
  {
    holeNumber: 1,
    name: 'Gator Bait Warmup',
    subtitle: 'Just one sleepy gator. Surely you can clear the water...',
    par: 3,
    discCount: 1,
    sabotage: 'palmKick',
    sabotageQuip: 'PALM TREE KICK! Right into the drink!',
    windX: 0,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 0,
    isBoss: false,
    waterTint: '#16969b',
    deepTint: '#0d606c',
    gators: [{ kind: 'cruiser', x: 260, y: 390, speed: 92 }],
    terrain: [
      { kind: 'sandbar', x: 145, y: 540, r: 48, seed: 11 },
      { kind: 'lilypad', x: 375, y: 510, r: 54, seed: 12 },
      { kind: 'stump', x: 255, y: 560, r: 24, seed: 13 },
    ],
  },
  {
    holeNumber: 2,
    name: 'Lily Pad Lagoon',
    subtitle: 'Thick floating pads slow you down—hop sandbars to juke!',
    par: 3,
    discCount: 2,
    sabotage: 'gripLock',
    sabotageQuip: 'CLASSIC GRIP-LOCK! Plus a panic mulligan!',
    windX: 0,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 0,
    isBoss: false,
    waterTint: '#148f8b',
    deepTint: '#0b5a5f',
    gators: [
      { kind: 'cruiser', x: 165, y: 340, speed: 102 },
      { kind: 'cruiser', x: 365, y: 470, speed: 106 },
    ],
    terrain: [
      { kind: 'lilypad', x: 150, y: 585, r: 62, seed: 21 },
      { kind: 'lilypad', x: 355, y: 350, r: 64, seed: 22 },
      { kind: 'sandbar', x: 265, y: 465, r: 46, seed: 23 },
      { kind: 'stump', x: 130, y: 410, r: 24, seed: 24 },
      { kind: 'stump', x: 395, y: 565, r: 22, seed: 25 },
    ],
  },
  {
    holeNumber: 3,
    name: 'Pelican Peril',
    subtitle: 'Watch for bubbles! Submarine Gators ambush from below.',
    par: 3,
    discCount: 2,
    sabotage: 'pelicanSwat',
    sabotageQuip: 'SWOOPING PELICAN SWAT! No respect for the fairway!',
    windX: 0,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 0,
    isBoss: false,
    waterTint: '#12858d',
    deepTint: '#094e5a',
    gators: [
      { kind: 'cruiser', x: 360, y: 310, speed: 108 },
      { kind: 'submarine', x: 185, y: 445, speed: 112 },
    ],
    terrain: [
      { kind: 'stump', x: 260, y: 430, r: 27, seed: 31 },
      { kind: 'stump', x: 165, y: 550, r: 23, seed: 32 },
      { kind: 'stump', x: 370, y: 540, r: 23, seed: 33 },
      { kind: 'sandbar', x: 380, y: 420, r: 44, seed: 34 },
      { kind: 'lilypad', x: 135, y: 295, r: 58, seed: 35 },
    ],
  },
  {
    holeNumber: 4,
    name: 'Bull Gator Bayou',
    subtitle: 'Red warning lanes mean a Bull Gator is winding up—bait it into a stump!',
    par: 4,
    discCount: 2,
    sabotage: 'windGust',
    sabotageQuip: 'FLORIDA MICROBURST! Wind shoved your driver underwater!',
    windX: 16,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 0,
    isBoss: false,
    waterTint: '#157f74',
    deepTint: '#0b4a46',
    gators: [
      { kind: 'bull', x: 260, y: 310, speed: 108 },
      { kind: 'cruiser', x: 145, y: 485, speed: 110 },
    ],
    terrain: [
      { kind: 'stump', x: 205, y: 410, r: 26, seed: 41 },
      { kind: 'stump', x: 330, y: 415, r: 26, seed: 42 },
      { kind: 'stump', x: 260, y: 560, r: 25, seed: 43 },
      { kind: 'sandbar', x: 120, y: 335, r: 44, seed: 44 },
      { kind: 'lilypad', x: 390, y: 545, r: 58, seed: 45 },
    ],
  },
  {
    holeNumber: 5,
    name: 'Snapping Turtle Shoals',
    subtitle: 'Cheeky snapping turtles bump your floating discs around the pond!',
    par: 4,
    discCount: 2,
    sabotage: 'turtleBounce',
    sabotageQuip: 'TURTLE SHELL RICOCHET! Straight into the deep end!',
    windX: 0,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 3,
    isBoss: false,
    waterTint: '#16877c',
    deepTint: '#0a4e4d',
    gators: [
      { kind: 'cruiser', x: 135, y: 335, speed: 114 },
      { kind: 'submarine', x: 365, y: 390, speed: 118 },
      { kind: 'bull', x: 260, y: 245, speed: 110 },
    ],
    terrain: [
      { kind: 'sandbar', x: 260, y: 490, r: 48, seed: 51 },
      { kind: 'lilypad', x: 130, y: 520, r: 58, seed: 52 },
      { kind: 'lilypad', x: 390, y: 510, r: 58, seed: 53 },
      { kind: 'stump', x: 210, y: 320, r: 24, seed: 54 },
      { kind: 'stump', x: 325, y: 320, r: 24, seed: 55 },
    ],
  },
  {
    holeNumber: 6,
    name: 'Tropical Squall',
    subtitle: 'Afternoon Florida storm! Crosswinds push you and your discs sideways.',
    par: 4,
    discCount: 3,
    sabotage: 'windGust',
    sabotageQuip: 'SQUALL GUST! Half your bag just went swimming!',
    windX: 46,
    windY: 14,
    hasRain: true,
    isDusk: false,
    hasPelicans: false,
    turtleCount: 1,
    isBoss: false,
    waterTint: '#1d6f82',
    deepTint: '#0e3c4e',
    gators: [
      { kind: 'cruiser', x: 150, y: 420, speed: 118 },
      { kind: 'submarine', x: 370, y: 320, speed: 120 },
      { kind: 'bull', x: 260, y: 230, speed: 114 },
    ],
    terrain: [
      { kind: 'sandbar', x: 145, y: 575, r: 44, seed: 61 },
      { kind: 'sandbar', x: 375, y: 455, r: 42, seed: 62 },
      { kind: 'stump', x: 255, y: 390, r: 26, seed: 63 },
      { kind: 'lilypad', x: 150, y: 290, r: 58, seed: 64 },
      { kind: 'lilypad', x: 365, y: 590, r: 55, seed: 65 },
    ],
  },
  {
    holeNumber: 7,
    name: 'Double-Bogey Swamp',
    subtitle: 'Dive-bombing pelicans, snapping turtles, AND hungry gators!',
    par: 4,
    discCount: 3,
    sabotage: 'pelicanSwat',
    sabotageQuip: 'PELICAN AIR RAID! Your whole stack splashed in!',
    windX: -20,
    windY: 0,
    hasRain: false,
    isDusk: false,
    hasPelicans: true,
    turtleCount: 2,
    isBoss: false,
    waterTint: '#147769',
    deepTint: '#08423c',
    gators: [
      { kind: 'submarine', x: 155, y: 385, speed: 124 },
      { kind: 'bull', x: 355, y: 335, speed: 120 },
      { kind: 'cruiser', x: 255, y: 520, speed: 122 },
      { kind: 'submarine', x: 265, y: 215, speed: 122 },
    ],
    terrain: [
      { kind: 'sandbar', x: 260, y: 425, r: 42, seed: 71 },
      { kind: 'stump', x: 145, y: 485, r: 25, seed: 72 },
      { kind: 'stump', x: 375, y: 485, r: 25, seed: 73 },
      { kind: 'stump', x: 260, y: 295, r: 24, seed: 74 },
      { kind: 'lilypad', x: 125, y: 260, r: 54, seed: 75 },
      { kind: 'lilypad', x: 395, y: 265, r: 54, seed: 76 },
    ],
  },
  {
    holeNumber: 8,
    name: 'Twilight Gator Glow',
    subtitle: 'Sun is down! Follow your headlamp and watch for glowing yellow eyes...',
    par: 4,
    discCount: 3,
    sabotage: 'palmKick',
    sabotageQuip: 'TWILIGHT TREE SMACK! Good luck spotting those discs in the dark!',
    windX: 0,
    windY: 0,
    hasRain: false,
    isDusk: true,
    hasPelicans: false,
    turtleCount: 2,
    isBoss: false,
    waterTint: '#104e5e',
    deepTint: '#072430',
    gators: [
      { kind: 'submarine', x: 145, y: 345, speed: 126 },
      { kind: 'submarine', x: 375, y: 430, speed: 128 },
      { kind: 'bull', x: 260, y: 235, speed: 124 },
      { kind: 'cruiser', x: 260, y: 515, speed: 124 },
    ],
    terrain: [
      { kind: 'sandbar', x: 150, y: 560, r: 44, seed: 81 },
      { kind: 'sandbar', x: 370, y: 300, r: 42, seed: 82 },
      { kind: 'stump', x: 260, y: 405, r: 26, seed: 83 },
      { kind: 'lilypad', x: 365, y: 555, r: 58, seed: 84 },
      { kind: 'lilypad', x: 145, y: 230, r: 56, seed: 85 },
    ],
  },
  {
    holeNumber: 9,
    name: "Chompers' Lair (BOSS)",
    subtitle: 'Rescue the prized GOLDEN DISC from Chompers the Mega-Gator!',
    par: 5,
    discCount: 3,
    sabotage: 'pelicanSwat',
    sabotageQuip: 'YOUR GOLDEN DESTROYER LANDED RIGHT ON CHOMPERS!',
    windX: 18,
    windY: 0,
    hasRain: true,
    isDusk: false,
    hasPelicans: true,
    turtleCount: 1,
    isBoss: true,
    waterTint: '#136b63',
    deepTint: '#073436',
    gators: [
      { kind: 'boss', x: 260, y: 280, speed: 132 },
      { kind: 'submarine', x: 125, y: 495, speed: 118 },
      { kind: 'cruiser', x: 395, y: 495, speed: 118 },
    ],
    terrain: [
      { kind: 'stump', x: 165, y: 385, r: 27, seed: 91 },
      { kind: 'stump', x: 355, y: 385, r: 27, seed: 92 },
      { kind: 'sandbar', x: 135, y: 590, r: 44, seed: 93 },
      { kind: 'sandbar', x: 385, y: 590, r: 44, seed: 94 },
      { kind: 'lilypad', x: 260, y: 525, r: 56, seed: 95 },
    ],
  },
];

const SABOTAGE_CYCLE: Array<{ type: SabotageType; quip: string }> = [
  { type: 'palmKick', quip: 'BACK-9 PALM KICK! Straight into gator soup!' },
  { type: 'pelicanSwat', quip: 'ROGUE PELICAN SPIKE! Down in the pond!' },
  { type: 'windGust', quip: 'HURRICANE HEADWIND! Splashed deep!' },
  { type: 'gripLock', quip: 'SHANKED IT! Better grab your Crocs!' },
  { type: 'turtleBounce', quip: 'SNAPPING TURTLE DEFLECTION! Splashdown!' },
];

export function getHoleConfig(holeNumber: number): HoleConfig {
  if (holeNumber >= 1 && holeNumber <= HANDCRAFTED_HOLES.length) {
    return HANDCRAFTED_HOLES[holeNumber - 1];
  }

  // Procedural Endless Back-9+ Chaos
  const extra = holeNumber - 9;
  const seed = holeNumber * 9301 + 49297;
  const rand = (offset: number) => {
    const x = Math.sin(seed + offset * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

  const isBoss = holeNumber % 5 === 0;
  const isDusk = !isBoss && holeNumber % 4 === 0;
  const hasRain = rand(1) > 0.55 || isBoss;
  const hasPelicans = rand(2) > 0.45;
  const sab = SABOTAGE_CYCLE[holeNumber % SABOTAGE_CYCLE.length];

  const discCount = Math.min(4, 2 + Math.floor((extra + 1) / 2));
  const speedScale = Math.min(1.48, 1.06 + extra * 0.045);

  const gators: HoleConfig['gators'] = [];
  if (isBoss) {
    gators.push({ kind: 'boss', x: 260, y: 270, speed: Math.round(134 * speedScale) });
  }
  const regularCount = isBoss ? Math.min(3, 2 + Math.floor(extra / 4)) : Math.min(5, 3 + Math.floor(extra / 3));
  const kinds: GatorKind[] = ['cruiser', 'submarine', 'bull'];
  for (let i = 0; i < regularCount; i++) {
    const kind = kinds[(holeNumber + i) % kinds.length];
    gators.push({
      kind,
      x: 115 + rand(10 + i * 3) * 290,
      y: 220 + rand(11 + i * 3) * 340,
      speed: Math.round((112 + rand(12 + i * 3) * 20) * speedScale),
    });
  }

  const terrain: TerrainZone[] = [];
  terrain.push({
    kind: 'sandbar',
    x: 130 + rand(30) * 90,
    y: 520 + rand(31) * 90,
    r: 42,
    seed: holeNumber * 10 + 1,
  });
  terrain.push({
    kind: 'sandbar',
    x: 310 + rand(32) * 85,
    y: 340 + rand(33) * 140,
    r: 40,
    seed: holeNumber * 10 + 2,
  });
  for (let i = 0; i < 3; i++) {
    terrain.push({
      kind: 'stump',
      x: 120 + rand(40 + i * 2) * 280,
      y: 260 + rand(41 + i * 2) * 300,
      r: 24,
      seed: holeNumber * 10 + 3 + i,
    });
  }
  for (let i = 0; i < 2; i++) {
    terrain.push({
      kind: 'lilypad',
      x: 115 + rand(50 + i * 2) * 290,
      y: 240 + rand(51 + i * 2) * 340,
      r: 56,
      seed: holeNumber * 10 + 7 + i,
    });
  }

  const windMag = hasRain ? (rand(60) > 0.5 ? 48 : -48) : (rand(61) - 0.5) * 36;

  return {
    holeNumber,
    name: isBoss
      ? `Chompers' Revenge #${Math.floor(holeNumber / 5)}`
      : isDusk
        ? `Midnight Bayou #${holeNumber}`
        : `Back-9 Swamp #${holeNumber}`,
    subtitle: isBoss
      ? 'Chompers is back and wants your entire disc bag!'
      : isDusk
        ? 'Glowing eyes everywhere in the pitch-black pond!'
        : 'Endless Florida madness—how deep can you go?',
    par: 4 + (isBoss ? 1 : 0),
    discCount,
    sabotage: sab.type,
    sabotageQuip: sab.quip,
    windX: Math.round(windMag),
    windY: hasRain ? 14 : 0,
    hasRain,
    isDusk,
    hasPelicans,
    turtleCount: Math.min(3, 1 + Math.floor(extra / 2)),
    isBoss,
    waterTint: isDusk ? '#0f4759' : '#147d78',
    deepTint: isDusk ? '#061f2b' : '#09444a',
    gators,
    terrain,
  };
}
