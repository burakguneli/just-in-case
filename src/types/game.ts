import type {
  AlienShipClass,
  CharacterOriginType,
  CharacterPersonalRequest,
  CharacterPortraitSpec,
} from '../sim/alienPersonas';

export type FlightMode = 'DAILY' | 'CAREER' | 'SANDBOX';

export type SandboxStartPreset =
  | 'LAUNCHPAD'
  | 'EARTH_ORBIT'
  | 'LUNAR_DESCENT'
  | 'SOLAR_ORBIT'
  | 'MARS_ORBIT';

export type SasMode = 'FREE' | 'PROGRADE' | 'RETROGRADE' | 'RADIAL_OUT' | 'TARGET';

export type FlightKitId = 'STANDARD' | 'PRECISION_RCS' | 'ABLATIVE_SHIELD' | 'HIGH_ISP';

export type CelestialBodyId =
  | 'earth'
  | 'moon'
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type CameraFocusMode = 'ROCKET' | 'ORBIT_VIEW' | 'SOLAR_MAP' | CelestialBodyId;

export type MissionArchetype =
  | 'HIDDEN_SIGNAL'
  | 'LEO_PRECISION'
  | 'LUNAR_FLYBY'
  | 'LUNAR_ORBIT'
  | 'LUNAR_LANDING'
  | 'FUEL_CHALLENGE'
  | 'RECOVERY_DRILL';

export type EasterEggSpriteKind =
  | 'VOYAGER'
  | 'GOLF_BALL'
  | 'MONOLITH'
  | 'GUITAR'
  | 'SPUTNIK'
  | 'ROADSTER'
  | 'PRISM'
  | 'PROBE'
  | 'CRYSTAL';

export type DailyIntelUnlockSource = 'ALIEN' | null;

export type {
  AlienShipClass,
  CharacterOriginType,
  CharacterPersonalRequest,
  CharacterPortraitSpec,
};

export interface DailyAlienShipSpec {
  slot: 0 | 1 | 2;
  personaId: string;
  originType: CharacterOriginType;
  originLabel: string;
  captainName: string;
  shipName: string;
  speciesTitle: string;
  callsign: string;
  shipClass: AlienShipClass;
  accentColor: string;
  initialMood: number;
  bio: string;
  grumpyQuirk: string;
  openingGreeting: string;
  personalRequest: CharacterPersonalRequest;
  portrait: CharacterPortraitSpec;
  bodyId: CelestialBodyId;
  bodyName: string;
  orbitAltitudeKm: number;
  startAngleRad: number;
  commsRadiusKm: number;
  tipNumber: string;
  tipTitle: string;
  tipRewardSummary: string;
}

export interface AlienShipRuntime {
  spec: DailyAlienShipSpec;
  bodyIdx: number;
  orbitRadius: number;
  orbitAngle: number;
  angularVel: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
}

export interface AlienShipTelemetry {
  slot: 0 | 1 | 2;
  personaId: string;
  captainName: string;
  shipName: string;
  callsign: string;
  shipClass: AlienShipClass;
  accentColor: string;
  bodyId: CelestialBodyId;
  bodyName: string;
  commsRadiusKm: number;
  distanceKm: number;
  inCommsRange: boolean;
  locationRevealed: boolean;
  convinced: boolean;
  bearingRad: number;
}

export interface AlienCommsTelemetry {
  active: boolean;
  ships: AlienShipTelemetry[];
  nearestInRangeSlot: 0 | 1 | 2 | null;
  targetedSlot: 0 | 1 | 2 | null;
}

export interface DailyEasterEggSpec {
  id: string;
  codename: string;
  artifactName: string;
  spriteKind: EasterEggSpriteKind;
  bodyId: CelestialBodyId;
  bodyName: string;
  orbitAltitudeKm: number;
  orbitZoneLabel: string;
  startAngleRad: number;
  captureRadiusKm: number;
  accentColor: string;
  lore: string;
}

export interface DailyClueProgress {
  dateKey: string;
  decodedClues: [boolean, boolean, boolean];
  revealedStops: [boolean, boolean, boolean];
  convincedAliens: [boolean, boolean, boolean];
}

export interface EasterEggRuntime {
  spec: DailyEasterEggSpec;
  bodyIdx: number;
  orbitRadius: number;
  orbitAngle: number;
  angularVel: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
}

export interface EasterEggTelemetry {
  active: boolean;
  codename: string;
  discovered: boolean;
  artifactName: string | null;
  lore: string | null;
  radarActive: boolean;
  distanceKm: number | null;
  signalStrengthPct: number;
  bearingRad: number | null;
  cluesDecodedCount: number;
  inHostSoi: boolean;
}

