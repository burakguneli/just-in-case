import type {
  CelestialBodyId,
  DailyClueProgress,
  DailyEasterEggSpec,
  EasterEggSpriteKind,
} from '../types/game';

import { WORLD_SCALE } from './solarSystem';

const s = (v: number): number => Math.round(v * WORLD_SCALE);

interface RelicTemplate {
  id: string;
  codename: string;
  artifactName: string;
  spriteKind: EasterEggSpriteKind;
  bodyId: CelestialBodyId;
  bodyName: string;
  orbitAltitudeKm: number;
  orbitZoneLabel: string;
  captureRadiusKm: number;
  accentColor: string;
  lore: string;
}

/**
 * 18 hand-crafted hidden exploration relics across all 9 reachable Solar System bodies
 * (2 distinct artifacts per body). Every orbit altitude is strictly clear of atmospheres
 * and planetary rings, and well inside the host body's Sphere of Influence.
 */
export const EASTER_EGG_CATALOG: RelicTemplate[] = [
  {
    id: 'earth_golden_record',
    codename: 'Echo-1977',
    artifactName: 'Golden Record Prototype',
    spriteKind: 'VOYAGER',
    bodyId: 'earth',
    bodyName: 'Earth',
    orbitAltitudeKm: s(1760),
    orbitZoneLabel: 'Low-Mid Earth Orbit',
    captureRadiusKm: s(420),
    accentColor: '#F59E0B',
    lore: 'An unflown copper-gold phonograph test pressing carrying Bach, Chuck Berry, and whale songs in a forgotten high-inclination parking orbit.',
  },
  {
    id: 'earth_sputnik_sphere',
    codename: 'Pulse-57',
    artifactName: 'Polished Resonance Sphere',
    spriteKind: 'SPUTNIK',
    bodyId: 'earth',
    bodyName: 'Earth',
    orbitAltitudeKm: s(2480),
    orbitZoneLabel: 'High Earth Orbit',
    captureRadiusKm: s(420),
    accentColor: '#38BDF8',
    lore: 'A mirror-bright 58 cm aluminum sphere swept by four swept-back whip antennas, still chirping a steady 20.005 MHz carrier tone.',
  },
  {
    id: 'moon_six_iron',
    codename: 'Fra-Mauro-6',
    artifactName: 'Shepard’s Orbital Six-Iron Ball',
    spriteKind: 'GOLF_BALL',
    bodyId: 'moon',
    bodyName: 'Moon',
    orbitAltitudeKm: s(480),
    orbitZoneLabel: 'Low Lunar Orbit',
    captureRadiusKm: s(420),
    accentColor: '#E2E8F0',
    lore: 'Legend says Alan Shepard’s second Apollo 14 shot went “miles and miles.” Somehow this dimpled relic never came back down.',
  },
  {
    id: 'moon_tycho_monolith',
    codename: 'TMA-Zero',
    artifactName: 'Tycho Obsidian Monolith',
    spriteKind: 'MONOLITH',
    bodyId: 'moon',
    bodyName: 'Moon',
    orbitAltitudeKm: s(980),
    orbitZoneLabel: 'High Lunar Orbit',
    captureRadiusKm: s(420),
    accentColor: '#A78BFA',
    lore: 'An eerily matte slab machined to an exact 1 : 4 : 9 ratio, tumbling silently above the lunar farside and pinging at lunar dawn.',
  },
  {
    id: 'mercury_sunshade_prism',
    codename: 'Helios-Shard',
    artifactName: 'Ceramic Sunshade Prism',
    spriteKind: 'PRISM',
    bodyId: 'mercury',
    bodyName: 'Mercury',
    orbitAltitudeKm: s(640),
    orbitZoneLabel: 'Low Hermian Orbit',
    captureRadiusKm: s(440),
    accentColor: '#FBBF24',
    lore: 'A multi-layer titanium-ceramic optical baffle calibrated for 11-sun solar flux, refracting fierce inner-system light into a razor-thin rainbow.',
  },
  {
    id: 'mercury_caloris_probe',
    codename: 'Messenger-Echo',
    artifactName: 'Caloris Perihelion Beacon',
    spriteKind: 'PROBE',
    bodyId: 'mercury',
    bodyName: 'Mercury',
    orbitAltitudeKm: s(1320),
    orbitZoneLabel: 'Mid Hermian Orbit',
    captureRadiusKm: s(440),
    accentColor: '#FDBA74',
    lore: 'A deep-space magnetometer relay left behind from a 3:2 spin-orbit resonance survey above Mercury’s scorched Caloris Basin.',
  },
  {
    id: 'venus_venera_capsule',
    codename: 'Venera-Ghost',
    artifactName: 'Titanium Descent Relay',
    spriteKind: 'PROBE',
    bodyId: 'venus',
    bodyName: 'Venus',
    orbitAltitudeKm: s(1860),
    orbitZoneLabel: 'Cloud-Top Cytherean Orbit',
    captureRadiusKm: s(440),
    accentColor: '#FACC15',
    lore: 'A spherical pressure-tested bus carrying the lost spare lens cap that famously landed under Venera-14’s soil compressibility arm.',
  },
  {
    id: 'venus_acoustic_guitar',
    codename: 'Oddity-Six',
    artifactName: 'Zero-G Acoustic Parlor Guitar',
    spriteKind: 'GUITAR',
    bodyId: 'venus',
    bodyName: 'Venus',
    orbitAltitudeKm: s(2680),
    orbitZoneLabel: 'High Cytherean Orbit',
    captureRadiusKm: s(440),
    accentColor: '#FB923C',
    lore: 'A cedar-top travel guitar hermetically sealed in a quartz shroud, drifting above Venus’s golden super-rotating cloud deck.',
  },
  {
    id: 'mars_crimson_roadster',
    codename: 'Starman-IV',
    artifactName: 'Crimson Orbit Roadster',
    spriteKind: 'ROADSTER',
    bodyId: 'mars',
    bodyName: 'Mars',
    orbitAltitudeKm: s(1180),
    orbitZoneLabel: 'Low Martian Orbit',
    captureRadiusKm: s(440),
    accentColor: '#EF4444',
    lore: 'A cherry-red convertible with a “DON’T PANIC” dashboard placard that somehow nailed a Martian aerocapture and parked above Olympus Mons.',
  },
  {
    id: 'mars_olympus_monolith',
    codename: 'Phobos-Gate',
    artifactName: 'Cydonia Basalt Monolith',
    spriteKind: 'MONOLITH',
    bodyId: 'mars',
    bodyName: 'Mars',
    orbitAltitudeKm: s(2140),
    orbitZoneLabel: 'Mid Martian Orbit',
    captureRadiusKm: s(440),
    accentColor: '#F97316',
    lore: 'A razor-edged volcanic monolith humming at the exact orbital harmonic between Phobos and Deimos.',
  },
  {
    id: 'jupiter_galileo_buoy',
    codename: 'Juno-Whisper',
    artifactName: 'Galileo Magnetosphere Buoy',
    spriteKind: 'PROBE',
    bodyId: 'jupiter',
    bodyName: 'Jupiter',
    orbitAltitudeKm: s(4400),
    orbitZoneLabel: 'Inner Jovian Belt',
    captureRadiusKm: s(680),
    accentColor: '#F59E0B',
    lore: 'A radiation-hardened gold foil relay broadcasting lightning whistles harvested from Jupiter’s Great Red Spot.',
  },
  {
    id: 'jupiter_europa_crystal',
    codename: 'Europa-Plume',
    artifactName: 'Cryo-Geyser Ice Crystal',
    spriteKind: 'CRYSTAL',
    bodyId: 'jupiter',
    bodyName: 'Jupiter',
    orbitAltitudeKm: s(7850),
    orbitZoneLabel: 'Outer Jovian Orbit',
    captureRadiusKm: s(680),
    accentColor: '#38BDF8',
    lore: 'A hexagonal lattice of subsurface ocean brine ejected from a Europan cryo-plume, glinting like a beacon inside Jupiter’s gravity well.',
  },
  {
    id: 'saturn_cassini_prism',
    codename: 'Cassini-Arc',
    artifactName: 'Ring-Shepherd Optical Prism',
    spriteKind: 'PRISM',
    bodyId: 'saturn',
    bodyName: 'Saturn',
    orbitAltitudeKm: s(8200),
    orbitZoneLabel: 'Outer Ring-Edge Orbit',
    captureRadiusKm: s(680),
    accentColor: '#FDE047',
    lore: 'Skimming just outside Saturn’s luminous A-Ring, this crystalline star-tracker still points faithfully toward Earth’s pale blue dot.',
  },
  {
    id: 'saturn_titan_voyager',
    codename: 'Huygens-Drift',
    artifactName: 'Titan Methane Sounder',
    spriteKind: 'VOYAGER',
    bodyId: 'saturn',
    bodyName: 'Saturn',
    orbitAltitudeKm: s(11600),
    orbitZoneLabel: 'High Kronian Orbit',
    captureRadiusKm: s(680),
    accentColor: '#FBBF24',
    lore: 'An umbrella-dished outer-system relay storing acoustic recordings of hydrocarbon wind gusting across Titan’s Kraken Mare.',
  },
  {
    id: 'uranus_axial_compass',
    codename: 'Tilt-98',
    artifactName: 'Voyager-2 Axial Gyroscope',
    spriteKind: 'VOYAGER',
    bodyId: 'uranus',
    bodyName: 'Uranus',
    orbitAltitudeKm: s(3900),
    orbitZoneLabel: 'Outer Ring-Clear Orbit',
    captureRadiusKm: s(680),
    accentColor: '#22D3EE',
    lore: 'A precision beryllium flywheel calibrated to Uranus’s 97.8° sideways spin, still holding steady four decades after its lone flyby.',
  },
  {
    id: 'uranus_miranda_crystal',
    codename: 'Verona-Rupes',
    artifactName: 'Miranda Fractured Quartz',
    spriteKind: 'CRYSTAL',
    bodyId: 'uranus',
    bodyName: 'Uranus',
    orbitAltitudeKm: s(6400),
    orbitZoneLabel: 'High Uranian Orbit',
    captureRadiusKm: s(680),
    accentColor: '#67E8F9',
    lore: 'A pale cyan ice-silicate shard sheared off Verona Rupes — the tallest cliff in the entire Solar System.',
  },
  {
    id: 'neptune_triton_beacon',
    codename: 'Triton-Retro',
    artifactName: 'Retrograde Cryo-Beacon',
    spriteKind: 'SPUTNIK',
    bodyId: 'neptune',
    bodyName: 'Neptune',
    orbitAltitudeKm: s(3400),
    orbitZoneLabel: 'Inner Neptunian Orbit',
    captureRadiusKm: s(680),
    accentColor: '#60A5FA',
    lore: 'A cobalt spherical transponder tuned to the supersonic 2,100 km/h methane jet streams screaming across Neptune’s cloud tops.',
  },
  {
    id: 'neptune_darkspot_guitar',
    codename: 'Kuiper-Chord',
    artifactName: 'Deep-Space Telemetry Guitar',
    spriteKind: 'GUITAR',
    bodyId: 'neptune',
    bodyName: 'Neptune',
    orbitAltitudeKm: s(6200),
    orbitZoneLabel: 'High Neptunian Orbit',
    captureRadiusKm: s(680),
    accentColor: '#818CF8',
    lore: 'Floating at the edge of the planetary frontier, this gold-fretted acoustic instrument broadcasts a faint harmonic chord back toward the Sun.',
  },
];

