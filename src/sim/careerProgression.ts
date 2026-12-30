import type {
  CareerContract,
  CelestialBodyId,
  CodexEntry,
  FlightKitId,
  FlightMilestones,
  FuelStationId,
  PassportStamp,
  ResearchTechId,
  UserProgression,
} from '../types/game';
import { ALIEN_PERSONAS, getAlienPersonaById } from './alienPersonas';
import { VALID_STATION_IDS, VALID_TECH_IDS } from './fuelStations';
import { ATMO_HEIGHT } from './solarSystem';

const ATMO_KM_LABEL = ATMO_HEIGHT.toLocaleString();
const ORBIT_MIN_KM_LABEL = (ATMO_HEIGHT + 20).toLocaleString();

const PROGRESSION_STORAGE_KEY = 'jic_career_passport_v1';

export interface FlightKitSpec {
  id: FlightKitId;
  name: string;
  shortName: string;
  description: string;
  unlockRequirement: string;
  requiredContractId: string | null;
}

export const FLIGHT_KITS: FlightKitSpec[] = [
  {
    id: 'STANDARD',
    name: 'Standard Flight Vehicle',
    shortName: 'Standard',
    description: 'Baseline 3-stage heavy launcher. Mandatory for all Daily League runs.',
    unlockRequirement: 'Unlocked by default',
    requiredContractId: null,
  },
  {
    id: 'PRECISION_RCS',
    name: 'Precision RCS & Gyros',
    shortName: 'Precision RCS',
    description: '+32% rotational torque and firmer attitude damping for tight maneuvers.',
    unlockRequirement: 'Complete Career #2: First Stable Orbit',
    requiredContractId: 'c2_first_orbit',
  },
  {
    id: 'ABLATIVE_SHIELD',
    name: 'Reinforced Ablative Shield',
    shortName: 'Ablative Shield',
    description: '42% lower reentry thermal buildup and wider safe retrograde cone (120°).',
    unlockRequirement: 'Complete Career #3: Thermal Reentry',
    requiredContractId: 'c3_heat_reentry',
  },
  {
    id: 'HIGH_ISP',
    name: 'High-ISP Deep-Space Stages',
    shortName: 'High-ISP',
    description: '15% lower propellant burn on Stage 2 & Lander for interplanetary transfers.',
    unlockRequirement: 'Complete Career #6: Lunar Orbit Capture',
    requiredContractId: 'c6_lunar_orbit',
  },
];

export const PASSPORT_WORLDS: {
  id: CelestialBodyId;
  name: string;
  landable: boolean;
  accent: string;
  subtitle: string;
}[] = [
  { id: 'earth', name: 'Earth', landable: true, accent: '#38BDF8', subtitle: 'Home Launch & Splashdown' },
  { id: 'moon', name: 'Moon', landable: true, accent: '#CBD5E1', subtitle: 'Earth Natural Satellite' },
  { id: 'mars', name: 'Mars', landable: true, accent: '#FB923C', subtitle: 'Red Planet · Thin Air' },
  { id: 'venus', name: 'Venus', landable: true, accent: '#FCD34D', subtitle: 'Dense Golden Clouds' },
  { id: 'mercury', name: 'Mercury', landable: true, accent: '#A8A29E', subtitle: 'Innermost Cratered World' },
  { id: 'jupiter', name: 'Jupiter', landable: false, accent: '#FDBA74', subtitle: 'Gas Giant Flyby' },
  { id: 'saturn', name: 'Saturn', landable: false, accent: '#FDE68A', subtitle: 'Ringed Giant Flyby' },
  { id: 'uranus', name: 'Uranus', landable: false, accent: '#67E8F9', subtitle: 'Ice Giant Flyby' },
  { id: 'neptune', name: 'Neptune', landable: false, accent: '#60A5FA', subtitle: 'Outer Frontier Flyby' },
  { id: 'sun', name: 'Sun', landable: false, accent: '#FDE047', subtitle: 'Heliocentric Cruise' },
];

