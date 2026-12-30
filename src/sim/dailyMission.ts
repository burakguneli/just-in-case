import type {
  DailyMission,
  FlightMilestones,
  FlightSummary,
  ScoreBreakdown,
} from '../types/game';
import { generateDailyEasterEgg } from './easterEggs';
import { generateDailyAlienChain } from './alienEncounters';
import { WORLD_SCALE } from './solarSystem';

const EPOCH_UTC_MS = Date.UTC(2026, 0, 1); // Signal #1 = 2026-01-01

export function getTodayUtcDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return getTodayUtcDateKey(dt);
}

// Deterministic Mulberry32 PRNG from a string seed
function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates today's Daily Hidden Exploration mission with 3 roaming grumpy alien informants.
 * Uses a tighter deep-space fuel budget (1.06x upper stages, Stage 1 untouched at 1.0x)
 * rewarding clean gravity turns, Hohmann transfers, and strategic route planning.
 */
export function getDailyMission(dateKey: string = getTodayUtcDateKey()): DailyMission {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dayUtcMs = Date.UTC(y, m - 1, d);
  const missionNumber = Math.max(1, Math.floor((dayUtcMs - EPOCH_UTC_MS) / 86400000) + 1);
  const rng = createRng(hashString(`just-in-case::hidden::${dateKey}`));

  const moonStartAngle = -Math.PI * 0.75 + rng() * Math.PI * 1.5;
  const recoveryTargetAngle = -Math.PI / 2 + (rng() > 0.5 ? 1 : -1) * (0.45 + rng() * 0.55);
  const easterEgg = generateDailyEasterEgg(missionNumber, rng);
  const alienShips = generateDailyAlienChain(missionNumber, easterEgg, rng);

  return {
    dateKey,
    missionNumber,
    archetype: 'HIDDEN_SIGNAL',
    title: `Signal #${missionNumber} · ${easterEgg.codename}`,
    subtitle: 'Multi-stop Solar System hunt · 3 roaming alien informants',
    briefing:
      'An unidentified orbital relic has materialized somewhere in the Solar System. Three grumpy alien vessels hold pieces of the coordinates—fly into comms range, charm or outwit each captain in free-text radio chat to unlock their tip and the next stop, or skip informants to save Δv and chase a higher Intel Mastery score.',
    hadfieldTip:
      'Fuel is tighter on multi-stop expeditions (1.06x upper stages). Wait for Hohmann transfer windows—or peel off straight to the host planet after convincing Informant 01 to maximize remaining propellant and Intel Mastery.',
    moonStartAngle,
    atmoMultiplier: 1.0,
    fuelMultiplier: 1.06,
    targetOrbitKm: Math.round(1600 * WORLD_SCALE),
    targetOrbitToleranceKm: Math.round(320 * WORLD_SCALE),
    targetMoonAltKm: Math.round(600 * WORLD_SCALE),
    recoveryTargetAngle,
    noSasBonus: false,
    easterEgg,
    alienShips,
    objectives: [
      { id: 'discover', label: 'Locate & scan the hidden Solar System relic', points: 500 },
      { id: 'clues', label: 'Intel Mastery (fewer alien tips used)', points: 250 },
      { id: 'fuel', label: 'Propellant efficiency (fuel remaining)', points: 200 },
      { id: 'mastery', label: 'Clean flight, boat safety & 1st-try mastery', points: 50 },
    ],
  };
}