const INTEL_STORAGE_PREFIX = 'just_in_case_daily_alien_intel_v3_';

export function createEmptyClueProgress(dateKey: string): DailyClueProgress {
  return {
    dateKey,
    decodedClues: [false, false, false],
    revealedStops: [true, false, false], // Informant 01 always broadcasts near Earth/Moon
    convincedAliens: [false, false, false],
  };
}

export function loadDailyClueProgress(dateKey: string): DailyClueProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyClueProgress(dateKey);
  }
  try {
    const raw = window.localStorage.getItem(`${INTEL_STORAGE_PREFIX}${dateKey}`);
    if (!raw) return createEmptyClueProgress(dateKey);
    const parsed = JSON.parse(raw) as Partial<DailyClueProgress>;
    if (
      parsed.dateKey !== dateKey ||
      !Array.isArray(parsed.decodedClues) ||
      parsed.decodedClues.length !== 3
    ) {
      return createEmptyClueProgress(dateKey);
    }
    const revealed = Array.isArray(parsed.revealedStops) ? parsed.revealedStops : [true, false, false];
    const convinced = Array.isArray(parsed.convincedAliens) ? parsed.convincedAliens : parsed.decodedClues;
    return {
      dateKey,
      decodedClues: [
        Boolean(parsed.decodedClues[0]),
        Boolean(parsed.decodedClues[1]),
        Boolean(parsed.decodedClues[2]),
      ],
      revealedStops: [
        true,
        Boolean(revealed[1] || convinced[0]),
        Boolean(revealed[2] || convinced[1]),
      ],
      convincedAliens: [
        Boolean(convinced[0]),
        Boolean(convinced[1]),
        Boolean(convinced[2]),
      ],
    };
  } catch {
    return createEmptyClueProgress(dateKey);
  }
}

