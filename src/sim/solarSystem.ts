import type { CelestialBodyId } from '../types/game';

export const WORLD_SCALE = 3.2;
const s = (v: number): number => Math.round(v * WORLD_SCALE);

export const G_CONST = 0.5;
export const EARTH_RADIUS = s(2200); // 7,040 km
export const EARTH_MASS = s(435_600); // 1,393,920 (iso-velocity mass scaling: v = sqrt(GM/r) unchanged)
export const ATMO_HEIGHT = s(1200); // 3,840 km

export const MOON_RADIUS = s(400); // 1,280 km
export const MOON_MASS = s(5_550); // 17,760
export const MOON_ORBIT_R = s(13_200); // 42,240 km
export const MOON_ANGULAR_VEL = 0.000047 / WORLD_SCALE;
export const MOON_SOI = s(5_280); // 16,896 km

export const SUN_RADIUS = s(14_300); // 45,760 km
export const SUN_MASS = s(8_712_000); // 27,878,400

export const EARTH_IDX = 0;
export const MOON_IDX = 1;
export const SUN_IDX = 2;
export const MERCURY_IDX = 3;
export const VENUS_IDX = 4;
export const MARS_IDX = 5;
export const JUPITER_IDX = 6;
export const SATURN_IDX = 7;
export const URANUS_IDX = 8;
export const NEPTUNE_IDX = 9;

export type BodyKind = 'star' | 'rocky' | 'moon' | 'gas' | 'ice';

export interface CelestialBody {
  idx: number;
  id: CelestialBodyId;
  name: string;
  kind: BodyKind;
  parentIdx: number | null; // null = Sun at origin, 2 = orbits Sun, 0 = orbits Earth
  orbitRadius: number;
  orbitAngle: number;
  angularVel: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  soi: number;
  atmoHeight: number;
  atmoDensity: number; // Relative to Earth = 1.0
  atmoColor: string;
  landable: boolean;
  hasParachuteAtmo: boolean;
  color: string;
  accentColor: string;
  ringInner?: number; // Multiplier of radius
  ringOuter?: number;
  ringColor?: string;
}

function keplerAngularVel(parentMass: number, orbitRadius: number): number {
  if (orbitRadius <= 0) return 0;
  return Math.sqrt((G_CONST * parentMass) / (orbitRadius * orbitRadius * orbitRadius));
}

