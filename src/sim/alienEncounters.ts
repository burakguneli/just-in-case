import type {
  CelestialBodyId,
  DailyAlienShipSpec,
  DailyEasterEggSpec,
} from '../types/game';
import { ALIEN_PERSONAS } from './alienPersonas';
import { WORLD_SCALE } from './solarSystem';

const s = (v: number): number => Math.round(v * WORLD_SCALE);

interface BodyOrbitBand {
  bodyId: CelestialBodyId;
  bodyName: string;
  minAltKm: number;
  maxAltKm: number;
  commsRadiusKm: number;
}

const ALIEN_ORBIT_BANDS: Record<Exclude<CelestialBodyId, 'sun'>, BodyOrbitBand> = {
  earth: {
    bodyId: 'earth',
    bodyName: 'Earth',
    minAltKm: s(2050),
    maxAltKm: s(3350),
    commsRadiusKm: s(2400),
  },
  moon: {
    bodyId: 'moon',
    bodyName: 'Moon',
    minAltKm: s(700),
    maxAltKm: s(1450),
    commsRadiusKm: s(2400),
  },
  mercury: {
    bodyId: 'mercury',
    bodyName: 'Mercury',
    minAltKm: s(920),
    maxAltKm: s(1850),
    commsRadiusKm: s(2400),
  },
  venus: {
    bodyId: 'venus',
    bodyName: 'Venus',
    minAltKm: s(2050),
    maxAltKm: s(3400),
    commsRadiusKm: s(2400),
  },
  mars: {
    bodyId: 'mars',
    bodyName: 'Mars',
    minAltKm: s(1350),
    maxAltKm: s(2700),
    commsRadiusKm: s(2400),
  },
  jupiter: {
    bodyId: 'jupiter',
    bodyName: 'Jupiter',
    minAltKm: s(5200),
    maxAltKm: s(10500),
    commsRadiusKm: s(3800),
  },
  saturn: {
    bodyId: 'saturn',
    bodyName: 'Saturn',
    minAltKm: s(9200),
    maxAltKm: s(14800),
    commsRadiusKm: s(3800),
  },
  uranus: {
    bodyId: 'uranus',
    bodyName: 'Uranus',
    minAltKm: s(4400),
    maxAltKm: s(8600),
    commsRadiusKm: s(3800),
  },
  neptune: {
    bodyId: 'neptune',
    bodyName: 'Neptune',
    minAltKm: s(4200),
    maxAltKm: s(8400),
    commsRadiusKm: s(3800),
  },
};

const STOP_TIP_META: readonly [
  { number: string; title: string; summary: string },
  { number: string; title: string; summary: string },
  { number: string; title: string; summary: string },
] = [
  {
    number: '01',
    title: 'Destination Body',
    summary: 'Reveals which planet or moon hosts today’s hidden relic + locates Informant 02.',
  },
  {
    number: '02',
    title: 'Orbital Altitude Band',
    summary: 'Reveals the relic’s orbital altitude zone + locates Informant 03.',
  },
  {
    number: '03',
    title: 'Live Radar Ping',
    summary: 'Activates golden ◈ Attitude Compass beacon, live distance readout & local radar ring.',
  },
];

function pickNonCollidingAltitude(
  band: BodyOrbitBand,
  easterEgg: DailyEasterEggSpec,
  rng: () => number
): number {
  let alt = Math.round((band.minAltKm + rng() * (band.maxAltKm - band.minAltKm)) / 20) * 20;
  const minSep = s(520);
  const bump = s(640);
  if (easterEgg.bodyId === band.bodyId && Math.abs(alt - easterEgg.orbitAltitudeKm) < minSep) {
    alt =
      easterEgg.orbitAltitudeKm + bump <= band.maxAltKm
        ? Math.round((easterEgg.orbitAltitudeKm + bump) / 20) * 20
        : Math.max(band.minAltKm, Math.round((easterEgg.orbitAltitudeKm - bump) / 20) * 20);
  }
  return alt;
}

/**
 * Deterministically generates today's 3-stop multi-world Grumpy Alien Informant chain.
 *
 * Route design:
 *  - Informant 01 orbits Earth or Moon (reachable immediately on first orbital burn).
 *    Never leaks today's relic body (when relic is Earth, prefers Moon; when Moon, prefers Earth).
 *  - Informant 02 orbits an Inner/Mid rocky planet (Mercury, Venus, or Mars), strictly distinct
 *    from Stop 1 and distinct from today's relic host so locating Stop 2 never spoils Tip 01.
 *  - Informant 03 orbits a sector-adjacent deep-space or neighboring world distinct from Stops 1 & 2
 *    and never colliding with the relic, creating a true multi-stop Solar System expedition that
 *    stays physically reachable with disciplined orbital transfers.
 */
