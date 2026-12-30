import type { GhostTrajectory } from '../types/game';
import {
  DEFAULT_SPONSOR,
  getBoatSignCopy,
  getSponsorLogoAsset,
  type SponsorConfig,
} from './sponsors';
import {
  ATMO_HEIGHT,
  EARTH_IDX,
  EARTH_RADIUS,
  MOON_IDX,
  MOON_ORBIT_R,
  MOON_RADIUS,
  MOON_SOI,
  SUN_IDX,
  type CelestialBody,
  type OrbitalSimulationEngine,
} from './physicsEngine';

export interface SponsorHitTarget {
  id: string;
  placement: 'gantry' | 'boat' | 'rocket_pennant' | 'recovery_ship';
  label: string;
  corners: [number, number][];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface SponsorRenderOptions {
  hitTargets?: SponsorHitTarget[];
  hoveredId?: string | null;
}

interface InternalSponsorRenderCtx {
  baseDpr: number;
  hitTargets?: SponsorHitTarget[];
  hoveredId: string | null;
}

function pointInConvexQuad(px: number, py: number, corners: readonly [number, number][]): boolean {
  if (corners.length !== 4) return false;
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = corners[i];
    const [x2, y2] = corners[(i + 1) % 4];
    const cross = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
    if (cross > 0) pos++;
    else if (cross < 0) neg++;
    if (pos > 0 && neg > 0) return false;
  }
  return true;
}

export function hitTestSponsorTargets(
  targets: readonly SponsorHitTarget[],
  cssX: number,
  cssY: number
): SponsorHitTarget | null {
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    if (cssX < t.minX - 6 || cssX > t.maxX + 6 || cssY < t.minY - 6 || cssY > t.maxY + 6) {
      continue;
    }
    if (pointInConvexQuad(cssX, cssY, t.corners)) {
      return t;
    }
  }
  return null;
}

function pushSponsorHitRect(
  rctx: InternalSponsorRenderCtx,
  ctx: CanvasRenderingContext2D,
  id: string,
  placement: SponsorHitTarget['placement'],
  label: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  if (!rctx.hitTargets) return;
  const m = ctx.getTransform();
  const invDpr = rctx.baseDpr > 0 ? 1 / rctx.baseDpr : 1;
  const pad = 2.5;
  const tx = (px: number, py: number): [number, number] => [
    (m.a * px + m.c * py + m.e) * invDpr,
    (m.b * px + m.d * py + m.f) * invDpr,
  ];
  const corners: [number, number][] = [
    tx(x - pad, y - pad),
    tx(x + w + pad, y - pad),
    tx(x + w + pad, y + h + pad),
    tx(x - pad, y + h + pad),
  ];
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  rctx.hitTargets.push({
    id,
    placement,
    label,
    corners,
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  });
}

function drawFittedLogoImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  padding: number
): void {
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const innerW = Math.max(1, boxW - padding * 2);
  const innerH = Math.max(1, boxH - padding * 2);
  const scale = Math.min(innerW / natW, innerH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawSponsorBoardContent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  sponsor: SponsorConfig,
  line1: string,
  line2: string,
  opts?: {
    isHovered?: boolean;
    subtitleColor?: string;
    compact?: boolean;
    leftInset?: number;
    rightInset?: number;
    topRibbonH?: number;
  }
): void {
  const leftInset = opts?.leftInset ?? 2.4;
  const rightInset = opts?.rightInset ?? 2.4;
  const topRibbonH = opts?.topRibbonH ?? 2.8;
  const innerX = x + leftInset;
  const innerY = y + topRibbonH + 1.4;
  const innerW = Math.max(8, w - leftInset - rightInset);
  const innerH = Math.max(6, h - topRibbonH - 2.8);

  const logoAsset = !sponsor.isPlaceholder ? getSponsorLogoAsset(sponsor.logoUrl) : null;
  const hasLogo = Boolean(logoAsset && logoAsset.status === 'loaded' && logoAsset.img);

  if (hasLogo && logoAsset?.img && sponsor.logoDisplayMode === 'logo_only') {
    // High-contrast light backing plate inside dark billboard so dark-ink and color logos both read crisply
    ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
    ctx.beginPath();
    ctx.roundRect(innerX + 0.6, innerY + 0.4, innerW - 1.2, innerH - 0.8, 1.8);
    ctx.fill();
    drawFittedLogoImage(ctx, logoAsset.img, innerX + 0.6, innerY + 0.4, innerW - 1.2, innerH - 0.8, 1.4);
    return;
  }

  if (hasLogo && logoAsset?.img && sponsor.logoDisplayMode === 'logo_and_name') {
    const logoW = Math.min(innerH * 1.15, innerW * 0.34);
    const logoH = innerH - 0.8;
    const logoX = innerX + 0.6;
    const logoY = innerY + 0.4;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
    ctx.beginPath();
    ctx.roundRect(logoX, logoY, logoW, logoH, 1.6);
    ctx.fill();
    drawFittedLogoImage(ctx, logoAsset.img, logoX, logoY, logoW, logoH, 1.1);

    const textX = logoX + logoW + 2.8;
    const textW = Math.max(10, innerX + innerW - textX - 0.6);
    const titleSize = opts?.compact ? Math.min(5.2, innerH * 0.44) : Math.min(6.4, innerH * 0.38);
    const subSize = opts?.compact ? Math.min(3.8, innerH * 0.3) : Math.min(4.6, innerH * 0.27);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `700 ${titleSize.toFixed(1)}px "Chakra Petch", sans-serif`;
    ctx.fillText(line1, textX, innerY + innerH * (line2 ? 0.44 : 0.64), textW);

    if (line2) {
      ctx.fillStyle = opts?.subtitleColor ?? sponsor.accentColor;
      ctx.font = `600 ${subSize.toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillText(line2, textX, innerY + innerH * 0.82, textW);
    }
    return;
  }

  // Standard centered text layout (placeholder or brand name without logo)
  const centerX = innerX + innerW / 2;
  const titleSize = opts?.compact ? Math.min(5.6, innerH * 0.46) : Math.min(6.8, innerH * 0.4);
  const subSize = opts?.compact ? Math.min(4.0, innerH * 0.31) : Math.min(4.8, innerH * 0.27);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${titleSize.toFixed(1)}px "Chakra Petch", sans-serif`;
  ctx.fillText(line1, centerX, innerY + innerH * (line2 ? 0.45 : 0.65), innerW - 1);

  if (line2) {
    ctx.fillStyle = opts?.subtitleColor ?? sponsor.accentColor;
    ctx.font = `600 ${subSize.toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.fillText(line2, centerX, innerY + innerH * 0.84, innerW - 1);
  }
  ctx.textAlign = 'left';
}

function drawHoveredSponsorTooltip(
  ctx: CanvasRenderingContext2D,
  target: SponsorHitTarget,
  sponsor: SponsorConfig,
  viewportW: number,
  viewportH: number
): void {
  const text = sponsor.isPlaceholder
    ? `${target.label} · Click to sponsor or preview logo`
    : `${sponsor.brandName} · Click to edit logo or sponsor`;

  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", monospace';
  const metrics = ctx.measureText(text);
  const padX = 10;
  const boxW = metrics.width + padX * 2;
  const boxH = 26;

  let tx = (target.minX + target.maxX) / 2 - boxW / 2;
  let ty = target.maxY + 8;
  if (ty + boxH > viewportH - 12) {
    ty = target.minY - boxH - 8;
  }
  tx = Math.max(12, Math.min(viewportW - boxW - 12, tx));
  ty = Math.max(12, ty);

  ctx.fillStyle = 'rgba(7, 9, 14, 0.95)';
  ctx.strokeStyle = sponsor.accentColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(tx, ty, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, tx + padX, ty + boxH / 2 + 0.5);
  ctx.restore();
}

export function renderSimulationFrame(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  width: number,
  height: number,
  frameCount: number,
  ghosts: GhostTrajectory[],
  sponsor: SponsorConfig = DEFAULT_SPONSOR,
  sponsorOptions?: SponsorRenderOptions
): void {
  const zoom = engine.zoom;
  const currentSysZoom = Math.min(width, height) / (MOON_ORBIT_R * 2.42);
  const baseDpr = ctx.getTransform().a || 1;

  if (sponsorOptions?.hitTargets) {
    sponsorOptions.hitTargets.length = 0;
  }
  const sponsorRenderCtx: InternalSponsorRenderCtx = {
    baseDpr,
    hitTargets: sponsorOptions?.hitTargets,
    hoveredId: sponsorOptions?.hoveredId ?? null,
  };

  // Deep obsidian space canvas
  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, width, height);

  // Screen-space infinite parallax starfield (works seamlessly from Launchpad to Neptune)
  drawParallaxStars(ctx, engine, width, height, frameCount);

  // Subtle tactile engine rumble during heavy Stage 1 liftoff in dense lower air
  let shakeX = 0;
  let shakeY = 0;
  if (
    engine.hasLaunched &&
    !engine.isPaused &&
    !engine.isExploding &&
    !engine.hasLandedEarth &&
    engine.currentStage === 0 &&
    engine.isMainEngineCommanded() &&
    engine.throttle > 0.2 &&
    engine.stageFuels[0] > 0 &&
    engine.cameraFocus === 'ROCKET' &&
    !engine.freePan
  ) {
    const earth = engine.bodies[EARTH_IDX];
    const earthAlt = Math.hypot(engine.rocketX - earth.px, engine.rocketY - earth.py) - EARTH_RADIUS;
    if (earthAlt < 240) {
      const intensity = (1 - Math.max(0, earthAlt) / 240) * engine.throttle * 1.9;
      shakeX = Math.sin(frameCount * 1.9) * intensity;
      shakeY = Math.cos(frameCount * 2.7) * intensity;
    }
  }

  ctx.save();
  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-engine.camX, -engine.camY);

  drawSolarSystemOrbits(ctx, engine, zoom);
  drawGhostTrajectories(ctx, engine, ghosts, zoom, frameCount);

  // Draw Sun and outer/inner planets
  for (let i = 0; i < engine.bodies.length; i++) {
    const body = engine.bodies[i];
    if (i === EARTH_IDX) {
      drawEarthAndBoats(ctx, engine, body, zoom, frameCount, sponsor, sponsorRenderCtx);
    } else if (i === MOON_IDX) {
      drawMoonAndFlag(ctx, engine, body, zoom, frameCount, sponsor);
    } else if (i === SUN_IDX) {
      drawSun(ctx, body, zoom, frameCount);
    } else {
      drawOtherPlanet(ctx, engine, body, zoom, frameCount, sponsor);
    }
  }

  drawFuelStations(ctx, engine, zoom, frameCount);
  drawAlienShips(ctx, engine, zoom, frameCount);
  drawDailyEasterEgg(ctx, engine, zoom, frameCount);
  drawTargetLockReticle(ctx, engine, zoom, frameCount);
  drawTrail(ctx, engine, zoom);
  drawPredictedTrajectory(ctx, engine, zoom);
  drawDebris(ctx, engine, zoom, currentSysZoom);
  drawExplosions(ctx, engine, zoom);

  if (!engine.isExploding) {
    drawRocket(ctx, engine, zoom, currentSysZoom, frameCount, sponsor, sponsorRenderCtx);
  }

  ctx.restore();

  if (!engine.isExploding) {
    drawOffscreenShipPointer(ctx, engine, width, height);
  }

  // Screen-space micro-tooltip when hovering any clickable in-world sponsor billboard
  if (sponsorRenderCtx.hoveredId && sponsorRenderCtx.hitTargets) {
    const hoveredTarget = sponsorRenderCtx.hitTargets.find(
      (t) => t.id === sponsorRenderCtx.hoveredId
    );
    if (hoveredTarget) {
      drawHoveredSponsorTooltip(ctx, hoveredTarget, sponsor, width, height);
    }
  }
}

function drawOffscreenShipPointer(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  width: number,
  height: number
): void {
  const sx = width / 2 + (engine.rocketX - engine.camX) * engine.zoom;
  const sy = height / 2 + (engine.rocketY - engine.camY) * engine.zoom;

  const pad = 28;
  if (sx >= pad && sx <= width - pad && sy >= pad && sy <= height - pad) {
    return;
  }

  const cx = width / 2;
  const cy = height / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const angle = Math.atan2(dy, dx);

  const marginX = Math.min(64, width * 0.14);
  const marginTop = 82;
  const marginBottom = 96;
  const halfW = Math.max(40, width / 2 - marginX);
  const halfH = Math.max(40, Math.min(cy - marginTop, height - cy - marginBottom));

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const tx = Math.abs(cosA) > 1e-4 ? halfW / Math.abs(cosA) : 1e9;
  const ty = Math.abs(sinA) > 1e-4 ? halfH / Math.abs(sinA) : 1e9;
  const distEdge = Math.min(tx, ty);

  const px = cx + cosA * distEdge;
  const py = cy + sinA * distEdge;

  const worldDist = Math.hypot(engine.rocketX - engine.camX, engine.rocketY - engine.camY);
  const distLabel =
    worldDist >= 10000
      ? `${(worldDist / 1000).toFixed(0)}k km`
      : worldDist >= 1000
      ? `${(worldDist / 1000).toFixed(1)}k km`
      : `${Math.round(worldDist)} km`;

  ctx.save();
  ctx.translate(px, py);

  // Subtle dark halo behind arrow for WCAG readability on any planet/star backdrop
  ctx.fillStyle = 'rgba(11, 14, 23, 0.84)';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Directional chevron pointing toward spacecraft
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-4, -5.5);
  ctx.lineTo(-1.8, 0);
  ctx.lineTo(-4, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp compact label placed inward toward viewport center
  const labelOffsetX = -cosA * 34;
  const labelOffsetY = -sinA * 24;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = `SHIP · ${distLabel}`;
  const tw = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(11, 14, 23, 0.86)';
  ctx.fillRect(labelOffsetX - tw / 2, labelOffsetY - 8, tw, 16);
  ctx.fillStyle = '#A5F3FC';
  ctx.fillText(text, labelOffsetX, labelOffsetY + 0.5);

  ctx.restore();
}

function drawParallaxStars(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  width: number,
  height: number,
  frameCount: number
): void {
  const shiftScale = Math.min(0.08, Math.max(0.00025, engine.zoom * 0.05));
  for (let i = 0; i < engine.stars.length; i++) {
    const s = engine.stars[i];
    const parallax = s.depth * shiftScale;
    let sx = (s.x * width - engine.camX * parallax) % width;
    let sy = (s.y * height - engine.camY * parallax) % height;
    if (sx < 0) sx += width;
    if (sy < 0) sy += height;

    const twinkle = 0.85 + 0.15 * Math.sin(frameCount * 0.03 + i * 1.7);
    ctx.fillStyle = `rgba(220, 232, 255, ${s.brightness * 0.7 * twinkle})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSolarSystemOrbits(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number
): void {
  const earth = engine.bodies[EARTH_IDX];
  const moon = engine.bodies[MOON_IDX];

  ctx.save();

  // Heliocentric orbital tracks around the Sun for all 8 planets
  for (let i = 0; i < engine.bodies.length; i++) {
    const b = engine.bodies[i];
    if (b.parentIdx !== SUN_IDX) continue;
    const screenR = b.orbitRadius * zoom;
    if (screenR < 6) continue;

    ctx.strokeStyle =
      i === EARTH_IDX ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = (i === EARTH_IDX ? 1.4 : 1.0) / zoom;
    ctx.beginPath();
    ctx.arc(0, 0, b.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Show planet SOI dashed ring when zoomed to intermediate or local scale
    const soiScreenR = b.soi * zoom;
    if (i !== EARTH_IDX && soiScreenR > 14 && soiScreenR < 2200) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1.0 / zoom;
      ctx.setLineDash([7 / zoom, 7 / zoom]);
      ctx.beginPath();
      ctx.arc(b.px, b.py, b.soi, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Moon orbit track around Earth (only visible when zoomed near Earth-Moon system)
  if (MOON_ORBIT_R * zoom > 6) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.2 / zoom;
    ctx.setLineDash([12 / zoom, 10 / zoom]);
    ctx.beginPath();
    ctx.arc(earth.px, earth.py, MOON_ORBIT_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Earth Karman / Atmosphere edge ring
  if ((EARTH_RADIUS + ATMO_HEIGHT) * zoom > 6) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.2 / zoom;
    ctx.beginPath();
    ctx.arc(earth.px, earth.py, EARTH_RADIUS + ATMO_HEIGHT, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Daily mission target orbit ring around Earth
  if (
    engine.mode === 'DAILY' &&
    (engine.mission.archetype === 'LEO_PRECISION' || engine.mission.archetype === 'FUEL_CHALLENGE') &&
    EARTH_RADIUS * zoom > 8
  ) {
    const targetR = EARTH_RADIUS + engine.mission.targetOrbitKm;
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 1.6 / zoom;
    ctx.setLineDash([8 / zoom, 6 / zoom]);
    ctx.beginPath();
    ctx.arc(earth.px, earth.py, targetR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.78)';
    ctx.font = `${Math.max(10, 11 / zoom)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `TARGET ${engine.mission.targetOrbitKm} km`,
      earth.px + 16 / zoom,
      earth.py - targetR - 8 / zoom
    );
  }

  // Moon Sphere of Influence ring
  if (MOON_SOI * zoom > 8) {
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.18)';
    ctx.lineWidth = 1.2 / zoom;
    ctx.setLineDash([8 / zoom, 8 / zoom]);
    ctx.beginPath();
    ctx.arc(moon.px, moon.py, MOON_SOI, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Target lunar flyby ring when mission is LUNAR_FLYBY
  if (engine.mode === 'DAILY' && engine.mission.archetype === 'LUNAR_FLYBY' && MOON_RADIUS * zoom > 4) {
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 1.5 / zoom;
    ctx.beginPath();
    ctx.arc(moon.px, moon.py, MOON_RADIUS + engine.mission.targetMoonAltKm, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawGhostTrajectories(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  ghosts: GhostTrajectory[],
  zoom: number,
  frameCount: number
): void {
  const visibleGhosts = ghosts.filter((g) => g.visible && g.coords.length >= 4);
  if (visibleGhosts.length === 0 || zoom < 0.008) return;

  const earth = engine.bodies[EARTH_IDX];

  ctx.save();
  for (let gIdx = 0; gIdx < visibleGhosts.length; gIdx++) {
    const ghost = visibleGhosts[gIdx];
    const pts = ghost.coords;
    const totalPts = Math.floor(pts.length / 2);

    ctx.strokeStyle = ghost.avatarColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.0 / zoom;
    ctx.setLineDash([7 / zoom, 5 / zoom]);
    ctx.beginPath();
    ctx.moveTo(earth.px + pts[0], earth.py + pts[1]);
    for (let i = 1; i < totalPts; i++) {
      ctx.lineTo(earth.px + pts[i * 2], earth.py + pts[i * 2 + 1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const progress = ((frameCount * 0.0025 + gIdx * 0.23) % 1) * (totalPts - 1);
    const idx0 = Math.floor(progress);
    const idx1 = Math.min(totalPts - 1, idx0 + 1);
    const frac = progress - idx0;
    const gx = earth.px + pts[idx0 * 2] + (pts[idx1 * 2] - pts[idx0 * 2]) * frac;
    const gy = earth.py + pts[idx0 * 2 + 1] + (pts[idx1 * 2 + 1] - pts[idx0 * 2 + 1]) * frac;

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = ghost.avatarColor;
    ctx.beginPath();
    ctx.arc(gx, gy, 4.5 / zoom, 0, Math.PI * 2);
    ctx.fill();

    const fontSize = Math.max(10, Math.min(180, 11 / zoom));
    ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillText(`${ghost.callsign} · ${ghost.score}`, gx + 8 / zoom, gy + 3 / zoom);
  }
  ctx.restore();
}

function drawSun(
  ctx: CanvasRenderingContext2D,
  sun: CelestialBody,
  zoom: number,
  frameCount: number
): void {
  const r = sun.radius;
  const screenR = r * zoom;
  const displayR = Math.max(r, 11 / zoom);

  ctx.save();
  ctx.translate(sun.px, sun.py);

  // Layered golden-orange corona glow
  const pulse = 1 + Math.sin(frameCount * 0.03) * 0.03;
  const coronaR = displayR * 3.1 * pulse;
  const corona = ctx.createRadialGradient(0, 0, displayR * 0.7, 0, 0, coronaR);
  corona.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  corona.addColorStop(0.32, 'rgba(251, 191, 36, 0.45)');
  corona.addColorStop(0.65, 'rgba(249, 115, 22, 0.14)');
  corona.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, coronaR, 0, Math.PI * 2);
  ctx.fill();

  // Solar core sphere
  const core = ctx.createRadialGradient(-displayR * 0.15, -displayR * 0.15, displayR * 0.1, 0, 0, displayR);
  core.addColorStop(0, '#FEFCE8');
  core.addColorStop(0.55, '#FDE047');
  core.addColorStop(0.85, '#F59E0B');
  core.addColorStop(1, '#EA580C');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, displayR, 0, Math.PI * 2);
  ctx.fill();

  // Solar danger corona ring when zoomed closer
  if (screenR > 16) {
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.28)';
    ctx.lineWidth = 1.4 / zoom;
    ctx.setLineDash([12 / zoom, 10 / zoom]);
    ctx.beginPath();
    ctx.arc(0, 0, r + sun.atmoHeight, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sun label when zoomed out
  if (zoom < 0.08) {
    const fontSize = 12 / zoom;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SUN', 0, displayR + 18 / zoom);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawOtherPlanet(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  body: CelestialBody,
  zoom: number,
  frameCount: number,
  sponsor: SponsorConfig
): void {
  const r = body.radius;
  const screenR = r * zoom;

  ctx.save();
  ctx.translate(body.px, body.py);

  // Far Solar Map mode: render crisp glowing map beacon + label so small planets never vanish
  if (screenR < 5.5) {
    const dotR = Math.max(4.5, Math.min(8.5, body.kind === 'gas' ? 7.5 : body.kind === 'ice' ? 6 : 4.8)) / zoom;

    // Optional miniature ring icon for Saturn/Uranus in Solar Map
    if (body.ringOuter && body.ringColor) {
      ctx.save();
      ctx.rotate(-0.32);
      ctx.strokeStyle = body.ringColor;
      ctx.lineWidth = 1.8 / zoom;
      ctx.beginPath();
      ctx.ellipse(0, 0, dotR * 2.1, dotR * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft glow
    ctx.fillStyle = body.atmoColor !== 'rgba(168, 162, 158, 0)' ? body.atmoColor : 'rgba(203, 213, 225, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, dotR * 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Planet dot
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(0, 0, dotR, 0, Math.PI * 2);
    ctx.fill();

    const fontSize = 11 / zoom;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = `600 ${fontSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(body.name.toUpperCase(), 0, dotR + 14 / zoom);
    ctx.textAlign = 'left';
    ctx.restore();
    return;
  }

  // Back half of planetary rings (Saturn / Uranus)
  if (body.ringInner && body.ringOuter && body.ringColor) {
    drawPlanetRingHalf(ctx, r, body.ringInner, body.ringOuter, body.ringColor, true);
  }

  // Atmosphere halo
  if (body.atmoHeight > 0) {
    const atmoGrad = ctx.createRadialGradient(0, 0, r * 0.96, 0, 0, r + body.atmoHeight);
    atmoGrad.addColorStop(0, body.atmoColor);
    atmoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r + body.atmoHeight, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmosphere boundary line
    ctx.strokeStyle = body.atmoColor;
    ctx.lineWidth = 1.1 / zoom;
    ctx.beginPath();
    ctx.arc(0, 0, r + body.atmoHeight, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Base planet sphere
  const sphereGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r);
  sphereGrad.addColorStop(0, body.accentColor);
  sphereGrad.addColorStop(0.55, body.color);
  sphereGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Clipped surface artistry unique to each planet
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  if (body.id === 'mercury') {
    ctx.fillStyle = 'rgba(68, 64, 60, 0.5)';
    const craters = [
      [-r * 0.35, -r * 0.25, r * 0.18],
      [r * 0.28, -r * 0.32, r * 0.14],
      [r * 0.18, r * 0.36, r * 0.22],
      [-r * 0.42, r * 0.28, r * 0.13],
    ];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (body.id === 'venus') {
    // Swirling golden cloud bands
    ctx.fillStyle = 'rgba(254, 243, 199, 0.28)';
    for (let y = -0.7; y <= 0.7; y += 0.32) {
      ctx.beginPath();
      ctx.ellipse(0, y * r, r * 1.1, r * 0.12, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (body.id === 'mars') {
    // Rusty terrain patches + Valles Marineris canyon + polar ice cap
    ctx.fillStyle = 'rgba(154, 52, 18, 0.52)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, r * 0.08, r * 0.55, r * 0.2, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.32, -r * 0.24, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    // North polar ice cap
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.92, r * 0.42, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.id === 'jupiter') {
    // Rich horizontal Jovian bands + Great Red Spot
    const bands = [
      { y: -0.68, h: 0.16, c: 'rgba(254, 243, 199, 0.42)' },
      { y: -0.44, h: 0.18, c: 'rgba(180, 83, 9, 0.55)' },
      { y: -0.18, h: 0.18, c: 'rgba(254, 240, 138, 0.36)' },
      { y: 0.08, h: 0.22, c: 'rgba(154, 52, 18, 0.52)' },
      { y: 0.38, h: 0.16, c: 'rgba(253, 230, 138, 0.38)' },
      { y: 0.62, h: 0.16, c: 'rgba(146, 64, 14, 0.5)' },
    ];
    for (const band of bands) {
      ctx.fillStyle = band.c;
      ctx.fillRect(-r, band.y * r, r * 2, band.h * r);
    }
    // Great Red Spot
    ctx.fillStyle = 'rgba(220, 38, 38, 0.78)';
    ctx.beginPath();
    ctx.ellipse(r * 0.24, r * 0.22, r * 0.22, r * 0.12, -0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.id === 'saturn') {
    const bands = [
      { y: -0.62, h: 0.18, c: 'rgba(254, 249, 195, 0.34)' },
      { y: -0.25, h: 0.2, c: 'rgba(202, 138, 4, 0.38)' },
      { y: 0.12, h: 0.22, c: 'rgba(254, 240, 138, 0.3)' },
      { y: 0.46, h: 0.2, c: 'rgba(161, 98, 7, 0.36)' },
    ];
    for (const band of bands) {
      ctx.fillStyle = band.c;
      ctx.fillRect(-r, band.y * r, r * 2, band.h * r);
    }
  } else if (body.id === 'uranus' || body.id === 'neptune') {
    ctx.fillStyle =
      body.id === 'uranus' ? 'rgba(207, 250, 254, 0.22)' : 'rgba(147, 197, 253, 0.24)';
    ctx.fillRect(-r, -r * 0.35, r * 2, r * 0.16);
    ctx.fillRect(-r, r * 0.18, r * 2, r * 0.14);
  }

  // Sun-directional night shadow (points away from Sun at origin!)
  const sunDir = Math.atan2(-body.py, -body.px);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
  ctx.beginPath();
  ctx.arc(0, 0, r, sunDir + Math.PI / 2, sunDir + (Math.PI * 3) / 2);
  ctx.fill();
  ctx.restore();

  // Front half of planetary rings (Saturn / Uranus)
  if (body.ringInner && body.ringOuter && body.ringColor) {
    drawPlanetRingHalf(ctx, r, body.ringInner, body.ringOuter, body.ringColor, false);
  }

  // Render any planted flags on Mercury / Venus / Mars
  for (const flag of engine.plantedFlags) {
    if (flag.bodyIdx !== body.idx) continue;
    drawSurfaceFlag(ctx, r, flag.angle, frameCount, sponsor);
  }

  // Planet name label when zoomed out moderately
  if (screenR < 160) {
    const fontSize = Math.max(12, Math.min(260, 13 / zoom));
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = `600 ${fontSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(body.name.toUpperCase(), 0, r + fontSize * 1.6);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawPlanetRingHalf(
  ctx: CanvasRenderingContext2D,
  r: number,
  innerMult: number,
  outerMult: number,
  color: string,
  isBackHalf: boolean
): void {
  ctx.save();
  ctx.rotate(-0.28);
  const startAngle = isBackHalf ? Math.PI : 0;
  const endAngle = isBackHalf ? Math.PI * 2 : Math.PI;

  const midR = r * ((innerMult + outerMult) / 2);
  const thickness = r * (outerMult - innerMult);

  ctx.strokeStyle = color;
  ctx.lineWidth = thickness * 0.62;
  ctx.beginPath();
  ctx.ellipse(0, 0, midR, midR * 0.3, 0, startAngle, endAngle);
  ctx.stroke();

  // Cassini-style subtle inner accent band
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.28)';
  ctx.lineWidth = thickness * 0.18;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (innerMult + (outerMult - innerMult) * 0.25), r * (innerMult + (outerMult - innerMult) * 0.25) * 0.3, 0, startAngle, endAngle);
  ctx.stroke();

  ctx.restore();
}

function drawSurfaceFlag(
  ctx: CanvasRenderingContext2D,
  radius: number,
  angle: number,
  frameCount: number,
  sponsor: SponsorConfig
): void {
  ctx.save();
  ctx.rotate(angle + Math.PI / 2);
  ctx.translate(0, -radius);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -26);
  ctx.stroke();

  const flutter = Math.sin(frameCount * 0.08) * 1.4;
  ctx.fillStyle = sponsor.accentColor;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(24, -22 + flutter);
  ctx.lineTo(0, -13);
  ctx.closePath();
  ctx.fill();

  const logoAsset = !sponsor.isPlaceholder ? getSponsorLogoAsset(sponsor.logoUrl) : null;
  if (logoAsset && logoAsset.status === 'loaded' && logoAsset.img) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.beginPath();
    ctx.roundRect(1.8, -23.5 + flutter * 0.25, 11, 8.2, 1.2);
    ctx.fill();
    drawFittedLogoImage(ctx, logoAsset.img, 1.8, -23.5 + flutter * 0.25, 11, 8.2, 0.8);
  } else if (!sponsor.isPlaceholder) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 4.4px "JetBrains Mono", monospace';
    ctx.fillText(sponsor.brandName.slice(0, 8).toUpperCase(), 2.2, -18.5 + flutter * 0.4, 18);
  }
  ctx.restore();
}

function drawEarthAndBoats(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  earth: CelestialBody,
  zoom: number,
  frameCount: number,
  sponsor: SponsorConfig,
  sponsorRenderCtx: InternalSponsorRenderCtx
): void {
  const screenR = EARTH_RADIUS * zoom;

  ctx.save();
  ctx.translate(earth.px, earth.py);

  // Far Solar Map mode: crisp Earth marker
  if (screenR < 5.5) {
    const dotR = 6 / zoom;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, dotR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, dotR, 0, Math.PI * 2);
    ctx.fill();

    const fontSize = 11 / zoom;
    ctx.fillStyle = '#7DD3FC';
    ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EARTH', 0, dotR + 14 / zoom);
    ctx.textAlign = 'left';
    ctx.restore();
    return;
  }

  // Multi-layer atmosphere ("Soup-o-Sphere")
  const atmoGrad = ctx.createRadialGradient(0, 0, EARTH_RADIUS, 0, 0, EARTH_RADIUS + ATMO_HEIGHT);
  atmoGrad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
  atmoGrad.addColorStop(0.45, 'rgba(37, 99, 235, 0.14)');
  atmoGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = atmoGrad;
  ctx.beginPath();
  ctx.arc(0, 0, EARTH_RADIUS + ATMO_HEIGHT, 0, Math.PI * 2);
  ctx.fill();

  // Ocean sphere
  const eScale = EARTH_RADIUS / 1000;
  const oceanGrad = ctx.createRadialGradient(-280 * eScale, -320 * eScale, 120 * eScale, 0, 0, EARTH_RADIUS);
  oceanGrad.addColorStop(0, '#2563EB');
  oceanGrad.addColorStop(0.65, '#1D4ED8');
  oceanGrad.addColorStop(1, '#0F2557');
  ctx.fillStyle = oceanGrad;
  ctx.beginPath();
  ctx.arc(0, 0, EARTH_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Subtle continental landmasses clipped to Earth
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, EARTH_RADIUS, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = 'rgba(34, 139, 94, 0.55)';
  const landBlobs = [
    [-220, -680, 210, 120],
    [320, -520, 260, 150],
    [-580, -120, 240, 280],
    [160, 240, 310, 200],
    [-280, 560, 270, 140],
    [540, 80, 210, 220],
  ];
  for (const [lx, ly, rx, ry] of landBlobs) {
    ctx.beginPath();
    ctx.ellipse(lx * eScale, ly * eScale, rx * eScale, ry * eScale, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Night terminator shading away from Sun
  const sunDir = Math.atan2(-earth.py, -earth.px);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
  ctx.beginPath();
  ctx.arc(0, 0, EARTH_RADIUS, sunDir + Math.PI / 2, sunDir + (Math.PI * 3) / 2);
  ctx.fill();
  ctx.restore();

  // Launchpad island & gantry tower at top of Earth (angle = -PI/2)
  if (zoom > 0.018) {
    ctx.save();
    ctx.translate(0, -EARTH_RADIUS);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-26, -3, 52, 8);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-18, -5, 36, 3);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-22, -46, 8, 42);
    for (let ty = -42; ty < -6; ty += 8) {
      ctx.beginPath();
      ctx.moveTo(-22, ty);
      ctx.lineTo(-14, ty + 8);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-14, -28);
    ctx.lineTo(engine.hasLaunched ? -10 : -4, engine.hasLaunched ? -36 : -28);
    ctx.stroke();

    // Launchpad Gantry Sponsor Signboard (~1.6x scale) mounted atop the launch tower
    if (zoom > 0.22) {
      const boardW = 88;
      const boardH = 26;
      const bx = -104;
      const by = -80;
      const isHovered = sponsorRenderCtx.hoveredId === 'gantry';

      // Support struts from gantry top up to the illuminated billboard
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-21, -46);
      ctx.lineTo(bx + boardW * 0.56, by + boardH);
      ctx.moveTo(-15, -46);
      ctx.lineTo(bx + boardW * 0.88, by + boardH);
      ctx.stroke();

      // Illuminated gantry sponsor board
      ctx.save();
      if (isHovered) {
        ctx.shadowColor = sponsor.accentColor;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = 'rgba(11, 14, 23, 0.96)';
      ctx.strokeStyle = isHovered ? '#FFFFFF' : sponsor.accentColor;
      ctx.lineWidth = isHovered ? 1.8 : 1.25;
      ctx.beginPath();
      ctx.roundRect(bx, by, boardW, boardH, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = sponsor.accentColor;
      ctx.fillRect(bx + 1.2, by + 1.2, boardW - 2.4, 3.0);

      const towerLine1 = sponsor.isPlaceholder
        ? 'LAUNCH SPONSOR'
        : sponsor.brandName.slice(0, 16).toUpperCase();
      const towerLine2 = sponsor.isPlaceholder
        ? 'YOUR AD HERE · CLICK TO SPONSOR'
        : sponsor.tagline.slice(0, 22);

      drawSponsorBoardContent(ctx, bx, by, boardW, boardH, sponsor, towerLine1, towerLine2, {
        isHovered,
        subtitleColor: sponsor.isPlaceholder ? sponsor.accentColor : '#CBD5E1',
        topRibbonH: 3.4,
      });

      pushSponsorHitRect(
        sponsorRenderCtx,
        ctx,
        'gantry',
        'gantry',
        'Launchpad Gantry',
        bx,
        by,
        boardW,
        boardH
      );
    }
    ctx.restore();

    // Recovery Carrier Beacon
    const recAngle = engine.mission.recoveryTargetAngle;
    ctx.save();
    ctx.rotate(recAngle + Math.PI / 2);
    ctx.translate(0, -EARTH_RADIUS);
    const pulse = (frameCount % 90) / 90;
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.75 * (1 - pulse)})`;
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    ctx.arc(0, -4, (14 + pulse * 48) / Math.max(0.25, zoom), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-18, -1);
    ctx.lineTo(18, -1);
    ctx.lineTo(14, 5);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-6, -7, 8, 6);

    if (zoom > 0.3) {
      const rw = 68;
      const rh = 17;
      const rx = -rw / 2;
      const ry = -27;
      const isHovered = sponsorRenderCtx.hoveredId === 'recovery_ship';

      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12, ry + rh);
      ctx.moveTo(12, -5);
      ctx.lineTo(12, ry + rh);
      ctx.stroke();

      ctx.save();
      if (isHovered) {
        ctx.shadowColor = sponsor.accentColor;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = 'rgba(11, 14, 23, 0.95)';
      ctx.strokeStyle = isHovered ? '#FFFFFF' : sponsor.accentColor;
      ctx.lineWidth = isHovered ? 1.6 : 1.05;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = sponsor.accentColor;
      ctx.fillRect(rx + 1, ry + 1, rw - 2, 2.2);

      drawSponsorBoardContent(
        ctx,
        rx,
        ry,
        rw,
        rh,
        sponsor,
        sponsor.isPlaceholder ? 'YOUR AD HERE' : sponsor.brandName.slice(0, 14).toUpperCase(),
        sponsor.isPlaceholder ? 'CLICK TO SPONSOR' : sponsor.tagline.slice(0, 18),
        { isHovered, compact: true, topRibbonH: 2.6 }
      );

      pushSponsorHitRect(
        sponsorRenderCtx,
        ctx,
        'recovery_ship',
        'recovery_ship',
        'Recovery Carrier',
        rx,
        ry,
        rw,
        rh
      );
    }
    ctx.restore();

    // Spectator Boats with waving passengers holding ~1.6x larger sponsor cheer banners!
    const skinTones = ['#F5C6A5', '#D29B76', '#8D5524', '#FFDBAC'];
    const shirtColors = ['#EF4444', '#38BDF8', '#22C55E', '#FACC15', '#E879F9'];
    // Well-spaced VIP boats (indices 1, 4, 5, 8, 10) hold up ~1.6x larger sponsor placards with zero overlap
    const bannerBoatIndices = new Set([1, 4, 5, 8, 10]);

    for (let i = 0; i < engine.boats.length; i++) {
      const boat = engine.boats[i];
      ctx.save();
      ctx.rotate(boat.angle + Math.PI / 2);
      ctx.translate(0, -EARTH_RADIUS);

      const bob = Math.sin(frameCount * 0.06 + i * 2) * 1.1;
      if (boat.alive) {
        ctx.translate(0, bob);
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.arc(0, -2, 11, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = bannerBoatIndices.has(i) ? sponsor.accentColor : '#EF4444';
        ctx.fillRect(-10, -3, 20, 2);

        const hasSign = bannerBoatIndices.has(i) && zoom > 0.18;
        const pxArr = [-6, -2, 2, 6];
        for (let p = 0; p < pxArr.length; p++) {
          const px = pxArr[p];
          const idx = i * 4 + p;
          ctx.fillStyle = skinTones[idx % skinTones.length];
          ctx.beginPath();
          ctx.arc(px, -6.5, 1.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = shirtColors[idx % shirtColors.length];
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          if (hasSign && (p === 0 || p === 3)) {
            // Outer passengers raise both arms high to hold the sponsor sign poles!
            ctx.moveTo(px - 1.5, -4.8);
            ctx.lineTo(px, -8.5);
            ctx.moveTo(px + 1.5, -4.8);
            ctx.lineTo(px, -8.5);
          } else {
            const wave =
              engine.hasLaunched && !engine.isExploding ? Math.sin(frameCount * 0.55 + idx) * 2 : 0;
            ctx.moveTo(px - 2, -4.5 + wave);
            ctx.lineTo(px + 2, -4.5 - wave);
          }
          ctx.stroke();

          // Tiny handheld sparklers waved by cheering passengers during liftoff fireworks
          if (
            engine.liftoffFireworksRemainingTicks > 0 &&
            !engine.isExploding &&
            zoom > 0.3 &&
            !(hasSign && (p === 0 || p === 3)) &&
            (frameCount + idx) % 3 !== 0
          ) {
            const sparkX = px + (p % 2 === 0 ? -2.2 : 2.2);
            const sparkY = -7.5 - Math.abs(Math.sin(frameCount * 0.45 + idx)) * 2.5;
            ctx.fillStyle = idx % 2 === 0 ? '#FEF08A' : '#7DD3FC';
            ctx.beginPath();
            ctx.arc(sparkX, sparkY, 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Hand-held cheering sponsor sign (~1.6x scale) held up by the people on the boat!
        if (hasSign) {
          const sign = getBoatSignCopy(sponsor, i);
          const boatHitId = `boat-${i}`;
          const isHovered = sponsorRenderCtx.hoveredId === boatHitId;
          const cheerBounce =
            engine.hasLaunched && !engine.isExploding
              ? Math.sin(frameCount * 0.35 + i * 1.4) * 2.1
              : Math.sin(frameCount * 0.08 + i * 1.7) * 0.65;
          const sway =
            engine.hasLaunched && !engine.isExploding
              ? Math.sin(frameCount * 0.25 + i) * 0.055
              : Math.sin(frameCount * 0.05 + i) * 0.02;

          ctx.save();
          ctx.translate(0, -10 + cheerBounce);
          ctx.rotate(sway);

          // Twin wooden sign poles held by the left and right passengers
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-6, 2.5);
          ctx.lineTo(-10, -13);
          ctx.moveTo(6, 2.5);
          ctx.lineTo(10, -13);
          ctx.stroke();

          // Larger ~1.6x cheer placard board
          const sw = 94;
          const sh = 25;
          const sx = -sw / 2;
          const sy = -36;

          ctx.save();
          if (isHovered) {
            ctx.shadowColor = sponsor.accentColor;
            ctx.shadowBlur = 14;
          }
          ctx.fillStyle = 'rgba(11, 14, 23, 0.96)';
          ctx.strokeStyle = isHovered ? '#FFFFFF' : sponsor.accentColor;
          ctx.lineWidth = isHovered ? 1.8 : 1.25;
          ctx.beginPath();
          ctx.roundRect(sx, sy, sw, sh, 3.2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Accent header ribbon
          ctx.fillStyle = sponsor.accentColor;
          ctx.fillRect(sx + 1.2, sy + 1.2, sw - 2.4, 2.8);

          drawSponsorBoardContent(ctx, sx, sy, sw, sh, sponsor, sign.line1, sign.line2, {
            isHovered,
            subtitleColor: sponsor.accentColor,
            topRibbonH: 3.2,
          });

          pushSponsorHitRect(
            sponsorRenderCtx,
            ctx,
            boatHitId,
            'boat',
            'Spectator Boat Sign',
            sx,
            sy,
            sw,
            sh
          );

          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 1, 9, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Celebratory liftoff fireworks launched from spectator boats
    drawBoatFireworks(ctx, engine, zoom, frameCount);
  }

  if (zoom < 0.25) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.font = `600 ${Math.min(560, 13 / zoom)}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EARTH', 0, EARTH_RADIUS + Math.min(720, 24 / zoom));
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawBoatFireworks(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  frameCount: number
): void {
  if (
    engine.fireworkShells.length === 0 &&
    engine.fireworkSparks.length === 0 &&
    engine.fireworkFlashes.length === 0
  ) {
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const minStroke = 1 / Math.max(0.25, zoom);

  // Soft glowing airburst flash rings
  for (const fl of engine.fireworkFlashes) {
    const t = Math.max(0, fl.life / fl.maxLife);
    const grad = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, Math.max(1, fl.radius));
    grad.addColorStop(0, `rgba(255, 255, 255, ${(t * 0.85).toFixed(3)})`);
    grad.addColorStop(0.45, fl.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = t * 0.65;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, Math.max(2, fl.radius), 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising firework mortar shells with warm golden comet tails
  for (const shell of engine.fireworkShells) {
    if (shell.trail.length > 1) {
      for (let i = 1; i < shell.trail.length; i++) {
        const frac = i / shell.trail.length;
        ctx.globalAlpha = frac * 0.85;
        ctx.strokeStyle = i === shell.trail.length - 1 ? '#FEF9C3' : '#FBBF24';
        ctx.lineWidth = Math.max(minStroke, 2.2 * frac);
        ctx.beginPath();
        ctx.moveTo(shell.trail[i - 1].x, shell.trail[i - 1].y);
        ctx.lineTo(shell.trail[i].x, shell.trail[i].y);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(shell.x, shell.y, Math.max(minStroke * 1.2, 2.1), 0, Math.PI * 2);
    ctx.fill();
  }

  // Vivid starburst sparks with glowing motion tails & twinkle fade-out
  ctx.lineCap = 'round';
  for (let i = 0; i < engine.fireworkSparks.length; i++) {
    const sp = engine.fireworkSparks[i];
    const lifeFrac = Math.max(0, sp.life / sp.maxLife);
    if (sp.twinkle && lifeFrac < 0.42 && (frameCount + i) % 3 === 0) {
      continue;
    }

    const alpha = Math.min(1, lifeFrac * 1.25);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = Math.max(minStroke, sp.size * (0.5 + lifeFrac * 0.7));
    ctx.beginPath();
    ctx.moveTo(sp.prevX, sp.prevY);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();

    // Bright hot tip on fresh sparks
    if (lifeFrac > 0.35) {
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(minStroke * 0.7, sp.size * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawMoonAndFlag(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  moon: CelestialBody,
  zoom: number,
  frameCount: number,
  sponsor: SponsorConfig
): void {
  const r = moon.radius;
  const screenR = r * zoom;
  if (screenR < 1.2) return; // Hide Moon dot when zoomed way out to full Solar Map

  ctx.save();
  ctx.translate(moon.px, moon.py);

  const glow = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.6);
  glow.addColorStop(0, 'rgba(226, 232, 240, 0.14)');
  glow.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94A3B8';
  const craters = [
    [-r * 0.34, -r * 0.28, r * 0.2],
    [r * 0.36, -r * 0.14, r * 0.14],
    [r * 0.1, r * 0.38, r * 0.24],
    [-r * 0.45, r * 0.25, r * 0.12],
    [r * 0.05, -r * 0.52, r * 0.11],
  ];
  for (const [cx, cy, cr] of craters) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }

  const sunDir = Math.atan2(-moon.py, -moon.px);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.arc(0, 0, r, sunDir + Math.PI / 2, sunDir + (Math.PI * 3) / 2);
  ctx.fill();

  // Tranquility & Tycho landing beacons
  if (zoom > 0.08) {
    const landingZones = [
      { angle: -Math.PI / 2, label: 'SEA OF TRANQUILITY' },
      { angle: Math.PI / 6, label: 'TYCHO BASIN' },
    ];
    for (const lz of landingZones) {
      ctx.save();
      ctx.rotate(lz.angle + Math.PI / 2);
      ctx.translate(0, -r);
      const pulse = (frameCount % 80) / 80;
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.7 * (1 - pulse)})`;
      ctx.lineWidth = 1.5 / Math.max(0.4, zoom);
      ctx.beginPath();
      ctx.arc(0, -2, (8 + pulse * 26) / Math.max(0.4, zoom), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(-10, -2, 20, 2.5);
      if (zoom > 0.45) {
        ctx.fillStyle = 'rgba(165, 243, 252, 0.85)';
        ctx.font = `600 ${Math.max(8, 9 / zoom)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(lz.label, 0, 12 / zoom);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }

  for (const flag of engine.plantedFlags) {
    if (flag.bodyIdx === MOON_IDX) {
      drawSurfaceFlag(ctx, r, flag.angle, frameCount, sponsor);
    }
  }

  const tSize = Math.max(12, Math.min(260, 13 / zoom));
  ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.font = `600 ${tSize}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MOON', 0, r + tSize * 1.5);
  ctx.textAlign = 'left';

  ctx.restore();
}

function drawFuelStations(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  frameCount: number
): void {
  if (engine.fuelStations.length === 0) return;

  for (const st of engine.fuelStations) {
    const body = engine.bodies[st.bodyIdx];
    const isDocked = engine.dockedStationId === st.id;
    const isNearest = engine.nearestStationId === st.id;
    const isApproachFast = isNearest && engine.dockingState === 'APPROACH_FAST';
    const isFueling = isDocked && engine.dockingState === 'DOCKED_FUELING';
    const isFull = isDocked && engine.dockingState === 'TANK_FULL';

    // 1. Faint dashed orbital track for orbital depots when host body is in clear view
    if (st.kind === 'ORBITAL') {
      const orbitScreenR = st.orbitRadius * zoom;
      if (orbitScreenR > 26 && orbitScreenR < 5200) {
        ctx.save();
        ctx.strokeStyle = isDocked
          ? 'rgba(52, 211, 153, 0.36)'
          : 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 1.2 / zoom;
        ctx.setLineDash([7 / zoom, 7 / zoom]);
        ctx.beginPath();
        ctx.arc(body.px, body.py, st.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 2. Docking capture ring (orbital) or landing service apron (surface)
    const dockScreenR = st.dockRadius * zoom;
    if (dockScreenR > 6) {
      ctx.save();
      ctx.translate(st.px, st.py);
      const ringColor = isFueling || isFull
        ? 'rgba(52, 211, 153, 0.85)'
        : isApproachFast
        ? 'rgba(251, 191, 36, 0.82)'
        : 'rgba(34, 211, 238, 0.45)';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = (isDocked || isApproachFast ? 2.0 : 1.2) / zoom;
      ctx.setLineDash([6 / zoom, 5 / zoom]);
      ctx.lineDashOffset = -(frameCount * 0.4) / zoom;
      ctx.beginPath();
      ctx.arc(0, 0, st.kind === 'SURFACE' ? st.dockRadius * 1.4 : st.dockRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isFueling || isFull) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.beginPath();
        ctx.arc(0, 0, st.kind === 'SURFACE' ? st.dockRadius * 1.4 : st.dockRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Active cryo propellant umbilical hose / tether when docked
    if (isDocked && !engine.isExploding) {
      ctx.save();
      const dx = engine.rocketX - st.px;
      const dy = engine.rocketY - st.py;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const midX = (st.px + engine.rocketX) * 0.5 - (dy / dist) * Math.min(28, dist * 0.16);
      const midY = (st.py + engine.rocketY) * 0.5 + (dx / dist) * Math.min(28, dist * 0.16);

      // Outer luminous transfer sheath
      ctx.strokeStyle = isFueling ? 'rgba(34, 211, 238, 0.42)' : 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = Math.max(4.5 / zoom, 4);
      ctx.beginPath();
      ctx.moveTo(st.px, st.py);
      ctx.quadraticCurveTo(midX, midY, engine.rocketX, engine.rocketY);
      ctx.stroke();

      // Core cryo hose
      ctx.strokeStyle = isFueling ? '#67E8F9' : '#34D399';
      ctx.lineWidth = Math.max(2.0 / zoom, 1.8);
      ctx.beginPath();
      ctx.moveTo(st.px, st.py);
      ctx.quadraticCurveTo(midX, midY, engine.rocketX, engine.rocketY);
      ctx.stroke();

      // Animated luminous propellant droplets traveling from station -> rocket
      if (isFueling) {
        for (let p = 0; p < 4; p++) {
          const t = ((frameCount * 0.028 + p * 0.25) % 1);
          const inv = 1 - t;
          const px = inv * inv * st.px + 2 * inv * t * midX + t * t * engine.rocketX;
          const py = inv * inv * st.py + 2 * inv * t * midY + t * t * engine.rocketY;
          ctx.fillStyle = '#ECFDF5';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(3.2 / zoom, 2.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. Station / Surface Pad artwork
    const bodyScreenR = body.radius * zoom;
    if (bodyScreenR < 5 && engine.targetStationId !== st.id) continue;

    ctx.save();
    ctx.translate(st.px, st.py);

    if (st.kind === 'ORBITAL') {
      // Maintain readable visual footprint even when zoomed out to Earth/Moon orbit
      const minScale = 11.5 / (10 * Math.max(0.002, zoom));
      const stScale = Math.min(24, Math.max(1.15, minScale));
      ctx.scale(stScale, stScale);
      ctx.rotate(st.orbitAngle + Math.PI / 2);

      // Twin solar array wings
      ctx.fillStyle = '#1E3A8A';
      ctx.strokeStyle = '#60A5FA';
      ctx.lineWidth = 0.7;
      ctx.fillRect(-26, -4.5, 16, 9);
      ctx.strokeRect(-26, -4.5, 16, 9);
      ctx.fillRect(10, -4.5, 16, 9);
      ctx.strokeRect(10, -4.5, 16, 9);

      // Solar cell cross-ribs
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.5)';
      ctx.lineWidth = 0.5;
      for (const sx of [-22, -18, -14, 14, 18, 22]) {
        ctx.beginPath();
        ctx.moveTo(sx, -4.5);
        ctx.lineTo(sx, 4.5);
        ctx.stroke();
      }

      // Main truss spine
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-11, -1.6, 22, 3.2);

      // Twin cryogenic spherical propellant tanks
      for (const ty of [-7.5, 7.5]) {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, ty, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = st.accentColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-3.4, ty);
        ctx.lineTo(3.4, ty);
        ctx.stroke();
      }

      // Central docking hub
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.9;
      ctx.fillRect(-6, -5, 12, 10);
      ctx.strokeRect(-6, -5, 12, 10);

      // Glowing docking port core
      const pulse = 0.65 + 0.35 * Math.sin(frameCount * 0.14);
      ctx.fillStyle = isFueling || isFull ? '#34D399' : st.accentColor;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Wingtip navigation beacons
      const blink = Math.floor(frameCount / 22) % 2 === 0;
      ctx.fillStyle = blink ? '#34D399' : '#0EA5E9';
      ctx.beginPath();
      ctx.arc(-26.5, 0, 1.3, 0, Math.PI * 2);
      ctx.arc(26.5, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Surface Fuel Pad anchored flush on Moon/Mars terrain normal
      const padScale = Math.min(10, Math.max(0.95, 7.5 / (10 * Math.max(0.01, zoom))));
      ctx.scale(padScale, padScale);
      ctx.rotate(st.orbitAngle + Math.PI / 2);

      // Blast apron concrete pad
      ctx.fillStyle = '#475569';
      ctx.fillRect(-16, -2, 32, 4.5);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-14, -1.6, 3, 1.4);
      ctx.fillRect(11, -1.6, 3, 1.4);

      // Twin vertical cryo propellant silos
      for (const sx of [-9, -3]) {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(sx - 2.3, -12, 4.6, 10);
        ctx.fillStyle = st.accentColor;
        ctx.fillRect(sx - 2.3, -8.5, 4.6, 2.2);
      }

      // Beacon mast & blinking emerald landing light
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(9, -2);
      ctx.lineTo(9, -17);
      ctx.stroke();

      const blink = Math.floor(frameCount / 18) % 2 === 0;
      ctx.fillStyle = isFueling || isFull ? '#34D399' : blink ? '#34D399' : '#FBBF24';
      ctx.beginPath();
      ctx.arc(9, -18, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 5. Crisp station callout label
    if (bodyScreenR > 18 || engine.targetStationId === st.id) {
      ctx.save();
      const fontSize = Math.max(9.5, Math.min(180, 10 / zoom));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isDocked ? '#34D399' : st.accentColor;
      ctx.textAlign = 'center';
      const labelY = st.py - Math.max(22 / zoom, st.kind === 'ORBITAL' ? 28 : 24);
      const tag = isFueling
        ? `${st.shortName.toUpperCase()} · FUELING`
        : isFull
        ? `${st.shortName.toUpperCase()} · FULL`
        : `FUEL · ${st.shortName.toUpperCase()}`;
      ctx.fillText(tag, st.px, labelY);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
}

function drawTargetLockReticle(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  frameCount: number
): void {
  // Priority 1: Locked onto a Fuel Station
  if (engine.targetStationId) {
    const st = engine.fuelStations.find((s) => s.id === engine.targetStationId);
    if (st) {
      const reticleR = Math.max(st.dockRadius * 1.12, 22 / zoom);
      const isDocked = engine.dockedStationId === st.id;
      const accent = isDocked ? 'rgba(52, 211, 153, 0.92)' : 'rgba(34, 211, 238, 0.88)';
      ctx.save();
      ctx.translate(st.px, st.py);
      ctx.rotate(frameCount * 0.012);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8 / zoom;
      for (let k = 0; k < 4; k++) {
        const base = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, reticleR, base - 0.3, base + 0.3);
        ctx.stroke();
      }
      ctx.rotate(-frameCount * 0.012);
      const fontSize = Math.max(10, Math.min(200, 10.5 / zoom));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.fillText(`TGT ${st.shortName.toUpperCase()}`, 0, -reticleR - 9 / zoom);
      ctx.textAlign = 'left';
      ctx.restore();
      return;
    }
  }

  // Priority 2: Locked onto a roaming Daily Alien Informant ship
  if (engine.mode === 'DAILY' && engine.targetAlienSlot !== null) {
    const alien = engine.alienShips.find((s) => s.spec.slot === engine.targetAlienSlot);
    if (alien) {
      const distToShip = Math.hypot(engine.rocketX - alien.px, engine.rocketY - alien.py);
      const inRange = engine.hasLaunched && distToShip <= alien.spec.commsRadiusKm;
      const reticleR = Math.max(alien.spec.commsRadiusKm * 0.25, 22 / zoom);
      const accent = inRange ? 'rgba(52, 211, 153, 0.95)' : 'rgba(45, 212, 191, 0.85)';
      ctx.save();
      ctx.translate(alien.px, alien.py);
      ctx.rotate(-frameCount * 0.014);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8 / zoom;
      for (let k = 0; k < 4; k++) {
        const base = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, reticleR, base - 0.3, base + 0.3);
        ctx.stroke();
      }
      ctx.rotate(frameCount * 0.014);
      const fontSize = Math.max(10, Math.min(200, 10.5 / zoom));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.fillText(
        inRange
          ? `COMMS · ${alien.spec.captainName.toUpperCase()}`
          : `TGT · ${alien.spec.captainName.toUpperCase()}`,
        0,
        -reticleR - 10 / zoom
      );
      ctx.textAlign = 'left';
      ctx.restore();
      return;
    }
  }

  if (!engine.targetBodyId) return;
  const target = engine.bodies.find((b) => b.id === engine.targetBodyId);
  if (!target) return;

  const nav = engine.getTargetNavTelemetry();
  const screenR = target.radius * zoom;
  const reticleR = Math.max(target.radius * 1.28, 16 / zoom);
  const accent = nav?.transferWindowOpen ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.78)';

  ctx.save();
  ctx.translate(target.px, target.py);
  ctx.rotate(frameCount * 0.008);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6 / zoom;

  // Four clean corner arcs around the locked target
  for (let k = 0; k < 4; k++) {
    const base = (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, reticleR, base - 0.28, base + 0.28);
    ctx.stroke();
  }

  ctx.rotate(-frameCount * 0.008);
  if (screenR < 190) {
    const fontSize = Math.max(10, Math.min(220, 10.5 / zoom));
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    const label = nav?.transferWindowOpen ? `TGT ${target.name.toUpperCase()} · WINDOW` : `TGT ${target.name.toUpperCase()}`;
    ctx.fillText(label, 0, -reticleR - 8 / zoom);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawTrail(ctx: CanvasRenderingContext2D, engine: OrbitalSimulationEngine, zoom: number): void {
  if (engine.trail.length < 2) return;
  const activePrimary = engine.getPrimaryBodyIdx();
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.lineWidth = 1.5 / zoom;
  ctx.beginPath();
  let penDown = false;
  for (let i = 0; i < engine.trail.length; i++) {
    const pt = engine.trail[i];
    if (pt.bodyIdx !== activePrimary) {
      penDown = false;
      continue;
    }
    const b = engine.bodies[pt.bodyIdx];
    const wx = b.px + pt.dx;
    const wy = b.py + pt.dy;
    if (!penDown) {
      ctx.moveTo(wx, wy);
      penDown = true;
    } else {
      ctx.lineTo(wx, wy);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawPredictedTrajectory(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number
): void {
  const traj = engine.trajectory;
  if (!traj || !engine.hasLaunched || engine.hasLandedEarth || engine.landedBodyIdx !== null) return;

  const pts = traj.points;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const t = i / Math.max(1, pts.length);
    const alpha = (1 - t) * 0.82;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.accentColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ((1 - t * 0.65) * 2.5) / zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Impact X marker
  if (traj.hitBody) {
    const s = 6 / zoom;
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    ctx.moveTo(traj.hitX - s, traj.hitY - s);
    ctx.lineTo(traj.hitX + s, traj.hitY + s);
    ctx.moveTo(traj.hitX + s, traj.hitY - s);
    ctx.lineTo(traj.hitX - s, traj.hitY + s);
    ctx.stroke();
  }

  // Orbital Periapsis (Pe) & Apoapsis (Ap) markers
  if (traj.futurePe) {
    drawOrbitMarker(ctx, traj.futurePe.x, traj.futurePe.y, 'Next Pe', traj.futurePe.altKm, 'rgba(245, 158, 11, 0.45)', zoom);
  }
  if (traj.futureAp) {
    drawOrbitMarker(ctx, traj.futureAp.x, traj.futureAp.y, 'Next Ap', traj.futureAp.altKm, 'rgba(56, 189, 248, 0.45)', zoom);
  }
  if (traj.upcomingPe) {
    drawOrbitMarker(ctx, traj.upcomingPe.x, traj.upcomingPe.y, 'Pe', traj.upcomingPe.altKm, 'rgba(245, 158, 11, 0.95)', zoom);
  }
  if (traj.upcomingAp) {
    drawOrbitMarker(ctx, traj.upcomingAp.x, traj.upcomingAp.y, 'Ap', traj.upcomingAp.altKm, 'rgba(56, 189, 248, 0.95)', zoom);
  }
  if (traj.encounterPe) {
    drawOrbitMarker(
      ctx,
      traj.encounterPe.x,
      traj.encounterPe.y,
      `${traj.encounterPe.bodyName} Pe`,
      traj.encounterPe.altKm,
      traj.encounterPe.color,
      zoom
    );
  }
}

function drawOrbitMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  altKm: number,
  color: string,
  zoom: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const s = 5.5 / zoom;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6 / zoom;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = color;
  const fontSize = Math.max(11, 11 / zoom);
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.fillText(`${label} ${Math.max(0, Math.round(altKm)).toLocaleString()} km`, s + 5 / zoom, 4 / zoom);
  ctx.restore();
}

function drawDebris(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  currentSysZoom: number
): void {
  if (zoom < 0.02) return;
  const debrisScale = zoom < 0.35 ? Math.min(1.8, 0.35 / Math.max(0.14, zoom)) : 1;

  for (const d of engine.debrisList) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle + Math.PI / 2);
    ctx.scale(debrisScale, debrisScale);

    if (d.type === 'SRB_LEFT') {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-9, -5, 5, 20);
      ctx.beginPath();
      ctx.moveTo(-9, -5);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-6.5, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-9, -3, 5, 1.5);
      ctx.fillRect(-9, 12, 5, 1.8);
    } else if (d.type === 'SRB_RIGHT') {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(4, -5, 5, 20);
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(9, -5);
      ctx.lineTo(6.5, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(4, -3, 5, 1.5);
      ctx.fillRect(4, 12, 5, 1.8);
    } else if (d.type === 'LES_TOWER') {
      // Launch Escape System spire + solid motor collar
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-1.6, -14, 3.2, 12);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-1.8, -11, 3.6, 2.4);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(-3.4, -2);
      ctx.lineTo(3.4, -2);
      ctx.lineTo(1.6, -6);
      ctx.lineTo(-1.6, -6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#D9772B';
      ctx.fillRect(-4, -10, 8, 24);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-4, 14, 8, 2.5);
    }
    ctx.restore();
  }
}

function drawExplosions(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number
): void {
  for (const sw of engine.shockwaves) {
    const progress = sw.frame / 55;
    const rad = progress * sw.maxRadius;
    ctx.strokeStyle = `rgba(251, 191, 36, ${Math.max(0, 1 - progress)})`;
    ctx.lineWidth = Math.max(1.5, (18 * (1 - progress)) / zoom);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of engine.explosionParticles) {
    const frac = p.life / p.maxLife;
    ctx.fillStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${frac * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (p.size * (0.35 + 0.65 * frac)) / Math.max(0.35, zoom), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRocket(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  currentSysZoom: number,
  frameCount: number,
  sponsor: SponsorConfig,
  sponsorRenderCtx: InternalSponsorRenderCtx
): void {
  const stageFuel = engine.stageFuels[engine.currentStage];
  const thrustFwd =
    engine.isMainEngineCommanded() &&
    engine.throttle > 0 &&
    stageFuel > 0 &&
    !engine.hasLandedEarth &&
    !engine.isPaused;
  const thrustBack =
    engine.controls.down && stageFuel > 0 && !engine.hasLandedEarth && !engine.isPaused;

  const earth = engine.bodies[EARTH_IDX];
  const altEarth = Math.max(0, Math.hypot(engine.rocketX - earth.px, engine.rocketY - earth.py) - EARTH_RADIUS);
  const pIdx = engine.getPrimaryBodyIdx();
  const pBody = engine.bodies[pIdx];
  const distP = Math.hypot(engine.rocketX - pBody.px, engine.rocketY - pBody.py);
  const pAlt = Math.max(0, distP - pBody.radius);

  // Never enlarge the ship right after liftoff; once in orbit or beyond, maintain a bold, unmistakable screen size even when zoomed far out
  const inOrbitOrBeyond =
    engine.milestones.reachedOrbit ||
    pIdx !== EARTH_IDX ||
    altEarth > ATMO_HEIGHT;

  let surfaceScaleBlend = 1;
  if (engine.hasLandedEarth || engine.landedBodyIdx !== null) {
    surfaceScaleBlend = zoom < 0.22 ? 1 : 0;
  } else if (pIdx === EARTH_IDX && altEarth < 880) {
    surfaceScaleBlend = Math.max(0, Math.min(1, (altEarth - 320) / 560));
  } else if (pIdx !== EARTH_IDX && pBody.landable && pAlt < 580) {
    surfaceScaleBlend = Math.max(0, Math.min(1, (pAlt - 180) / 400));
  }

  const deepMapT = Math.max(0, Math.min(1, (0.018 - zoom) / 0.014));
  const baseOrbitalScreenScale = engine.currentStage === 2 ? 1.38 : 0.96;
  const deepMapScreenScale = engine.currentStage === 2 ? 1.14 : 0.80;
  const orbitalScreenScale =
    baseOrbitalScreenScale + (deepMapScreenScale - baseOrbitalScreenScale) * deepMapT;

  const ascentFloorScale = 0.44;
  const targetScreenScale = inOrbitOrBeyond
    ? ascentFloorScale + (orbitalScreenScale - ascentFloorScale) * surfaceScaleBlend
    : zoom < 0.35
    ? ascentFloorScale
    : 0;

  const rScale =
    targetScreenScale > 0 && zoom < targetScreenScale
      ? targetScreenScale / Math.max(0.00005, zoom)
      : 1;
  const effScreenScale = zoom * rScale;

  ctx.save();
  ctx.translate(engine.rocketX, engine.rocketY);
  ctx.rotate(engine.rocketAngle + Math.PI / 2);
  ctx.scale(rScale, rScale);

  // Celebratory Orbit Achieved pulse rings + floating label right on the spacecraft!
  if (
    engine.milestones.reachedOrbit &&
    pIdx === EARTH_IDX &&
    !engine.hasLandedEarth &&
    (engine.postOrbitTimer < 510 || zoom > 0.7)
  ) {
    const isFreshCelebration = engine.postOrbitTimer < 490;
    const fade = isFreshCelebration
      ? Math.min(1, (490 - engine.postOrbitTimer) / 90)
      : Math.min(0.65, (zoom - 0.7) * 0.6);

    if (fade > 0.04) {
      const maxR = (isFreshCelebration ? 58 : 34) / Math.max(0.5, effScreenScale);
      const p1 = (frameCount % 70) / 70;
      const p2 = ((frameCount + 35) % 70) / 70;

      ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - p1) * 0.9 * fade})`;
      ctx.lineWidth = (isFreshCelebration ? 2.2 : 1.4) / Math.max(0.5, effScreenScale);
      ctx.beginPath();
      ctx.arc(0, -8, p1 * maxR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - p2) * 0.7 * fade})`;
      ctx.beginPath();
      ctx.arc(0, -8, p2 * maxR, 0, Math.PI * 2);
      ctx.stroke();

      if (isFreshCelebration || zoom > 0.95) {
        ctx.save();
        ctx.rotate(-(engine.rocketAngle + Math.PI / 2));
        const fontSize = Math.max(10, 12 / Math.max(0.5, effScreenScale));
        const offsetX = 24 / Math.max(0.6, effScreenScale);
        const offsetY = -22 / Math.max(0.6, effScreenScale);
        ctx.fillStyle = `rgba(52, 211, 153, ${Math.min(1, fade * 1.15)})`;
        ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
        ctx.fillText('✓ ORBIT ACHIEVED', offsetX, offsetY);
        if (isFreshCelebration) {
          ctx.fillStyle = `rgba(203, 213, 225, ${fade * 0.9})`;
          ctx.font = `500 ${fontSize * 0.82}px "JetBrains Mono", monospace`;
          ctx.fillText('Safe above atmosphere · Aim for Moon, Planets, or Return', offsetX, offsetY + fontSize * 1.25);
        }
        ctx.restore();
      }
    }
  }

  // High-visibility orbital / deep-space locator halo + pulsing ring + SHIP tag when zoomed far out
  if (zoom < 0.35) {
    const centerY = engine.currentStage === 2 ? -18 : -8;
    const haloR = 30 / Math.max(0.4, effScreenScale);
    const haloGrad = ctx.createRadialGradient(0, centerY, 4 / Math.max(0.4, effScreenScale), 0, centerY, haloR);
    haloGrad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
    haloGrad.addColorStop(0.65, 'rgba(6, 182, 212, 0.16)');
    haloGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, centerY, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Steady crisp reticle ring so the spacecraft pops immediately against stars or bright planets
    if (zoom < 0.24) {
      const ringR = 23 / Math.max(0.4, effScreenScale);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 1.25 / Math.max(0.4, effScreenScale);
      ctx.beginPath();
      ctx.arc(0, centerY, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    const pulse = (frameCount % 64) / 64;
    const maxR = 38 / Math.max(0.4, effScreenScale);
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.72 * (1 - pulse)})`;
    ctx.lineWidth = 1.5 / Math.max(0.4, effScreenScale);
    ctx.beginPath();
    ctx.arc(0, centerY, (12 / Math.max(0.4, effScreenScale)) + pulse * maxR, 0, Math.PI * 2);
    ctx.stroke();

    if (zoom < 0.16) {
      ctx.save();
      ctx.rotate(-(engine.rocketAngle + Math.PI / 2));
      const tagSize = 10.5 / Math.max(0.4, effScreenScale);
      const tagX = 28 / Math.max(0.4, effScreenScale);
      const tagY = 4 / Math.max(0.4, effScreenScale);
      ctx.font = `700 ${tagSize}px "JetBrains Mono", monospace`;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.lineWidth = 3 / Math.max(0.4, effScreenScale);
      ctx.strokeText('SHIP', tagX, tagY);
      ctx.fillStyle = '#67E8F9';
      ctx.fillText('SHIP', tagX, tagY);
      ctx.restore();
    }
  }

  // Surface-relative velocity indicator when descending toward ANY landable world (Moon, Mars, Mercury, Venus)
  if (pIdx !== EARTH_IDX && pBody.landable && engine.landedBodyIdx === null) {
    if (pAlt < Math.max(450, pBody.radius * 1.1)) {
      const relVX = engine.rocketVX - pBody.vx;
      const relVY = engine.rocketVY - pBody.vy;
      const relSpd = Math.hypot(relVX, relVY);
      if (relSpd > 0.08) {
        ctx.save();
        ctx.rotate(-(engine.rocketAngle + Math.PI / 2));
        const len = Math.min(55, relSpd * 28);
        const vxNorm = relVX / relSpd;
        const vyNorm = relVY / relSpd;
        ctx.strokeStyle = relSpd < 0.78 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(245, 158, 11, 0.9)';
        ctx.lineWidth = 1.8 / Math.max(0.6, effScreenScale);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(vxNorm * len, vyNorm * len);
        ctx.stroke();
        ctx.fillStyle = relSpd < 0.78 ? '#10B981' : '#F59E0B';
        ctx.beginPath();
        ctx.arc(vxNorm * len, vyNorm * len, 2.8 / Math.max(0.6, effScreenScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Subtle dashed Gravity-Turn pitch guide tick during Earth atmospheric climb
  if (
    engine.recommendedPitchAngleRad !== null &&
    !engine.milestones.reachedOrbit &&
    !engine.hasLandedEarth &&
    !engine.parachuteDeployed &&
    zoom > 0.08
  ) {
    ctx.save();
    ctx.rotate(-(engine.rocketAngle + Math.PI / 2));
    ctx.rotate(engine.recommendedPitchAngleRad + Math.PI / 2);
    const tickAlpha = engine.currentAtmoDensity > 0.04 ? 0.62 : 0.42;
    ctx.strokeStyle = `rgba(56, 189, 248, ${tickAlpha})`;
    ctx.lineWidth = 1.35 / Math.max(0.7, rScale);
    ctx.setLineDash([3.5 / Math.max(0.7, rScale), 3 / Math.max(0.7, rScale)]);
    ctx.beginPath();
    ctx.moveTo(0, -37);
    ctx.lineTo(0, -51);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp minimal chevron tip pointing along target gravity-turn heading
    ctx.beginPath();
    ctx.moveTo(-3, -48);
    ctx.lineTo(0, -52.5);
    ctx.lineTo(3, -48);
    ctx.stroke();
    ctx.restore();
  }

  // Max-Q aerodynamic bow-shock compression shimmer over the nose cone
  if (
    engine.currentDynamicPressureQ > 0.26 &&
    !engine.hasLandedEarth &&
    !engine.parachuteDeployed
  ) {
    const qNorm = Math.min(1, (engine.currentDynamicPressureQ - 0.26) / 1.15);
    const criticalStress = engine.currentDynamicPressureQ > 0.85 && engine.currentAoaDeg >= 18;
    const highStress = criticalStress || engine.currentDynamicPressureQ > 0.55 || engine.currentAoaDeg >= 16;
    const shimmer = 0.85 + 0.15 * Math.sin(frameCount * 0.45);
    const alpha = Math.min(0.84, (0.24 + qNorm * 0.56) * shimmer);

    ctx.save();
    ctx.strokeStyle = criticalStress
      ? `rgba(251, 113, 133, ${alpha})`
      : highStress
      ? `rgba(251, 191, 36, ${alpha})`
      : `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = (1.4 + qNorm * 1.45) / Math.max(0.85, rScale * 0.65);
    ctx.beginPath();
    ctx.arc(0, -14, 15.5, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.stroke();

    // Soft outer slipstream wake lines
    ctx.strokeStyle = criticalStress
      ? `rgba(244, 63, 94, ${alpha * 0.58})`
      : highStress
      ? `rgba(251, 146, 60, ${alpha * 0.52})`
      : `rgba(186, 230, 253, ${alpha * 0.45})`;
    ctx.lineWidth = 1 / Math.max(0.85, rScale * 0.65);
    ctx.beginPath();
    ctx.arc(0, -11, 19.5, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
    ctx.restore();
  }

  // Directional Target Bearing Chevron around spacecraft when locked onto a destination or Fuel Station
  if (
    (engine.targetStationId || engine.targetBodyId) &&
    inOrbitOrBeyond &&
    !engine.hasLandedEarth &&
    engine.landedBodyIdx === null
  ) {
    const stationTarget = engine.targetStationId
      ? engine.fuelStations.find((s) => s.id === engine.targetStationId)
      : null;
    const bodyTarget = !stationTarget && engine.targetBodyId
      ? engine.bodies.find((b) => b.id === engine.targetBodyId)
      : null;

    const tgtX = stationTarget ? stationTarget.px : bodyTarget?.px;
    const tgtY = stationTarget ? stationTarget.py : bodyTarget?.py;
    const minDist = stationTarget ? 80 : bodyTarget ? bodyTarget.radius * 1.6 : 0;

    if (tgtX !== undefined && tgtY !== undefined) {
      const dxT = tgtX - engine.rocketX;
      const dyT = tgtY - engine.rocketY;
      const distT = Math.hypot(dxT, dyT);
      if (distT > minDist) {
        const bearing = Math.atan2(dyT, dxT);
        const nav = engine.getTargetNavTelemetry();
        const chevronR = 36 / Math.max(0.55, effScreenScale);
        const accent = nav?.transferWindowOpen ? '#34D399' : '#38BDF8';
        ctx.save();
        ctx.rotate(-(engine.rocketAngle + Math.PI / 2));
        ctx.rotate(bearing + Math.PI / 2);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(0, -chevronR - 7 / Math.max(0.55, effScreenScale));
        ctx.lineTo(-4.2 / Math.max(0.55, effScreenScale), -chevronR);
        ctx.lineTo(4.2 / Math.max(0.55, effScreenScale), -chevronR);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Orientation-aware Reentry Heat Shield / Unshielded Hull Plasma Glow
  if ((engine.heatLoadPct > 4 || engine.currentHeat > 0.12) && !engine.hasLandedEarth) {
    const loadNorm = Math.max(engine.heatLoadPct / 100, Math.min(1, engine.currentHeat * 0.45));
    const flicker = 0.86 + 0.14 * Math.sin(frameCount * 0.6);

    if (engine.heatShieldAligned && engine.currentStage === 2) {
      // Tail-first blunt-body ablative bow-shock arc safely deflecting heat below the capsule base (y = -10)
      const alpha = Math.min(0.92, (0.28 + loadNorm * 0.68) * flicker);
      const shieldGrad = ctx.createRadialGradient(0, -6, 3, 0, -4, 24);
      shieldGrad.addColorStop(0, `rgba(255, 248, 220, ${alpha})`);
      shieldGrad.addColorStop(0.45, `rgba(251, 146, 60, ${alpha * 0.85})`);
      shieldGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.arc(0, -5, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -10, 12.5, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();

      ctx.strokeStyle = `rgba(249, 115, 22, ${alpha * 0.72})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -9, 16.5, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    } else {
      // Unshielded nose/flank thermal soak — unmistakable crimson-orange warning plasma
      const heatAlpha = Math.min(0.92, (0.25 + loadNorm * 0.72) * flicker);
      const heatGrad = ctx.createRadialGradient(0, -16, 4, 0, -14, 34);
      heatGrad.addColorStop(0, `rgba(254, 202, 202, ${heatAlpha})`);
      heatGrad.addColorStop(0.42, `rgba(239, 68, 68, ${heatAlpha * 0.85})`);
      heatGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(0, -14, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main engine plumes
  if (thrustFwd) {
    const len = (18 + Math.random() * 18) * (0.25 + 0.75 * engine.throttle);
    if (engine.currentStage === 0) {
      ctx.fillStyle = Math.random() > 0.5 ? '#FEF08A' : '#FB923C';
      ctx.beginPath();
      ctx.moveTo(-9, 15);
      ctx.lineTo(-4, 15);
      ctx.lineTo(-6.5, 15 + len * 1.35);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(4, 15);
      ctx.lineTo(9, 15);
      ctx.lineTo(6.5, 15 + len * 1.35);
      ctx.closePath();
      ctx.fill();
    }

    if (engine.currentStage <= 1) {
      ctx.fillStyle = Math.random() > 0.4 ? '#38BDF8' : '#F97316';
      ctx.beginPath();
      ctx.moveTo(-3.5, 16);
      ctx.lineTo(3.5, 16);
      ctx.lineTo(0, 16 + len);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.moveTo(-2.5, -9);
      ctx.lineTo(2.5, -9);
      ctx.lineTo(0, -9 + len * 0.85);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Reverse thruster jets
  if (thrustBack) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-3, -15);
    ctx.lineTo(0, -23 - Math.random() * 6);
    ctx.lineTo(3, -15);
    ctx.closePath();
    ctx.fill();
  }

  // Triple Splashdown / Atmospheric Parachutes
  if (engine.parachuteDeployed) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-20, -52);
    ctx.moveTo(0, -18);
    ctx.lineTo(0, -62);
    ctx.moveTo(0, -18);
    ctx.lineTo(20, -52);
    ctx.stroke();

    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(-20, -52, 12, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -52, 12, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, -62, 15, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Deployable Landing Legs (on Stage 2 Lander)
  if (engine.landingLegsDeployed && engine.currentStage === 2) {
    ctx.fillStyle = '#D97706';
    ctx.fillRect(-5, -11, 10, 4);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-13, -1);
    ctx.moveTo(-16, -1);
    ctx.lineTo(-10, -1);
    ctx.moveTo(4, -10);
    ctx.lineTo(13, -1);
    ctx.moveTo(10, -1);
    ctx.lineTo(16, -1);
    ctx.stroke();
  }

  // Cold-gas RCS attitude puff jets on capsule shoulders when actively steering
  if (
    (engine.controls.left || engine.controls.right) &&
    !engine.hasLandedEarth &&
    engine.landedBodyIdx === null &&
    !engine.isPaused
  ) {
    const puffLen = 7 + Math.random() * 5;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    if (engine.controls.left) {
      // Turning CCW: right-top shoulder fires right (+x)
      ctx.beginPath();
      ctx.moveTo(4, -18);
      ctx.lineTo(4 + puffLen, -19.5);
      ctx.lineTo(4 + puffLen, -16.5);
      ctx.closePath();
      ctx.fill();
    }
    if (engine.controls.right) {
      // Turning CW: left-top shoulder fires left (-x)
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(-4 - puffLen, -19.5);
      ctx.lineTo(-4 - puffLen, -16.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Stage 2: Command Capsule + Ablative Heat Shield Cap + Launch Escape Tower
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-4, -16, 8, 6);
  ctx.beginPath();
  ctx.moveTo(-4, -16);
  ctx.lineTo(4, -16);
  ctx.lineTo(0, -26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(-1.5, -19, 3, 2);

  // Dark ablative heat shield base plate (glows warm bronze-orange under thermal load)
  if (engine.currentStage === 2) {
    ctx.fillStyle = engine.heatLoadPct > 20 ? '#EA580C' : '#334155';
    ctx.beginPath();
    ctx.moveTo(-4.6, -10.2);
    ctx.quadraticCurveTo(0, -7.8, 4.6, -10.2);
    ctx.lineTo(4, -11.4);
    ctx.lineTo(-4, -11.4);
    ctx.closePath();
    ctx.fill();
  }

  // Launch Escape System (LES) spire (visible until jettisoned above atmosphere or after abort burn)
  if (!engine.lesJettisoned) {
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(0, -34);
    ctx.stroke();

    // Red-orange solid abort motor collar
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-1.6, -31.5, 3.2, 2.2);

    // Dramatic twin canted solid-rocket abort plumes while LES is firing
    if (engine.lesActive) {
      const abortLen = 22 + Math.random() * 14;
      ctx.fillStyle = Math.random() > 0.35 ? '#FEF08A' : '#FB923C';
      // Left canted abort jet
      ctx.beginPath();
      ctx.moveTo(-1.5, -29.5);
      ctx.lineTo(-4.2, -28);
      ctx.lineTo(-4.5 - abortLen * 0.65, -28 + abortLen);
      ctx.closePath();
      ctx.fill();

      // Right canted abort jet
      ctx.beginPath();
      ctx.moveTo(1.5, -29.5);
      ctx.lineTo(4.2, -28);
      ctx.lineTo(4.5 + abortLen * 0.65, -28 + abortLen);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Playful ~1.6x Sponsor Pennant Banner fluttering right on top of the rocket on the pad & early climb!
  if (
    pIdx === EARTH_IDX &&
    altEarth < 650 &&
    !engine.hasLandedEarth &&
    !engine.lesActive &&
    zoom > 0.18
  ) {
    const bannerAlpha = altEarth < 450 ? 1 : Math.max(0, 1 - (altEarth - 450) / 200);
    if (bannerAlpha > 0.04) {
      const tipY = !engine.lesJettisoned ? -34 : -26;
      const flutter = Math.sin(frameCount * (engine.hasLaunched ? 0.42 : 0.11)) * (engine.hasLaunched ? 2.4 : 1.15);
      const isHovered = sponsorRenderCtx.hoveredId === 'rocket_pennant';

      ctx.save();
      ctx.globalAlpha = bannerAlpha;

      // Pennant spire extending cleanly above the nose tip
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(0, tipY - 38);
      ctx.stroke();

      // Waving ~1.6x swallowtail pennant ribbon attached at top of rocket spire
      const flagX = 1;
      const flagY = tipY - 37;
      const flagW = 92;
      const flagH = 24;

      ctx.save();
      if (isHovered) {
        ctx.shadowColor = sponsor.accentColor;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = 'rgba(11, 14, 23, 0.96)';
      ctx.strokeStyle = isHovered ? '#FFFFFF' : sponsor.accentColor;
      ctx.lineWidth = isHovered ? 1.8 : 1.25;
      ctx.beginPath();
      ctx.moveTo(flagX, flagY);
      ctx.quadraticCurveTo(flagX + flagW * 0.5, flagY + flutter * 0.65, flagX + flagW, flagY + flutter);
      ctx.lineTo(flagX + flagW - 6, flagY + flagH * 0.5 + flutter);
      ctx.lineTo(flagX + flagW, flagY + flagH + flutter);
      ctx.quadraticCurveTo(flagX + flagW * 0.5, flagY + flagH + flutter * 0.65, flagX, flagY + flagH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Leading sponsor color hoist stripe on the pennant
      ctx.fillStyle = sponsor.accentColor;
      ctx.fillRect(flagX + 0.8, flagY + 1, 3.6, flagH - 2);

      const topLabel = sponsor.isPlaceholder
        ? 'YOUR AD HERE'
        : sponsor.brandName.slice(0, 16).toUpperCase();
      const subLabel = sponsor.isPlaceholder ? 'CLICK TO SPONSOR' : sponsor.tagline.slice(0, 20);

      drawSponsorBoardContent(
        ctx,
        flagX,
        flagY + flutter * 0.35,
        flagW,
        flagH,
        sponsor,
        topLabel,
        subLabel,
        {
          isHovered,
          subtitleColor: sponsor.accentColor,
          leftInset: 6.2,
          rightInset: 8.5,
          topRibbonH: 1.2,
        }
      );

      pushSponsorHitRect(
        sponsorRenderCtx,
        ctx,
        'rocket_pennant',
        'rocket_pennant',
        'Rocket Top Pennant',
        flagX,
        flagY,
        flagW,
        flagH + Math.abs(flutter)
      );

      ctx.restore();
    }
  }

  // Stage 1: Orange Core Tank (with crisp sponsor livery stripe!)
  if (engine.currentStage <= 1) {
    ctx.fillStyle = '#D9772B';
    ctx.fillRect(-4, -10, 8, 24);
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(-4, -5.5, 8, 2.2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-4, 14, 8, 2.5);
  }

  // Stage 0: Twin White Side Boosters
  if (engine.currentStage === 0) {
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-9, -5, 5, 20);
    ctx.fillRect(4, -5, 5, 20);

    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-6.5, -12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(9, -5);
    ctx.lineTo(6.5, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.fillRect(-9, -3, 5, 1.5);
    ctx.fillRect(4, -3, 5, 1.5);
    ctx.fillRect(-9, 12, 5, 1.8);
    ctx.fillRect(4, 12, 5, 1.8);
  }

  ctx.restore();
}

function drawDailyEasterEgg(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  frameCount: number
): void {
  const egg = engine.dailyEgg;
  if (engine.mode !== 'DAILY' || !egg) return;

  const distToShip = Math.hypot(engine.rocketX - egg.px, engine.rocketY - egg.py);
  const discovered = engine.milestones.eggDiscovered;
  const radarActive = engine.dailyDecodedClues[2];
  const inHostSoi = engine.getPrimaryBodyIdx() === egg.bodyIdx;

  // Strictly anti-spoiler: completely invisible until discovered, within visual optical range (<1,800 km),
  // or Clue 3 Radar Ping is unlocked and pilot is inside the host body's SOI / local approach.
  const showVisualSprite = discovered || distToShip < 1800;
  const showRadarPing = radarActive && !discovered && (inHostSoi || distToShip < 16_000);
  if (!showVisualSprite && !showRadarPing) return;

  const accent = egg.spec.accentColor || '#F59E0B';

  ctx.save();
  ctx.translate(egg.px, egg.py);

  // 1. Subtle expanding golden radar ping ring when Clue 3 is active (or post-discovery beacon)
  if (showRadarPing) {
    const cycle = (frameCount % 90) / 90;
    const basePingR = Math.max(egg.spec.captureRadiusKm * 0.9, 18 / zoom);
    const pulseR = basePingR * (0.45 + cycle * 1.45);
    ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - cycle) * 0.65})`;
    ctx.lineWidth = 1.6 / zoom;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed scan radius once ship gets closer
    if (distToShip < 5500) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
      ctx.lineWidth = 1.2 / zoom;
      ctx.setLineDash([7 / zoom, 5 / zoom]);
      ctx.beginPath();
      ctx.arc(0, 0, egg.spec.captureRadiusKm, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Compact amber diamond & label on host-body scale
    const dSize = Math.max(6 / zoom, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -dSize);
    ctx.lineTo(dSize * 0.72, 0);
    ctx.lineTo(0, dSize);
    ctx.lineTo(-dSize * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    if (zoom > 0.012) {
      const fontSize = Math.max(10, Math.min(84, 11 / zoom));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(`◈ ${egg.spec.codename}`, 0, dSize + 15 / zoom);
      ctx.textAlign = 'left';
    }
  }

  // 2. Crisp vector artifact sprite when within optical range (< 1,800 km) or discovered
  if (showVisualSprite) {
    const visualAlpha = discovered ? 1 : Math.min(1, Math.max(0.25, (1800 - distToShip) / 900));
    ctx.globalAlpha = visualAlpha;

    // Gentle golden halo + scan boundary ring
    const glowR = Math.max(24 / zoom, 65);
    const halo = ctx.createRadialGradient(0, 0, glowR * 0.1, 0, 0, glowR);
    halo.addColorStop(0, discovered ? 'rgba(250, 204, 21, 0.36)' : 'rgba(245, 158, 11, 0.28)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    if (!discovered) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.3 / zoom;
      ctx.setLineDash([6 / zoom, 5 / zoom]);
      ctx.beginPath();
      ctx.arc(0, 0, egg.spec.captureRadiusKm, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Scale sprite so it reads clearly whether zoomed at orbital scale or right beside the ship
    const spriteScale = Math.max(1.25, 1.35 / Math.max(zoom, 0.03));
    ctx.save();
    ctx.scale(spriteScale, spriteScale);
    ctx.rotate(frameCount * 0.008);

    switch (egg.spec.spriteKind) {
      case 'VOYAGER': {
        // High-gain dish + gold record + boom
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -4, 9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 4, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(13, 14);
        ctx.moveTo(0, 8);
        ctx.lineTo(-11, 12);
        ctx.stroke();
        break;
      }
      case 'GOLF_BALL': {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94A3B8';
        for (const [dx, dy] of [[-2.5, -2], [2.5, -2.5], [0, 0.5], [-3, 2.5], [2.8, 2.5]]) {
          ctx.beginPath();
          ctx.arc(dx, dy, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'MONOLITH': {
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.3;
        ctx.fillRect(-4.5, -11, 9, 22);
        ctx.strokeRect(-4.5, -11, 9, 22);
        break;
      }
      case 'GUITAR': {
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(0, 4, 6.2, 0, Math.PI * 2);
        ctx.arc(0, -2, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 3, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(0, -15);
        ctx.stroke();
        break;
      }
      case 'SPUTNIK': {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.3;
        for (const a of [0.55, 0.95, 2.2, 2.6]) {
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
          ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
          ctx.stroke();
        }
        break;
      }
      case 'ROADSTER': {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-10, -4, 20, 8);
        ctx.fillStyle = '#93C5FD';
        ctx.fillRect(-3, -3, 7, 6);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-8, -5.5, 4, 1.8);
        ctx.fillRect(4, -5.5, 4, 1.8);
        ctx.fillRect(-8, 3.7, 4, 1.8);
        ctx.fillRect(4, 3.7, 4, 1.8);
        break;
      }
      case 'PRISM': {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(9.5, 8);
        ctx.lineTo(-9.5, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'CRYSTAL': {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(6, -3);
        ctx.lineTo(5, 9);
        ctx.lineTo(0, 12);
        ctx.lineTo(-5, 9);
        ctx.lineTo(-6, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'PROBE':
      default: {
        ctx.fillStyle = accent;
        ctx.fillRect(-5, -5, 10, 10);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-15, -2.5, 9, 5);
        ctx.fillRect(6, -2.5, 9, 5);
        break;
      }
    }
    ctx.restore();

    // Discovered artifact nameplate
    if (discovered) {
      const fontSize = Math.max(10, Math.min(72, 11 / zoom));
      ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(`✦ ${egg.spec.artifactName}`, 0, Math.max(24 / zoom, 32));
      ctx.textAlign = 'left';
    }
  }

  ctx.restore();
}

function drawAlienShips(
  ctx: CanvasRenderingContext2D,
  engine: OrbitalSimulationEngine,
  zoom: number,
  frameCount: number
): void {
  if (engine.mode !== 'DAILY' || engine.alienShips.length === 0) return;

  for (const ship of engine.alienShips) {
    const slot = ship.spec.slot;
    const distToShip = Math.hypot(engine.rocketX - ship.px, engine.rocketY - ship.py);
    const inRange =
      engine.hasLaunched && !engine.isExploding && distToShip <= ship.spec.commsRadiusKm;
    const revealed = engine.dailyRevealedStops[slot] || inRange;
    if (!revealed) continue;

    const convinced = engine.dailyConvincedAliens[slot];
    const isTargeted = engine.targetAlienSlot === slot;
    const body = engine.bodies[ship.bodyIdx];
    const accent = convinced ? '#34D399' : ship.spec.accentColor;

    // 1. Faint orbital track around host body when host orbit is visible
    const orbitScreenR = ship.orbitRadius * zoom;
    if (orbitScreenR > 22 && orbitScreenR < 5600) {
      ctx.save();
      ctx.strokeStyle = convinced
        ? 'rgba(52, 211, 153, 0.24)'
        : 'rgba(45, 212, 191, 0.22)';
      ctx.lineWidth = 1.1 / zoom;
      ctx.setLineDash([8 / zoom, 8 / zoom]);
      ctx.beginPath();
      ctx.arc(body.px, body.py, ship.orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ship.px, ship.py);

    // 2. Comms range ring (pulsing emerald when in comms range)
    const commsScreenR = ship.spec.commsRadiusKm * zoom;
    if (commsScreenR > 8) {
      ctx.strokeStyle = inRange
        ? 'rgba(52, 211, 153, 0.88)'
        : convinced
        ? 'rgba(52, 211, 153, 0.30)'
        : 'rgba(45, 212, 191, 0.42)';
      ctx.lineWidth = (inRange ? 2.1 : 1.2) / zoom;
      ctx.setLineDash([8 / zoom, 6 / zoom]);
      ctx.lineDashOffset = -(frameCount * (inRange ? 0.8 : 0.35)) / zoom;
      ctx.beginPath();
      ctx.arc(0, 0, ship.spec.commsRadiusKm, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Expanding transponder beacon pulse on Solar Map / orbital scales
    if (!convinced) {
      const cycle = ((frameCount + slot * 28) % 84) / 84;
      const pulseR = (10 + cycle * 28) / zoom;
      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - cycle) * 0.65})`;
      ctx.lineWidth = 1.5 / zoom;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Custom procedural vector alien vessel silhouette
    const vesselScale = Math.max(1.2, 1.3 / Math.max(zoom, 0.025));
    ctx.save();
    ctx.scale(vesselScale, vesselScale);
    ctx.rotate(Math.sin(frameCount * 0.02 + slot * 2) * 0.12);

    if (ship.spec.shipClass === 'SAUCER') {
      // Classic domed flying saucer with rotating perimeter rim lights
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Translucent cockpit dome
      ctx.fillStyle = 'rgba(52, 211, 153, 0.32)';
      ctx.beginPath();
      ctx.arc(0, -1, 6.2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Animated rim lights
      for (let k = -2; k <= 2; k++) {
        const lit = (Math.floor(frameCount / 10) + k + 4) % 3 === 0;
        ctx.fillStyle = lit ? '#FDE047' : accent;
        ctx.beginPath();
        ctx.arc(k * 4.5, 2.2, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ship.spec.shipClass === 'CRYSTALLINE') {
      // Sleek crystalline spike cruiser with luminous emerald core
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(10, 0);
      ctx.lineTo(4, 11);
      ctx.lineTo(-4, 11);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin wing fins
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-16, 6);
      ctx.lineTo(-7, 6);
      ctx.moveTo(10, 0);
      ctx.lineTo(16, 6);
      ctx.lineTo(7, 6);
      ctx.stroke();

      // Glowing harmonic crystal core
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // SALVAGE_TUG: Chunky asymmetric orbital tow-trucker with hazard stripes & claw arm
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.3;
      ctx.fillRect(-11, -6, 22, 12);
      ctx.strokeRect(-11, -6, 22, 12);

      // Amber cab window + tow crane boom
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-8, -4, 6, 4);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(11, -2);
      ctx.lineTo(17, -6);
      ctx.lineTo(19, -2);
      ctx.moveTo(11, 2);
      ctx.lineTo(17, 6);
      ctx.lineTo(19, 2);
      ctx.stroke();

      // Rear ion glow
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-13, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Crisp callsign & status nameplate (always visible on Solar Map & close approach)
    const showLabel = isTargeted || inRange || zoom > 0.002 || orbitScreenR > 16;
    if (showLabel) {
      const fontSize = Math.max(9.5, Math.min(180, 10.5 / zoom));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = inRange ? '#6EE7B7' : convinced ? '#94A3B8' : accent;
      const tag = inRange
        ? `◈ HAIL ${ship.spec.captainName.toUpperCase()}`
        : convinced
        ? `✓ ${ship.spec.callsign} (${ship.spec.bodyName.toUpperCase()})`
        : `🛸 ${ship.spec.callsign} · ${ship.spec.captainName.toUpperCase()}`;
      ctx.fillText(tag, 0, Math.max(24 / zoom, 26));
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }
}
