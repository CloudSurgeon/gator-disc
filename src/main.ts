import './styles.css';
import { SoundEngine } from './game/audio';
import { GatorDiscEngine } from './game/engine';
import { FASHION_BY_ID, FASHION_CATALOG } from './game/fashion';
import { getHoleConfig } from './game/holes';
import { PondRenderer } from './game/renderer';
import {
  formatShareScorecard,
  loadProfile,
  recordFashionUnlock,
  saveProfile,
  setOrientationPref,
} from './game/storage';
import type { GamePhase, HoleBreakdown, LayoutMode, OrientationPref } from './game/types';

// ---- DOM References ----
const stageEl = document.getElementById('game-stage') as HTMLDivElement;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const hudEl = document.getElementById('hud') as HTMLElement;
const hudPortraitWrap = document.getElementById('hud-portrait-wrap') as HTMLDivElement;
const hudPortrait = document.getElementById('hud-portrait') as HTMLImageElement;
const hudOutfitLabel = document.getElementById('hud-outfit-label') as HTMLSpanElement;
const hudHole = document.getElementById('hud-hole') as HTMLSpanElement;
const hudDiscs = document.getElementById('hud-discs') as HTMLSpanElement;
const hudScore = document.getElementById('hud-score') as HTMLSpanElement;
const hudBucks = document.getElementById('hud-bucks') as HTMLSpanElement;

const btnOrientation = document.getElementById('btn-orientation') as HTMLButtonElement;
const orientationIcon = document.getElementById('orientation-icon') as HTMLSpanElement;
const btnSfx = document.getElementById('btn-sfx') as HTMLButtonElement;
const btnMusic = document.getElementById('btn-music') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

const bannerToast = document.getElementById('banner-toast') as HTMLDivElement;
const bannerText = document.getElementById('banner-text') as HTMLSpanElement;
const bossBanner = document.getElementById('boss-banner') as HTMLDivElement;
const bossStatus = document.getElementById('boss-status') as HTMLSpanElement;
const aimHint = document.getElementById('aim-hint') as HTMLDivElement;
const btnDash = document.getElementById('btn-dash') as HTMLButtonElement;
const dashRingFill = document.getElementById('dash-ring-fill') as unknown as SVGCircleElement;

// Screens
const screenTitle = document.getElementById('screen-title') as HTMLElement;
const screenShop = document.getElementById('screen-shop') as HTMLElement;
const screenCloset = document.getElementById('screen-closet') as HTMLElement;
const screenPause = document.getElementById('screen-pause') as HTMLElement;
const screenEnd = document.getElementById('screen-end') as HTMLElement;

// Title controls
const playerNameInput = document.getElementById('player-name-input') as HTMLInputElement;
const btnPlayCourse = document.getElementById('btn-play-course') as HTMLButtonElement;
const btnPlayEndless = document.getElementById('btn-play-endless') as HTMLButtonElement;
const titleBestScore = document.getElementById('title-best-score') as HTMLElement;
const titleBestHole = document.getElementById('title-best-hole') as HTMLElement;
const titleDripCount = document.getElementById('title-drip-count') as HTMLElement;
const btnWardrobeGallery = document.getElementById('btn-wardrobe-gallery') as HTMLButtonElement;
const btnCloseCloset = document.getElementById('btn-close-closet') as HTMLButtonElement;
const closetGrid = document.getElementById('closet-grid') as HTMLDivElement;

// Shop controls
const shopClearedEyebrow = document.getElementById('shop-cleared-eyebrow') as HTMLElement;
const shopBucks = document.getElementById('shop-bucks') as HTMLElement;
const shopSummary = document.getElementById('shop-summary') as HTMLDivElement;
const shopNextHole = document.getElementById('shop-next-hole') as HTMLElement;
const shopGrid = document.getElementById('shop-grid') as HTMLDivElement;
const btnNextHole = document.getElementById('btn-next-hole') as HTMLButtonElement;

// Pause controls
const pauseHoleInfo = document.getElementById('pause-hole-info') as HTMLElement;
const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
const btnQuit = document.getElementById('btn-quit') as HTMLButtonElement;

