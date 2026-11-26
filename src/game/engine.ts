import { SoundEngine } from './audio';
import { FASHION_BY_ID, OUTFIT_TIERS } from './fashion';
import { ARENA_H, ARENA_W, BASKET_POS, DISC_MOLDS, POND_BOUNDS, TEE_POS, getHoleConfig } from './holes';
import type {
  ComicCallout,
  DiscEntity,
  FashionId,
  GameMode,
  GamePhase,
  GatorEntity,
  HoleBreakdown,
  HoleConfig,
  LayoutMode,
  Particle,
  PelicanEntity,
  PlayerState,
  TurtleEntity,
} from './types';

export interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onHudUpdate: () => void;
  onBanner: (text: string, durationMs?: number) => void;
  onHoleClear: (breakdown: HoleBreakdown, isCourseVictory: boolean) => void;
  onGameOver: (wonCourse: boolean) => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

export class GatorDiscEngine {
  public phase: GamePhase = 'title';
  public mode: GameMode = 'course';
  public layout: LayoutMode = 'portrait';
  public paused = false;

  public holeNumber = 1;
  public holeConfig: HoleConfig = getHoleConfig(1);
  public playerName = 'Sooner';

  public score = 0;
  public bucks = 0;
  public totalDiscsSaved = 0;
  public ownedFashion = new Set<FashionId>();

  public player: PlayerState;
  public discs: DiscEntity[] = [];
  public gators: GatorEntity[] = [];
  public turtles: TurtleEntity[] = [];
  public pelicans: PelicanEntity[] = [];
  public particles: Particle[] = [];
  public callouts: ComicCallout[] = [];

  // Visual / feel state
  public elapsed = 0;
  public holeTimer = 0;
  public shakeTime = 0;
  public shakeMag = 0;
  public hitstopTimer = 0;
  public portraitMood: 'confident' | 'panicked' | 'victory' = 'confident';
  private panicHoldTimer = 0;

  // Aim / Slingshot state (in canonical arena coords)
  public aimActive = false;
  public aimStartX = TEE_POS.x;
  public aimStartY = TEE_POS.y;
  public aimCurrX = TEE_POS.x;
  public aimCurrY = TEE_POS.y;
  public aimPower = 0;
  public aimAngle = -Math.PI / 2;

  // Floating thumbstick state (in canonical arena coords)
  public joyActive = false;
  public joyOriginX = 0;
  public joyOriginY = 0;
  public joyCurrX = 0;
  public joyCurrY = 0;
  private activePointerId: number | null = null;
  private keys = new Set<string>();

  // Sabotage animation helper
  public sabotageEffectTimer = 0;
  public sabotagePos = { x: 260, y: 360 };
  private extraDiscSpawnQueue = 0;
  private extraDiscSpawnTimer = 0;
  private nextEntityId = 1;

  public readonly audio: SoundEngine;
  private readonly callbacks: EngineCallbacks;