export const CAREER_CONTRACTS: CareerContract[] = [
  {
    id: 'c1_karman_hop',
    order: 1,
    title: 'Karman Line Hop',
    subtitle: 'Sub-orbital spaceflight & ocean splashdown',
    briefing: `Clear Earth’s ${ATMO_KM_LABEL} km atmosphere edge on a controlled ascent, then return tail-first and deploy parachutes [P] once slowed below 2.55 km/s.`,
    targetBodyId: null,
    objectives: [
      { id: 'atmo', label: `Cross Earth atmosphere edge (${ATMO_KM_LABEL} km)` },
      { id: 'splash', label: 'Splash down safely with parachutes' },
    ],
  },
  {
    id: 'c2_first_orbit',
    order: 2,
    title: 'First Stable Orbit',
    subtitle: 'Gravity turn & circularization above atmosphere',
    briefing: `Execute a smooth gravity turn through Max-Q, coast toward Apoapsis, and burn Forward [A] to raise Periapsis above ${ORBIT_MIN_KM_LABEL} km.`,
    targetBodyId: null,
    unlockKitId: 'PRECISION_RCS',
    unlockLabel: 'Unlocks Precision RCS Kit',
    objectives: [
      { id: 'atmo', label: 'Clear Earth atmosphere cleanly' },
      { id: 'orbit', label: `Hold stable closed Earth orbit (Pe > ${ORBIT_MIN_KM_LABEL} km)` },
    ],
  },
  {
    id: 'c3_heat_reentry',
    order: 3,
    title: 'Thermal Reentry & Recovery',
    subtitle: 'Orbit, de-orbit tail-first & survive plasma heat',
    briefing:
      'Establish Earth orbit, burn Brake [D] to drop Periapsis into air, hold Retrograde so the bottom heat shield absorbs peak reentry plasma, and splash down.',
    targetBodyId: null,
    unlockKitId: 'ABLATIVE_SHIELD',
    unlockLabel: 'Unlocks Ablative Shield Kit',
    objectives: [
      { id: 'orbit', label: 'Achieve stable Earth orbit' },
      { id: 'heat', label: 'Survive atmospheric reentry heat tail-first' },
      { id: 'splash', label: 'Deploy chutes & splash down safely' },
    ],
  },
  {
    id: 'c4_les_abort',
    order: 4,
    title: 'Launch Escape Abort Drill',
    subtitle: 'Emergency tower abort & crew splashdown',
    briefing:
      'Lift off on Stage 1, fire the Launch Escape System [Backspace] during ascent to pull the capsule clear of the booster, then deploy chutes [P] to save the crew.',
    targetBodyId: null,
    objectives: [
      { id: 'launch', label: 'Ignite Stage 1 & lift off pad' },
      { id: 'abort', label: 'Trigger LES Abort & recover crew by parachute' },
    ],
  },
  {
    id: 'c5_lunar_flyby',
    order: 5,
    title: 'Trans-Lunar Flyby',
    subtitle: 'Use Target Lock & Transfer Window to reach the Moon',
    briefing:
      'Reach Earth orbit, lock Target: Moon, wait for the transfer window phase alignment, and burn Prograde until your trajectory enters lunar gravity.',
    targetBodyId: 'moon',
    objectives: [
      { id: 'orbit', label: 'Reach Earth parking orbit' },
      { id: 'moon_soi', label: 'Enter the Moon’s Sphere of Influence' },
    ],
  },
  {
    id: 'c6_lunar_orbit',
    order: 6,
    title: 'Lunar Orbit Capture',
    subtitle: 'Trans-lunar injection & retrograde capture burn',
    briefing:
      'Intercept the Moon, switch to Brake [D] near Lunar Periapsis, and slow down until your trajectory closes into a stable lunar orbit.',
    targetBodyId: 'moon',
    unlockKitId: 'HIGH_ISP',
    unlockLabel: 'Unlocks High-ISP Deep-Space Kit',
    objectives: [
      { id: 'moon_soi', label: 'Enter Moon gravity well' },
      { id: 'moon_orbit', label: 'Lock into closed Lunar Orbit' },
    ],
  },
  {
    id: 'c7_lunar_touchdown',
    order: 7,
    title: 'Tranquility Touchdown',
    subtitle: 'Powered descent, landing legs & flag planting',
    briefing:
      'Brake out of lunar orbit, engage Slow-Mo [S], deploy Landing Legs [L], level upright [W], and touch down below 0.78 km/s and 25° tilt.',
    targetBodyId: 'moon',
    objectives: [
      { id: 'moon_orbit', label: 'Reach Moon approach' },
      { id: 'moon_land', label: 'Land softly on the Moon & plant flag' },
    ],
  },
  {
    id: 'c8_apollo_return',
    order: 8,
    title: 'Apollo Round Trip',
    subtitle: 'Moon landing, liftoff, Earth reentry & splashdown',
    briefing:
      'Land on the Moon, lift off back toward Earth, point Brake [D] through Earth reentry plasma, and splash down safely.',
    targetBodyId: 'moon',
    objectives: [
      { id: 'moon_land', label: 'Land on Moon & plant flag' },
      { id: 'splash', label: 'Return to Earth & splash down safely' },
    ],
  },
  {
    id: 'c9_mars_expedition',
    order: 9,
    title: 'Red Planet Expedition',
    subtitle: 'Interplanetary Mars transfer & touchdown',
    briefing:
      'Escape Earth into Solar Orbit, lock Target: Mars, burn during the Mars transfer window, and touch down on Mars using chutes and landing legs.',
    targetBodyId: 'mars',
    objectives: [
      { id: 'mars_soi', label: 'Enter Mars Sphere of Influence' },
      { id: 'mars_land', label: 'Land on Mars & plant flag' },
    ],
  },
  {
    id: 'c10_outer_giant',
    order: 10,
    title: 'Outer Giant Voyager',
    subtitle: 'Deep-space flyby of Jupiter, Saturn, Uranus, or Neptune',
    briefing:
      'Use High-ISP stages and interplanetary time warp (200x–500x) to reach the gravity well of any outer gas or ice giant.',
    targetBodyId: 'jupiter',
    objectives: [
      { id: 'sun_cruise', label: 'Escape Earth into Heliocentric Space' },
      { id: 'outer_soi', label: 'Enter Jupiter, Saturn, Uranus, or Neptune SOI' },
    ],
  },
];