// End screen controls
const endPortrait = document.getElementById('end-portrait') as HTMLImageElement;
const endEyebrow = document.getElementById('end-eyebrow') as HTMLElement;
const endTitle = document.getElementById('end-title') as HTMLElement;
const endQuip = document.getElementById('end-quip') as HTMLElement;
const endScore = document.getElementById('end-score') as HTMLElement;
const endHole = document.getElementById('end-hole') as HTMLElement;
const endDiscs = document.getElementById('end-discs') as HTMLElement;
const endOutfit = document.getElementById('end-outfit') as HTMLElement;
const btnContinueEndless = document.getElementById('btn-continue-endless') as HTMLButtonElement;
const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
const btnShare = document.getElementById('btn-share') as HTMLButtonElement;
const btnEndMenu = document.getElementById('btn-end-menu') as HTMLButtonElement;
const shareFeedback = document.getElementById('share-feedback') as HTMLElement;

// ---- App State ----
let profile = loadProfile();
const audio = new SoundEngine();
audio.configure(profile.sfxEnabled, profile.musicEnabled);

let stageCssW = window.innerWidth;
let stageCssH = window.innerHeight;
let isForceRotated = false;
let bannerTimeout: number | null = null;
let lastWonCourse = false;

const renderer = new PondRenderer(ctx);

const engine = new GatorDiscEngine(audio, {
  onPhaseChange: handlePhaseChange,
  onHudUpdate: updateHud,
  onBanner: showBanner,
  onHoleClear: handleHoleClear,
  onGameOver: handleGameOver,
});

// ---- Responsive Portrait / Landscape Stage Manager ----

