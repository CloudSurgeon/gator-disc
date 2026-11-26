import type { FashionId, FashionItem } from './types';

export const FASHION_CATALOG: FashionItem[] = [
  {
    id: 'crocs',
    name: 'Crocs in Sport Mode',
    emoji: '🐊',
    cost: 40,
    shortTag: '+SPEED & DASH',
    description: 'Heel straps engaged! +22% wading speed, faster dash cooldown, and slices right through lily pads.',
    accentColor: '#76e03d',
  },
  {
    id: 'pitVipers',
    name: 'Neon Pit Vipers',
    emoji: '🕶️',
    cost: 55,
    shortTag: 'GATOR RADAR',
    description: 'Polarized Florida shades expose submerged Submarine Gators & lunge lanes even in twilight water.',
    accentColor: '#ff47a3',
  },
  {
    id: 'floatie',
    name: 'Flamingo Floatie',
    emoji: '🦩',
    cost: 50,
    shortTag: 'CHOMP SHIELD',
    description: 'Absorbs one full gator chomp with a dramatic squeak-pop instead of shredding your outfit! Re-buyable.',
    accentColor: '#ff70a6',
    consumableShield: true,
  },
  {
    id: 'retriever',
    name: 'Golden Retriever Pole',
    emoji: '🥍',
    cost: 45,
    shortTag: '+65% REACH',
    description: 'Telescoping pro-tour disc grabber snags floating discs safely right under a gator snout.',
    accentColor: '#ffbe0b',
  },
  {
    id: 'cape',
    name: 'Florida Man Cape',
    emoji: '🦸',
    cost: 75,
    shortTag: '+40% BUCKS & PTS',
    description: 'Pure extraordinary fashion. Flutters heroically behind you for +40% Pond Bucks & Style Score!',
    accentColor: '#ff5a36',
  },
];

export const FASHION_BY_ID: Record<FashionId, FashionItem> = FASHION_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FashionId, FashionItem>,
);

export const OUTFIT_TIERS: Record<number, { label: string; full: string }> = {
  3: { label: 'RED FLEECE', full: 'Red Quarter-Zip & Oklahoma Cap' },
  2: { label: 'FLAMINGO TANK', full: 'Neon Flamingo Tank & Oklahoma Cap' },
  1: { label: 'HEART BOXERS', full: 'Heart-Print Boxers & Oklahoma Cap' },
  0: { label: 'SHREDDED!', full: 'Cap-Only Florida Legend' },
};
