import type { FashionId, OrientationPref, SavedProfile } from './types';

const STORAGE_KEY = 'gator-disc-profile-v1';

const DEFAULT_PROFILE: SavedProfile = {
  playerName: 'Sooner',
  bestScore: 0,
  bestHole: 0,
  endlessUnlocked: false,
  unlockedFashion: [],
  sfxEnabled: true,
  musicEnabled: true,
  orientationPref: 'auto',
};

export function loadProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, unlockedFashion: [] };
    const parsed = JSON.parse(raw) as Partial<SavedProfile>;
    return {
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 16)
          : DEFAULT_PROFILE.playerName,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestHole: typeof parsed.bestHole === 'number' ? parsed.bestHole : 0,
      endlessUnlocked: Boolean(parsed.endlessUnlocked),
      unlockedFashion: Array.isArray(parsed.unlockedFashion)
        ? (parsed.unlockedFashion.filter((id): id is FashionId => typeof id === 'string') as FashionId[])
        : [],
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      orientationPref:
        parsed.orientationPref === 'portrait' ||
        parsed.orientationPref === 'landscape' ||
        parsed.orientationPref === 'auto'
          ? parsed.orientationPref
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_PROFILE, unlockedFashion: [] };
  }
}

export function saveProfile(profile: SavedProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function setOrientationPref(profile: SavedProfile, pref: OrientationPref): SavedProfile {
  const next: SavedProfile = { ...profile, orientationPref: pref };
  saveProfile(next);
  return next;
}

export function recordFashionUnlock(profile: SavedProfile, id: FashionId): SavedProfile {
  if (profile.unlockedFashion.includes(id)) return profile;
  const next: SavedProfile = {
    ...profile,
    unlockedFashion: [...profile.unlockedFashion, id],
  };
  saveProfile(next);
  return next;
}

export function formatShareScorecard(params: {
  playerName: string;
  score: number;
  holeReached: number;
  discsSaved: number;
  outfitLabel: string;
  wonCourse: boolean;
  fashionIcons: string;
}): string {
  const headline = params.wonCourse
    ? `🏆 ${params.playerName} CONQUERED GATOR DISC!`
    : `🐊 ${params.playerName} braved the Florida Gator Pond!`;
  const lines = [
    headline,
    `🥏 Score: ${params.score.toLocaleString()} pts | Hole ${params.holeReached}`,
    `💦 Discs Rescued: ${params.discsSaved}`,
    `🩳 Final Fit: ${params.outfitLabel}${params.fashionIcons ? ` ${params.fashionIcons}` : ''}`,
    `Play Gator Disc: ${window.location.href}`,
  ];
  return lines.join('\n');
}