function applyOrientationLayout(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const deviceIsLandscape = vw > vh;

  let targetLayout: LayoutMode;
  let forceRotate = false;

  if (profile.orientationPref === 'auto') {
    targetLayout = deviceIsLandscape ? 'landscape' : 'portrait';
    forceRotate = false;
  } else if (profile.orientationPref === 'landscape') {
    targetLayout = 'landscape';
    forceRotate = !deviceIsLandscape;
  } else {
    targetLayout = 'portrait';
    forceRotate = deviceIsLandscape;
  }

  isForceRotated = forceRotate;
  engine.layout = targetLayout;

  stageEl.classList.toggle('layout-landscape', targetLayout === 'landscape');
  stageEl.classList.toggle('layout-portrait', targetLayout === 'portrait');
  stageEl.classList.toggle('stage-rotated-cw', forceRotate);

  if (forceRotate) {
    stageCssW = vh;
    stageCssH = vw;
    stageEl.style.width = `${stageCssW}px`;
    stageEl.style.height = `${stageCssH}px`;
  } else {
    stageCssW = vw;
    stageCssH = vh;
    stageEl.style.width = '100%';
    stageEl.style.height = '100%';
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(stageCssW * dpr));
  canvas.height = Math.max(1, Math.round(stageCssH * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Update orientation labels & segmented buttons
  orientationIcon.textContent =
    profile.orientationPref === 'auto'
      ? 'AUTO'
      : profile.orientationPref === 'landscape'
        ? 'LAND'
        : 'PORT';

  document.querySelectorAll<HTMLButtonElement>('[data-orient]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.orient === profile.orientationPref);
  });
}

function clientToCanvasLocal(clientX: number, clientY: number): { x: number; y: number } {
  if (!isForceRotated) {
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }
  // Exact inverse of CSS `translate(-50%, -50%) rotate(90deg)` around viewport center
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dx = clientX - vw / 2;
  const dy = clientY - vh / 2;
  return {
    x: dy + stageCssW / 2,
    y: -dx + stageCssH / 2,
  };
}

function setOrientation(pref: OrientationPref): void {
  profile = setOrientationPref(profile, pref);
  applyOrientationLayout();
}

function cycleOrientation(): void {
  const order: OrientationPref[] = ['auto', 'portrait', 'landscape'];
  const next = order[(order.indexOf(profile.orientationPref) + 1) % order.length];
  setOrientation(next);
  showBanner(
    next === 'auto'
      ? 'SCREEN MODE: AUTO-ROTATE'
      : next === 'landscape'
        ? 'SCREEN MODE: LANDSCAPE'
        : 'SCREEN MODE: PORTRAIT',
    1400,
  );
}

// ---- UI Sync ----

function syncTitleStats(): void {
  playerNameInput.value = profile.playerName;
  titleBestScore.textContent = profile.bestScore.toLocaleString();
  titleBestHole.textContent = profile.bestHole > 0 ? `Hole ${profile.bestHole}` : '—';
  titleDripCount.textContent = `${profile.unlockedFashion.length}/${FASHION_CATALOG.length}`;
}

function syncAudioButtons(): void {
  btnSfx.classList.toggle('muted', !profile.sfxEnabled);
  btnMusic.classList.toggle('muted', !profile.musicEnabled);
}

function showBanner(text: string, durationMs = 2000): void {
  bannerText.textContent = text;
  bannerToast.classList.remove('hidden');
  if (bannerTimeout !== null) {
    window.clearTimeout(bannerTimeout);
  }
  bannerTimeout = window.setTimeout(() => {
    bannerToast.classList.add('hidden');
  }, durationMs);
}

function handlePhaseChange(phase: GamePhase): void {
  const inPlay = phase === 'aim' || phase === 'flight' || phase === 'wade' || phase === 'wipeout';
  hudEl.classList.toggle('hidden', !inPlay);
  aimHint.classList.toggle('hidden', phase !== 'aim');
  btnDash.classList.toggle('hidden', phase !== 'wade');
  bossBanner.classList.toggle('hidden', !(inPlay && engine.holeConfig.isBoss));

  screenTitle.classList.toggle('hidden', phase !== 'title');
  screenShop.classList.toggle('hidden', phase !== 'shop');
  screenEnd.classList.toggle('hidden', phase !== 'gameOver' && phase !== 'victory');

  if (phase === 'title') {
    syncTitleStats();
  }
}

function updateHud(): void {
  const isEndless = engine.mode === 'endless' || engine.holeNumber > 9;
  hudHole.textContent = isEndless ? `HOLE ${engine.holeNumber}` : `HOLE ${engine.holeNumber}/9`;

  const got = engine.getCollectedCount();
  const total = engine.discs.length;
  hudDiscs.textContent =
    got === total && total > 0 ? `SHORE! (${got}/${total})` : `${got}/${total} DISC${total > 1 ? 'S' : ''}`;
  hudDiscs.classList.toggle('ready', got === total && total > 0);

  hudScore.textContent = `${engine.score.toLocaleString()} PTS`;
  hudBucks.textContent = `$${engine.bucks}`;

  // Wardrobe status tag
  hudOutfitLabel.textContent = engine.player.hasFloatieShield
    ? `${engine.getOutfitLabel()} 🦩`
    : engine.getOutfitLabel();
  hudOutfitLabel.classList.remove('tier-2', 'tier-1');
  if (engine.player.hp === 2) hudOutfitLabel.classList.add('tier-2');
  if (engine.player.hp <= 1) hudOutfitLabel.classList.add('tier-1');

  // Dynamic reaction portrait from photo-1.jpg!
  const desiredSrc =
    engine.portraitMood === 'panicked'
      ? './assets/hero-panicked.jpg'
      : engine.portraitMood === 'victory'
        ? './assets/hero-victory.jpg'
        : './assets/hero-confident.jpg';
  if (!hudPortrait.src.endsWith(desiredSrc.slice(1))) {
    hudPortrait.src = desiredSrc;
  }
  hudPortraitWrap.classList.toggle('mood-panicked', engine.portraitMood === 'panicked');
  hudPortraitWrap.classList.toggle('mood-victory', engine.portraitMood === 'victory');

  if (engine.holeConfig.isBoss) {
    bossStatus.textContent = engine.allDiscsCollected()
      ? 'YOU GOT THE GOLDEN DISC! RUN TO SHORE!'
      : 'GUARDING THE GOLDEN DISC!';
  }
}

function renderShop(breakdown: HoleBreakdown): void {
  shopClearedEyebrow.textContent = `HOLE ${breakdown.holeNumber} CLEARED IN ${breakdown.clearTimeSec}s!`;
  shopBucks.textContent = `$${engine.bucks}`;

  const nextCfg = getHoleConfig(engine.holeNumber + 1);
  shopNextHole.textContent = `Hole ${nextCfg.holeNumber}: ${nextCfg.name}`;

  shopSummary.innerHTML = `
    <span class="summary-chip">🥏 Discs +${breakdown.discPoints}</span>
    <span class="summary-chip">🔥 Risk +${breakdown.riskBonus}</span>
    <span class="summary-chip">⚡ Speed +${breakdown.speedBonus}</span>
    <span class="summary-chip">😎 Style +${breakdown.styleBonus}</span>
    <span class="summary-chip">💵 +$${breakdown.bucksEarned}</span>
  `;

  shopGrid.innerHTML = '';

  // Offer Wardrobe Repair if clothes were chomped!
  if (engine.player.hp < engine.player.maxHp) {
    const repairCost = 45;
    const repairBtn = document.createElement('button');
    repairBtn.type = 'button';
    repairBtn.className = 'shop-item';
    repairBtn.disabled = engine.bucks < repairCost;
    repairBtn.innerHTML = `
      <div class="shop-emoji" style="background:#ffe0e0">🧥</div>
      <div class="shop-info">
        <div class="shop-name-row">
          <span class="shop-name">Fresh Red Fleece</span>
          <span class="shop-tag">FULL 3 HP</span>
        </div>
        <p class="shop-desc">Replace your shredded outfit with a brand-new red quarter-zip!</p>
      </div>
      <span class="shop-price">$${repairCost}</span>
    `;
    repairBtn.addEventListener('click', () => {
      if (engine.buyWardrobeRepair(repairCost)) {
        renderShop(breakdown);
      }
    });
    shopGrid.appendChild(repairBtn);
  }

  for (const item of FASHION_CATALOG) {
    const isOwned = item.consumableShield
      ? engine.player.hasFloatieShield
      : engine.ownedFashion.has(item.id);
    const canAfford = engine.bucks >= item.cost;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shop-item ${isOwned ? 'owned' : ''}`;
    btn.disabled = isOwned || !canAfford;
    btn.innerHTML = `
      <div class="shop-emoji" style="background:${item.accentColor}33">${item.emoji}</div>
      <div class="shop-info">
        <div class="shop-name-row">
          <span class="shop-name">${item.name}</span>
          <span class="shop-tag">${item.shortTag}</span>
        </div>
        <p class="shop-desc">${item.description}</p>
      </div>
      <span class="shop-price">${isOwned ? 'EQUIPPED' : `$${item.cost}`}</span>
    `;
    btn.addEventListener('click', () => {
      if (engine.buyFashion(item.id)) {
        profile = recordFashionUnlock(profile, item.id);
        renderShop(breakdown);
      }
    });
    shopGrid.appendChild(btn);
  }
}

function renderCloset(): void {
  closetGrid.innerHTML = '';
  for (const item of FASHION_CATALOG) {
    const unlocked = profile.unlockedFashion.includes(item.id);
    const card = document.createElement('div');
    card.className = `shop-item ${unlocked ? 'owned' : ''}`;
    card.style.cursor = 'default';
    card.innerHTML = `
      <div class="shop-emoji" style="background:${unlocked ? `${item.accentColor}44` : '#e5e5e5'}">
        ${unlocked ? item.emoji : '🔒'}
      </div>
      <div class="shop-info">
        <div class="shop-name-row">
          <span class="shop-name">${unlocked ? item.name : 'Locked Swamp Drip'}</span>
          <span class="shop-tag">${unlocked ? item.shortTag : `$${item.cost} IN SHOP`}</span>
        </div>
        <p class="shop-desc">${item.description}</p>
      </div>
      <span class="shop-price">${unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
    `;
    closetGrid.appendChild(card);
  }
}

function handleHoleClear(breakdown: HoleBreakdown, isCourseVictory: boolean): void {
  if (engine.score > profile.bestScore) profile.bestScore = engine.score;
  if (engine.holeNumber > profile.bestHole) profile.bestHole = engine.holeNumber;
  if (isCourseVictory) profile.endlessUnlocked = true;
  saveProfile(profile);

  if (!isCourseVictory) {
    renderShop(breakdown);
  }
}

function handleGameOver(wonCourse: boolean): void {
  lastWonCourse = wonCourse;
  if (engine.score > profile.bestScore) profile.bestScore = engine.score;
  if (engine.holeNumber > profile.bestHole) profile.bestHole = engine.holeNumber;
  if (wonCourse) profile.endlessUnlocked = true;
  saveProfile(profile);

  endPortrait.src = wonCourse ? './assets/hero-victory.jpg' : './assets/hero-panicked.jpg';
  endEyebrow.textContent = wonCourse ? 'FLORIDA DISC GOLF LEGEND' : 'BREAKING FLORIDA HEADLINE';
  endTitle.textContent = wonCourse ? 'COURSE CONQUERED!' : 'CHOMPED OUT!';

  if (wonCourse) {
    endQuip.textContent = `${engine.playerName} stole the Golden Disc right out from under Chompers—Oklahoma cap still spotless!`;
  } else {
    const quips = [
      `Local golfer ${engine.playerName} bravely wrestled a gator for a $18 plastic disc. Cap survived.`,
      `${engine.playerName} lost the fleece, lost the shorts, kept the Oklahoma cap. Pure Florida majesty.`,
      `Gators 1, ${engine.playerName}'s wardrobe 0. Ready for a mulligan?`,
    ];
    endQuip.textContent = quips[engine.holeNumber % quips.length];
  }

  endScore.textContent = engine.score.toLocaleString();
  endHole.textContent = `Hole ${engine.holeNumber}`;
  endDiscs.textContent = String(engine.totalDiscsSaved);
  endOutfit.textContent = engine.getOutfitLabel();

  btnContinueEndless.classList.toggle('hidden', !wonCourse);
  shareFeedback.textContent = '';
}

// ---- Pointer & Keyboard Wiring ----

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const local = clientToCanvasLocal(e.clientX, e.clientY);
  const canon = renderer.screenToCanonical(local.x, local.y, stageCssW, stageCssH, engine.layout);
  engine.onPointerDown(canon.x, canon.y, e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (e.buttons === 0 && e.pointerType === 'mouse') return;
  const local = clientToCanvasLocal(e.clientX, e.clientY);
  const canon = renderer.screenToCanonical(local.x, local.y, stageCssW, stageCssH, engine.layout);
  engine.onPointerMove(canon.x, canon.y, e.pointerId);
});