export function saveDailyClueProgress(progress: DailyClueProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${INTEL_STORAGE_PREFIX}${progress.dateKey}`, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDecodedCluesCount(decodedClues: [boolean, boolean, boolean]): number {
  return (decodedClues[0] ? 1 : 0) + (decodedClues[1] ? 1 : 0) + (decodedClues[2] ? 1 : 0);
}

/**
 * Records that the pilot convinced Alien Informant `slot` (0 | 1 | 2),
 * unlocking their corresponding tip and relaying the next informant's planetary sector.
 */
export function applyAlienConvincedProgress(
  prev: DailyClueProgress,
  slot: 0 | 1 | 2
): DailyClueProgress {
  const nextDecoded: [boolean, boolean, boolean] = [...prev.decodedClues];
  const nextConvinced: [boolean, boolean, boolean] = [...prev.convincedAliens];
  const nextRevealed: [boolean, boolean, boolean] = [...prev.revealedStops];

  nextDecoded[slot] = true;
  nextConvinced[slot] = true;
  nextRevealed[slot] = true;
  if (slot === 0) nextRevealed[1] = true;
  if (slot === 1) nextRevealed[2] = true;

  return {
    dateKey: prev.dateKey,
    decodedClues: nextDecoded,
    revealedStops: nextRevealed,
    convincedAliens: nextConvinced,
  };
}

/**
 * Reveals an alien ship's transponder location on the Solar Map if the pilot
 * organically flies into sensor range early.
 */
export function applyAlienStopSpotted(
  prev: DailyClueProgress,
  slot: 0 | 1 | 2
): DailyClueProgress {
  if (prev.revealedStops[slot]) return prev;
  const nextRevealed: [boolean, boolean, boolean] = [...prev.revealedStops];
  nextRevealed[slot] = true;
  return {
    ...prev,
    revealedStops: nextRevealed,
  };
}

/**
 * Deterministically picks today's Hidden Easter Egg across the full Solar System.
 */
export function generateDailyEasterEgg(
  missionNumber: number,
  rng: () => number
): DailyEasterEggSpec {
  const catalogLen = EASTER_EGG_CATALOG.length;
  const cycleIdx = Math.floor((missionNumber - 1) / catalogLen);
  const slotInCycle = (missionNumber - 1) % catalogLen;

  const indices = Array.from({ length: catalogLen }, (_, i) => i);
  let permSeed = ((cycleIdx + 1) * 2654435761) >>> 0;
  for (let i = catalogLen - 1; i > 0; i--) {
    permSeed = (Math.imul(permSeed, 1664525) + 1013904223) >>> 0;
    const j = permSeed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const template = EASTER_EGG_CATALOG[indices[slotInCycle]];
  const startAngleRad = -Math.PI + rng() * Math.PI * 2;
  const altJitter = Math.round((rng() - 0.5) * 12 * WORLD_SCALE) * 10;
  const orbitAltitudeKm = Math.max(s(360), template.orbitAltitudeKm + altJitter);

  return {
    id: template.id,
    codename: template.codename,
    artifactName: template.artifactName,
    spriteKind: template.spriteKind,
    bodyId: template.bodyId,
    bodyName: template.bodyName,
    orbitAltitudeKm,
    orbitZoneLabel: template.orbitZoneLabel,
    startAngleRad,
    captureRadiusKm: template.captureRadiusKm,
    accentColor: template.accentColor,
    lore: template.lore,
  };
}