export type CrashCause =
  | 'MAX_Q_SHEAR'
  | 'REENTRY_HEAT'
  | 'CHUTE_RIP'
  | 'HARD_SPLASHDOWN'
  | 'HARD_LANDING_SPEED'
  | 'LANDING_TILT'
  | 'NO_LEGS'
  | 'SOLAR_CORONA'
  | 'GAS_GIANT_PRESSURE'
  | 'SURFACE_IMPACT';

export interface CrashDiagnosis {
  cause: CrashCause;
  title: string;
  telemetryDetail: string;
  tip: string;
  wasAscentFailure: boolean;
}

export interface CockpitAlert {
  id: string;
  label: string;
  tone: 'warning' | 'critical';
}

export type FuelStationId =
  | 'leo_depot'
  | 'lunar_gateway'
  | 'tranquility_pad'
  | 'ares_tanker'
  | 'olympus_pad'
  | 'venus_skimmer'
  | 'jovian_depot';

export type FuelStationKind = 'ORBITAL' | 'SURFACE';

export type ResearchTechId = 'auto_docking' | 'fast_pumps' | 'cross_stage_transfer';

export interface FuelStationSpec {
  id: FuelStationId;
  name: string;
  shortName: string;
  kind: FuelStationKind;
  bodyId: CelestialBodyId;
  orbitAltitudeKm?: number;
  startAngleRad: number;
  surfaceAngleRad?: number;
  costRp: number;
  prerequisiteStationId: FuelStationId | null;
  prerequisiteBodyVisited?: CelestialBodyId | null;
  description: string;
  accentColor: string;
}

export interface ResearchTechSpec {
  id: ResearchTechId;
  name: string;
  shortName: string;
  costRp: number;
  description: string;
  effectBadge: string;
}

export interface FuelStationRuntime {
  id: FuelStationId;
  name: string;
  shortName: string;
  kind: FuelStationKind;
  bodyIdx: number;
  bodyId: CelestialBodyId;
  orbitRadius: number;
  orbitAngle: number;
  angularVel: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  dockRadius: number;
  accentColor: string;
  cooldownTicks: number;
}

export type DockingState = 'NONE' | 'APPROACH_FAST' | 'DOCKED_FUELING' | 'TANK_FULL';

export interface DockingTelemetry {
  state: DockingState;
  stationId: FuelStationId | null;
  stationName: string | null;
  stationKind: FuelStationKind | null;
  distanceKm: number | null;
  relSpeedKmS: number | null;
  maxDockSpeedKmS: number;
  dockRadiusKm: number;
  activeStageFuelPct: number;
  refuelCountThisFlight: number;
}

export interface ResearchRewardLine {
  label: string;
  rp: number;
}

export interface ResearchRewardBreakdown {
  totalRp: number;
  lines: ResearchRewardLine[];
}

export interface TargetNavTelemetry {
  targetId: CelestialBodyId | null;
  targetStationId: FuelStationId | null;
  targetAlienSlot: 0 | 1 | 2 | null;
  targetName: string | null;
  distanceKm: number | null;
  relSpeedKmS: number | null;
  phaseAngleDeg: number | null;
  idealPhaseAngleDeg: number | null;
  phaseDeltaDeg: number | null;
  transferWindowOpen: boolean;
  closestApproachKm: number | null;
  bearingRad: number | null;
}

export interface PassportStamp {
  flyby: boolean;
  orbit: boolean;
  landed: boolean;
  flagged: boolean;
}

export interface CodexEntry {
  personaId: string;
  timesMet: number;
  convinced: boolean;
  requestSolved: boolean;
  firstMetDate: string; // YYYY-MM-DD
}

export interface UserProgression {
  completedContractIds: string[];
  passport: Partial<Record<CelestialBodyId, PassportStamp>>;
  codex: Record<string, CodexEntry>;
  activeKitId: FlightKitId;
  totalAbortsSaved: number;
  researchPoints: number;
  totalResearchEarned: number;
  unlockedStationIds: FuelStationId[];
  unlockedTechIds: ResearchTechId[];
  updatedAt?: unknown;
}

export interface CareerContract {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  briefing: string;
  targetBodyId: CelestialBodyId | null;
  unlockKitId?: FlightKitId;
  unlockLabel?: string;
  objectives: { id: string; label: string }[];
}

export interface DailyMission {
  dateKey: string; // YYYY-MM-DD (UTC)
  missionNumber: number;
  archetype: MissionArchetype;
  title: string;
  subtitle: string;
  briefing: string;
  hadfieldTip: string;
  moonStartAngle: number;
  atmoMultiplier: number; // 0.85 - 1.25
  fuelMultiplier: number; // 0.85 - 1.15
  targetOrbitKm: number; // e.g., 1750
  targetOrbitToleranceKm: number; // e.g., 260
  targetMoonAltKm: number; // e.g., 600
  recoveryTargetAngle: number; // Earth angle in radians
  noSasBonus: boolean;
  easterEgg?: DailyEasterEggSpec;
  alienShips?: [DailyAlienShipSpec, DailyAlienShipSpec, DailyAlienShipSpec];
  objectives: {
    id: string;
    label: string;
    points: number;
  }[];
}