canvas.addEventListener('pointerup', (e) => {
  engine.onPointerUp(e.pointerId);
});

canvas.addEventListener('pointercancel', (e) => {
  engine.onPointerUp(e.pointerId);
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement === playerNameInput) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Escape' && (engine.phase === 'aim' || engine.phase === 'wade')) {
    togglePause();
    return;
  }
  engine.onKeyDown(e.code);
});

window.addEventListener('keyup', (e) => {
  engine.onKeyUp(e.code);
});

// ---- Button Events ----

playerNameInput.addEventListener('input', () => {
  profile.playerName = playerNameInput.value.trim().slice(0, 16) || 'Sooner';
  saveProfile(profile);
});

document.querySelectorAll<HTMLButtonElement>('[data-orient]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pref = btn.dataset.orient as OrientationPref;
    setOrientation(pref);
  });
});

btnOrientation.addEventListener('click', () => {
  cycleOrientation();
});

btnSfx.addEventListener('click', () => {
  audio.unlock();
  profile.sfxEnabled = !profile.sfxEnabled;
  audio.configure(profile.sfxEnabled, profile.musicEnabled);
  saveProfile(profile);
  syncAudioButtons();
});

btnMusic.addEventListener('click', () => {
  audio.unlock();
  profile.musicEnabled = !profile.musicEnabled;
  audio.configure(profile.sfxEnabled, profile.musicEnabled);
  saveProfile(profile);
  syncAudioButtons();
});