export function getContractById(id: string | null): CareerContract | null {
  if (!id) return null;
  return CAREER_CONTRACTS.find((c) => c.id === id) ?? null;
}

export function evaluateContractObjectives(
  contractId: string,
  milestones: FlightMilestones
): { completed: boolean; objectiveStates: boolean[] } {
  const hasOuterGiant = (['jupiter', 'saturn', 'uranus', 'neptune'] as CelestialBodyId[]).some(
    (b) => milestones.flybyBodies.includes(b) || milestones.orbitBodies.includes(b)
  );

  let states: boolean[] = [];
  switch (contractId) {
    case 'c1_karman_hop':
      states = [milestones.clearedAtmo, milestones.splashedDown];
      break;
    case 'c2_first_orbit':
      states = [milestones.clearedAtmo, milestones.reachedOrbit];
      break;
    case 'c3_heat_reentry':
      states = [milestones.reachedOrbit, milestones.survivedReentryHeat, milestones.splashedDown];
      break;
    case 'c4_les_abort':
      states = [milestones.launched, milestones.crewAbortedSafely];
      break;
    case 'c5_lunar_flyby':
      states = [milestones.reachedOrbit, milestones.reachedMoonSoi];
      break;
    case 'c6_lunar_orbit':
      states = [milestones.reachedMoonSoi, milestones.reachedLunarOrbit];
      break;
    case 'c7_lunar_touchdown':
      states = [milestones.reachedMoonSoi, milestones.landedMoon && milestones.plantedFlag];
      break;
    case 'c8_apollo_return':
      states = [milestones.landedMoon, milestones.splashedDown];
      break;
    case 'c9_mars_expedition':
      states = [
        milestones.flybyBodies.includes('mars') || milestones.landedBodies.includes('mars'),
        milestones.landedBodies.includes('mars'),
      ];
      break;
    case 'c10_outer_giant':
      states = [milestones.flybyBodies.includes('sun'), hasOuterGiant];
      break;
    default:
      states = [];
  }

  return {
    completed: states.length > 0 && states.every(Boolean),
    objectiveStates: states,
  };
}

