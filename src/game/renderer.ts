import { GatorDiscEngine } from './engine';
import { ARENA_H, ARENA_W, BASKET_POS, POND_BOUNDS, TEE_POS } from './holes';
import type { DiscEntity, GatorEntity, LayoutMode, PelicanEntity, TerrainZone, TurtleEntity } from './types';

export class PondRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public render(engine: GatorDiscEngine, cssW: number, cssH: number): void {
    const ctx = this.ctx;
    const isLandscape = engine.layout === 'landscape';
    const logicalW = isLandscape ? ARENA_H : ARENA_W;
    const logicalH = isLandscape ? ARENA_W : ARENA_H;

    // Fit logical arena cleanly inside canvas while filling background lushly
    const scale = Math.min(cssW / logicalW, cssH / logicalH);
    const offsetX = (cssW - logicalW * scale) / 2;
    const offsetY = (cssH - logicalH * scale) / 2;

    // Fill outer matte with lush Florida grass
    ctx.save();
    ctx.fillStyle = engine.holeConfig.isDusk ? '#152e2b' : '#2d7a46';
    ctx.fillRect(0, 0, cssW, cssH);

    // Camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * engine.shakeMag;
      shakeY = (Math.random() - 0.5) * 2 * engine.shakeMag;
    }

    ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
    ctx.scale(scale, scale);

    // Transform into canonical (520x860) pond space!
    // Portrait: identity. Landscape: tee on LEFT, basket on RIGHT -> rotate -90 deg + translate
    ctx.save();
    if (isLandscape) {
      ctx.translate(ARENA_H, 0);
      ctx.rotate(Math.PI / 2);
      // Wait: check mapping!
      // With translate(ARENA_H, 0) then rotate(+90deg):
      // (cx, cy) -> (ARENA_H - cy, cx)!
      // Tee (260, 794) -> (66, 260) = LEFT center!
      // Basket (260, 66) -> (794, 260) = RIGHT center!
      // Exact match with our input transform!
    }

    this.drawEnvironment(ctx, engine);
    this.drawTerrain(ctx, engine);
    this.drawShoreExitBeacon(ctx, engine);
    this.drawParticles(ctx, engine, 'under');
    this.drawTurtles(ctx, engine.turtles);
    this.drawGators(ctx, engine, true); // submerged gators first
    this.drawDiscs(ctx, engine.discs, engine.elapsed, false); // pond discs
    this.drawPlayer(ctx, engine);
    this.drawGators(ctx, engine, false); // surface gators
    this.drawDiscs(ctx, engine.discs, engine.elapsed, true); // flying discs on top
    this.drawPelicans(ctx, engine.pelicans);
    this.drawParticles(ctx, engine, 'over');
    this.drawAimGuide(ctx, engine);
    this.drawRainAndWind(ctx, engine);

    if (engine.holeConfig.isDusk) {
      this.drawDuskOverlay(ctx, engine);
    }

    this.drawThumbstick(ctx, engine);
    this.drawCallouts(ctx, engine, isLandscape);

    ctx.restore();
    ctx.restore();
  }

  /** Converts canvas-local CSS coordinates into canonical arena coordinates */
  public screenToCanonical(
    localX: number,
    localY: number,
    cssW: number,
    cssH: number,
    layout: LayoutMode,
  ): { x: number; y: number } {
    const isLandscape = layout === 'landscape';
    const logicalW = isLandscape ? ARENA_H : ARENA_W;
    const logicalH = isLandscape ? ARENA_W : ARENA_H;
    const scale = Math.min(cssW / logicalW, cssH / logicalH);
    const offsetX = (cssW - logicalW * scale) / 2;
    const offsetY = (cssH - logicalH * scale) / 2;

    const sx = (localX - offsetX) / scale;
    const sy = (localY - offsetY) / scale;

    if (!isLandscape) {
      return { x: sx, y: sy };
    }
    // Inverse of (sx = ARENA_H - cy, sy = cx):
    return { x: sy, y: ARENA_H - sx };
  }

  private drawEnvironment(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    const cfg = engine.holeConfig;
    const t = engine.elapsed;

    // Lush fairway grass
    const grassGrad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
    if (cfg.isDusk) {
      grassGrad.addColorStop(0, '#173832');
      grassGrad.addColorStop(1, '#1d4537');
    } else {
      grassGrad.addColorStop(0, '#44a854');
      grassGrad.addColorStop(0.5, '#37964d');
      grassGrad.addColorStop(1, '#4db85c');
    }
    ctx.fillStyle = grassGrad;
    ctx.fillRect(-40, -40, ARENA_W + 80, ARENA_H + 80);

    // Subtle mowed fairway stripes
    ctx.fillStyle = cfg.isDusk ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
    for (let y = 0; y < ARENA_H; y += 64) {
      ctx.fillRect(-20, y, ARENA_W + 40, 32);
    }

    // Sandy beach rim around pond
    this.roundRectPath(
      ctx,
      POND_BOUNDS.left - 14,
      POND_BOUNDS.top - 14,
      POND_BOUNDS.right - POND_BOUNDS.left + 28,
      POND_BOUNDS.bottom - POND_BOUNDS.top + 28,
      54,
    );
    ctx.fillStyle = cfg.isDusk ? '#6c6853' : '#ecd09b';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = cfg.isDusk ? '#263830' : '#2d7a46';
    ctx.stroke();

    // Pond water gradient
    this.roundRectPath(
      ctx,
      POND_BOUNDS.left,
      POND_BOUNDS.top,
      POND_BOUNDS.right - POND_BOUNDS.left,
      POND_BOUNDS.bottom - POND_BOUNDS.top,
      44,
    );
    const waterGrad = ctx.createRadialGradient(
      ARENA_W / 2,
      (POND_BOUNDS.top + POND_BOUNDS.bottom) / 2,
      40,
      ARENA_W / 2,
      (POND_BOUNDS.top + POND_BOUNDS.bottom) / 2,
      360,
    );
    waterGrad.addColorStop(0, cfg.deepTint);
    waterGrad.addColorStop(0.72, cfg.waterTint);
    waterGrad.addColorStop(1, cfg.isDusk ? '#185f6b' : '#2ec4b6');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Clipped water caustics & risk zone lines
    ctx.save();
    ctx.clip();

    // Animated wave shimmer lines
    ctx.strokeStyle = cfg.isDusk ? 'rgba(130,220,240,0.08)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 12; row++) {
      const yBase = POND_BOUNDS.top + 35 + row * 52;
      ctx.beginPath();
      for (let x = POND_BOUNDS.left; x <= POND_BOUNDS.right; x += 26) {
        const wy = yBase + Math.sin(x * 0.03 + t * 2.2 + row) * 4;
        if (x === POND_BOUNDS.left) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Subtle risk multiplier depth markers during Aim phase
    if (engine.phase === 'aim') {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      const lines = [
        { y: POND_BOUNDS.bottom - 180, label: '1.5x HERO BONUS' },
        { y: POND_BOUNDS.top + 170, label: '2.2x GATOR ZONE' },
      ];
      for (const ln of lines) {
        ctx.beginPath();
        ctx.moveTo(POND_BOUNDS.left + 14, ln.y);
        ctx.lineTo(POND_BOUNDS.right - 14, ln.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Inner shoreline foam highlight
    this.roundRectPath(
      ctx,
      POND_BOUNDS.left + 4,
      POND_BOUNDS.top + 4,
      POND_BOUNDS.right - POND_BOUNDS.left - 8,
      POND_BOUNDS.bottom - POND_BOUNDS.top - 8,
      40,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Wooden Tee Pad at bottom shore
    ctx.save();
    ctx.translate(TEE_POS.x, TEE_POS.y);
    ctx.fillStyle = '#a47148';
    ctx.strokeStyle = '#4a2c15';
    ctx.lineWidth = 3;
    this.roundRectPath(ctx, -46, -24, 92, 48, 8);
    ctx.fill();
    ctx.stroke();
    // Planks
    ctx.strokeStyle = 'rgba(74,44,21,0.45)';
    ctx.lineWidth = 2;
    for (let px = -24; px <= 24; px += 24) {
      ctx.beginPath();
      ctx.moveTo(px, -22);
      ctx.lineTo(px, 22);
      ctx.stroke();
    }
    ctx.restore();

    // Disc Golf Basket on Far Shore (always upright!)
    this.drawBasket(ctx, BASKET_POS.x, BASKET_POS.y, t, engine.layout === 'landscape');

    // Decorative swaying Florida Palm Trees on shore corners
    this.drawPalmTree(ctx, 48, 70, 0.9, t);
    this.drawPalmTree(ctx, ARENA_W - 48, 72, 1.0, t + 1.3);
    this.drawPalmTree(ctx, 44, ARENA_H - 58, 0.82, t + 2.1);
    this.drawPalmTree(ctx, ARENA_W - 44, ARENA_H - 58, 0.85, t + 0.7);
  }

  private drawBasket(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    t: number,
    uprightLandscape: boolean,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    if (uprightLandscape) {
      ctx.rotate(-Math.PI / 2);
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(4, 14, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pole
    ctx.fillStyle = '#d9e2ec';
    ctx.strokeStyle = '#1f2933';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-3, -24, 6, 36);
    ctx.strokeRect(-3, -24, 6, 36);

    // Basket cage
    ctx.fillStyle = '#cbd2d9';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chains
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    for (let i = -3; i <= 3; i++) {
      const sway = Math.sin(t * 3 + i) * 1.2;
      ctx.beginPath();
      ctx.moveTo(i * 4.5, -22);
      ctx.quadraticCurveTo(i * 2 + sway, -10, i * 2.5, 0);
      ctx.stroke();
    }

    // Yellow pro-tour top band
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#1f2933';
    ctx.lineWidth = 2.5;
    this.roundRectPath(ctx, -20, -30, 40, 10, 4);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawPalmTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    t: number,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Soft canopy shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(8, 10, 32, 0, Math.PI * 2);
    ctx.fill();

    const frondCount = 6;
    for (let i = 0; i < frondCount; i++) {
      const ang = (i / frondCount) * Math.PI * 2 + Math.sin(t * 1.8 + i) * 0.08;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? '#2b9348' : '#55a630';
      ctx.strokeStyle = '#14452f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -11, 38, -2);
      ctx.quadraticCurveTo(18, 9, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Coconuts center
    ctx.fillStyle = '#6f4518';
    ctx.strokeStyle = '#381e06';
    ctx.lineWidth = 1.8;
    for (const [cx, cy] of [
      [-4, -3],
      [5, -2],
      [0, 4],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTerrain(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    for (const tz of engine.holeConfig.terrain) {
      if (tz.kind === 'sandbar') {
        this.drawSandbar(ctx, tz, engine.holeConfig.isDusk);
      } else if (tz.kind === 'lilypad') {
        this.drawLilyPadCluster(ctx, tz, engine.elapsed);
      } else if (tz.kind === 'stump') {
        this.drawCypressStump(ctx, tz);
      }
    }
  }

  private drawSandbar(ctx: CanvasRenderingContext2D, tz: TerrainZone, isDusk: boolean): void {
    ctx.save();
    ctx.translate(tz.x, tz.y);
    // Shallow water halo
    ctx.fillStyle = isDusk ? 'rgba(90,190,190,0.22)' : 'rgba(130,245,235,0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, tz.r + 10, 0, Math.PI * 2);
    ctx.fill();

    // Warm sandy island
    ctx.fillStyle = isDusk ? '#8d8363' : '#f4d58d';
    ctx.strokeStyle = isDusk ? '#4a5543' : '#d4a359';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, tz.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // "SAFE" subtle pebble dots
    ctx.fillStyle = 'rgba(130,90,40,0.28)';
    for (let i = 0; i < 6; i++) {
      const a = tz.seed + i * 1.1;
      const rr = (tz.r * 0.55) * ((i % 2) * 0.45 + 0.45);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLilyPadCluster(ctx: CanvasRenderingContext2D, tz: TerrainZone, t: number): void {
    ctx.save();
    ctx.translate(tz.x, tz.y);
    // Murky green slow-zone halo
    ctx.fillStyle = 'rgba(20,90,48,0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, tz.r, 0, Math.PI * 2);
    ctx.fill();

    const pads = [
      { x: -tz.r * 0.36, y: -tz.r * 0.2, r: 19, rot: 0.4, flower: true },
      { x: tz.r * 0.32, y: -tz.r * 0.25, r: 16, rot: 2.1, flower: false },
      { x: 0, y: tz.r * 0.28, r: 21, rot: 3.9, flower: false },
      { x: -tz.r * 0.25, y: tz.r * 0.36, r: 14, rot: 5.1, flower: false },
      { x: tz.r * 0.34, y: tz.r * 0.22, r: 15, rot: 1.2, flower: true },
    ];

    for (let i = 0; i < pads.length; i++) {
      const pd = pads[i];
      const bob = Math.sin(t * 2 + tz.seed + i) * 1.8;
      ctx.save();
      ctx.translate(pd.x, pd.y + bob);
      ctx.rotate(pd.rot + Math.sin(t + i) * 0.06);
      ctx.fillStyle = i % 2 === 0 ? '#52b788' : '#40916c';
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, pd.r, 0.28, Math.PI * 2 - 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (pd.flower) {
        ctx.fillStyle = '#ff70a6';
        ctx.beginPath();
        ctx.arc(-3, -3, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(-3, -3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawCypressStump(ctx: CanvasRenderingContext2D, tz: TerrainZone): void {
    ctx.save();
    ctx.translate(tz.x, tz.y);

    // Water ring around stump
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, tz.r + 5, 0, Math.PI * 2);
    ctx.stroke();

    // Bark outer ring
    ctx.fillStyle = '#6c4930';
    ctx.strokeStyle = '#2f1c0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, tz.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner cut wood
    ctx.fillStyle = '#b08968';
    ctx.beginPath();
    ctx.arc(0, 0, tz.r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Wood rings
    ctx.strokeStyle = '#7f5539';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, tz.r * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, tz.r * 0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Little moss patch
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.arc(-tz.r * 0.55, -tz.r * 0.45, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawShoreExitBeacon(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    if (engine.phase !== 'wade' || !engine.allDiscsCollected()) return;

    const pulse = 0.5 + 0.5 * Math.sin(engine.elapsed * 8);
    ctx.save();
    ctx.fillStyle = `rgba(128, 237, 153, ${0.22 + pulse * 0.25})`;
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 4;
    this.roundRectPath(
      ctx,
      POND_BOUNDS.left + 12,
      POND_BOUNDS.bottom + 4,
      POND_BOUNDS.right - POND_BOUNDS.left - 24,
      58,
      16,
    );
    ctx.fill();
    ctx.stroke();

    // Pulsing directional chevrons pointing toward shore
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const cx = ARENA_W / 2 + i * 115;
      const cy = POND_BOUNDS.bottom + 24 + pulse * 8;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 6);
      ctx.lineTo(cx, cy + 7);
      ctx.lineTo(cx + 12, cy - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    const p = engine.player;
    const t = engine.elapsed;

    // Blink during invulnerability
    if (p.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0 && engine.phase !== 'wipeout') {
      return;
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    // Water wading ring around waist when in water
    if (p.inWater && !p.onSandbar) {
      ctx.strokeStyle = 'rgba(215, 250, 255, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 2, 20 + Math.sin(p.wadePhase * 2) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 12, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spin wildly when chomped!
    const spinRot = p.spinTimer > 0 ? t * 22 : 0;
    ctx.rotate(p.facingAngle + Math.PI / 2 + spinRot);

    // 1. Florida Man Cape (behind player!)
    if (engine.ownedFashion.has('cape')) {
      const flutter = Math.sin(t * 14) * 5;
      ctx.fillStyle = '#ffbe0b';
      ctx.strokeStyle = '#9e1920';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.quadraticCurveTo(-18, 22, -10 + flutter, 34);
      ctx.lineTo(10 + flutter, 34);
      ctx.quadraticCurveTo(18, 22, 12, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Crocs in Sport Mode (visible neon-lime feet kicking!)
    if (engine.ownedFashion.has('crocs')) {
      const kick = Math.sin(p.wadePhase * 2) * 5;
      ctx.fillStyle = '#76e03d';
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-8, 12 + kick, 5.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(8, 12 - kick, 5.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Golden Retriever Pole (extending forward-right!)
    if (engine.ownedFashion.has('retriever')) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(13, 2);
      ctx.lineTo(19, -30);
      ctx.stroke();
      ctx.strokeStyle = '#996515';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(19, -34, 6, Math.PI * 0.2, Math.PI * 1.4);
      ctx.stroke();
    }

    // 4. Arms swinging while wading
    const armSwing = Math.sin(p.wadePhase * 1.8) * 6;
    const sleeveColor = p.hp >= 3 ? '#c1272d' : '#f2b89b';
    ctx.fillStyle = sleeveColor;
    ctx.strokeStyle = '#1e1e24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-16, armSwing, 5.5, 9, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16, -armSwing, 5.5, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Torso / Outfit based on 3-Hit Slapstick Wardrobe HP!
    ctx.strokeStyle = '#1e1e24';
    ctx.lineWidth = 2.5;
    if (p.hp >= 3) {
      // Iconic Red Quarter-Zip Fleece from photo-1.jpg!
      ctx.fillStyle = '#c1272d';
      ctx.beginPath();
      ctx.ellipse(0, 3, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tan undershirt V + quarter-zip line
      ctx.fillStyle = '#d4b483';
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(5, -5);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
    } else if (p.hp === 2) {
      // Shredded to loud Neon Flamingo Tank Top!
      ctx.fillStyle = '#ff4d94';
      ctx.beginPath();
      ctx.ellipse(0, 3, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tropical cyan stripe
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(-11, 2, 22, 4);
    } else {
      // Shredded down to White Heart-Print Boxers (still hilarious PG!)
      ctx.fillStyle = '#f2b89b';
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Heart boxers waist visible below
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 9, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(-5, 9, 2.6, 0, Math.PI * 2);
      ctx.arc(5, 9, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Flamingo Floatie Shield Ring (if active!)
    if (p.hasFloatieShield) {
      ctx.strokeStyle = '#ff70a6';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 3, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#9d174d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 3, 24.5, 0, Math.PI * 2);
      ctx.stroke();
      // Cute mini flamingo head bobbing in front
      ctx.fillStyle = '#ff70a6';
      ctx.strokeStyle = '#1e1e24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1e24';
      ctx.beginPath();
      ctx.moveTo(-2, -27);
      ctx.lineTo(2, -27);
      ctx.lineTo(0, -32);
      ctx.closePath();
      ctx.fill();
    }

    // 7. Head + Signature Crimson Oklahoma Softball Ball Cap (ALWAYS SURVIVES!)
    ctx.fillStyle = '#f5c2a3';
    ctx.strokeStyle = '#1e1e24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -3, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson cap brim pointing forward
    ctx.fillStyle = '#8b1621';
    ctx.beginPath();
    ctx.ellipse(0, -13, 9.5, 6, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson cap crown
    ctx.fillStyle = '#b91c2c';
    ctx.beginPath();
    ctx.arc(0, -4, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White Oklahoma Softball lettering arc hint + top button
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 6.5, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#8b1621';
    ctx.beginPath();
    ctx.arc(0, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    // 8. Neon Pit Vipers Shades (peeking right beneath brim!)
    if (engine.ownedFashion.has('pitVipers')) {
      ctx.fillStyle = '#00f5d4';
      ctx.strokeStyle = '#ff47a3';
      ctx.lineWidth = 2;
      this.roundRectPath(ctx, -9.5, -14.5, 19, 4.5, 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawGators(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine, submergedOnly: boolean): void {
    const hasRadar = engine.ownedFashion.has('pitVipers');

    for (const g of engine.gators) {
      const isSub = g.state === 'submerged';
      if (submergedOnly !== isSub) continue;

      // Bull Gator / Boss Red Charge Telegraph Lane
      if (g.state === 'telegraph') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 59, 48, 0.78)';
        ctx.lineWidth = g.kind === 'boss' ? 36 : 22;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x + g.chargeDirX * 260, g.y + g.chargeDirY * 260);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Boss Tail Whip expanding wave ring
      if (g.shockwaveRadius > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(155, 246, 255, 0.85)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.shockwaveRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pit Vipers Gator Radar ring around submerged submarine gators!
      if (isSub && hasRadar) {
        ctx.save();
        ctx.strokeStyle = '#ff47a3';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.radius + 10 + Math.sin(engine.elapsed * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      this.drawSingleGator(ctx, g, engine.elapsed, hasRadar);
    }
  }

  private drawSingleGator(
    ctx: CanvasRenderingContext2D,
    g: GatorEntity,
    t: number,
    hasRadar: boolean,
  ): void {
    const isBoss = g.kind === 'boss';
    const scale = isBoss ? 1.58 : g.kind === 'bull' ? 1.12 : 1.0;

    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = g.state === 'submerged' ? (hasRadar ? 0.52 : g.submergeAlpha) : g.submergeAlpha;

    const bodyColor =
      g.kind === 'boss'
        ? '#1f6f43'
        : g.kind === 'bull'
          ? '#386641'
          : g.kind === 'submarine'
            ? '#2d6a4f'
            : '#40916c';
    const ridgeColor = g.kind === 'boss' ? '#0f3d24' : '#1b4332';

    // Segmented wagging tail
    for (let s = 3; s >= 1; s--) {
      const sway = Math.sin(g.tailPhase - s * 0.8) * (4.5 * s);
      const tx = -16 - s * 11;
      const r = 10 - s * 2.1;
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = '#0c2419';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tx, sway, r * 1.35, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Little webbed legs
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0c2419';
    ctx.lineWidth = 2;
    for (const [lx, ly] of [
      [-6, -15],
      [-6, 15],
      [8, -14],
      [8, 14],
    ]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 6, 4, ly > 0 ? 0.4 : -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Main scaly torso
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dorsal scute ridges
    ctx.fillStyle = ridgeColor;
    for (let rx = -12; rx <= 6; rx += 6) {
      ctx.beginPath();
      ctx.ellipse(rx, 0, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snout & Snapping Jaws
    const jawSpread = g.jawOpen * 5;
    // Open mouth interior if chomping!
    if (g.jawOpen > 0.25) {
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.ellipse(23, 0, 14, 7 + jawSpread * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper snout
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(12, -10);
    ctx.quadraticCurveTo(36, -8 - jawSpread * 0.3, 38, 0);
    ctx.quadraticCurveTo(36, 8 + jawSpread * 0.3, 12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chunky cartoon white teeth sticking out!
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c2419';
    ctx.lineWidth = 1.4;
    for (const tx of [20, 27, 33]) {
      ctx.beginPath();
      ctx.moveTo(tx - 2, -8);
      ctx.lineTo(tx, -12 - jawSpread * 0.4);
      ctx.lineTo(tx + 2, -8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx - 2, 8);
      ctx.lineTo(tx, 12 + jawSpread * 0.4);
      ctx.lineTo(tx + 2, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Nostrils
    ctx.fillStyle = '#0c2419';
    ctx.beginPath();
    ctx.arc(34, -3, 1.6, 0, Math.PI * 2);
    ctx.arc(34, 3, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (stay bright even when submerged so players can spot Submarine Gators!)
    ctx.globalAlpha = g.state === 'submerged' ? 0.92 : 1;
    ctx.fillStyle = g.kind === 'bull' || isBoss ? '#ffbe0b' : '#ffe66d';
    ctx.strokeStyle = '#0c2419';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(14, -7, 4.3, 0, Math.PI * 2);
    ctx.arc(14, 7, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0c2419';
    ctx.beginPath();
    ctx.ellipse(15.5, -7, 1.5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(15.5, 7, 1.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden Crown on Chompers the Mega-Gator Boss!
    if (isBoss && g.state !== 'submerged') {
      ctx.fillStyle = '#ffd60a';
      ctx.strokeStyle = '#5c3c00';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -7);
      ctx.lineTo(10, -5);
      ctx.lineTo(6, 0);
      ctx.lineTo(10, 5);
      ctx.lineTo(4, 7);
      ctx.lineTo(-1, 5);
      ctx.lineTo(-1, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Dizzy spinning stars when bonked into a stump!
    if (g.state === 'stunned') {
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const sa = t * 7 + (i * Math.PI * 2) / 3;
        const sx = 16 + Math.cos(sa) * 14;
        const sy = Math.sin(sa) * 14;
        this.drawStar(ctx, sx, sy, 5, '#ffd60a', '#2b1c0e');
      }
    }

    ctx.restore();
  }

  private drawTurtles(ctx: CanvasRenderingContext2D, turtles: TurtleEntity[]): void {
    for (const tr of turtles) {
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.rotate(tr.angle);

      const paddle = Math.sin(tr.swimPhase) * 0.35;
      ctx.fillStyle = '#606c38';
      ctx.strokeStyle = '#1b2b12';
      ctx.lineWidth = 2;
      // Flippers
      for (const [fx, fy, rot] of [
        [4, -12, -0.5 + paddle],
        [4, 12, 0.5 - paddle],
        [-8, -11, 0.6 - paddle],
        [-8, 11, -0.6 + paddle],
      ]) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Head
      ctx.beginPath();
      ctx.ellipse(15, 0, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shell
      ctx.fillStyle = '#3a5a40';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shell hex pattern
      ctx.strokeStyle = '#a3b18a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawPelicans(ctx: CanvasRenderingContext2D, pelicans: PelicanEntity[]): void {
    for (const b of pelicans) {
      if (!b.active) continue;
      const ang = Math.atan2(b.vy, b.vx);
      const flap = Math.sin(b.wingPhase) * 14;

      // Ground shadow on water
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(b.x + 12, b.y + 24, 24, 11, ang, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);

      // Wings
      ctx.fillStyle = '#f8f9fa';
      ctx.strokeStyle = '#2b2d42';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(4, -6);
      ctx.quadraticCurveTo(-8, -32 + flap, -16, -24 + flap * 0.5);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, 6);
      ctx.quadraticCurveTo(-8, 32 - flap, -16, 24 - flap * 0.5);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Body
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big orange pelican pouch beak
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(11, -4);
      ctx.lineTo(31, 0);
      ctx.lineTo(11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawDiscs(
    ctx: CanvasRenderingContext2D,
    discs: DiscEntity[],
    t: number,
    flyingOnly: boolean,
  ): void {
    for (const d of discs) {
      if (d.state === 'collected') continue;
      const isFlying = d.state === 'flying' || d.state === 'sabotaged' || d.state === 'tee';
      if (flyingOnly !== isFlying) continue;

      const scale = 1 + d.z * 0.008;
      const bob = d.state === 'pond' ? Math.sin(d.bobPhase) * 2.2 : 0;

      // Floating beacon ring when in pond!
      if (d.state === 'pond') {
        const pulse = (t * 1.4 + d.bobPhase) % 1;
        ctx.save();
        ctx.strokeStyle = d.isGolden
          ? `rgba(255, 214, 10, ${1 - pulse})`
          : `rgba(255, 255, 255, ${(1 - pulse) * 0.85})`;
        ctx.lineWidth = d.isGolden ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 14 + pulse * 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Shadow when flying
      if (d.z > 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(d.x + d.z * 0.25, d.y + d.z * 0.35, 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(d.x, d.y + bob - d.z * 0.45);
      ctx.scale(scale, scale);
      ctx.rotate(d.spin);

      // Outer rim
      ctx.fillStyle = d.rimColor;
      ctx.strokeStyle = '#1b1b22';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, d.isGolden ? 15 : 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner flight plate
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, 0, d.isGolden ? 10.5 : 9, 0, Math.PI * 2);
      ctx.fill();

      // Stamp shine
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0.2, 1.9);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawAimGuide(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    if (engine.phase !== 'aim') return;

    const p = engine.player;

    // Gentle inviting pulse ring around tee before drag starts
    if (!engine.aimActive) {
      const pulse = 0.5 + 0.5 * Math.sin(engine.elapsed * 5);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(TEE_POS.x, TEE_POS.y, 34 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Slingshot aim preview!
    const power = Math.max(0.2, engine.aimPower);
    const len = 95 + power * 240;
    const dx = Math.cos(engine.aimAngle);
    const dy = Math.sin(engine.aimAngle);

    ctx.save();
    // Dotted trajectory preview
    for (let i = 1; i <= 9; i++) {
      const frac = i / 9;
      const px = p.x + dx * len * frac;
      const py = p.y - 12 + dy * len * frac;
      ctx.fillStyle = power > 0.78 ? '#ff595e' : '#ffe066';
      ctx.strokeStyle = '#1b1b22';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 6.5 - frac * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Rubber-band pull line behind player
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - dx * power * 72, p.y - dy * power * 72);
    ctx.stroke();
    ctx.restore();
  }

  private drawRainAndWind(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    const cfg = engine.holeConfig;
    const t = engine.elapsed;

    if (cfg.hasRain) {
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 245, 255, 0.36)';
      ctx.lineWidth = 2;
      const windSlope = cfg.windX * 0.45;
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 73 + t * (220 + cfg.windX * 3)) % (ARENA_W + 80)) - 40;
        const ry = ((i * 119 + t * 520) % (ARENA_H + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + windSlope * 0.35, ry + 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (Math.abs(cfg.windX) >= 15) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2.5;
      const dir = Math.sign(cfg.windX);
      for (let i = 0; i < 6; i++) {
        const wx = (((t * 140 * dir + i * 115) % ARENA_W) + ARENA_W) % ARENA_W;
        const wy = 160 + i * 95;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 22 * dir, wy - 7, wx + 44 * dir, wy);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawDuskOverlay(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    const p = engine.player;
    const hasVipers = engine.ownedFashion.has('pitVipers');
    const lightRadius = hasVipers ? 235 : 170;

    ctx.save();
    // Create twilight shadow mask with headlamp glow around player
    const grad = ctx.createRadialGradient(p.x, p.y, 28, p.x, p.y, lightRadius);
    grad.addColorStop(0, 'rgba(6, 18, 28, 0.05)');
    grad.addColorStop(0.62, 'rgba(6, 18, 28, 0.48)');
    grad.addColorStop(1, 'rgba(5, 14, 24, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(-40, -40, ARENA_W + 80, ARENA_H + 80);

    // Glowing discs shine softly through the dusk!
    for (const d of engine.discs) {
      if (d.state !== 'pond') continue;
      const dg = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, 44);
      dg.addColorStop(0, 'rgba(255, 240, 120, 0.45)');
      dg.addColorStop(1, 'rgba(255, 240, 120, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eerie glowing yellow/red gator eyes peeking out above the darkness!
    for (const g of engine.gators) {
      if (g.state === 'stunned') continue;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.shadowColor = '#ffd60a';
      ctx.shadowBlur = 12;
      ctx.fillStyle = g.kind === 'bull' ? '#ff595e' : '#ffe66d';
      ctx.beginPath();
      ctx.arc(14, -7, 4.2, 0, Math.PI * 2);
      ctx.arc(14, 7, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    engine: GatorDiscEngine,
    layer: 'under' | 'over',
  ): void {
    for (const pt of engine.particles) {
      const isUnder = pt.kind === 'ring' || pt.kind === 'bubble';
      if ((layer === 'under') !== isUnder) continue;

      ctx.save();
      ctx.globalAlpha = pt.alpha;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'bubble') {
        ctx.strokeStyle = pt.color;
        ctx.fillStyle = 'rgba(224,251,252,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pt.kind === 'star' || pt.kind === 'sparkle') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        this.drawStar(ctx, 0, 0, pt.size, pt.color, '#1e1e24');
      } else if (pt.kind === 'cloth') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = '#1e1e24';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-pt.size / 2, -pt.size * 0.35, pt.size, pt.size * 0.7);
        ctx.strokeRect(-pt.size / 2, -pt.size * 0.35, pt.size, pt.size * 0.7);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawThumbstick(ctx: CanvasRenderingContext2D, engine: GatorDiscEngine): void {
    if (engine.phase !== 'wade' || !engine.joyActive) return;

    const dx = engine.joyCurrX - engine.joyOriginX;
    const dy = engine.joyCurrY - engine.joyOriginY;
    const mag = Math.hypot(dx, dy);
    const maxR = 54;
    const kx = mag > maxR ? engine.joyOriginX + (dx / mag) * maxR : engine.joyCurrX;
    const ky = mag > maxR ? engine.joyOriginY + (dy / mag) * maxR : engine.joyCurrY;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(engine.joyOriginX, engine.joyOriginY, maxR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 224, 102, 0.85)';
    ctx.strokeStyle = '#1b1b22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(kx, ky, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    engine: GatorDiscEngine,
    isLandscape: boolean,
  ): void {
    for (const c of engine.callouts) {
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.6);
      const pop = 1 + (1 - c.life / c.maxLife) * 0.18;

      ctx.save();
      ctx.translate(c.x, c.y);
      // Keep comic text upright in Landscape!
      if (isLandscape) {
        ctx.rotate(-Math.PI / 2);
      }
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.globalAlpha = alpha;
      ctx.font = '800 20px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = c.stroke;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    fill: string,
    stroke: string,
  ): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