function togglePause(forceState?: boolean): void {
  const next = typeof forceState === 'boolean' ? forceState : !engine.paused;
  engine.paused = next;
  pauseHoleInfo.textContent = `Hole ${engine.holeNumber} — ${engine.holeConfig.name}`;
  screenPause.classList.toggle('hidden', !next);
}

btnPause.addEventListener('click', () => togglePause());
btnResume.addEventListener('click', () => togglePause(false));

btnRestart.addEventListener('click', () => {
  togglePause(false);
  audio.unlock();
  engine.startNewRun(engine.mode, profile.playerName);
});

btnQuit.addEventListener('click', () => {
  togglePause(false);
  engine.setPhase('title');
});

btnDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  engine.triggerDash();
});

btnPlayCourse.addEventListener('click', () => {
  audio.unlock();
  profile.playerName = playerNameInput.value.trim().slice(0, 16) || 'Sooner';
  saveProfile(profile);
  engine.startNewRun('course', profile.playerName);
});

btnPlayEndless.addEventListener('click', () => {
  audio.unlock();
  profile.playerName = playerNameInput.value.trim().slice(0, 16) || 'Sooner';
  saveProfile(profile);
  engine.startNewRun('endless', profile.playerName);
});

btnWardrobeGallery.addEventListener('click', () => {
  renderCloset();
  screenCloset.classList.remove('hidden');
});