export function createDefaultProgression(): UserProgression {
  return {
    completedContractIds: [],
    passport: {
      earth: { flyby: true, orbit: false, landed: false, flagged: false },
    },
    codex: {},
    activeKitId: 'STANDARD',
    totalAbortsSaved: 0,
    researchPoints: 0,
    totalResearchEarned: 0,
    unlockedStationIds: [],
    unlockedTechIds: [],
  };
}

export function isKitUnlocked(kitId: FlightKitId, progression: UserProgression): boolean {
  const spec = FLIGHT_KITS.find((k) => k.id === kitId);
  if (!spec || !spec.requiredContractId) return true;
  return progression.completedContractIds.includes(spec.requiredContractId);
}

export function countPassportStamps(passport: UserProgression['passport']): number {
  let count = 0;
  for (const world of PASSPORT_WORLDS) {
    const s = passport[world.id];
    if (!s) continue;
    if (s.flyby) count++;
    if (s.orbit) count++;
    if (world.landable && s.landed) count++;
    if (world.landable && s.flagged) count++;
  }
  return count;
}

export function getPilotRank(progression: UserProgression): {
  title: string;
  points: number;
  nextThreshold: number;
  progressPct: number;
} {
  const stamps = countPassportStamps(progression.passport);
  const points = progression.completedContractIds.length * 3 + stamps;
  const tiers = [
    { min: 0, max: 3, title: 'Flight Cadet' },
    { min: 3, max: 8, title: 'Sub-Orbital Pilot' },
    { min: 8, max: 15, title: 'Orbital Commander' },
    { min: 15, max: 23, title: 'Lunar Navigator' },
    { min: 23, max: 33, title: 'Planetary Explorer' },
    { min: 33, max: 50, title: 'Interplanetary Admiral' },
  ];

  const tier = tiers.find((t) => points < t.max) ?? tiers[tiers.length - 1];
  const pct =
    points >= tier.max
      ? 100
      : Math.max(0, Math.min(100, Math.round(((points - tier.min) / (tier.max - tier.min)) * 100)));

  return {
    title: tier.title,
    points,
    nextThreshold: tier.max,
    progressPct: pct,
  };
}

export function encodePassportTokens(passport: UserProgression['passport']): string[] {
  const tokens: string[] = [];
  for (const world of PASSPORT_WORLDS) {
    const s = passport[world.id];
    if (!s) continue;
    if (s.flyby) tokens.push(`${world.id}:flyby`);
    if (s.orbit) tokens.push(`${world.id}:orbit`);
    if (s.landed) tokens.push(`${world.id}:landed`);
    if (s.flagged) tokens.push(`${world.id}:flagged`);
  }
  return tokens.slice(0, 48);
}

