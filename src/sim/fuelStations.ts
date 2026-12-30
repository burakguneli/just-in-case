import type {
  CelestialBodyId,
  FlightMilestones,
  FlightSummary,
  FuelStationId,
  FuelStationSpec,
  ResearchRewardBreakdown,
  ResearchRewardLine,
  ResearchTechId,
  ResearchTechSpec,
  UserProgression,
} from '../types/game';

import { WORLD_SCALE } from './solarSystem';

const s = (v: number): number => Math.round(v * WORLD_SCALE);

export const FUEL_STATIONS: FuelStationSpec[] = [
  {
    id: 'leo_depot',
    name: 'LEO Orbital Fuel Depot',
    shortName: 'LEO Depot',
    kind: 'ORBITAL',
    bodyId: 'earth',
    orbitAltitudeKm: s(1750),
    startAngleRad: -0.95,
    costRp: 80,
    prerequisiteStationId: null,
    description:
      `Low Earth Orbit cryogenic tanker (${s(1750).toLocaleString()} km alt). Match speed inside its docking ring to top off Stage 2 before burning for the Moon.`,
    accentColor: '#22D3EE',
  },
  {
    id: 'lunar_gateway',
    name: 'Lunar Gateway Station',
    shortName: 'Lunar Gate',
    kind: 'ORBITAL',
    bodyId: 'moon',
    orbitAltitudeKm: s(520),
    startAngleRad: -1.25,
    costRp: 160,
    prerequisiteStationId: 'leo_depot',
    description:
      `Orbiting propellant hub ${s(520).toLocaleString()} km above the Moon. Refuel after lunar capture or top off your lander before returning home.`,
    accentColor: '#A78BFA',
  },
  {
    id: 'tranquility_pad',
    name: 'Tranquility Surface Pad',
    shortName: 'Moon Pad',
    kind: 'SURFACE',
    bodyId: 'moon',
    startAngleRad: -Math.PI / 2,
    surfaceAngleRad: -Math.PI / 2,
    costRp: 200,
    prerequisiteStationId: 'lunar_gateway',
    description:
      'Illuminated lunar fuel outpost on the sunlit northern plain. Touch down near the silos for automatic surface hose refueling.',
    accentColor: '#34D399',
  },
  {
    id: 'ares_tanker',
    name: 'Ares Orbital Tanker',
    shortName: 'Mars Tanker',
    kind: 'ORBITAL',
    bodyId: 'mars',
    orbitAltitudeKm: s(1050),
    startAngleRad: -0.7,
    costRp: 320,
    prerequisiteStationId: 'lunar_gateway',
    description:
      `High-capacity Mars orbital depot (${s(1050).toLocaleString()} km alt, clear of Martian atmosphere). Essential staging hub for Mars landings and outer-planet transfers.`,
    accentColor: '#FB923C',
  },
  {
    id: 'olympus_pad',
    name: 'Olympus Methane Outpost',
    shortName: 'Mars Pad',
    kind: 'SURFACE',
    bodyId: 'mars',
    startAngleRad: -Math.PI / 2,
    surfaceAngleRad: -Math.PI / 2,
    costRp: 380,
    prerequisiteStationId: 'ares_tanker',
    description:
      'Sabatier ISRU methane plant on the Martian surface. Land within the beacon apron to refill for Mars ascent & Earth return.',
    accentColor: '#F97316',
  },
  {
    id: 'venus_skimmer',
    name: 'Venus Cloud-Top Tanker',
    shortName: 'Venus Depot',
    kind: 'ORBITAL',
    bodyId: 'venus',
    orbitAltitudeKm: s(1780),
    startAngleRad: 0.85,
    costRp: 360,
    prerequisiteStationId: 'leo_depot',
    description:
      `Solar-powered high-orbit refueling station above Venus’s dense golden cloud deck (${s(1780).toLocaleString()} km alt) for inner-system exploration.`,
    accentColor: '#FACC15',
  },
  {
    id: 'jovian_depot',
    name: 'Jovian Deep-Space Depot',
    shortName: 'Jupiter Hub',
    kind: 'ORBITAL',
    bodyId: 'jupiter',
    orbitAltitudeKm: s(4800),
    startAngleRad: -0.55,
    costRp: 520,
    prerequisiteStationId: 'ares_tanker',
    description:
      `Outer Solar System heavy propellant citadel orbiting Jupiter (${s(4800).toLocaleString()} km alt). Refuel here to launch Grand Tours to Saturn, Uranus, and Neptune.`,
    accentColor: '#FDBA74',
  },
];