export interface StageConfig {
  id: 0 | 1 | 2;
  name: string;
  shortName: string;
  maxFuel: number;
  thrustPower: number;
  dryMass: number;
  fuelMassPerUnit: number;
  fuelBurnRate: number;
}

export interface DebrisPiece {
  type: 'SRB_LEFT' | 'SRB_RIGHT' | 'CORE' | 'LES_TOWER';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  rot: number;
}

export interface SpectatorBoat {
  angle: number;
  alive: boolean;
}

export interface BoatFireworkShell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  maxFuse: number;
  color: string;
  secondaryColor: string;
  style: 'chrysanthemum' | 'double_ring' | 'willow';
  trail: Array<{ x: number; y: number }>;
}

export interface BoatFireworkSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  drag: number;
  gravity: number;
  twinkle: boolean;
}

export interface BoatFireworkFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  size: number;
  type: 'fire' | 'spark' | 'debris';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  frame: number;
  maxRadius: number;
}

export interface OrbitTelemetry {
  primary: number; // Index into engine.bodies (0 = Earth, 1 = Moon, 2 = Sun, 3..9 = planets)
  primaryId: CelestialBodyId;
  primaryName: string;
  r: number;
  altitudeKm: number;
  speed: number;
  vCircular: number;
  speedRatio: number;
  isBound: boolean;
  periapsisKm: number;
  apoapsisKm: number;
  eccentricity: number;
  distToMoonSurfaceKm: number;
  timeToApoapsisSec: number | null;
  timeToPeriapsisSec: number | null;
}

export type AtmosphereBand = 'VAC' | 'THIN' | 'MID' | 'DENSE';

export interface AttitudeTelemetry {
  rocketAngleRad: number;
  localUpAngleRad: number;
  progradeAngleRad: number | null;
  targetAngleRad: number | null;
  recommendedPitchAngleRad: number | null;
  anomalyAngleRad: number | null;
  atmosphereBand: AtmosphereBand;
  atmospherePct: number;
}

export interface FlightMilestones {
  launched: boolean;
  clearedAtmo: boolean;
  reachedOrbit: boolean;
  hitTargetOrbit: boolean;
  reachedMoonSoi: boolean;
  reachedLunarOrbit: boolean;
  landedMoon: boolean;
  plantedFlag: boolean;
  splashedDown: boolean;
  hitRecoveryZone: boolean;
  usedSas: boolean;
  maxAltitudeKm: number;
  minMoonDistKm: number;
  bestOrbitErrorKm: number;
  survivedReentryHeat: boolean;
  crewAbortedSafely: boolean;
  eggDiscovered: boolean;
  reachedEggBodySoi: boolean;
  flybyBodies: CelestialBodyId[];
  orbitBodies: CelestialBodyId[];
  landedBodies: CelestialBodyId[];
  flaggedBodies: CelestialBodyId[];
}

export interface ScoreBreakdown {
  total: number;
  primaryPoints: number;
  fuelPoints: number;
  returnPoints: number;
  safetyPoints: number;
  firstTryBonus: number;
  outcome: 'COMPLETE' | 'PARTIAL' | 'CRASHED';
  summaryLines: { label: string; points: number; max: number }[];
}

export interface GhostTrajectory {
  id: string;
  userId: string;
  callsign: string;
  avatarColor: string;
  score: number;
  outcome: 'COMPLETE' | 'PARTIAL' | 'CRASHED';
  coords: number[]; // Flat [dx0, dy0, dx1, dy1, ...] relative to Earth center
  visible: boolean;
}

export interface FlightSummary {
  missionDate: string;
  missionNumber: number;
  missionTitle: string;
  mode: FlightMode;
  attemptNumber: number;
  score: ScoreBreakdown;
  fuelRemainingPct: number;
  maxAltitudeKm: number;
  minMoonDistKm: number;
  reachedOrbit: boolean;
  reachedMoonSoi: boolean;
  landedMoon: boolean;
  splashedDown: boolean;
  boatsSafe: number;
  ghostCoords: number[];
  flightTimeSec: number;
  crashDiagnosis?: CrashDiagnosis | null;
  crewAbortedSafely?: boolean;
  peakHeatLoadPct?: number;
  careerContractId?: string | null;
  careerContractCompleted?: boolean;
  refuelsCompleted?: number;
  researchEarned?: ResearchRewardBreakdown;
  eggDiscovered?: boolean;
  cluesDecoded?: number;
  discoveredArtifactName?: string | null;
  discoveredArtifactLore?: string | null;
  eggCodename?: string | null;
}