export function decodePassportTokens(tokens: string[]): UserProgression['passport'] {
  const passport: UserProgression['passport'] = {};
  for (const token of tokens) {
    const [rawBody, rawKind] = token.split(':');
    if (!PASSPORT_WORLDS.some((w) => w.id === rawBody)) continue;
    const bodyId = rawBody as CelestialBodyId;
    const cur: PassportStamp = passport[bodyId] ?? {
      flyby: false,
      orbit: false,
      landed: false,
      flagged: false,
    };
    if (rawKind === 'flyby') cur.flyby = true;
    else if (rawKind === 'orbit') cur.orbit = true;
    else if (rawKind === 'landed') cur.landed = true;
    else if (rawKind === 'flagged') cur.flagged = true;
    passport[bodyId] = cur;
  }
  return passport;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function encodeCodexTokens(codex: UserProgression['codex']): string[] {
  const tokens: string[] = [];
  for (const persona of ALIEN_PERSONAS) {
    const entry = codex[persona.id];
    if (!entry) continue;
    const flags = (entry.convinced ? 1 : 0) | (entry.requestSolved ? 2 : 0);
    const timesMet = Math.max(1, Math.min(999, Math.round(entry.timesMet || 1)));
    const dateStr = DATE_KEY_PATTERN.test(entry.firstMetDate) ? entry.firstMetDate : '2026-01-01';
    tokens.push(`${persona.id}:${flags}:${timesMet}:${dateStr}`);
  }
  return tokens.slice(0, 48);
}

export function decodeCodexTokens(tokens: string[]): UserProgression['codex'] {
  const codex: UserProgression['codex'] = {};
  for (const token of tokens) {
    if (typeof token !== 'string' || token.length > 64) continue;
    const parts = token.split(':');
    if (parts.length !== 4) continue;
    const [personaId, rawFlags, rawTimes, rawDate] = parts;
    if (!getAlienPersonaById(personaId)) continue;
    const flags = Number.parseInt(rawFlags, 10);
    const timesMet = Number.parseInt(rawTimes, 10);
    if (!Number.isFinite(flags) || flags < 0 || flags > 3) continue;
    if (!Number.isFinite(timesMet) || timesMet < 1) continue;
    const firstMetDate = DATE_KEY_PATTERN.test(rawDate) ? rawDate : '2026-01-01';
    codex[personaId] = {
      personaId,
      timesMet: Math.min(999, timesMet),
      convinced: Boolean(flags & 1),
      requestSolved: Boolean(flags & 2),
      firstMetDate,
    };
  }
  return codex;
}

export function recordCodexEncounter(
  codex: UserProgression['codex'],
  personaId: string,
  opts: {
    dateKey: string;
    incrementMet?: boolean;
    convinced?: boolean;
    requestSolved?: boolean;
  }
): { codex: Record<string, CodexEntry>; isNew: boolean } {
  if (!getAlienPersonaById(personaId)) {
    return { codex, isNew: false };
  }
  const existing = codex[personaId];
  const safeDate = DATE_KEY_PATTERN.test(opts.dateKey) ? opts.dateKey : '2026-01-01';
  const nextEntry: CodexEntry = existing
    ? {
        personaId,
        timesMet: Math.min(999, existing.timesMet + (opts.incrementMet ? 1 : 0)),
        convinced: Boolean(existing.convinced || opts.convinced),
        requestSolved: Boolean(existing.requestSolved || opts.requestSolved),
        firstMetDate:
          DATE_KEY_PATTERN.test(existing.firstMetDate) && existing.firstMetDate <= safeDate
            ? existing.firstMetDate
            : safeDate,
      }
    : {
        personaId,
        timesMet: 1,
        convinced: Boolean(opts.convinced),
        requestSolved: Boolean(opts.requestSolved),
        firstMetDate: safeDate,
      };

  return {
    codex: {
      ...codex,
      [personaId]: nextEntry,
    },
    isNew: !existing,
  };
}

export function countCodexStats(codex: UserProgression['codex']): {
  met: number;
  convinced: number;
  requestsSolved: number;
  total: number;
} {
  let met = 0;
  let convinced = 0;
  let requestsSolved = 0;
  for (const persona of ALIEN_PERSONAS) {
    const entry = codex[persona.id];
    if (!entry) continue;
    met++;
    if (entry.convinced) convinced++;
    if (entry.requestSolved) requestsSolved++;
  }
  return { met, convinced, requestsSolved, total: ALIEN_PERSONAS.length };
}

function sanitizeCodexMap(raw: unknown): Record<string, CodexEntry> {
  const result: Record<string, CodexEntry> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!getAlienPersonaById(key) || !val || typeof val !== 'object') continue;
    const item = val as Partial<CodexEntry>;
    const timesMet =
      typeof item.timesMet === 'number' && Number.isFinite(item.timesMet)
        ? Math.max(1, Math.min(999, Math.round(item.timesMet)))
        : 1;
    const firstMetDate =
      typeof item.firstMetDate === 'string' && DATE_KEY_PATTERN.test(item.firstMetDate)
        ? item.firstMetDate
        : '2026-01-01';
    result[key] = {
      personaId: key,
      timesMet,
      convinced: Boolean(item.convinced),
      requestSolved: Boolean(item.requestSolved),
      firstMetDate,
    };
  }
  return result;
}