export function createSolarSystemBodies(moonStartAngle: number): CelestialBody[] {
  const earthOrbitR = s(136_400);
  const mercuryOrbitR = s(48_400);
  const venusOrbitR = s(83_600);
  const marsOrbitR = s(202_400);
  const jupiterOrbitR = s(325_600);
  const saturnOrbitR = s(479_600);
  const uranusOrbitR = s(638_000);
  const neptuneOrbitR = s(803_000);

  const bodies: CelestialBody[] = [
    {
      idx: EARTH_IDX,
      id: 'earth',
      name: 'Earth',
      kind: 'rocky',
      parentIdx: SUN_IDX,
      orbitRadius: earthOrbitR,
      orbitAngle: 0,
      angularVel: keplerAngularVel(SUN_MASS, earthOrbitR),
      px: earthOrbitR,
      py: 0,
      vx: 0,
      vy: 0,
      radius: EARTH_RADIUS,
      mass: EARTH_MASS,
      soi: s(23_760),
      atmoHeight: ATMO_HEIGHT,
      atmoDensity: 1.0,
      atmoColor: 'rgba(56, 189, 248, 0.34)',
      landable: true,
      hasParachuteAtmo: true,
      color: '#2563EB',
      accentColor: '#38BDF8',
    },
    {
      idx: MOON_IDX,
      id: 'moon',
      name: 'Moon',
      kind: 'moon',
      parentIdx: EARTH_IDX,
      orbitRadius: MOON_ORBIT_R,
      orbitAngle: moonStartAngle,
      angularVel: MOON_ANGULAR_VEL,
      px: earthOrbitR + Math.cos(moonStartAngle) * MOON_ORBIT_R,
      py: Math.sin(moonStartAngle) * MOON_ORBIT_R,
      vx: 0,
      vy: 0,
      radius: MOON_RADIUS,
      mass: MOON_MASS,
      soi: MOON_SOI,
      atmoHeight: 0,
      atmoDensity: 0,
      atmoColor: 'rgba(148, 163, 184, 0)',
      landable: true,
      hasParachuteAtmo: false,
      color: '#CBD5E1',
      accentColor: '#94A3B8',
    },
    {
      idx: SUN_IDX,
      id: 'sun',
      name: 'Sun',
      kind: 'star',
      parentIdx: null,
      orbitRadius: 0,
      orbitAngle: 0,
      angularVel: 0,
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: SUN_RADIUS,
      mass: SUN_MASS,
      soi: Number.POSITIVE_INFINITY,
      atmoHeight: s(6_160),
      atmoDensity: 1.5,
      atmoColor: 'rgba(251, 191, 36, 0.45)',
      landable: false,
      hasParachuteAtmo: false,
      color: '#FBBF24',
      accentColor: '#F97316',
    },
    {
      idx: MERCURY_IDX,
      id: 'mercury',
      name: 'Mercury',
      kind: 'rocky',
      parentIdx: SUN_IDX,
      orbitRadius: mercuryOrbitR,
      orbitAngle: -1.9,
      angularVel: keplerAngularVel(SUN_MASS, mercuryOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(920),
      mass: s(38_720),
      soi: s(7_480),
      atmoHeight: 0,
      atmoDensity: 0,
      atmoColor: 'rgba(168, 162, 158, 0)',
      landable: true,
      hasParachuteAtmo: false,
      color: '#A8A29E',
      accentColor: '#78716C',
    },
    {
      idx: VENUS_IDX,
      id: 'venus',
      name: 'Venus',
      kind: 'rocky',
      parentIdx: SUN_IDX,
      orbitRadius: venusOrbitR,
      orbitAngle: -0.78,
      angularVel: keplerAngularVel(SUN_MASS, venusOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(2_020),
      mass: s(203_280),
      soi: s(14_960),
      atmoHeight: s(1_360),
      atmoDensity: 1.45,
      atmoColor: 'rgba(251, 191, 36, 0.42)',
      landable: true,
      hasParachuteAtmo: true,
      color: '#EAB308',
      accentColor: '#FDE68A',
    },
    {
      idx: MARS_IDX,
      id: 'mars',
      name: 'Mars',
      kind: 'rocky',
      parentIdx: SUN_IDX,
      orbitRadius: marsOrbitR,
      orbitAngle: 0.66, // Positioned near an Earth->Mars Hohmann launch window!
      angularVel: keplerAngularVel(SUN_MASS, marsOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(1_360),
      mass: s(87_120),
      soi: s(13_640),
      atmoHeight: s(620),
      atmoDensity: 0.35,
      atmoColor: 'rgba(251, 146, 60, 0.32)',
      landable: true,
      hasParachuteAtmo: true,
      color: '#EA580C',
      accentColor: '#FB923C',
    },
    {
      idx: JUPITER_IDX,
      id: 'jupiter',
      name: 'Jupiter',
      kind: 'gas',
      parentIdx: SUN_IDX,
      orbitRadius: jupiterOrbitR,
      orbitAngle: 1.32,
      angularVel: keplerAngularVel(SUN_MASS, jupiterOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(6_160),
      mass: s(1_548_800),
      soi: s(42_900),
      atmoHeight: s(2_420),
      atmoDensity: 1.35,
      atmoColor: 'rgba(217, 119, 6, 0.34)',
      landable: false,
      hasParachuteAtmo: false,
      color: '#D97706',
      accentColor: '#FDE68A',
    },
    {
      idx: SATURN_IDX,
      id: 'saturn',
      name: 'Saturn',
      kind: 'gas',
      parentIdx: SUN_IDX,
      orbitRadius: saturnOrbitR,
      orbitAngle: -2.28,
      angularVel: keplerAngularVel(SUN_MASS, saturnOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(5_170),
      mass: s(1_016_400),
      soi: s(36_300),
      atmoHeight: s(2_090),
      atmoDensity: 1.15,
      atmoColor: 'rgba(234, 179, 8, 0.28)',
      landable: false,
      hasParachuteAtmo: false,
      color: '#EAB308',
      accentColor: '#FEF08A',
      ringInner: 1.32,
      ringOuter: 2.38,
      ringColor: 'rgba(234, 199, 132, 0.72)',
    },
    {
      idx: URANUS_IDX,
      id: 'uranus',
      name: 'Uranus',
      kind: 'ice',
      parentIdx: SUN_IDX,
      orbitRadius: uranusOrbitR,
      orbitAngle: 2.65,
      angularVel: keplerAngularVel(SUN_MASS, uranusOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(3_410),
      mass: s(459_800),
      soi: s(26_400),
      atmoHeight: s(1_540),
      atmoDensity: 1.0,
      atmoColor: 'rgba(34, 211, 238, 0.28)',
      landable: false,
      hasParachuteAtmo: false,
      color: '#22D3EE',
      accentColor: '#A5F3FC',
      ringInner: 1.36,
      ringOuter: 1.72,
      ringColor: 'rgba(165, 243, 252, 0.34)',
    },
    {
      idx: NEPTUNE_IDX,
      id: 'neptune',
      name: 'Neptune',
      kind: 'ice',
      parentIdx: SUN_IDX,
      orbitRadius: neptuneOrbitR,
      orbitAngle: -0.95,
      angularVel: keplerAngularVel(SUN_MASS, neptuneOrbitR),
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      radius: s(3_300),
      mass: s(493_680),
      soi: s(27_500),
      atmoHeight: s(1_540),
      atmoDensity: 1.0,
      atmoColor: 'rgba(59, 130, 246, 0.32)',
      landable: false,
      hasParachuteAtmo: false,
      color: '#2563EB',
      accentColor: '#60A5FA',
    },
  ];

  syncAllBodiesKinematics(bodies);
  return bodies;
}

/**
 * Updates analytic position & velocity for Sun, all 8 planets, and the Moon.
 * Must process heliocentric planets first so the Moon reads updated Earth coords.
 */
export function syncAllBodiesKinematics(bodies: CelestialBody[]): void {
  // Sun stays fixed at (0, 0)
  const sun = bodies[SUN_IDX];
  sun.px = 0;
  sun.py = 0;
  sun.vx = 0;
  sun.vy = 0;

  // All planets orbiting the Sun
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.parentIdx !== SUN_IDX) continue;
    const c = Math.cos(b.orbitAngle);
    const s = Math.sin(b.orbitAngle);
    b.px = c * b.orbitRadius;
    b.py = s * b.orbitRadius;
    const speed = b.orbitRadius * b.angularVel;
    b.vx = -s * speed;
    b.vy = c * speed;
  }

  // Moon orbiting Earth
  const earth = bodies[EARTH_IDX];
  const moon = bodies[MOON_IDX];
  const mc = Math.cos(moon.orbitAngle);
  const ms = Math.sin(moon.orbitAngle);
  moon.px = earth.px + mc * moon.orbitRadius;
  moon.py = earth.py + ms * moon.orbitRadius;
  const moonRelSpeed = moon.orbitRadius * moon.angularVel;
  moon.vx = earth.vx - ms * moonRelSpeed;
  moon.vy = earth.vy + mc * moonRelSpeed;
}

export function advanceBodiesByDt(bodies: CelestialBody[], dt: number): void {
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.angularVel !== 0) {
      b.orbitAngle += b.angularVel * dt;
    }
  }
  syncAllBodiesKinematics(bodies);
}

/**
 * Ordered list for Solar Map navigation bar (Sun outward to Neptune).
 */
export const SOLAR_MAP_ORDER: CelestialBodyId[] = [
  'sun',
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];