btnCloseCloset.addEventListener('click', () => {
  screenCloset.classList.add('hidden');
});

btnNextHole.addEventListener('click', () => {
  audio.unlock();
  engine.startNextHole();
});

btnContinueEndless.addEventListener('click', () => {
  audio.unlock();
  engine.continueEndless();
});

btnPlayAgain.addEventListener('click', () => {
  audio.unlock();
  engine.startNewRun(engine.mode, profile.playerName);
});

btnEndMenu.addEventListener('click', () => {
  engine.setPhase('title');
});

btnShare.addEventListener('click', async () => {
  const icons = Array.from(engine.ownedFashion)
    .map((id) => FASHION_BY_ID[id]?.emoji ?? '')
    .join('');
  const text = formatShareScorecard({
    playerName: engine.playerName,
    score: engine.score,
    holeReached: engine.holeNumber,
    discsSaved: engine.totalDiscsSaved,
    outfitLabel: engine.getOutfitFull(),
    wonCourse: lastWonCourse,
    fashionIcons: icons,
  });

  try {
    if (navigator.share) {
      await navigator.share({ title: 'Gator Disc Scorecard', text });
      shareFeedback.textContent = 'Scorecard shared!';
      return;
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      shareFeedback.textContent = 'Scorecard copied to clipboard!';
      return;
    }
  } catch {
    // Fallback below
  }
  shareFeedback.textContent = 'Scorecard ready—screenshot to brag!';
});

// ---- Main Render Loop ----

let lastTime = performance.now();

function frame(now: number): void {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  engine.update(dt);
  renderer.render(engine, stageCssW, stageCssH);

  // Sync Dash cooldown ring smoothly
  if (engine.phase === 'wade') {
    const progress = engine.getDashProgress();
    const circumference = 220;
    dashRingFill.style.strokeDashoffset = String(circumference * (1 - progress));
    btnDash.classList.toggle('cooling', progress < 1);
  }

  requestAnimationFrame(frame);
}

// ---- Boot ----
window.addEventListener('resize', applyOrientationLayout);
window.addEventListener('orientationchange', () => {
  window.setTimeout(applyOrientationLayout, 80);
});

syncTitleStats();
syncAudioButtons();
applyOrientationLayout();
handlePhaseChange('title');
requestAnimationFrame(frame);