export function mergeProgressions(a: UserProgression, b: UserProgression): UserProgression {
  const completedSet = new Set<string>([...a.completedContractIds, ...b.completedContractIds]);
  const validIds = new Set(CAREER_CONTRACTS.map((c) => c.id));
  const completedContractIds = Array.from(completedSet).filter((id) => validIds.has(id));

  const passport: UserProgression['passport'] = {};
  for (const world of PASSPORT_WORLDS) {
    const sa = a.passport[world.id];
    const sb = b.passport[world.id];
    if (sa || sb) {
      passport[world.id] = {
        flyby: Boolean(sa?.flyby || sb?.flyby),
        orbit: Boolean(sa?.orbit || sb?.orbit),
        landed: Boolean(sa?.landed || sb?.landed),
        flagged: Boolean(sa?.flagged || sb?.flagged),
      };
    }
  }

  const codex: UserProgression['codex'] = {};
  const codexA = a.codex ?? {};
  const codexB = b.codex ?? {};
  for (const persona of ALIEN_PERSONAS) {
    const ca = codexA[persona.id];
    const cb = codexB[persona.id];
    if (!ca && !cb) continue;
    const dateA = ca && DATE_KEY_PATTERN.test(ca.firstMetDate) ? ca.firstMetDate : null;
    const dateB = cb && DATE_KEY_PATTERN.test(cb.firstMetDate) ? cb.firstMetDate : null;
    const earliestDate =
      dateA && dateB ? (dateA <= dateB ? dateA : dateB) : (dateA ?? dateB ?? '2026-01-01');
    codex[persona.id] = {
      personaId: persona.id,
      timesMet: Math.max(1, Math.min(999, Math.max(ca?.timesMet ?? 0, cb?.timesMet ?? 0))),
      convinced: Boolean(ca?.convinced || cb?.convinced),
      requestSolved: Boolean(ca?.requestSolved || cb?.requestSolved),
      firstMetDate: earliestDate,
    };
  }

  const unlockedStations = Array.from(
    new Set<FuelStationId>([...(a.unlockedStationIds ?? []), ...(b.unlockedStationIds ?? [])])
  ).filter((id) => VALID_STATION_IDS.has(id));

  const unlockedTechs = Array.from(
    new Set<ResearchTechId>([...(a.unlockedTechIds ?? []), ...(b.unlockedTechIds ?? [])])
  ).filter((id) => VALID_TECH_IDS.has(id));

  const merged: UserProgression = {
    completedContractIds,
    passport,
    codex,
    activeKitId: a.activeKitId !== 'STANDARD' ? a.activeKitId : b.activeKitId,
    totalAbortsSaved: Math.max(a.totalAbortsSaved || 0, b.totalAbortsSaved || 0),
    researchPoints: Math.max(
      0,
      Math.min(100000, Math.round(Math.max(a.researchPoints || 0, b.researchPoints || 0)))
    ),
    totalResearchEarned: Math.max(
      0,
      Math.min(100000, Math.round(Math.max(a.totalResearchEarned || 0, b.totalResearchEarned || 0)))
    ),
    unlockedStationIds: unlockedStations,
    unlockedTechIds: unlockedTechs,
  };

  if (!isKitUnlocked(merged.activeKitId, merged)) {
    merged.activeKitId = 'STANDARD';
  }
  return merged;
}

export function loadLocalProgression(): UserProgression {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProgression>;
      return mergeProgressions(createDefaultProgression(), {
        completedContractIds: Array.isArray(parsed.completedContractIds)
          ? parsed.completedContractIds
          : [],
        passport: parsed.passport && typeof parsed.passport === 'object' ? parsed.passport : {},
        codex: sanitizeCodexMap(parsed.codex),
        activeKitId: parsed.activeKitId ?? 'STANDARD',
        totalAbortsSaved: typeof parsed.totalAbortsSaved === 'number' ? parsed.totalAbortsSaved : 0,
        researchPoints: typeof parsed.researchPoints === 'number' ? parsed.researchPoints : 0,
        totalResearchEarned:
          typeof parsed.totalResearchEarned === 'number' ? parsed.totalResearchEarned : 0,
        unlockedStationIds: Array.isArray(parsed.unlockedStationIds)
          ? parsed.unlockedStationIds.filter((id): id is FuelStationId =>
              VALID_STATION_IDS.has(id as FuelStationId)
            )
          : [],
        unlockedTechIds: Array.isArray(parsed.unlockedTechIds)
          ? parsed.unlockedTechIds.filter((id): id is ResearchTechId =>
              VALID_TECH_IDS.has(id as ResearchTechId)
            )
          : [],
      });
    }
  } catch {
    // Ignore storage read error
  }
  return createDefaultProgression();
}

export function saveLocalProgression(progression: UserProgression): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(progression));
  } catch {
    // Ignore storage write error
  }
}