export function generateDailyAlienChain(
  missionNumber: number,
  easterEgg: DailyEasterEggSpec,
  rng: () => number
): [DailyAlienShipSpec, DailyAlienShipSpec, DailyAlienShipSpec] {
  // Deterministic 3 unique grumpy captains from the 9-captain roster
  const personaIndices = Array.from({ length: ALIEN_PERSONAS.length }, (_, i) => i);
  let shuffleSeed = ((missionNumber * 1103515245 + 12345) >>> 0) ^ 0x9e3779b9;
  for (let i = personaIndices.length - 1; i > 0; i--) {
    shuffleSeed = (Math.imul(shuffleSeed, 1664525) + 1013904223) >>> 0;
    const j = shuffleSeed % (i + 1);
    const tmp = personaIndices[i];
    personaIndices[i] = personaIndices[j];
    personaIndices[j] = tmp;
  }
  const chosenPersonas = [
    ALIEN_PERSONAS[personaIndices[0]],
    ALIEN_PERSONAS[personaIndices[1]],
    ALIEN_PERSONAS[personaIndices[2]],
  ] as const;

  // Stop 0: Local Earth/Moon drifter (never leaks relic body)
  let stop0Body: Exclude<CelestialBodyId, 'sun'>;
  if (easterEgg.bodyId === 'earth') {
    stop0Body = 'moon';
  } else if (easterEgg.bodyId === 'moon') {
    stop0Body = 'earth';
  } else {
    stop0Body = rng() > 0.45 ? 'moon' : 'earth';
  }

  // Stop 1: Inner/Mid-System smuggler (Mars, Venus, or Mercury — distinct from relic host & Stop 0)
  const innerCandidates: Exclude<CelestialBodyId, 'sun'>[] = ['mars', 'venus', 'mercury'];
  const innerPool = innerCandidates.filter((b) => b !== stop0Body && b !== easterEgg.bodyId);
  const stop1Body = innerPool[Math.floor(rng() * innerPool.length)] ?? 'mars';

  // Stop 2: Deep-Space or Sector-Adjacent Cartographer (distinct from Stop 0, Stop 1 & relic host)
  const neighborMap: Record<Exclude<CelestialBodyId, 'sun'>, Exclude<CelestialBodyId, 'sun'>[]> = {
    earth: ['mars', 'venus', 'jupiter'],
    moon: ['mars', 'venus', 'jupiter'],
    mercury: ['venus', 'mars', 'jupiter'],
    venus: ['mercury', 'mars', 'jupiter'],
    mars: ['jupiter', 'venus', 'saturn'],
    jupiter: ['saturn', 'mars', 'uranus'],
    saturn: ['jupiter', 'uranus', 'mars'],
    uranus: ['saturn', 'neptune', 'jupiter'],
    neptune: ['uranus', 'saturn', 'jupiter'],
  };

  const relicHostKey = (easterEgg.bodyId === 'sun' ? 'earth' : easterEgg.bodyId) as Exclude<
    CelestialBodyId,
    'sun'
  >;
  const stop2Candidates = neighborMap[relicHostKey].filter(
    (b) => b !== stop0Body && b !== stop1Body && b !== easterEgg.bodyId
  );
  const fallbackPool: Exclude<CelestialBodyId, 'sun'>[] = [
    'jupiter',
    'saturn',
    'mars',
    'venus',
    'mercury',
  ];
  const stop2Body =
    stop2Candidates[Math.floor(rng() * stop2Candidates.length)] ??
    fallbackPool.find((b) => b !== stop0Body && b !== stop1Body && b !== easterEgg.bodyId) ??
    'jupiter';

  const stopBodies: [
    Exclude<CelestialBodyId, 'sun'>,
    Exclude<CelestialBodyId, 'sun'>,
    Exclude<CelestialBodyId, 'sun'>,
  ] = [stop0Body, stop1Body, stop2Body];

  const ships = ([0, 1, 2] as const).map((slot) => {
    const persona = chosenPersonas[slot];
    const band = ALIEN_ORBIT_BANDS[stopBodies[slot]];
    const orbitAltitudeKm = pickNonCollidingAltitude(band, easterEgg, rng);
    const startAngleRad = -Math.PI + rng() * Math.PI * 2;
    const tipMeta = STOP_TIP_META[slot];

    return {
      slot,
      personaId: persona.id,
      originType: persona.originType,
      originLabel: persona.originLabel,
      captainName: persona.captainName,
      shipName: persona.shipName,
      speciesTitle: persona.speciesTitle,
      callsign: persona.callsign,
      shipClass: persona.shipClass,
      accentColor: persona.accentColor,
      initialMood: persona.initialMood,
      bio: persona.bio,
      grumpyQuirk: persona.grumpyQuirk,
      openingGreeting: persona.openingGreeting,
      personalRequest: persona.personalRequest,
      portrait: persona.portrait,
      bodyId: band.bodyId,
      bodyName: band.bodyName,
      orbitAltitudeKm,
      startAngleRad,
      commsRadiusKm: band.commsRadiusKm,
      tipNumber: tipMeta.number,
      tipTitle: tipMeta.title,
      tipRewardSummary: tipMeta.summary,
    };
  }) as [DailyAlienShipSpec, DailyAlienShipSpec, DailyAlienShipSpec];

  return ships;
}