export const RESEARCH_TECHS: ResearchTechSpec[] = [
  {
    id: 'auto_docking',
    name: 'Automated Docking Magnet',
    shortName: 'Auto-Dock',
    costRp: 120,
    description:
      'Widens orbital docking capture rings by +35%, raises safe docking relative speed from 0.65 to 1.05 km/s, and strengthens magnetic velocity damping.',
    effectBadge: '+35% Ring · 1.05 km/s Max',
  },
  {
    id: 'fast_pumps',
    name: 'Cryo Fast-Flow Pumps',
    shortName: '2x Pumps',
    costRp: 140,
    description:
      'High-pressure turbopumps double propellant transfer speed across every orbital depot and planetary surface fuel pad.',
    effectBadge: '2x Refuel Rate',
  },
  {
    id: 'cross_stage_transfer',
    name: 'Cross-Stage Propellant Bus',
    shortName: 'Multi-Stage',
    costRp: 220,
    description:
      'Simultaneously refills your active stage AND tops up any remaining upper stages (e.g., Stage 2 + Lander) in a single pit-stop.',
    effectBadge: 'Fills All Remaining Stages',
  },
];

export const VALID_STATION_IDS = new Set<FuelStationId>(FUEL_STATIONS.map((s) => s.id));
export const VALID_TECH_IDS = new Set<ResearchTechId>(RESEARCH_TECHS.map((t) => t.id));

export function getFuelStationById(id: FuelStationId | null | undefined): FuelStationSpec | null {
  if (!id) return null;
  return FUEL_STATIONS.find((s) => s.id === id) ?? null;
}

export function getResearchTechById(id: ResearchTechId | null | undefined): ResearchTechSpec | null {
  if (!id) return null;
  return RESEARCH_TECHS.find((t) => t.id === id) ?? null;
}

export function getDockingModifiers(unlockedTechIds: ResearchTechId[]): {
  radiusMultiplier: number;
  maxRelSpeedKmS: number;
  pumpRateMultiplier: number;
  crossStageFill: boolean;
  magneticDamping: number;
} {
  const hasAutoDock = unlockedTechIds.includes('auto_docking');
  const hasFastPumps = unlockedTechIds.includes('fast_pumps');
  const hasCrossStage = unlockedTechIds.includes('cross_stage_transfer');

  return {
    radiusMultiplier: hasAutoDock ? 1.35 : 1.0,
    maxRelSpeedKmS: hasAutoDock ? 1.05 : 0.65,
    pumpRateMultiplier: hasFastPumps ? 2.0 : 1.0,
    crossStageFill: hasCrossStage,
    magneticDamping: hasAutoDock ? 0.14 : 0.085,
  };
}

export function canUnlockStation(
  stationId: FuelStationId,
  progression: UserProgression
): { ok: boolean; reason: string | null } {
  const spec = getFuelStationById(stationId);
  if (!spec) return { ok: false, reason: 'Unknown station' };
  if (progression.unlockedStationIds.includes(stationId)) {
    return { ok: false, reason: 'Already deployed' };
  }
  if (
    spec.prerequisiteStationId &&
    !progression.unlockedStationIds.includes(spec.prerequisiteStationId)
  ) {
    const pre = getFuelStationById(spec.prerequisiteStationId);
    return { ok: false, reason: `Deploy ${pre?.shortName ?? spec.prerequisiteStationId} first` };
  }
  if (progression.researchPoints < spec.costRp) {
    return {
      ok: false,
      reason: `Need ${spec.costRp - progression.researchPoints} more RP`,
    };
  }
  return { ok: true, reason: null };
}

export function canUnlockTech(
  techId: ResearchTechId,
  progression: UserProgression
): { ok: boolean; reason: string | null } {
  const spec = getResearchTechById(techId);
  if (!spec) return { ok: false, reason: 'Unknown tech' };
  if (progression.unlockedTechIds.includes(techId)) {
    return { ok: false, reason: 'Already researched' };
  }
  if (progression.researchPoints < spec.costRp) {
    return {
      ok: false,
      reason: `Need ${spec.costRp - progression.researchPoints} more RP`,
    };
  }
  return { ok: true, reason: null };
}