export function evaluateFlightScore(params: {
  mission: DailyMission;
  milestones: FlightMilestones;
  fuelRemainingPct: number;
  boatsAlive: number;
  totalBoats: number;
  attemptNumber: number;
  crashed: boolean;
  cluesDecoded?: number;
}): ScoreBreakdown {
  const {
    mission,
    milestones,
    fuelRemainingPct,
    boatsAlive,
    totalBoats,
    attemptNumber,
    crashed,
    cluesDecoded = 0,
  } = params;

  if (mission.archetype === 'HIDDEN_SIGNAL') {
    // 1. Discovery (max 500)
    let primaryPoints = 0;
    if (milestones.eggDiscovered) {
      primaryPoints = 500;
    } else {
      if (milestones.reachedOrbit) primaryPoints += 100;
      if (milestones.reachedEggBodySoi) primaryPoints += 120;
    }

    // 2. Intel Mastery (max 250 — stored in returnPoints slot for clean telemetry schema compatibility)
    // 0 tips blind: 250, 1 tip: 190, 2 tips: 130, 3 tips: 75 (identical whether earned via milestone or RP)
    const clampedClues = Math.max(0, Math.min(3, Math.round(cluesDecoded)));
    const clueMasteryPoints = milestones.eggDiscovered
      ? [250, 190, 130, 75][clampedClues] ?? 75
      : 0;

    // 3. Fuel Efficiency (max 200)
    const progressFactor = milestones.eggDiscovered
      ? 1.0
      : milestones.reachedEggBodySoi
      ? 0.65
      : milestones.reachedOrbit
      ? 0.45
      : milestones.clearedAtmo
      ? 0.2
      : 0.05;
    const fuelPoints = Math.min(
      200,
      Math.round((Math.max(0, fuelRemainingPct) / 60) * 200 * progressFactor)
    );

    // 4. Clean Flight & Boat Safety (max 25)
    const boatRatio = totalBoats > 0 ? boatsAlive / totalBoats : 1;
    const safetyPoints = Math.min(
      25,
      Math.round(boatRatio * 15) + (!crashed ? 10 : 0)
    );

    // 5. First-Attempt Discovery Mastery (max 25)
    const firstTryBonus =
      attemptNumber === 1 && milestones.eggDiscovered && !crashed ? 25 : 0;

    const total = Math.min(
      1000,
      Math.max(0, primaryPoints + clueMasteryPoints + fuelPoints + safetyPoints + firstTryBonus)
    );

    let outcome: 'COMPLETE' | 'PARTIAL' | 'CRASHED' = 'PARTIAL';
    if (milestones.eggDiscovered && !crashed) {
      outcome = 'COMPLETE';
    } else if (crashed && !milestones.eggDiscovered) {
      outcome = 'CRASHED';
    }

    return {
      total,
      primaryPoints,
      returnPoints: clueMasteryPoints,
      fuelPoints,
      safetyPoints,
      firstTryBonus,
      outcome,
      summaryLines: [
        { label: 'Relic Discovery', points: primaryPoints, max: 500 },
        {
          label: `Intel Mastery (${clampedClues}/3 tips used)`,
          points: clueMasteryPoints,
          max: 250,
        },
        { label: 'Fuel Remaining', points: fuelPoints, max: 200 },
        { label: 'Clean Flight & Boat Safety', points: safetyPoints, max: 25 },
        { label: 'First-Attempt Discovery', points: firstTryBonus, max: 25 },
      ],
    };
  }

  // Fallback legacy scoring path (used only if a custom/non-hidden archetype is invoked)
  let primaryPoints = 0;
  if (milestones.reachedOrbit) primaryPoints += 220;
  if (milestones.landedMoon) primaryPoints += 230;
  primaryPoints = Math.min(450, primaryPoints);

  const returnPoints = milestones.splashedDown ? 200 : milestones.landedMoon ? 120 : 0;
  const flightProgressFactor =
    milestones.reachedOrbit || milestones.reachedMoonSoi ? 1.0 : milestones.clearedAtmo ? 0.45 : 0.1;
  const fuelPoints = Math.min(
    220,
    Math.round((fuelRemainingPct / 70) * 220 * flightProgressFactor)
  );
  const boatRatio = totalBoats > 0 ? boatsAlive / totalBoats : 1;
  const safetyPoints = Math.min(100, Math.round(boatRatio * 80) + (!crashed ? 20 : 0));
  const firstTryBonus = attemptNumber === 1 && !crashed && milestones.splashedDown ? 30 : 0;
  const total = Math.min(
    1000,
    Math.max(0, primaryPoints + returnPoints + fuelPoints + safetyPoints + firstTryBonus)
  );
  const outcome: 'COMPLETE' | 'PARTIAL' | 'CRASHED' =
    crashed && !milestones.landedMoon
      ? 'CRASHED'
      : milestones.splashedDown || milestones.landedMoon
      ? 'COMPLETE'
      : 'PARTIAL';

  return {
    total,
    primaryPoints,
    fuelPoints,
    returnPoints,
    safetyPoints,
    firstTryBonus,
    outcome,
    summaryLines: [
      { label: 'Mission Objectives', points: primaryPoints, max: 450 },
      { label: 'Safe Return / Recovery', points: returnPoints, max: 200 },
      { label: 'Fuel Efficiency', points: fuelPoints, max: 220 },
      { label: 'Civilian Safety & Handling', points: safetyPoints, max: 100 },
      { label: 'First-Attempt Bonus', points: firstTryBonus, max: 30 },
    ],
  };
}

/**
 * Spoiler-free Daily Share Card.
 * Never reveals the destination planet or artifact name so friends can hunt it unspoiled.
 */
export function buildShareCardText(summary: FlightSummary, leagueName?: string): string {
  const cluesCount = Math.max(0, Math.min(3, summary.cluesDecoded ?? 0));
  const clueGrid = [0, 1, 2].map((idx) => (idx < cluesCount ? '🔓' : '🔒')).join('');
  const statusLine = summary.eggDiscovered
    ? '✦ Hidden Relic Discovered'
    : summary.score.outcome === 'CRASHED'
    ? '💥 Signal Lost (Crashed)'
    : '○ Signal Still Unlocated';

  const leagueLine = leagueName ? `\nSquadron: ${leagueName}` : '';

  return [
    `Just In Case · ${summary.missionTitle} (${summary.missionDate})`,
    `Score: ${summary.score.total} / 1,000 · Attempt ${summary.attemptNumber}/3${leagueLine}`,
    `${statusLine}  ·  Tips ${clueGrid} (${cluesCount}/3)`,
    `Fuel Left: ${Math.round(summary.fuelRemainingPct)}% · Peak Alt: ${Math.round(summary.maxAltitudeKm).toLocaleString()} km`,
  ].join('\n');
}