export interface HUDTelemetrySnapshot {
  mode: FlightMode;
  attemptNumber: number;
  hasLaunched: boolean;
  hasLandedEarth: boolean;
  hasLandedMoon: boolean;
  landedBodyName: string | null;
  isExploding: boolean;
  isPaused: boolean;
  timeWarp: number;
  currentStage: 0 | 1 | 2;
  stageFuels: [number, number, number];
  stageMaxFuels: [number, number, number];
  totalFuelPct: number;
  stageDeltaV: [number, number, number];
  totalDeltaV: number;
  throttle: number;
  ignitionLatched: boolean;
  sasMode: SasMode;
  activeKitId: FlightKitId;
  activeContractId: string | null;
  landingLegsDeployed: boolean;
  parachuteDeployed: boolean;
  canDeployChutes: boolean;
  safeLandingSpeed: number;
  safeLandingTiltDeg: number;
  atmoDrag: number;
  heatLevel: number;
  heatLoadPct: number;
  peakHeatLoadPct: number;
  heatShieldAligned: boolean;
  lesArmed: boolean;
  lesActive: boolean;
  lesJettisoned: boolean;
  crewAbortedSafely: boolean;
  autoCamera: boolean;
  autoZoom: boolean;
  freePan: boolean;
  cameraFocus: CameraFocusMode;
  targetNav: TargetNavTelemetry;
  boatsAlive: number;
  totalBoats: number;
  missionElapsedSec: number;
  orbit: OrbitTelemetry;
  milestones: FlightMilestones;
  statusLabel: string;
  statusTone: 'nominal' | 'warning' | 'critical' | 'lunar' | 'complete';
  quote: string;
  stageEmptyWarning: boolean;
  zoom: number;
  twr: number;
  verticalSpeed: number;
  horizontalSpeed: number;
  lunarTiltDeg: number;
  lunarRadarActive: boolean;
  landingTargetName: string;
  sandboxPreset: SandboxStartPreset;
  visitedBodies: string[];
  dynamicPressureQ: number;
  aoaDeg: number;
  crosswindShear: number;
  recommendedPitchDeg: number | null;
  ascentCue: {
    label: string;
    tone: 'info' | 'warning' | 'critical';
  } | null;
  cockpitAlerts: CockpitAlert[];
  crashDiagnosis: CrashDiagnosis | null;
  docking: DockingTelemetry;
  activeStationsCount: number;
  availableStationTargets: {
    id: FuelStationId;
    name: string;
    shortName: string;
    bodyId: CelestialBodyId;
    kind: FuelStationKind;
  }[];
  attitude: AttitudeTelemetry;
  easterEgg: EasterEggTelemetry;
  alienComms: AlienCommsTelemetry;
}

// ---- Firestore Document Models ----
export interface UserProfileDoc {
  userId: string;
  callsign: string;
  avatarColor: string;
  streak: number;
  bestStreak: number;
  totalScore: number;
  flightsCompleted: number;
  lastMissionDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserMembershipDoc {
  userId: string;
  leagueId: string;
  leagueName: string;
  code: string;
  role: 'owner' | 'member';
  joinedAt?: unknown;
}

export interface LeagueDoc {
  leagueId: string;
  name: string;
  description: string;
  code: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeagueMemberDoc {
  userId: string;
  leagueId: string;
  callsign: string;
  avatarColor: string;
  role: 'owner' | 'member';
  totalScore: number;
  bestDailyScore: number;
  flightsCount: number;
  streak: number;
  lastMissionDate: string;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface FlightRecordDoc {
  id?: string;
  userId: string;
  leagueId: string;
  isPublic: boolean;
  missionDate: string;
  missionNumber: number;
  missionTitle: string;
  callsign: string;
  avatarColor: string;
  score: number;
  attemptNumber: number;
  fuelRemainingPct: number;
  maxAltitudeKm: number;
  minMoonDistKm: number;
  reachedOrbit: boolean;
  reachedMoonSoi: boolean;
  landedMoon: boolean;
  splashedDown: boolean;
  boatsSafe: number;
  outcome: 'COMPLETE' | 'PARTIAL' | 'CRASHED';
  ghostCoords: number[];
  eggDiscovered?: boolean;
  cluesDecoded?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProgressionDoc {
  userId: string;
  completedContractIds: string[];
  passportJson: string[]; // Compact bounded tokens like "moon:orbit", "mars:landed" (strictly validated in Firestore rules)
  codexJson?: string[]; // Compact bounded tokens like "human_turkish_kemal:2:1:2026-12-30" (<= 48 entries)
  activeKitId: FlightKitId;
  totalAbortsSaved: number;
  researchPoints: number;
  totalResearchEarned: number;
  unlockedStationIds: FuelStationId[];
  unlockedTechIds: ResearchTechId[];
  createdAt?: unknown;
  updatedAt?: unknown;
}