const OUTER_BODIES: CelestialBodyId[] = [
  'mars',
  'venus',
  'mercury',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

/**
 * Calculates Research Points (RP) earned from a completed or ended flight.
 * Rewards real milestones and planetary exploration, plus steady telemetry RP
 * on repeat flights so players always progress toward expanding their network.
 */
export function calculateFlightResearchReward(
  summary: FlightSummary,
  milestones: FlightMilestones,
  prevProgression: UserProgression
): ResearchRewardBreakdown {
  const lines: ResearchRewardLine[] = [];

  if (!milestones.launched && summary.maxAltitudeKm < 50) {
    return { totalRp: 0, lines: [] };
  }

  // 1. Flight telemetry base (even partial/sub-orbital flights gather useful engineering data)
  if (summary.maxAltitudeKm >= 250) {
    const altRp = milestones.clearedAtmo ? 15 : 8;
    lines.push({
      label: milestones.clearedAtmo ? 'Karman Atmosphere Telemetry' : 'High-Altitude Flight Data',
      rp: altRp,
    });
  } else {
    lines.push({ label: 'Launch Telemetry Sample', rp: 5 });
  }

  // 2. Stable Earth Orbit
  if (milestones.reachedOrbit) {
    lines.push({ label: 'Earth Orbital Flight Data', rp: 40 });
  }

  // 3. Reentry / Safe Recovery / Crew Abort
  if (milestones.survivedReentryHeat) {
    lines.push({ label: 'Thermal Shield Plasma Data', rp: 20 });
  }
  if (milestones.splashedDown) {
    lines.push({ label: 'Safe Capsule Recovery', rp: 25 });
  } else if (milestones.crewAbortedSafely) {
    lines.push({ label: 'LES Abort Safety Telemetry', rp: 20 });
  }

  // 4. Lunar Exploration
  if (milestones.reachedMoonSoi) {
    lines.push({ label: 'Trans-Lunar Navigation Data', rp: 55 });
  }
  if (milestones.reachedLunarOrbit) {
    lines.push({ label: 'Lunar Orbit Survey', rp: 75 });
  }
  if (milestones.landedMoon) {
    lines.push({ label: 'Lunar Surface Core Samples', rp: 110 });
  }

  // 5. Interplanetary Discoveries & Deep-Space Science
  for (const bodyId of OUTER_BODIES) {
    const visited = milestones.flybyBodies.includes(bodyId);
    const orbited = milestones.orbitBodies.includes(bodyId);
    const landed = milestones.landedBodies.includes(bodyId);
    const prevStamp = prevProgression.passport[bodyId];
    const bodyLabel = bodyId.charAt(0).toUpperCase() + bodyId.slice(1);

    if (landed) {
      const firstBonus = prevStamp?.landed ? 0 : 40;
      lines.push({
        label: `${bodyLabel} Surface Expedition${firstBonus > 0 ? ' (First!)' : ''}`,
        rp: 120 + firstBonus,
      });
    } else if (orbited) {
      const firstBonus = prevStamp?.orbit ? 0 : 35;
      lines.push({
        label: `${bodyLabel} Orbital Recon${firstBonus > 0 ? ' (First!)' : ''}`,
        rp: 90 + firstBonus,
      });
    } else if (visited) {
      const firstBonus = prevStamp?.flyby ? 0 : 30;
      lines.push({
        label: `${bodyLabel} Flyby Telemetry${firstBonus > 0 ? ' (First!)' : ''}`,
        rp: 70 + firstBonus,
      });
    }
  }

  // 6. Daily Hidden Relic Discovery Bonus
  if (milestones.eggDiscovered) {
    lines.push({ label: 'Deep-Space Anomaly Scan', rp: 85 });
  }

  // 7. Newly Completed Career Contract Bonus
  if (
    summary.careerContractCompleted &&
    summary.careerContractId &&
    !prevProgression.completedContractIds.includes(summary.careerContractId)
  ) {
    lines.push({ label: 'Career Contract Research Grant', rp: 75 });
  }

  // Cap single-flight RP cleanly
  const totalRp = Math.min(
    1200,
    lines.reduce((acc, item) => acc + item.rp, 0)
  );
  return { totalRp, lines };
}