  constructor(audio: SoundEngine, callbacks: EngineCallbacks) {
    this.audio = audio;
    this.callbacks = callbacks;
    this.player = this.createInitialPlayer();
    this.loadHole(1, false);
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: TEE_POS.x,
      y: TEE_POS.y,
      vx: 0,
      vy: 0,
      facingAngle: -Math.PI / 2,
      hp: 3,
      maxHp: 3,
      hasFloatieShield: false,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashCooldownMax: 2.0,
      dashDirX: 0,
      dashDirY: -1,
      wadePhase: 0,
      inWater: false,
      onSandbar: false,
      inLilies: false,
      spinTimer: 0,
      wipeoutTimer: 0,
    };
  }

  public startNewRun(mode: GameMode, playerName: string): void {
    this.mode = mode;
    this.playerName = playerName.trim() || 'Sooner';
    this.score = 0;
    this.bucks = 0;
    this.totalDiscsSaved = 0;
    this.ownedFashion.clear();
    this.player = this.createInitialPlayer();
    this.paused = false;
    this.holeNumber = mode === 'endless' ? 10 : 1;
    this.loadHole(this.holeNumber, true);
  }

  public continueEndless(): void {
    this.mode = 'endless';
    this.holeNumber += 1;
    this.loadHole(this.holeNumber, true);
  }

  public startNextHole(): void {
    this.holeNumber += 1;
    this.loadHole(this.holeNumber, true);
  }

  public loadHole(holeNum: number, enterAim: boolean): void {
    this.holeNumber = holeNum;
    this.holeConfig = getHoleConfig(holeNum);
    this.holeTimer = 0;
    this.particles = [];
    this.callouts = [];
    this.pelicans = [];
    this.extraDiscSpawnQueue = 0;
    this.extraDiscSpawnTimer = 0;
    this.sabotageEffectTimer = 0;
    this.aimActive = false;
    this.joyActive = false;
    this.activePointerId = null;

    // Reset player onto tee pad while preserving HP & fashion!
    this.player.x = TEE_POS.x;
    this.player.y = TEE_POS.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facingAngle = -Math.PI / 2;
    this.player.invulnTimer = 0;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashCooldownMax = this.ownedFashion.has('crocs') ? 1.35 : 2.0;
    this.player.inWater = false;
    this.player.onSandbar = false;
    this.player.inLilies = false;
    this.player.spinTimer = 0;
    this.player.wipeoutTimer = 0;

    // Spawn first disc at tee
    const firstMold = DISC_MOLDS[(holeNum - 1) % DISC_MOLDS.length];
    const isGolden = this.holeConfig.isBoss;
    this.discs = [
      {
        id: this.nextEntityId++,
        x: TEE_POS.x + 14,
        y: TEE_POS.y - 12,
        z: 10,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        color: isGolden ? '#ffd60a' : firstMold.color,
        rimColor: isGolden ? '#fff4b8' : firstMold.rim,
        moldName: isGolden ? 'Golden Destroyer' : firstMold.name,
        isGolden,
        state: 'tee',
        riskMultiplier: 1.0,
        bobPhase: 0,
        sabotageTimer: 0,
      },
    ];

    // Spawn Gators
    this.gators = this.holeConfig.gators.map((g, idx) => {
      const isBoss = g.kind === 'boss';
      return {
        id: this.nextEntityId++,
        kind: g.kind,
        x: g.x,
        y: g.y,
        vx: 0,
        vy: 0,
        angle: idx % 2 === 0 ? 0 : Math.PI,
        radius: isBoss ? 34 : g.kind === 'bull' ? 23 : 20,
        baseSpeed: g.speed,
        state: g.kind === 'submarine' ? 'submerged' : 'patrol',
        stateTimer: 1.4 + idx * 0.65,
        jawOpen: 0,
        tailPhase: idx * 1.7,
        targetX: g.x + (idx % 2 === 0 ? 90 : -90),
        targetY: g.y,
        chargeDirX: 0,
        chargeDirY: 1,
        submergeAlpha: g.kind === 'submarine' ? 0.16 : 1,
        bossCycle: 0,
        shockwaveRadius: 0,
      };
    });

    // Spawn Snapping Turtles
    this.turtles = [];
    for (let i = 0; i < this.holeConfig.turtleCount; i++) {
      const angle = (i / Math.max(1, this.holeConfig.turtleCount)) * Math.PI * 2;
      this.turtles.push({
        id: this.nextEntityId++,
        x: 135 + ((i * 125) % 260),
        y: 260 + ((i * 145) % 310),
        vx: Math.cos(angle) * 48,
        vy: Math.sin(angle) * 48,
        angle,
        radius: 15,
        swimPhase: i * 1.9,
      });
    }

    // Spawn ambient dive-bombing pelican controller if hole has pelicans
    if (this.holeConfig.hasPelicans) {
      this.pelicans.push({
        id: this.nextEntityId++,
        x: -60,
        y: 320,
        vx: 0,
        vy: 0,
        targetX: 260,
        targetY: 360,
        altitude: 90,
        wingPhase: 0,
        active: false,
        isSabotageBird: false,
        cooldown: 4.5,
        hasHit: false,
      });
    }

    this.portraitMood = 'confident';
    if (enterAim) {
      this.setPhase('aim');
      this.callbacks.onBanner(
        `HOLE ${this.holeNumber}: ${this.holeConfig.name.toUpperCase()}`,
        2400,
      );
      this.callbacks.onHudUpdate();
    }
  }

  public buyFashion(id: FashionId): boolean {
    const item = FASHION_BY_ID[id];
    if (!item) return false;
    if (this.bucks < item.cost) return false;

    if (item.consumableShield) {
      if (this.player.hasFloatieShield) return false;
      this.bucks -= item.cost;
      this.player.hasFloatieShield = true;
      this.ownedFashion.add(id);
      this.audio.playBuy();
      this.callbacks.onHudUpdate();
      return true;
    }

    if (this.ownedFashion.has(id)) return false;
    this.bucks -= item.cost;
    this.ownedFashion.add(id);
    if (id === 'crocs') {
      this.player.dashCooldownMax = 1.35;
    }
    this.audio.playBuy();
    this.callbacks.onHudUpdate();
    return true;
  }

  public buyWardrobeRepair(cost = 45): boolean {
    if (this.player.hp >= this.player.maxHp || this.bucks < cost) return false;
    this.bucks -= cost;
    this.player.hp = this.player.maxHp;
    this.audio.playBuy();
    this.callbacks.onHudUpdate();
    return true;
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.callbacks.onPhaseChange(next);
    this.callbacks.onHudUpdate();
  }

  // ---- Input Handling (Canonical Arena Coordinates) ----

  public onPointerDown(cx: number, cy: number, pointerId: number): void {
    if (this.paused) return;
    this.audio.unlock();

    if (this.phase === 'aim') {
      this.activePointerId = pointerId;
      this.aimActive = true;
      this.aimStartX = cx;
      this.aimStartY = cy;
      this.aimCurrX = cx;
      this.aimCurrY = cy;
      this.aimPower = 0;
      this.aimAngle = -Math.PI / 2;
      return;
    }

    if (this.phase === 'wade') {
      this.activePointerId = pointerId;
      this.joyActive = true;
      this.joyOriginX = cx;
      this.joyOriginY = cy;
      this.joyCurrX = cx;
      this.joyCurrY = cy;
    }
  }

  public onPointerMove(cx: number, cy: number, pointerId: number): void {
    if (this.paused || this.activePointerId !== pointerId) return;

    if (this.phase === 'aim' && this.aimActive) {
      this.aimCurrX = cx;
      this.aimCurrY = cy;
      const pullX = this.aimStartX - this.aimCurrX;
      const pullY = this.aimStartY - this.aimCurrY;
      const mag = Math.hypot(pullX, pullY);
      this.aimPower = clamp(mag / 135, 0, 1);
      if (mag > 8) {
        // Clamp throw direction generally forward toward the pond/basket
        let ang = Math.atan2(pullY, pullX);
        if (ang > -0.35 && ang < Math.PI / 2) ang = -0.35;
        if (ang >= Math.PI / 2 || ang < -Math.PI + 0.35) ang = -Math.PI + 0.35;
        this.aimAngle = ang;
      }
      return;
    }

    if (this.phase === 'wade' && this.joyActive) {
      this.joyCurrX = cx;
      this.joyCurrY = cy;
    }
  }

  public onPointerUp(pointerId: number): void {
    if (this.activePointerId !== pointerId) return;
    this.activePointerId = null;

    if (this.phase === 'aim' && this.aimActive) {
      this.aimActive = false;
      const power = Math.max(0.42, this.aimPower);
      this.launchTeeShot(this.aimAngle, power);
      return;
    }

    this.joyActive = false;
  }

  public onKeyDown(code: string): void {
    this.keys.add(code);
    if (this.paused) return;
    this.audio.unlock();

    if (code === 'Space') {
      if (this.phase === 'aim') {
        // Quick center-ish throw with slight randomness
        const jitter = (Math.random() - 0.5) * 0.42;
        this.launchTeeShot(-Math.PI / 2 + jitter, 0.72 + Math.random() * 0.24);
      } else if (this.phase === 'wade') {
        this.triggerDash();
      }
    }
  }

  public onKeyUp(code: string): void {
    this.keys.delete(code);
  }

  public triggerDash(): void {
    if (this.paused || this.phase !== 'wade') return;
    if (this.player.dashCooldown > 0 || this.player.dashTimer > 0) return;

    const dir = this.getMoveVector();
    let dx = dir.x;
    let dy = dir.y;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(this.player.facingAngle);
      dy = Math.sin(this.player.facingAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashTimer = 0.28;
    this.player.dashCooldown = this.player.dashCooldownMax;
    this.audio.playDash();

    this.spawnSplash(this.player.x, this.player.y, 12, '#9bf6ff');
    this.addCallout(this.player.x, this.player.y - 24, 'SPLASH!', '#7bf2ff', '#0b3948', 0.9);
  }

  private launchTeeShot(angle: number, power: number): void {
    const disc = this.discs[0];
    if (!disc) return;

    const speed = 470 + power * 340;
    disc.x = TEE_POS.x;
    disc.y = TEE_POS.y - 16;
    disc.z = 18;
    disc.vx = Math.cos(angle) * speed;
    disc.vy = Math.sin(angle) * speed;
    disc.vz = 155 + power * 95;
    disc.state = 'flying';
    disc.sabotageTimer = 0.34 + power * 0.14;

    // Extra discs queued for multi-disc holes
    this.extraDiscSpawnQueue = Math.max(0, this.holeConfig.discCount - 1);
    this.extraDiscSpawnTimer = 0.45;

    this.player.facingAngle = angle;
    this.audio.playThrow();
    this.setPhase('flight');
  }

  // ---- Main Fixed-Step Update ----

  public update(rawDt: number): void {
    const dt = Math.min(0.05, rawDt);
    this.elapsed += dt;

    if (this.paused) return;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.updateParticles(dt);
    this.updateCallouts(dt);

    if (this.phase === 'title' || this.phase === 'shop' || this.phase === 'gameOver' || this.phase === 'victory') {
      // Gentle ambient gator swimming in background
      this.updateGatorsAmbient(dt);
      return;
    }

    if (this.phase === 'aim') {
      this.updateGatorsAmbient(dt);
      this.updateTurtles(dt);
      return;
    }

    if (this.phase === 'flight') {
      this.updateGatorsAmbient(dt);
      this.updateTurtles(dt);
      this.updateFlightPhase(dt);
      this.updatePelicans(dt);
      return;
    }

    if (this.phase === 'wade') {
      this.holeTimer += dt;
      this.updatePlayer(dt);
      this.updateGators(dt);
      this.updateTurtles(dt);
      this.updatePelicans(dt);
      this.updateDiscsInPond(dt);
      this.updatePortraitMood(dt);
      this.checkShoreEscape();
      return;
    }

    if (this.phase === 'wipeout') {
      this.updateWipeout(dt);
    }
  }

  private updateFlightPhase(dt: number): void {
    // Spawn panic mulligan extra discs on multi-disc holes
    if (this.extraDiscSpawnQueue > 0) {
      this.extraDiscSpawnTimer -= dt;
      if (this.extraDiscSpawnTimer <= 0) {
        this.extraDiscSpawnQueue -= 1;
        this.extraDiscSpawnTimer = 0.36;
        this.spawnExtraSabotagedDisc();
      }
    }

    let allInPond = true;

    for (const d of this.discs) {
      if (d.state === 'pond' || d.state === 'collected') continue;
      allInPond = false;

      d.spin += dt * 22;

      if (d.state === 'flying') {
        d.x += (d.vx + this.holeConfig.windX * 0.5) * dt;
        d.y += d.vy * dt;
        d.z = Math.max(4, d.z + d.vz * dt);
        d.vz -= 290 * dt;
        d.sabotageTimer -= dt;

        if (d.sabotageTimer <= 0 || d.y < POND_BOUNDS.top + 80) {
          this.triggerComedySabotage(d);
        }
      } else if (d.state === 'sabotaged') {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vz -= 540 * dt;

        // Keep landing nicely inside pond bounds
        if (d.x < POND_BOUNDS.left + 44) {
          d.x = POND_BOUNDS.left + 44;
          d.vx = Math.abs(d.vx) * 0.4;
        } else if (d.x > POND_BOUNDS.right - 44) {
          d.x = POND_BOUNDS.right - 44;
          d.vx = -Math.abs(d.vx) * 0.4;
        }
        if (d.y < POND_BOUNDS.top + 46) {
          d.y = POND_BOUNDS.top + 46;
          d.vy = Math.abs(d.vy) * 0.4;
        } else if (d.y > POND_BOUNDS.bottom - 75) {
          d.y = POND_BOUNDS.bottom - 75;
          d.vy = -Math.abs(d.vy) * 0.4;
        }

        if (d.z <= 0) {
          d.z = 0;
          d.vx = 0;
          d.vy = 0;
          d.state = 'pond';
          // Avoid landing directly inside a cypress stump
          for (const tz of this.holeConfig.terrain) {
            if (tz.kind === 'stump') {
              const distToStump = dist(d.x, d.y, tz.x, tz.y);
              if (distToStump < tz.r + 22) {
                const ang = Math.atan2(d.y - tz.y, d.x - tz.x) || 0.7;
                d.x = tz.x + Math.cos(ang) * (tz.r + 26);
                d.y = tz.y + Math.sin(ang) * (tz.r + 26);
              }
            }
          }
          // Deeper in the pond = bigger Hero Risk Multiplier!
          const depthRatio = clamp(
            (POND_BOUNDS.bottom - d.y) / (POND_BOUNDS.bottom - POND_BOUNDS.top),
            0,
            1,
          );
          d.riskMultiplier = Number((1.1 + depthRatio * 1.3).toFixed(2));
          this.audio.playSplash(true);
          this.spawnSplash(d.x, d.y, 18, '#b8f2ff');
          this.addCallout(
            d.x,
            d.y - 18,
            d.isGolden ? 'GOLDEN SPLASH!' : `SPLASH! ${d.riskMultiplier.toFixed(1)}x`,
            d.isGolden ? '#ffd60a' : '#80ed99',
            '#0b3948',
            1.05,
          );
        }
      }
    }

    if (this.sabotageEffectTimer > 0) {
      this.sabotageEffectTimer = Math.max(0, this.sabotageEffectTimer - dt);
    }

    if (allInPond && this.extraDiscSpawnQueue === 0) {
      this.setPhase('wade');
      const quips = [
        `WADE IN, ${this.playerName.toUpperCase()}!`,
        `NO DISC LEFT BEHIND!`,
        `WATCH YOUR TOES, ${this.playerName.toUpperCase()}!`,
        `DON'T FEED THE GATORS!`,
      ];
      this.callbacks.onBanner(
        this.holeConfig.isBoss
          ? `RESCUE THE GOLDEN DISC FROM CHOMPERS!`
          : quips[this.holeNumber % quips.length],
        2100,
      );
    }
  }

  private triggerComedySabotage(d: DiscEntity): void {
    d.state = 'sabotaged';
    this.sabotagePos = { x: d.x, y: d.y };
    this.sabotageEffectTimer = 0.85;

    // Target landing spot inside pond (deeper if player threw harder!)
    const targetX = this.holeConfig.isBoss
      ? 260 + (Math.random() - 0.5) * 90
      : clamp(d.x + (Math.random() - 0.5) * 190, POND_BOUNDS.left + 58, POND_BOUNDS.right - 58);
    const targetY = this.holeConfig.isBoss
      ? 250 + Math.random() * 70
      : clamp(d.y - 45 + (Math.random() - 0.5) * 110, POND_BOUNDS.top + 56, POND_BOUNDS.bottom - 140);

    const flightTime = 0.55;
    d.vx = (targetX - d.x) / flightTime;
    d.vy = (targetY - d.y) / flightTime;
    d.vz = 140;

    const sab = this.holeConfig.sabotage;
    if (sab === 'pelicanSwat') {
      this.audio.playSabotage('squawk');
      this.addCallout(d.x, d.y - 24, 'PELICAN SWAT!', '#ffd166', '#3a0ca3', 1.2);
      // Spawn a visible swooping sabotage pelican
      this.pelicans.push({
        id: this.nextEntityId++,
        x: d.x - 160,
        y: d.y - 50,
        vx: 420,
        vy: 60,
        targetX: d.x,
        targetY: d.y,
        altitude: 30,
        wingPhase: 0,
        active: true,
        isSabotageBird: true,
        cooldown: 0,
        hasHit: true,
      });
    } else if (sab === 'windGust') {
      this.audio.playSabotage('gust');
      this.addCallout(d.x, d.y - 24, 'FLORIDA GUST!', '#9bf6ff', '#073b4c', 1.2);
    } else if (sab === 'gripLock') {
      this.audio.playSabotage('bonk');
      this.addCallout(d.x, d.y - 24, 'GRIP LOCK!', '#ff5a36', '#ffffff', 1.2);
    } else if (sab === 'turtleBounce') {
      this.audio.playSabotage('bonk');
      this.addCallout(d.x, d.y - 24, 'TURTLE BOING!', '#76e03d', '#0b3948', 1.2);
    } else {
      this.audio.playSabotage('bonk');
      this.addCallout(d.x, d.y - 24, 'PALM BONK!', '#ffbe0b', '#3d1c02', 1.2);
    }

    this.triggerShake(0.2, 6);
    this.spawnStars(d.x, d.y, 7);
    this.callbacks.onBanner(this.holeConfig.sabotageQuip, 2300);
  }

  private spawnExtraSabotagedDisc(): void {
    const idx = this.discs.length;
    const mold = DISC_MOLDS[(this.holeNumber + idx) % DISC_MOLDS.length];

    // Spread extra discs cleanly across opposite sides of pond
    const lane = idx % 2 === 1 ? -1 : 1;
    const targetX = clamp(
      260 + lane * (95 + Math.random() * 95),
      POND_BOUNDS.left + 60,
      POND_BOUNDS.right - 60,
    );
    const targetY = clamp(
      POND_BOUNDS.top + 70 + Math.random() * (POND_BOUNDS.bottom - POND_BOUNDS.top - 220),
      POND_BOUNDS.top + 60,
      POND_BOUNDS.bottom - 130,
    );

    const flightTime = 0.65;
    const newDisc: DiscEntity = {
      id: this.nextEntityId++,
      x: TEE_POS.x,
      y: TEE_POS.y - 14,
      z: 24,
      vx: (targetX - TEE_POS.x) / flightTime,
      vy: (targetY - (TEE_POS.y - 14)) / flightTime,
      vz: 170,
      spin: 0,
      color: mold.color,
      rimColor: mold.rim,
      moldName: mold.name,
      isGolden: false,
      state: 'sabotaged',
      riskMultiplier: 1.0,
      bobPhase: idx * 1.4,
      sabotageTimer: 0,
    };
    this.discs.push(newDisc);
    this.audio.playThrow();
    const tags = ['MULLIGAN!', 'PROVISIONAL!', 'BAG SPILL!'];
    this.addCallout(TEE_POS.x, TEE_POS.y - 44, tags[idx % tags.length], '#ffe066', '#2b1c0e', 0.95);
    this.callbacks.onHudUpdate();
  }

  private getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;

    if (this.joyActive) {
      const dx = this.joyCurrX - this.joyOriginX;
      const dy = this.joyCurrY - this.joyOriginY;
      const mag = Math.hypot(dx, dy);
      if (mag > 6) {
        const clamped = Math.min(mag, 64) / 64;
        x += (dx / mag) * clamped;
        y += (dy / mag) * clamped;
      }
    }

    // Keyboard support mapped properly to current orientation!
    let kRight = 0;
    let kDown = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kRight -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kRight += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kDown -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kDown += 1;

    if (kRight !== 0 || kDown !== 0) {
      const len = Math.hypot(kRight, kDown);
      kRight /= len;
      kDown /= len;
      if (this.layout === 'portrait') {
        x += kRight;
        y += kDown;
      } else {
        // Landscape: screen right = -canonicalY, screen down = +canonicalX
        x += kDown;
        y += -kRight;
      }
    }

    const total = Math.hypot(x, y);
    if (total > 1) {
      x /= total;
      y /= total;
    }
    return { x, y };
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.spinTimer > 0) p.spinTimer = Math.max(0, p.spinTimer - dt);

    // Terrain checks
    p.inWater =
      p.y < POND_BOUNDS.bottom - 4 &&
      p.y > POND_BOUNDS.top + 4 &&
      p.x > POND_BOUNDS.left &&
      p.x < POND_BOUNDS.right;
    p.onSandbar = false;
    p.inLilies = false;

    for (const tz of this.holeConfig.terrain) {
      const d = dist(p.x, p.y, tz.x, tz.y);
      if (tz.kind === 'sandbar' && d < tz.r - 4) {
        p.onSandbar = true;
      } else if (tz.kind === 'lilypad' && d < tz.r) {
        p.inLilies = true;
      }
    }

    const hasCrocs = this.ownedFashion.has('crocs');
    let speed = p.inWater && !p.onSandbar ? 176 : 218;
    if (hasCrocs) speed *= 1.22;
    if (p.inLilies && !p.onSandbar) {
      speed *= hasCrocs ? 0.88 : 0.6;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      const dashSpeed = hasCrocs ? 470 : 420;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      p.facingAngle = Math.atan2(p.vy, p.vx);
      if (Math.random() < 0.7) {
        this.spawnRipple(p.x, p.y, 12, '#a8f9ff');
      }
    } else {
      const move = this.getMoveVector();
      const targetVx = move.x * speed + (p.inWater ? this.holeConfig.windX * 0.42 : 0);
      const targetVy = move.y * speed + (p.inWater ? this.holeConfig.windY * 0.42 : 0);
      const accel = 14;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);

      if (Math.hypot(move.x, move.y) > 0.12) {
        p.facingAngle = Math.atan2(move.y, move.x);
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep inside playable arena (bottom safe shore + pond + top bank edge)
    p.x = clamp(p.x, POND_BOUNDS.left + 12, POND_BOUNDS.right - 12);
    p.y = clamp(p.y, POND_BOUNDS.top + 16, ARENA_H - 36);

    // Collide smoothly with solid cypress stumps
    for (const tz of this.holeConfig.terrain) {
      if (tz.kind !== 'stump') continue;
      const dx = p.x - tz.x;
      const dy = p.y - tz.y;
      const d = Math.hypot(dx, dy);
      const minDist = tz.r + 16;
      if (d < minDist && d > 0.001) {
        p.x = tz.x + (dx / d) * minDist;
        p.y = tz.y + (dy / d) * minDist;
      }
    }

    // Wading ripple trail
    const speedMag = Math.hypot(p.vx, p.vy);
    if (speedMag > 25) {
      p.wadePhase += dt * (speedMag / 22);
      if (p.inWater && !p.onSandbar && Math.random() < dt * 8) {
        this.spawnRipple(p.x, p.y, 10, 'rgba(220,252,255,0.65)');
      }
    }
  }

  private updateDiscsInPond(dt: number): void {
    const reach = this.ownedFashion.has('retriever') ? 54 : 33;
    let newlyCollected = false;

    for (const d of this.discs) {
      if (d.state !== 'pond') continue;
      d.bobPhase += dt * 3.4;

      // Tropical wind gently drifts floating discs
      if (this.holeConfig.windX !== 0 || this.holeConfig.windY !== 0) {
        d.x = clamp(
          d.x + this.holeConfig.windX * 0.14 * dt,
          POND_BOUNDS.left + 36,
          POND_BOUNDS.right - 36,
        );
        d.y = clamp(
          d.y + this.holeConfig.windY * 0.14 * dt,
          POND_BOUNDS.top + 36,
          POND_BOUNDS.bottom - 52,
        );
      }

      if (dist(this.player.x, this.player.y, d.x, d.y) <= reach) {
        d.state = 'collected';
        this.totalDiscsSaved += 1;
        newlyCollected = true;
        const pts = Math.round((d.isGolden ? 400 : 150) * d.riskMultiplier);
        this.score += pts;
        this.audio.playDiscPickup(d.isGolden);
        this.spawnSparkles(d.x, d.y, d.isGolden ? '#ffd60a' : '#80ed99', 14);
        this.addCallout(
          d.x,
          d.y - 18,
          d.isGolden ? `GOLDEN DISC! +${pts}` : `GOT ${d.moldName.toUpperCase()}! +${pts}`,
          '#ffe066',
          '#0b3948',
          1.1,
        );
      }
    }

    if (newlyCollected) {
      this.callbacks.onHudUpdate();
      if (this.allDiscsCollected()) {
        this.portraitMood = 'victory';
        this.callbacks.onBanner('ALL DISCS RESCUED! SPRINT BACK TO SHORE!', 2500);
      }
    }
  }

  public allDiscsCollected(): boolean {
    return this.discs.length > 0 && this.discs.every((d) => d.state === 'collected');
  }

  private checkShoreEscape(): void {
    if (!this.allDiscsCollected()) return;
    if (this.player.y >= POND_BOUNDS.bottom + 8) {
      this.completeHole();
    }
  }

  private completeHole(): void {
    this.audio.playHoleClear();
    this.portraitMood = 'victory';

    const discCount = this.discs.length;
    const avgRisk =
      this.discs.reduce((sum, d) => sum + d.riskMultiplier, 0) / Math.max(1, discCount);
    const discPoints = discCount * 150;
    const riskBonus = Math.round(discPoints * (avgRisk - 1));
    const speedBonus = Math.max(50, Math.round(350 - this.holeTimer * 12));
    const hasCape = this.ownedFashion.has('cape');
    const styleBonus = Math.round(
      (this.player.hp * 80 + this.ownedFashion.size * 60) * (hasCape ? 1.4 : 1.0),
    );
    const totalHolePoints = discPoints + riskBonus + speedBonus + styleBonus;
    const baseBucks = 32 + this.holeNumber * 8 + (this.holeConfig.isBoss ? 50 : 0);
    const bucksEarned = Math.round(baseBucks * (hasCape ? 1.4 : 1.0));

    this.score += riskBonus + speedBonus + styleBonus;
    this.bucks += bucksEarned;

    const breakdown: HoleBreakdown = {
      holeNumber: this.holeNumber,
      holeName: this.holeConfig.name,
      discsSaved: discCount,
      discPoints,
      riskBonus,
      speedBonus,
      styleBonus,
      bucksEarned,
      totalHolePoints,
      clearTimeSec: Math.round(this.holeTimer * 10) / 10,
    };

    const isCourseVictory = this.mode === 'course' && this.holeNumber === 9;
    this.setPhase(isCourseVictory ? 'victory' : 'shop');
    this.callbacks.onHoleClear(breakdown, isCourseVictory);
    if (isCourseVictory) {
      this.callbacks.onGameOver(true);
    }
  }

  private updateGatorsAmbient(dt: number): void {
    for (const g of this.gators) {
      g.tailPhase += dt * 4.2;
      g.jawOpen = Math.max(0, g.jawOpen - dt * 2);
      const dx = g.targetX - g.x;
      const dy = g.targetY - g.y;
      if (Math.hypot(dx, dy) < 24 || g.stateTimer <= 0) {
        g.targetX = POND_BOUNDS.left + 64 + Math.random() * (POND_BOUNDS.right - POND_BOUNDS.left - 128);
        g.targetY = POND_BOUNDS.top + 60 + Math.random() * (POND_BOUNDS.bottom - POND_BOUNDS.top - 150);
        g.stateTimer = 2.4 + Math.random() * 2;
      } else {
        g.stateTimer -= dt;
        const desired = Math.atan2(dy, dx);
        g.angle = this.lerpAngle(g.angle, desired, dt * 3);
        g.x += Math.cos(g.angle) * g.baseSpeed * 0.55 * dt;
        g.y += Math.sin(g.angle) * g.baseSpeed * 0.55 * dt;
      }
    }
  }

  private updateGators(dt: number): void {
    const p = this.player;
    const playerVulnerableInWater = p.inWater && !p.onSandbar;

    for (const g of this.gators) {
      g.tailPhase += dt * (g.state === 'charge' ? 14 : 6.2);
      g.stateTimer -= dt;

      if (g.shockwaveRadius > 0) {
        g.shockwaveRadius += dt * 280;
        const playerDist = dist(p.x, p.y, g.x, g.y);
        if (
          Math.abs(playerDist - g.shockwaveRadius) < 18 &&
          p.dashTimer <= 0 &&
          p.inWater &&
          !p.onSandbar
        ) {
          const pushAng = Math.atan2(p.y - g.y, p.x - g.x);
          p.vx += Math.cos(pushAng) * 320 * dt * 8;
          p.vy += Math.sin(pushAng) * 320 * dt * 8;
        }
        if (g.shockwaveRadius > 190) {
          g.shockwaveRadius = 0;
        }
      }

      if (g.state === 'stunned') {
        g.jawOpen = 0.25;
        g.submergeAlpha = 1;
        if (g.stateTimer <= 0) {
          g.state = 'patrol';
          g.stateTimer = 1.4;
        }
        continue;
      }

      const dToPlayer = dist(g.x, g.y, p.x, p.y);
      const angToPlayer = Math.atan2(p.y - g.y, p.x - g.x);

      // ---- Kind-Specific AI State Machine ----
      if (g.kind === 'boss') {
        this.updateBossGator(g, dt, dToPlayer, angToPlayer, playerVulnerableInWater);
      } else if (g.kind === 'submarine') {
        this.updateSubmarineGator(g, dt, dToPlayer, angToPlayer, playerVulnerableInWater);
      } else if (g.kind === 'bull') {
        this.updateBullGator(g, dt, dToPlayer, angToPlayer, playerVulnerableInWater);
      } else {
        this.updateCruiserGator(g, dt, dToPlayer, angToPlayer, playerVulnerableInWater);
      }

      // Keep gator inside pond bounds
      const pad = g.radius + 8;
      if (g.x < POND_BOUNDS.left + pad) {
        g.x = POND_BOUNDS.left + pad;
        if (g.state === 'charge') g.state = 'patrol';
      }
      if (g.x > POND_BOUNDS.right - pad) {
        g.x = POND_BOUNDS.right - pad;
        if (g.state === 'charge') g.state = 'patrol';
      }
      if (g.y < POND_BOUNDS.top + pad) {
        g.y = POND_BOUNDS.top + pad;
        if (g.state === 'charge') g.state = 'patrol';
      }
      if (g.y > POND_BOUNDS.bottom - pad) {
        g.y = POND_BOUNDS.bottom - pad;
        if (g.state === 'charge') g.state = 'patrol';
      }

      // Keep gators off safe sandbars & handle cypress stump collisions (stuns chargers!)
      for (const tz of this.holeConfig.terrain) {
        const dx = g.x - tz.x;
        const dy = g.y - tz.y;
        const d = Math.hypot(dx, dy);
        if (tz.kind === 'sandbar') {
          const minD = tz.r + g.radius - 4;
          if (d < minD && d > 0.001) {
            g.x = tz.x + (dx / d) * minD;
            g.y = tz.y + (dy / d) * minD;
            if (g.state === 'charge') {
              g.state = 'patrol';
              g.stateTimer = 1.2;
            }
          }
        } else if (tz.kind === 'stump') {
          const minD = tz.r + g.radius - 2;
          if (d < minD && d > 0.001) {
            g.x = tz.x + (dx / d) * minD;
            g.y = tz.y + (dy / d) * minD;
            if (g.state === 'charge') {
              g.state = 'stunned';
              g.stateTimer = 1.85;
              this.score += 100;
              this.audio.playStunBonk();
              this.triggerShake(0.22, 7);
              this.spawnStars(g.x, g.y, 8);
              this.addCallout(g.x, g.y - 26, 'BONK! +100', '#ffe066', '#2b1c0e', 1.15);
              this.callbacks.onHudUpdate();
            }
          }
        }
      }

      // Check chomp collision with player!
      const canBite =
        g.state !== 'submerged' &&
        g.state !== 'telegraph' &&
        playerVulnerableInWater &&
        p.invulnTimer <= 0 &&
        p.dashTimer <= 0;

      if (canBite && dist(g.x, g.y, p.x, p.y) < g.radius + 14) {
        this.handleGatorChomp(g);
      }
    }
  }

  private updateCruiserGator(
    g: GatorEntity,
    dt: number,
    dToPlayer: number,
    angToPlayer: number,
    playerInWater: boolean,
  ): void {
    g.submergeAlpha = 1;
    if (playerInWater && dToPlayer < 245) {
      g.state = 'chase';
      g.angle = this.lerpAngle(g.angle, angToPlayer, dt * 4.4);
      const speed = g.baseSpeed * (dToPlayer < 95 ? 1.18 : 1.02);
      g.x += Math.cos(g.angle) * speed * dt;
      g.y += Math.sin(g.angle) * speed * dt;
      g.jawOpen = dToPlayer < 85 ? 0.9 : 0.25;
    } else {
      g.state = 'patrol';
      g.jawOpen = 0.05;
      if (dist(g.x, g.y, g.targetX, g.targetY) < 26 || g.stateTimer <= 0) {
        g.targetX = POND_BOUNDS.left + 64 + Math.random() * (POND_BOUNDS.right - POND_BOUNDS.left - 128);
        g.targetY = POND_BOUNDS.top + 60 + Math.random() * (POND_BOUNDS.bottom - POND_BOUNDS.top - 130);
        g.stateTimer = 2.5 + Math.random() * 1.8;
      }
      const ang = Math.atan2(g.targetY - g.y, g.targetX - g.x);
      g.angle = this.lerpAngle(g.angle, ang, dt * 3.1);
      g.x += Math.cos(g.angle) * g.baseSpeed * 0.72 * dt;
      g.y += Math.sin(g.angle) * g.baseSpeed * 0.72 * dt;
    }
  }

  private updateSubmarineGator(
    g: GatorEntity,
    dt: number,
    dToPlayer: number,
    angToPlayer: number,
    playerInWater: boolean,
  ): void {
    if (g.state === 'submerged') {
      g.submergeAlpha += (0.16 - g.submergeAlpha) * Math.min(1, dt * 6);
      g.jawOpen = 0;
      if (Math.random() < dt * 7) {
        this.spawnBubble(g.x + (Math.random() - 0.5) * 14, g.y + (Math.random() - 0.5) * 14);
      }
      const targetAng = playerInWater ? angToPlayer : Math.atan2(g.targetY - g.y, g.targetX - g.x);
      g.angle = this.lerpAngle(g.angle, targetAng, dt * 3.8);
      const speed = g.baseSpeed * (playerInWater ? 0.88 : 0.6);
      g.x += Math.cos(g.angle) * speed * dt;
      g.y += Math.sin(g.angle) * speed * dt;

      if (playerInWater && dToPlayer < 120 && g.stateTimer <= 0.6) {
        g.state = 'surfacing';
        g.stateTimer = 2.1;
        this.audio.playSplash(false);
        this.spawnSplash(g.x, g.y, 10, '#8ff7ff');
        this.addCallout(g.x, g.y - 24, 'AMBUSH!', '#ffbe0b', '#0b3948', 0.9);
      } else if (g.stateTimer <= 0) {
        g.targetX = POND_BOUNDS.left + 70 + Math.random() * (POND_BOUNDS.right - POND_BOUNDS.left - 140);
        g.targetY = POND_BOUNDS.top + 70 + Math.random() * (POND_BOUNDS.bottom - POND_BOUNDS.top - 150);
        g.stateTimer = 2.4;
      }
    } else {
      g.submergeAlpha += (1 - g.submergeAlpha) * Math.min(1, dt * 10);
      g.jawOpen = dToPlayer < 105 ? 0.95 : 0.35;
      if (playerInWater) {
        g.angle = this.lerpAngle(g.angle, angToPlayer, dt * 5.0);
      }
      g.x += Math.cos(g.angle) * g.baseSpeed * 1.18 * dt;
      g.y += Math.sin(g.angle) * g.baseSpeed * 1.18 * dt;

      if (g.stateTimer <= 0) {
        g.state = 'submerged';
        g.stateTimer = 2.6 + Math.random() * 1.2;
        this.spawnSplash(g.x, g.y, 8, '#9bf6ff');
      }
    }
  }

  private updateBullGator(
    g: GatorEntity,
    dt: number,
    dToPlayer: number,
    angToPlayer: number,
    playerInWater: boolean,
  ): void {
    g.submergeAlpha = 1;
    if (g.state === 'telegraph') {
      g.jawOpen = 0.8;
      g.angle = this.lerpAngle(g.angle, angToPlayer, dt * 6);
      g.chargeDirX = Math.cos(g.angle);
      g.chargeDirY = Math.sin(g.angle);
      if (Math.random() < dt * 12) {
        this.spawnRipple(g.x, g.y, 16, '#ff6b6b');
      }
      if (g.stateTimer <= 0) {
        g.state = 'charge';
        g.stateTimer = 0.9;
        this.audio.playSplash(true);
        this.addCallout(g.x, g.y - 26, 'CHOMP CHARGE!', '#ff595e', '#ffffff', 0.95);
      }
    } else if (g.state === 'charge') {
      g.jawOpen = 1.0;
      const chargeSpeed = g.baseSpeed * 2.55;
      g.x += g.chargeDirX * chargeSpeed * dt;
      g.y += g.chargeDirY * chargeSpeed * dt;
      if (Math.random() < 0.7) {
        this.spawnSplash(g.x - g.chargeDirX * 16, g.y - g.chargeDirY * 16, 2, '#b8f2ff');
      }
      if (g.stateTimer <= 0) {
        g.state = 'patrol';
        g.stateTimer = 1.8;
      }
    } else {
      g.jawOpen = 0.15;
      if (playerInWater && dToPlayer < 265 && g.stateTimer <= 0) {
        g.state = 'telegraph';
        g.stateTimer = 0.78;
        g.chargeDirX = Math.cos(angToPlayer);
        g.chargeDirY = Math.sin(angToPlayer);
        return;
      }
      if (dist(g.x, g.y, g.targetX, g.targetY) < 28) {
        g.targetX = POND_BOUNDS.left + 70 + Math.random() * (POND_BOUNDS.right - POND_BOUNDS.left - 140);
        g.targetY = POND_BOUNDS.top + 70 + Math.random() * (POND_BOUNDS.bottom - POND_BOUNDS.top - 150);
      }
      const ang = playerInWater ? angToPlayer : Math.atan2(g.targetY - g.y, g.targetX - g.x);
      g.angle = this.lerpAngle(g.angle, ang, dt * 3.0);
      g.x += Math.cos(g.angle) * g.baseSpeed * 0.75 * dt;
      g.y += Math.sin(g.angle) * g.baseSpeed * 0.75 * dt;
    }
  }

  private updateBossGator(
    g: GatorEntity,
    dt: number,
    dToPlayer: number,
    angToPlayer: number,
    playerInWater: boolean,
  ): void {
    if (g.state === 'telegraph') {
      g.submergeAlpha = 1;
      g.jawOpen = 0.95;
      g.angle = this.lerpAngle(g.angle, angToPlayer, dt * 6.5);
      g.chargeDirX = Math.cos(g.angle);
      g.chargeDirY = Math.sin(g.angle);
      if (g.stateTimer <= 0) {
        g.state = 'charge';
        g.stateTimer = 0.85;
        this.audio.playSplash(true);
        this.triggerShake(0.18, 5);
        this.addCallout(g.x, g.y - 36, 'MEGA LUNGE!', '#ff595e', '#ffd60a', 1.2);
      }
    } else if (g.state === 'charge') {
      g.submergeAlpha = 1;
      g.jawOpen = 1.0;
      g.x += g.chargeDirX * g.baseSpeed * 2.35 * dt;
      g.y += g.chargeDirY * g.baseSpeed * 2.35 * dt;
      if (Math.random() < 0.8) {
        this.spawnSplash(g.x, g.y, 2, '#9bf6ff');
      }
      if (g.stateTimer <= 0) {
        g.bossCycle = (g.bossCycle + 1) % 3;
        g.state = 'patrol';
        g.stateTimer = 1.5;
      }
    } else if (g.state === 'submerged') {
      g.submergeAlpha += (0.18 - g.submergeAlpha) * Math.min(1, dt * 6);
      g.jawOpen = 0;
      if (Math.random() < dt * 11) {
        this.spawnBubble(g.x + (Math.random() - 0.5) * 26, g.y + (Math.random() - 0.5) * 26);
      }
      g.angle = this.lerpAngle(g.angle, angToPlayer, dt * 4.2);
      g.x += Math.cos(g.angle) * g.baseSpeed * 0.95 * dt;
      g.y += Math.sin(g.angle) * g.baseSpeed * 0.95 * dt;
      if (g.stateTimer <= 0 || (playerInWater && dToPlayer < 115)) {
        g.state = 'tailWhip';
        g.stateTimer = 0.65;
        g.shockwaveRadius = 24;
        this.audio.playSplash(true);
        this.triggerShake(0.24, 7);
        this.addCallout(g.x, g.y - 36, 'TAIL WHIP WAVE!', '#ffd60a', '#0b3948', 1.15);
      }
    } else if (g.state === 'tailWhip') {
      g.submergeAlpha = 1;
      g.angle += dt * 11;
      g.jawOpen = 0.7;
      if (g.stateTimer <= 0) {
        g.bossCycle = (g.bossCycle + 1) % 3;
        g.state = 'patrol';
        g.stateTimer = 1.5;
      }
    } else {
      // Boss Patrol / Stalk -> cycle attacks
      g.submergeAlpha = 1;
      g.jawOpen = dToPlayer < 130 ? 0.85 : 0.25;
      const targetAng = playerInWater ? angToPlayer : Math.atan2(280 - g.y, 260 - g.x);
      g.angle = this.lerpAngle(g.angle, targetAng, dt * 4.0);
      g.x += Math.cos(g.angle) * g.baseSpeed * 0.88 * dt;
      g.y += Math.sin(g.angle) * g.baseSpeed * 0.88 * dt;

      if (playerInWater && g.stateTimer <= 0) {
        if (g.bossCycle === 0) {
          g.state = 'telegraph';
          g.stateTimer = 0.72;
        } else if (g.bossCycle === 1) {
          g.state = 'submerged';
          g.stateTimer = 2.0;
          this.spawnSplash(g.x, g.y, 14, '#9bf6ff');
        } else {
          g.state = 'tailWhip';
          g.stateTimer = 0.65;
          g.shockwaveRadius = 22;
          this.audio.playSplash(true);
          this.addCallout(g.x, g.y - 36, 'SWAMP WAVE!', '#7bf2ff', '#0b3948', 1.1);
        }
      }
    }
  }

  private handleGatorChomp(g: GatorEntity): void {
    const p = this.player;
    const knockAng = Math.atan2(p.y - g.y, p.x - g.x);

    // Check Flamingo Floatie shield first!
    if (p.hasFloatieShield) {
      p.hasFloatieShield = false;
      p.invulnTimer = 1.3;
      p.vx = Math.cos(knockAng) * 320;
      p.vy = Math.sin(knockAng) * 320;
      g.state = 'stunned';
      g.stateTimer = 1.1;
      this.hitstopTimer = 0.08;
      this.triggerShake(0.24, 8);
      this.audio.playChomp(true);
      this.spawnClothShreds(p.x, p.y, '#ff70a6', 14);
      this.addCallout(p.x, p.y - 28, 'SQUEAK-POP! SAVED!', '#ff70a6', '#ffffff', 1.2);
      this.callbacks.onBanner('FLAMINGO FLOATIE TOOK THE BITE!', 1800);
      this.callbacks.onHudUpdate();
      return;
    }

    // Real slapstick wardrobe hit!
    p.hp = Math.max(0, p.hp - 1);
    p.invulnTimer = 1.5;
    p.spinTimer = 0.55;
    this.panicHoldTimer = 2.2;
    this.portraitMood = 'panicked';
    this.hitstopTimer = 0.095;
    this.triggerShake(0.32, 11);
    this.audio.playChomp(false);
    this.spawnStars(p.x, p.y, 10);

    // Knock player away & slightly stun gator so no instant double-hit
    p.vx = Math.cos(knockAng) * 360;
    p.vy = Math.sin(knockAng) * 360;
    g.state = 'stunned';
    g.stateTimer = 0.85;

    if (p.hp === 2) {
      this.spawnClothShreds(p.x, p.y, '#c1272d', 16);
      this.addCallout(p.x, p.y - 30, 'CHOMP! RIP FLEECE!', '#ff595e', '#ffffff', 1.25);
      this.callbacks.onBanner('CHOMPED DOWN TO THE FLAMINGO TANK!', 2100);
    } else if (p.hp === 1) {
      this.spawnClothShreds(p.x, p.y, '#ff4d94', 16);
      this.addCallout(p.x, p.y - 30, 'NOT THE SHORTS!', '#ffbe0b', '#2b1c0e', 1.3);
      this.callbacks.onBanner('HEART BOXERS ONLY! CAP STILL ON!', 2200);
    } else {
      // Wipeout Looney Tunes sequence!
      this.spawnClothShreds(p.x, p.y, '#ffffff', 18);
      this.addCallout(p.x, p.y - 32, 'CHOMPED OUT!!', '#ff3b30', '#ffe066', 1.4);
      this.player.wipeoutTimer = 1.5;
      this.audio.playWipeout();
      this.setPhase('wipeout');
    }

    this.callbacks.onHudUpdate();
  }

  private updateWipeout(dt: number): void {
    const p = this.player;
    p.wipeoutTimer -= dt;
    p.spinTimer = 1;

    // Emit comic dust-cloud puffs during scuffle, then arc-launch to shore!
    if (p.wipeoutTimer > 0.75) {
      if (Math.random() < dt * 28) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 44,
          y: p.y + (Math.random() - 0.5) * 44,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90,
          size: 16 + Math.random() * 14,
          color: Math.random() > 0.4 ? '#f1faee' : '#ffd166',
          alpha: 0.95,
          life: 0.35,
          maxLife: 0.35,
          kind: 'dust',
          rotation: Math.random() * Math.PI * 2,
          vRot: 8,
        });
      }
      if (Math.random() < dt * 10) {
        this.spawnStars(p.x, p.y, 2);
      }
    } else {
      // Rocket launch back onto shore!
      p.x += (TEE_POS.x - p.x) * dt * 4.2;
      p.y += (TEE_POS.y - p.y) * dt * 4.2;
    }

    if (p.wipeoutTimer <= 0) {
      this.setPhase('gameOver');
      this.callbacks.onGameOver(false);
    }
  }

  private updateTurtles(dt: number): void {
    for (const t of this.turtles) {
      t.swimPhase += dt * 4.5;
      t.x += t.vx * dt;
      t.y += t.vy * dt;

      if (t.x < POND_BOUNDS.left + 26 || t.x > POND_BOUNDS.right - 26) {
        t.vx = -t.vx;
        t.x = clamp(t.x, POND_BOUNDS.left + 26, POND_BOUNDS.right - 26);
      }
      if (t.y < POND_BOUNDS.top + 26 || t.y > POND_BOUNDS.bottom - 38) {
        t.vy = -t.vy;
        t.y = clamp(t.y, POND_BOUNDS.top + 26, POND_BOUNDS.bottom - 38);
      }

      // Gently nudge toward nearest uncollected pond disc
      let nearestDisc: DiscEntity | null = null;
      let bestDist = 175;
      for (const d of this.discs) {
        if (d.state !== 'pond') continue;
        const dd = dist(t.x, t.y, d.x, d.y);
        if (dd < bestDist) {
          bestDist = dd;
          nearestDisc = d;
        }
      }
      if (nearestDisc) {
        const ang = Math.atan2(nearestDisc.y - t.y, nearestDisc.x - t.x);
        t.vx += Math.cos(ang) * 58 * dt;
        t.vy += Math.sin(ang) * 58 * dt;
        const mag = Math.hypot(t.vx, t.vy);
        if (mag > 62) {
          t.vx = (t.vx / mag) * 62;
          t.vy = (t.vy / mag) * 62;
        }
        // Bump floating disc playfully!
        if (bestDist < t.radius + 14) {
          nearestDisc.x = clamp(
            nearestDisc.x + Math.cos(ang) * 32,
            POND_BOUNDS.left + 44,
            POND_BOUNDS.right - 44,
          );
          nearestDisc.y = clamp(
            nearestDisc.y + Math.sin(ang) * 32,
            POND_BOUNDS.top + 44,
            POND_BOUNDS.bottom - 65,
          );
          t.vx = -t.vx;
          t.vy = -t.vy;
          this.spawnRipple(nearestDisc.x, nearestDisc.y, 14, '#a3ff12');
          this.addCallout(t.x, t.y - 16, 'TURTLE BOOP!', '#a3ff12', '#1d4d2b', 0.8);
        }
      }

      t.angle = Math.atan2(t.vy, t.vx);
    }
  }

  private updatePelicans(dt: number): void {
    for (let i = this.pelicans.length - 1; i >= 0; i--) {
      const bird = this.pelicans[i];
      bird.wingPhase += dt * 11;

      if (bird.isSabotageBird) {
        bird.x += bird.vx * dt;
        bird.y += bird.vy * dt;
        if (bird.x > ARENA_W + 120) {
          this.pelicans.splice(i, 1);
        }
        continue;
      }

      if (!bird.active) {
        bird.cooldown -= dt;
        if (bird.cooldown <= 0 && this.phase === 'wade' && this.player.inWater) {
          bird.active = true;
          bird.hasHit = false;
          const fromLeft = Math.random() > 0.5;
          bird.targetX = this.player.x;
          bird.targetY = this.player.y;
          bird.x = fromLeft ? -70 : ARENA_W + 70;
          bird.y = clamp(bird.targetY + (Math.random() - 0.5) * 90, 140, 680);
          const ang = Math.atan2(bird.targetY - bird.y, bird.targetX - bird.x);
          bird.vx = Math.cos(ang) * 330;
          bird.vy = Math.sin(ang) * 330;
          this.audio.playSabotage('squawk');
        }
        continue;
      }

      bird.x += bird.vx * dt;
      bird.y += bird.vy * dt;

      // Harmless comic bump if pelican swoops right over wading player
      if (
        !bird.hasHit &&
        this.player.inWater &&
        this.player.dashTimer <= 0 &&
        dist(bird.x, bird.y, this.player.x, this.player.y) < 30
      ) {
        bird.hasHit = true;
        this.player.vx += bird.vx * 0.65;
        this.player.vy += bird.vy * 0.65;
        this.triggerShake(0.14, 4);
        this.spawnStars(this.player.x, this.player.y, 4);
        this.addCallout(bird.x, bird.y - 24, 'PELICAN BONK!', '#ffd166', '#2b1c0e', 0.95);
      }

      if (bird.x < -110 || bird.x > ARENA_W + 110 || bird.y < -110 || bird.y > ARENA_H + 110) {
        bird.active = false;
        bird.cooldown = 5.2 + Math.random() * 2.5;
      }
    }
  }

  private updatePortraitMood(dt: number): void {
    if (this.panicHoldTimer > 0) {
      this.panicHoldTimer = Math.max(0, this.panicHoldTimer - dt);
      this.portraitMood = 'panicked';
      return;
    }

    if (this.allDiscsCollected()) {
      this.portraitMood = 'victory';
      return;
    }

    let dangerClose = false;
    for (const g of this.gators) {
      if (g.state === 'stunned') continue;
      const d = dist(g.x, g.y, this.player.x, this.player.y);
      if (d < 135 || g.state === 'charge' || g.state === 'telegraph') {
        dangerClose = true;
        break;
      }
    }

    const nextMood = dangerClose ? 'panicked' : 'confident';
    if (nextMood !== this.portraitMood) {
      this.portraitMood = nextMood;
      this.callbacks.onHudUpdate();
    }
  }

  // ---- Particles & Polish Helpers ----

  private triggerShake(duration: number, mag: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  public addCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    stroke: string,
    scale = 1,
  ): void {
    this.callouts.push({ x, y, text, color, stroke, life: 1.05, maxLife: 1.05, scale });
  }

  private spawnSplash(x: number, y: number, count: number, color: string): void {
    this.spawnRipple(x, y, 22, color);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 130;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 4.5,
        color,
        alpha: 0.95,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: 'splash',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnRipple(x: number, y: number, size: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      color,
      alpha: 0.85,
      life: 0.55,
      maxLife: 0.55,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
  }

  private spawnBubble(x: number, y: number): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -18 - Math.random() * 14,
      size: 3 + Math.random() * 4,
      color: '#e0fbfc',
      alpha: 0.85,
      life: 0.65,
      maxLife: 0.65,
      kind: 'bubble',
      rotation: 0,
      vRot: 0,
    });
  }

  private spawnStars(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 65 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 7 + Math.random() * 5,
        color: i % 2 === 0 ? '#ffd60a' : '#ffffff',
        alpha: 1,
        life: 0.6,
        maxLife: 0.6,
        kind: 'star',
        rotation: Math.random() * Math.PI,
        vRot: 9,
      });
    }
  }

  private spawnSparkles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0.55,
        maxLife: 0.55,
        kind: 'sparkle',
        rotation: 0,
        vRot: 6,
      });
    }
  }

  private spawnClothShreds(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 150;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 6 + Math.random() * 7,
        color,
        alpha: 1,
        life: 0.85,
        maxLife: 0.85,
        kind: 'cloth',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.kind === 'ring') {
        pt.size += dt * 48;
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 1 - Math.min(1, dt * 3.2);
        pt.vy *= 1 - Math.min(1, dt * 3.2);
        pt.rotation += pt.vRot * dt;
      }
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= dt * 34;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  public getOutfitLabel(): string {
    return OUTFIT_TIERS[this.player.hp]?.label ?? 'FLEECE';
  }

  public getOutfitFull(): string {
    return OUTFIT_TIERS[this.player.hp]?.full ?? 'Red Quarter-Zip';
  }

  public getCollectedCount(): number {
    return this.discs.filter((d) => d.state === 'collected').length;
  }

  public getDashProgress(): number {
    if (this.player.dashCooldown <= 0) return 1;
    return clamp(1 - this.player.dashCooldown / this.player.dashCooldownMax, 0, 1);
  }
}

export { BASKET_POS };
