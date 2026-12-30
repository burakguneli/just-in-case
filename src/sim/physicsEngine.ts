import type {
  AlienCommsTelemetry,
  AlienShipRuntime,
  AlienShipTelemetry,
  AtmosphereBand,
  AttitudeTelemetry,
  BoatFireworkFlash,
  BoatFireworkShell,
  BoatFireworkSpark,
  CameraFocusMode,
  CelestialBodyId,
  CockpitAlert,
  CrashDiagnosis,
  DailyMission,
  DebrisPiece,
  DockingState,
  DockingTelemetry,
  EasterEggRuntime,
  EasterEggTelemetry,
  ExplosionParticle,
  FlightKitId,
  FlightMilestones,
  FlightMode,
  FlightSummary,
  FuelStationId,
  FuelStationRuntime,
  HUDTelemetrySnapshot,
  OrbitTelemetry,
  ResearchTechId,
  SandboxStartPreset,
  SasMode,
  ShockwaveRing,
  SpectatorBoat,
  StageConfig,
  TargetNavTelemetry,
} from '../types/game';
import { evaluateFlightScore } from './dailyMission';
import { getDecodedCluesCount } from './easterEggs';
import { evaluateContractObjectives, getContractById } from './careerProgression';
import { getDockingModifiers, getFuelStationById } from './fuelStations';
import { FlightAudioEngine } from './audioEngine';
import {
  ATMO_HEIGHT,
  EARTH_IDX,
  EARTH_MASS,
  EARTH_RADIUS,
  G_CONST,
  MARS_IDX,
  MOON_ANGULAR_VEL,
  MOON_IDX,
  MOON_MASS,
  MOON_ORBIT_R,
  MOON_RADIUS,
  MOON_SOI,
  SUN_IDX,
  SUN_MASS,
  WORLD_SCALE,
  advanceBodiesByDt,
  createSolarSystemBodies,
  syncAllBodiesKinematics,
  type CelestialBody,
} from './solarSystem';

export {
  ATMO_HEIGHT,
  EARTH_IDX,
  EARTH_MASS,
  EARTH_RADIUS,
  G_CONST,
  MOON_ANGULAR_VEL,
  MOON_IDX,
  MOON_MASS,
  MOON_ORBIT_R,
  MOON_RADIUS,
  MOON_SOI,
  SUN_IDX,
  SUN_MASS,
  WORLD_SCALE,
  type CelestialBody,
};

export const WARP_LEVELS = [0.25, 0.5, 1, 2, 5, 10, 25, 50, 200, 500, 1500] as const;
export const SLOW_MO_QUARTER_INDEX = 0;
export const SLOW_MO_HALF_INDEX = 1;
export const NORMAL_WARP_INDEX = 2;

export const STAGE_CONFIGS: [StageConfig, StageConfig, StageConfig] = [
  {
    id: 0,
    name: 'Stage 1 · Side Boosters',
    shortName: 'Boosters',
    maxFuel: 1365,
    // Heavy Saturn-V style ~73s booster liftoff: Pad TWR ~1.04–1.09x (iso-velocity scaled by 1/WORLD_SCALE)
    thrustPower: 0.219 / WORLD_SCALE,
    dryMass: 3.68,
    fuelMassPerUnit: 0.00068,
    fuelBurnRate: 1.0 / WORLD_SCALE,
  },
  {
    id: 1,
    name: 'Stage 2 · Main Tank',
    shortName: 'Main Tank',
    maxFuel: 480,
    // Orbital sustainer: ~25.6s burn, preserves exact Δv & TWR across the 3.2x atmosphere
    thrustPower: 0.058 / WORLD_SCALE,
    dryMass: 1.32,
    fuelMassPerUnit: 0.00067,
    fuelBurnRate: 1.0 / WORLD_SCALE,
  },
  {
    id: 2,
    name: 'Stage 3 · Moon Lander',
    shortName: 'Lander',
    maxFuel: 380,
    // Preserves identical Moon/Mars/deep-space TWR & total Δv on the 3.2x Solar System
    thrustPower: 0.0178 / WORLD_SCALE,
    dryMass: 0.56,
    fuelMassPerUnit: 0.00065,
    fuelBurnRate: 1.0 / WORLD_SCALE,
  },
];

export interface StarPoint {
  x: number;
  y: number;
  r: number;
  brightness: number;
  depth: number;
}

export interface ControlsInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  throttleUp: boolean;
  throttleDown: boolean;
}

export interface TrailSample {
  dx: number;
  dy: number;
  bodyIdx: number;
}

export interface TrajectoryPoint {
  x: number;
  y: number;
  accentColor: string;
}

export interface TrajectoryPrediction {
  points: TrajectoryPoint[];
  hitBody: boolean;
  hitX: number;
  hitY: number;
  refBodyIdx: number;
  upcomingPe: { x: number; y: number; altKm: number } | null;
  upcomingAp: { x: number; y: number; altKm: number } | null;
  futurePe: { x: number; y: number; altKm: number } | null;
  futureAp: { x: number; y: number; altKm: number } | null;
  encounterPe: { x: number; y: number; altKm: number; bodyName: string; color: string } | null;
  targetClosestApproachKm: number | null;
}

export interface PlantedFlag {
  bodyIdx: number;
  angle: number;
}

export class OrbitalSimulationEngine {
  public bodies: CelestialBody[];
  public stars: StarPoint[] = [];

  // Mode, daily mission, career contract & kit
  public mode: FlightMode = 'DAILY';
  public sandboxPreset: SandboxStartPreset = 'LAUNCHPAD';
  public activeKitId: FlightKitId = 'STANDARD';
  public activeContractId: string | null = null;
  public targetBodyId: CelestialBodyId | null = 'moon';
  public targetStationId: FuelStationId | null = null;
  public targetAlienSlot: 0 | 1 | 2 | null = null;
  public mission: DailyMission;
  public attemptNumber = 1;

  // Unlocked Refuel Stations & Research Techs (Career & Sandbox only; strictly disabled in Daily)
  public unlockedStationIds: FuelStationId[] = [];
  public unlockedTechIds: ResearchTechId[] = [];
  public fuelStations: FuelStationRuntime[] = [];
  public dockedStationId: FuelStationId | null = null;
  public dockingState: DockingState = 'NONE';
  public nearestStationId: FuelStationId | null = null;
  public nearestStationDistKm: number | null = null;
  public nearestStationRelSpeedKmS: number | null = null;
  public refuelsCompleted = 0;
  private dockedFullNotified = false;
  private undockGraceTicks = 0;

  // Daily Hidden Exploration Easter Egg & 3 Roaming Grumpy Alien Informants (DAILY mode only)
  public dailyEgg: EasterEggRuntime | null = null;
  public alienShips: AlienShipRuntime[] = [];
  public dailyDecodedClues: [boolean, boolean, boolean] = [false, false, false];
  public dailyRevealedStops: [boolean, boolean, boolean] = [true, false, false];
  public dailyConvincedAliens: [boolean, boolean, boolean] = [false, false, false];
  private lastInRangeAlienSlots: Set<number> = new Set();
  private lastRadarPingTick = -9999;

  // Rocket physics state (Heliocentric world coordinates)
  public rocketX = 0;
  public rocketY = 0;
  public rocketVX = 0;
  public rocketVY = 0;
  public rocketAngle = -Math.PI / 2;
  public rocketAngVel = 0;
  public throttle = 1.0;
  public ignitionLatched = false;
  public currentStage: 0 | 1 | 2 = 0;
  public stageFuels: [number, number, number] = [1420, 415, 365];
  public stageMaxFuels: [number, number, number] = [1420, 415, 365];
  public sasMode: SasMode = 'FREE';

  // Landing & surface states
  public hasLaunched = false;
  public hasLandedEarth = false;
  public hasLandedMoon = false;
  public landedBodyIdx: number | null = null;
  public landedRelAngle = 0;
  public plantedFlags: PlantedFlag[] = [];
  public landingLegsDeployed = false;
  public parachuteDeployed = false;
  public visitedBodyIds: Set<CelestialBodyId> = new Set(['earth']);

  // Thermal Heat Shield, Launch Escape System (LES) & Crash Forensics
  public heatLoadPct = 0;
  public peakHeatLoadPct = 0;
  public heatShieldAligned = true;
  public lesArmed = true;
  public lesActive = false;
  public lesBurnTicks = 0;
  public lesJettisoned = false;
  public abortedDuringFlight = false;
  public crewAbortedSafely = false;
  public crashDiagnosis: CrashDiagnosis | null = null;

  // Flight progress
  public isPaused = false;
  public timeWarpIndex = NORMAL_WARP_INDEX;
  public missionElapsedTicks = 0;
  public orbitTimer = 0;
  public lunarOrbitTimer = 0;
  public postOrbitTimer = 0;
  private bodyOrbitTimers: Record<string, number> = {};
  public currentAtmoDrag = 0;
  public currentAtmoDensity = 0;
  public currentDynamicPressureQ = 0;
  public currentAoaDeg = 0;
  public currentCrosswind = 0;
  public currentHeat = 0;
  public recommendedPitchAngleRad: number | null = null;
  public recommendedPitchDeg: number | null = null;
  public recommendedTurnDir: 1 | -1 = 1;
  public flightEnded = false;
  private slowMoTriggeredForBody: number | null = null;
  private lastPrimaryIdx: number = EARTH_IDX;
  private alertedEmptyStage: number = -1;
  private careerContractToastFired = false;

  // Milestones
  public milestones: FlightMilestones;

  // Trail & Ghost recording
  public trail: TrailSample[] = [];
  public ghostSamples: number[] = [];
  private ghostSampleCounter = 0;
  private trailAccum = 0;

  // Debris, boats, particles & celebratory liftoff fireworks (Earth-local coordinates)
  public debrisList: DebrisPiece[] = [];
  public boats: SpectatorBoat[] = [];
  public isExploding = false;
  public explosionX = 0;
  public explosionY = 0;
  public explosionFrame = 0;
  public explosionParticles: ExplosionParticle[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public fireworkShells: BoatFireworkShell[] = [];
  public fireworkSparks: BoatFireworkSpark[] = [];
  public fireworkFlashes: BoatFireworkFlash[] = [];
  public liftoffFireworksRemainingTicks = 0;
  private fireworkSpawnCooldown = 0;

  // Camera
  public zoom = 2.0;
  public targetZoom = 2.0;
  public camX = 0;
  public camY = 0;
  public targetCamX = 0;
  public targetCamY = 0;
  public autoZoom = true;
  public freePan = false;
  public freePanAnchorBodyIdx: number | null = null;
  public cameraFocus: CameraFocusMode = 'ROCKET';
  private lastCameraAnchorKey = 'ROCKET';

  public get autoCamera(): boolean {
    return this.autoZoom && !this.freePan;
  }

  public set autoCamera(val: boolean) {
    this.autoZoom = val;
    this.freePan = !val;
  }

  // Input & Audio
  public controls: ControlsInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    throttleUp: false,
    throttleDown: false,
  };
  public audio: FlightAudioEngine;

  // Trajectory cache (recalculated every few frames for butter-smooth 60fps)
  public trajectory: TrajectoryPrediction | null = null;
  private trajTick = 0;

  // Callbacks
  public onFlightFinished?: (summary: FlightSummary) => void;
  public onMilestoneToast?: (title: string, detail: string) => void;
  public onPassportStamp?: (
    bodyId: CelestialBodyId,
    kind: 'flyby' | 'orbit' | 'landed' | 'flagged'
  ) => void;
  public onCareerContractCompleted?: (contractId: string) => void;
  public onAlienInRange?: (slot: 0 | 1 | 2) => void;
  public onAlienSpotted?: (slot: 0 | 1 | 2) => void;

  constructor(mission: DailyMission, audio: FlightAudioEngine) {
    this.mission = mission;
    this.audio = audio;
    this.bodies = createSolarSystemBodies(mission.moonStartAngle);
    this.milestones = this.createEmptyMilestones();
    this.generateStars();
    this.reset(mission, 'DAILY', 1);
  }

  private createEmptyMilestones(): FlightMilestones {
    return {
      launched: false,
      clearedAtmo: false,
      reachedOrbit: false,
      hitTargetOrbit: false,
      reachedMoonSoi: false,
      reachedLunarOrbit: false,
      landedMoon: false,
      plantedFlag: false,
      splashedDown: false,
      hitRecoveryZone: false,
      usedSas: false,
      maxAltitudeKm: 0,
      minMoonDistKm: 99999,
      bestOrbitErrorKm: 99999,
      survivedReentryHeat: false,
      crewAbortedSafely: false,
      eggDiscovered: false,
      reachedEggBodySoi: false,
      flybyBodies: ['earth'],
      orbitBodies: [],
      landedBodies: [],
      flaggedBodies: [],
    };
  }

  private generateStars(): void {
    this.stars = [];
    for (let i = 0; i < 420; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.55 + Math.random() * 1.55,
        brightness: 0.35 + Math.random() * 0.65,
        depth: 0.15 + Math.random() * 0.85,
      });
    }
  }

  public getBodyById(id: CelestialBodyId): CelestialBody {
    return this.bodies.find((b) => b.id === id) ?? this.bodies[EARTH_IDX];
  }

  public setTargetBody(id: CelestialBodyId | null): void {
    this.targetBodyId = id;
    if (id) {
      this.targetStationId = null;
      this.targetAlienSlot = null;
    }
    if (!id && !this.targetStationId && this.targetAlienSlot === null && this.sasMode === 'TARGET') {
      this.sasMode = 'FREE';
    }
  }

  public setTargetStation(stationId: FuelStationId | null): void {
    if (stationId && !this.fuelStations.some((s) => s.id === stationId)) {
      this.targetStationId = null;
    } else {
      this.targetStationId = stationId;
      if (stationId) {
        this.targetAlienSlot = null;
        const st = this.fuelStations.find((s) => s.id === stationId);
        this.targetBodyId = st ? st.bodyId : null;
      }
    }
    if (!this.targetBodyId && !this.targetStationId && this.targetAlienSlot === null && this.sasMode === 'TARGET') {
      this.sasMode = 'FREE';
    }
  }

  public setTargetAlien(slot: 0 | 1 | 2 | null): void {
    if (slot === null) {
      this.targetAlienSlot = null;
      if (!this.targetBodyId && !this.targetStationId && this.sasMode === 'TARGET') {
        this.sasMode = 'FREE';
      }
      return;
    }
    const ship = this.alienShips.find((s) => s.spec.slot === slot);
    if (!ship) {
      this.targetAlienSlot = null;
      return;
    }
    this.targetAlienSlot = slot;
    this.targetStationId = null;
    this.targetBodyId = ship.spec.bodyId;
  }

  public getAlienShipAtScreenPoint(
    screenX: number,
    screenY: number,
    viewportWidth: number,
    viewportHeight: number
  ): 0 | 1 | 2 | null {
    if (this.mode !== 'DAILY' || this.alienShips.length === 0) return null;
    let bestSlot: 0 | 1 | 2 | null = null;
    let bestPx = 32;
    for (const ship of this.alienShips) {
      if (!this.dailyRevealedStops[ship.spec.slot]) continue;
      const sx = viewportWidth / 2 + (ship.px - this.camX) * this.zoom;
      const sy = viewportHeight / 2 + (ship.py - this.camY) * this.zoom;
      const d = Math.hypot(screenX - sx, screenY - sy);
      if (d <= bestPx) {
        bestPx = d;
        bestSlot = ship.spec.slot;
      }
    }
    return bestSlot;
  }

  public syncResearchUnlocks(
    stationIds: FuelStationId[],
    techIds: ResearchTechId[]
  ): void {
    this.unlockedStationIds = [...stationIds];
    this.unlockedTechIds = [...techIds];
    this.rebuildFuelStations(true);
  }

  public syncDailyClues(
    decodedClues: [boolean, boolean, boolean],
    revealedStops?: [boolean, boolean, boolean],
    convincedAliens?: [boolean, boolean, boolean]
  ): void {
    this.dailyDecodedClues = [
      Boolean(decodedClues[0]),
      Boolean(decodedClues[1]),
      Boolean(decodedClues[2]),
    ];
    if (revealedStops) {
      this.dailyRevealedStops = [
        true,
        Boolean(revealedStops[1]),
        Boolean(revealedStops[2]),
      ];
    }
    if (convincedAliens) {
      this.dailyConvincedAliens = [
        Boolean(convincedAliens[0]),
        Boolean(convincedAliens[1]),
        Boolean(convincedAliens[2]),
      ];
    }
  }

  private rebuildFuelStations(preserveAngles: boolean): void {
    // Official Daily League ALWAYS runs with zero fuel stations so rankings stay strictly fair
    if (this.mode === 'DAILY') {
      this.fuelStations = [];
      this.dockedStationId = null;
      this.dockingState = 'NONE';
      this.nearestStationId = null;
      this.nearestStationDistKm = null;
      this.nearestStationRelSpeedKmS = null;
      if (this.targetStationId) {
        this.targetStationId = null;
      }
      return;
    }

    const prevAngleMap = new Map<FuelStationId, { angle: number; cooldown: number }>();
    if (preserveAngles) {
      for (const st of this.fuelStations) {
        prevAngleMap.set(st.id, { angle: st.orbitAngle, cooldown: st.cooldownTicks });
      }
    }

    const mods = getDockingModifiers(this.unlockedTechIds);
    const nextStations: FuelStationRuntime[] = [];

    for (const id of this.unlockedStationIds) {
      const spec = getFuelStationById(id);
      if (!spec) continue;
      const body = this.getBodyById(spec.bodyId);
      const prev = prevAngleMap.get(id);

      if (spec.kind === 'ORBITAL') {
        const orbitRadius = body.radius + (spec.orbitAltitudeKm ?? Math.round(1750 * WORLD_SCALE));
        const angularVel = Math.sqrt((G_CONST * body.mass) / (orbitRadius * orbitRadius * orbitRadius));
        const orbitAngle = prev ? prev.angle : spec.startAngleRad;
        const baseDockR = Math.round(
          (body.id === 'jupiter' ? 540 : body.id === 'moon' ? 200 : body.id === 'mars' ? 260 : 290) *
            WORLD_SCALE
        );
        const vOrb = angularVel * orbitRadius;
        nextStations.push({
          id: spec.id,
          name: spec.name,
          shortName: spec.shortName,
          kind: 'ORBITAL',
          bodyIdx: body.idx,
          bodyId: body.id,
          orbitRadius,
          orbitAngle,
          angularVel,
          px: body.px + Math.cos(orbitAngle) * orbitRadius,
          py: body.py + Math.sin(orbitAngle) * orbitRadius,
          vx: body.vx - Math.sin(orbitAngle) * vOrb,
          vy: body.vy + Math.cos(orbitAngle) * vOrb,
          dockRadius: baseDockR * mods.radiusMultiplier,
          accentColor: spec.accentColor,
          cooldownTicks: prev ? prev.cooldown : 0,
        });
      } else {
        const surfaceAngle = spec.surfaceAngleRad ?? -Math.PI / 2;
        const orbitRadius = body.radius + 8;
        const baseDockR = Math.round((body.id === 'moon' ? 180 : 240) * WORLD_SCALE);
        nextStations.push({
          id: spec.id,
          name: spec.name,
          shortName: spec.shortName,
          kind: 'SURFACE',
          bodyIdx: body.idx,
          bodyId: body.id,
          orbitRadius,
          orbitAngle: surfaceAngle,
          angularVel: 0,
          px: body.px + Math.cos(surfaceAngle) * orbitRadius,
          py: body.py + Math.sin(surfaceAngle) * orbitRadius,
          vx: body.vx,
          vy: body.vy,
          dockRadius: baseDockR * mods.radiusMultiplier,
          accentColor: spec.accentColor,
          cooldownTicks: prev ? prev.cooldown : 0,
        });
      }
    }

    this.fuelStations = nextStations;
    if (this.targetStationId && !nextStations.some((s) => s.id === this.targetStationId)) {
      this.targetStationId = null;
    }
  }

  public undockFromStation(): void {
    if (!this.dockedStationId) return;
    const st = this.fuelStations.find((s) => s.id === this.dockedStationId);
    if (st) {
      st.cooldownTicks = Math.max(st.cooldownTicks, 150);
    }
    this.dockedStationId = null;
    this.dockingState = 'NONE';
    this.dockedFullNotified = false;
    this.undockGraceTicks = 150;
    this.onMilestoneToast?.('Undocked', 'Magnetic docking clamp released. Clear to maneuver.');
  }

  public setFlightKit(kitId: FlightKitId): void {
    // Official Daily League ALWAYS enforces the fair Standard Flight Vehicle
    this.activeKitId = this.mode === 'DAILY' ? 'STANDARD' : kitId;
  }

  public reset(
    mission: DailyMission,
    mode: FlightMode,
    attemptNumber: number,
    sandboxPreset: SandboxStartPreset = 'LAUNCHPAD',
    options?: {
      kitId?: FlightKitId;
      contractId?: string | null;
      unlockedStationIds?: FuelStationId[];
      unlockedTechIds?: ResearchTechId[];
    }
  ): void {
    this.mission = mission;
    this.mode = mode;
    this.sandboxPreset = mode === 'SANDBOX' ? sandboxPreset : 'LAUNCHPAD';
    this.attemptNumber = attemptNumber;
    this.activeKitId = mode === 'DAILY' ? 'STANDARD' : (options?.kitId ?? this.activeKitId ?? 'STANDARD');
    this.activeContractId = mode === 'CAREER' ? (options?.contractId ?? this.activeContractId) : null;
    if (options?.unlockedStationIds) {
      this.unlockedStationIds = [...options.unlockedStationIds];
    }
    if (options?.unlockedTechIds) {
      this.unlockedTechIds = [...options.unlockedTechIds];
    }
    this.targetStationId = null;
    this.targetAlienSlot = null;
    this.dockedStationId = null;
    this.dockingState = 'NONE';
    this.nearestStationId = null;
    this.nearestStationDistKm = null;
    this.nearestStationRelSpeedKmS = null;
    this.refuelsCompleted = 0;
    this.dockedFullNotified = false;
    this.undockGraceTicks = 0;

    if (mode === 'CAREER' && this.activeContractId) {
      const contract = getContractById(this.activeContractId);
      this.targetBodyId = contract?.targetBodyId ?? 'moon';
    } else if (mode === 'DAILY') {
      this.targetBodyId =
        mission.archetype === 'LUNAR_FLYBY' ||
        mission.archetype === 'LUNAR_ORBIT' ||
        mission.archetype === 'LUNAR_LANDING'
          ? 'moon'
          : null;
    } else if (!this.targetBodyId) {
      this.targetBodyId = sandboxPreset === 'MARS_ORBIT' ? 'mars' : 'moon';
    }

    const upperFuelMult = mode === 'DAILY' ? mission.fuelMultiplier : mode === 'CAREER' ? 1.0 : 1.12;
    const s1FuelMult =
      mode === 'DAILY'
        ? mission.archetype === 'HIDDEN_SIGNAL'
          ? 1.0
          : mission.fuelMultiplier
        : mode === 'CAREER'
        ? 1.0
        : 1.02;
    this.stageMaxFuels = [
      Math.round(STAGE_CONFIGS[0].maxFuel * s1FuelMult),
      Math.round(STAGE_CONFIGS[1].maxFuel * upperFuelMult),
      Math.round(STAGE_CONFIGS[2].maxFuel * upperFuelMult),
    ];
    this.stageFuels = [...this.stageMaxFuels] as [number, number, number];

    const moonAngle = mode === 'DAILY' ? mission.moonStartAngle : -Math.PI / 4;
    this.bodies = createSolarSystemBodies(moonAngle);
    syncAllBodiesKinematics(this.bodies);

    const earth = this.bodies[EARTH_IDX];
    this.rocketX = earth.px;
    this.rocketY = earth.py - EARTH_RADIUS - 16;
    this.rocketVX = earth.vx;
    this.rocketVY = earth.vy;
    this.rocketAngle = -Math.PI / 2;
    this.rocketAngVel = 0;
    this.throttle = 1.0;
    this.ignitionLatched = false;
    this.currentStage = 0;
    this.sasMode = 'FREE';

    this.hasLaunched = false;
    this.hasLandedEarth = false;
    this.hasLandedMoon = false;
    this.landedBodyIdx = null;
    this.landedRelAngle = 0;
    this.plantedFlags = [];
    this.landingLegsDeployed = false;
    this.parachuteDeployed = false;
    this.visitedBodyIds = new Set(['earth']);

    this.heatLoadPct = 0;
    this.peakHeatLoadPct = 0;
    this.heatShieldAligned = true;
    this.lesArmed = true;
    this.lesActive = false;
    this.lesBurnTicks = 0;
    this.lesJettisoned = false;
    this.abortedDuringFlight = false;
    this.crewAbortedSafely = false;
    this.crashDiagnosis = null;

    this.isPaused = false;
    this.timeWarpIndex = NORMAL_WARP_INDEX;
    this.missionElapsedTicks = 0;
    this.orbitTimer = 0;
    this.lunarOrbitTimer = 0;
    this.postOrbitTimer = 0;
    this.bodyOrbitTimers = {};
    this.currentAtmoDrag = 0;
    this.currentAtmoDensity = 0;
    this.currentDynamicPressureQ = 0;
    this.currentAoaDeg = 0;
    this.currentCrosswind = 0;
    this.currentHeat = 0;
    this.recommendedPitchAngleRad = null;
    this.recommendedPitchDeg = null;
    this.recommendedTurnDir = 1;
    this.flightEnded = false;
    this.slowMoTriggeredForBody = null;
    this.lastPrimaryIdx = EARTH_IDX;
    this.alertedEmptyStage = -1;
    this.careerContractToastFired = false;
    this.trailAccum = 0;

    this.milestones = this.createEmptyMilestones();
    this.trail = [];
    this.debrisList = [];
    this.isExploding = false;
    this.explosionFrame = 0;
    this.explosionParticles = [];
    this.shockwaves = [];
    this.fireworkShells = [];
    this.fireworkSparks = [];
    this.fireworkFlashes = [];
    this.liftoffFireworksRemainingTicks = 0;
    this.fireworkSpawnCooldown = 0;
    this.trajectory = null;

    // 11 spectator boats flanking Earth's launchpad ocean (angular offsets scaled by 1/WORLD_SCALE to preserve shoreline spacing for 1.6x cheer signs)
    const boatOffsets = [-0.24, -0.185, -0.145, -0.105, -0.066, 0.066, 0.105, 0.145, 0.185, 0.24, 0.295];
    this.boats = boatOffsets.map((off) => ({ angle: -Math.PI / 2 + off / WORLD_SCALE, alive: true }));
    this.rebuildFuelStations(false);
    this.lastRadarPingTick = -9999;

    // Spawn Daily Hidden Exploration relic around its deterministic Solar System host body
    if (this.mode === 'DAILY' && mission.easterEgg) {
      const spec = mission.easterEgg;
      const hostBody = this.getBodyById(spec.bodyId);
      const orbitRadius = hostBody.radius + spec.orbitAltitudeKm;
      const angularVel = Math.sqrt(
        (G_CONST * hostBody.mass) / (orbitRadius * orbitRadius * orbitRadius)
      );
      const c = Math.cos(spec.startAngleRad);
      const s = Math.sin(spec.startAngleRad);
      const vOrb = angularVel * orbitRadius;
      this.dailyEgg = {
        spec,
        bodyIdx: hostBody.idx,
        orbitRadius,
        orbitAngle: spec.startAngleRad,
        angularVel,
        px: hostBody.px + c * orbitRadius,
        py: hostBody.py + s * orbitRadius,
        vx: hostBody.vx - s * vOrb,
        vy: hostBody.vy + c * vOrb,
      };
    } else {
      this.dailyEgg = null;
    }

    // Spawn 3 roaming grumpy alien informant vessels (exclusively in DAILY mode)
    this.lastInRangeAlienSlots.clear();
    if (this.mode === 'DAILY' && mission.alienShips && mission.alienShips.length === 3) {
      this.alienShips = mission.alienShips.map((spec) => {
        const hostBody = this.getBodyById(spec.bodyId);
        const orbitRadius = hostBody.radius + spec.orbitAltitudeKm;
        const angularVel = Math.sqrt(
          (G_CONST * hostBody.mass) / (orbitRadius * orbitRadius * orbitRadius)
        );
        const c = Math.cos(spec.startAngleRad);
        const s = Math.sin(spec.startAngleRad);
        const vOrb = angularVel * orbitRadius;
        return {
          spec,
          bodyIdx: hostBody.idx,
          orbitRadius,
          orbitAngle: spec.startAngleRad,
          angularVel,
          px: hostBody.px + c * orbitRadius,
          py: hostBody.py + s * orbitRadius,
          vx: hostBody.vx - s * vOrb,
          vy: hostBody.vy + c * vOrb,
        };
      });
      // Lock Informant 01 by default so pilots immediately see their first comms target
      if (mission.archetype === 'HIDDEN_SIGNAL' && this.alienShips.length > 0) {
        this.targetAlienSlot = 0;
        this.targetBodyId = this.alienShips[0].spec.bodyId;
      }
    } else {
      this.alienShips = [];
    }

    // Optional Sandbox Quick-Start Presets (never used in Official Daily Mode)
    let startZoom = 2.15;
    if (this.mode === 'SANDBOX' && this.sandboxPreset === 'EARTH_ORBIT') {
      const orbitR = EARTH_RADIUS + Math.round(1660 * WORLD_SCALE);
      const vCirc = Math.sqrt((G_CONST * EARTH_MASS) / orbitR);
      this.rocketX = earth.px;
      this.rocketY = earth.py - orbitR;
      this.rocketVX = earth.vx + vCirc;
      this.rocketVY = earth.vy;
      this.rocketAngle = 0;
      this.currentStage = 1;
      this.stageFuels[0] = 0;
      this.hasLaunched = true;
      this.milestones.launched = true;
      this.milestones.clearedAtmo = true;
      this.milestones.reachedOrbit = true;
      this.postOrbitTimer = 900;
      this.sasMode = 'PROGRADE';
      startZoom = 0.11 / WORLD_SCALE;
    } else if (this.mode === 'SANDBOX' && this.sandboxPreset === 'LUNAR_DESCENT') {
      const moon = this.bodies[MOON_IDX];
      const lunarAlt = Math.round(780 * WORLD_SCALE);
      const lunarR = MOON_RADIUS + lunarAlt;
      const vCircMoon = Math.sqrt((G_CONST * MOON_MASS) / lunarR);
      this.rocketX = moon.px;
      this.rocketY = moon.py - lunarR;
      this.rocketVX = moon.vx + vCircMoon * 0.86;
      this.rocketVY = moon.vy;
      this.rocketAngle = Math.PI;
      this.currentStage = 2;
      this.stageFuels[0] = 0;
      this.stageFuels[1] = 0;
      this.throttle = 0.55;
      this.hasLaunched = true;
      this.landingLegsDeployed = true;
      this.timeWarpIndex = SLOW_MO_HALF_INDEX;
      this.slowMoTriggeredForBody = MOON_IDX;
      this.lastPrimaryIdx = MOON_IDX;
      this.visitedBodyIds.add('moon');
      this.milestones.launched = true;
      this.milestones.clearedAtmo = true;
      this.milestones.reachedOrbit = true;
      this.milestones.reachedMoonSoi = true;
      this.milestones.reachedLunarOrbit = true;
      this.sasMode = 'RETROGRADE';
      startZoom = 0.36 / WORLD_SCALE;
    } else if (this.mode === 'SANDBOX' && this.sandboxPreset === 'SOLAR_ORBIT') {
      // Interplanetary cruiser parked cleanly outside Earth's SOI, ready for Mars/Venus/Jupiter transfers
      const sunR = earth.orbitRadius + Math.round(32_000 * WORLD_SCALE);
      const vSunCirc = Math.sqrt((G_CONST * SUN_MASS) / sunR);
      this.rocketX = sunR;
      this.rocketY = 0;
      this.rocketVX = 0;
      this.rocketVY = vSunCirc;
      this.rocketAngle = Math.PI / 2;
      this.currentStage = 1;
      this.stageFuels[0] = 0;
      this.stageMaxFuels[1] = Math.round(this.stageMaxFuels[1] * 1.45);
      this.stageMaxFuels[2] = Math.round(this.stageMaxFuels[2] * 1.45);
      this.stageFuels[1] = this.stageMaxFuels[1];
      this.stageFuels[2] = this.stageMaxFuels[2];
      this.hasLaunched = true;
      this.lastPrimaryIdx = SUN_IDX;
      this.visitedBodyIds.add('sun');
      this.milestones.launched = true;
      this.milestones.clearedAtmo = true;
      this.milestones.reachedOrbit = true;
      this.postOrbitTimer = 900;
      this.sasMode = 'PROGRADE';
      startZoom = 0.002 / WORLD_SCALE;
    } else if (this.mode === 'SANDBOX' && this.sandboxPreset === 'MARS_ORBIT') {
      const mars = this.bodies[MARS_IDX];
      const marsAlt = Math.round(980 * WORLD_SCALE);
      const marsR = mars.radius + marsAlt;
      const vCircMars = Math.sqrt((G_CONST * mars.mass) / marsR);
      this.rocketX = mars.px;
      this.rocketY = mars.py - marsR;
      this.rocketVX = mars.vx + vCircMars;
      this.rocketVY = mars.vy;
      this.rocketAngle = Math.PI;
      this.currentStage = 2;
      this.stageFuels[0] = 0;
      this.stageFuels[1] = 0;
      this.stageFuels[2] = Math.round(this.stageMaxFuels[2] * 1.45);
      this.stageMaxFuels[2] = this.stageFuels[2];
      this.throttle = 0.65;
      this.hasLaunched = true;
      this.lastPrimaryIdx = MARS_IDX;
      this.visitedBodyIds.add('mars');
      this.milestones.launched = true;
      this.milestones.clearedAtmo = true;
      this.milestones.reachedOrbit = true;
      this.postOrbitTimer = 900;
      this.sasMode = 'RETROGRADE';
      startZoom = 0.19 / WORLD_SCALE;
    }

    if (this.mode === 'SANDBOX' && this.sandboxPreset !== 'LAUNCHPAD') {
      this.lesArmed = false;
      this.lesJettisoned = true;
    }

    this.ghostSamples = [Math.round(this.rocketX - earth.px), Math.round(this.rocketY - earth.py)];
    this.ghostSampleCounter = 0;

    this.cameraFocus = 'ROCKET';
    this.autoZoom = true;
    this.freePan = false;
    this.freePanAnchorBodyIdx = null;
    this.lastCameraAnchorKey = 'ROCKET';
    this.camX = this.rocketX;
    this.camY = this.rocketY;
    this.targetCamX = this.rocketX;
    this.targetCamY = this.rocketY;
    this.zoom = startZoom;
    this.targetZoom = startZoom;
  }

  private resolveFreePanAnchorBodyIdx(): number {
    if (this.cameraFocus === 'SOLAR_MAP') {
      return SUN_IDX;
    }
    if (this.cameraFocus === 'ROCKET' || this.cameraFocus === 'ORBIT_VIEW') {
      return this.getPrimaryBodyIdx();
    }
    const idx = this.bodies.findIndex((b) => b.id === this.cameraFocus);
    return idx >= 0 ? idx : SUN_IDX;
  }

  public setCameraFocus(focus: CameraFocusMode): void {
    this.cameraFocus = focus;
    this.freePan = false;
    this.freePanAnchorBodyIdx = null;
    this.autoZoom = true;
  }

  public toggleOrbitView(): void {
    if (this.cameraFocus === 'ORBIT_VIEW' && !this.freePan) {
      this.cameraFocus = 'ROCKET';
    } else {
      this.cameraFocus = 'ORBIT_VIEW';
    }
    this.freePan = false;
    this.freePanAnchorBodyIdx = null;
    this.autoZoom = true;
  }

  public toggleSolarMap(): void {
    if (this.cameraFocus === 'SOLAR_MAP' && !this.freePan) {
      this.cameraFocus = 'ROCKET';
    } else {
      this.cameraFocus = 'SOLAR_MAP';
    }
    this.freePan = false;
    this.freePanAnchorBodyIdx = null;
    this.autoZoom = true;
  }

  public enableAutoZoom(): void {
    this.autoZoom = true;
    this.freePan = false;
    this.freePanAnchorBodyIdx = null;
  }

  public zoomByFactor(factor: number, cursorOffsetX = 0, cursorOffsetY = 0): void {
    if (!Number.isFinite(factor) || factor <= 0) return;
    this.autoZoom = false;

    const prevZoom = this.zoom;
    const nextZoom = Math.max(0.00022 / WORLD_SCALE, Math.min(8.0, prevZoom * factor));

    // When locked onto Ship, Orbit View, or a Planet, keep the tracked anchor dead-center while zooming!
    // In Free Pan or Solar Map, zoom toward the cursor / pinch midpoint for natural map exploration.
    const zoomTowardCursor = this.freePan || this.cameraFocus === 'SOLAR_MAP';
    if (zoomTowardCursor) {
      const worldX = cursorOffsetX / prevZoom + this.camX;
      const worldY = cursorOffsetY / prevZoom + this.camY;
      this.zoom = nextZoom;
      this.targetZoom = nextZoom;
      this.camX = worldX - cursorOffsetX / nextZoom;
      this.camY = worldY - cursorOffsetY / nextZoom;
      this.targetCamX = this.camX;
      this.targetCamY = this.camY;
      if (this.cameraFocus === 'SOLAR_MAP' && (Math.abs(cursorOffsetX) > 4 || Math.abs(cursorOffsetY) > 4)) {
        if (!this.freePan) {
          this.freePanAnchorBodyIdx = SUN_IDX;
        }
        this.freePan = true;
      }
    } else {
      this.zoom = nextZoom;
      this.targetZoom = nextZoom;
    }
  }

  public panByScreenDelta(dx: number, dy: number): void {
    if (Math.abs(dx) + Math.abs(dy) === 0) return;
    if (!this.freePan) {
      this.freePanAnchorBodyIdx = this.resolveFreePanAnchorBodyIdx();
    }
    this.freePan = true;
    this.autoZoom = false;
    this.camX -= dx / this.zoom;
    this.camY -= dy / this.zoom;
    this.targetCamX = this.camX;
    this.targetCamY = this.camY;
  }

  public getTimeWarp(): number {
    return WARP_LEVELS[this.timeWarpIndex];
  }

  public isMainEngineCommanded(): boolean {
    return this.controls.up || this.ignitionLatched;
  }

  public setIgnitionLatched(active: boolean): void {
    if (!active) {
      this.ignitionLatched = false;
      return;
    }
    if (
      this.isExploding ||
      this.hasLandedEarth ||
      this.lesActive ||
      this.stageFuels[this.currentStage] <= 0
    ) {
      this.ignitionLatched = false;
      return;
    }
    if (this.throttle <= 0.01) {
      this.throttle = this.hasLaunched ? 0.5 : 1.0;
    }
    if (this.timeWarpIndex > NORMAL_WARP_INDEX) {
      this.timeWarpIndex = NORMAL_WARP_INDEX;
    }
    this.ignitionLatched = true;
  }

  public setTimeWarpIndex(idx: number): void {
    const clamped = Math.max(0, Math.min(WARP_LEVELS.length - 1, idx));
    const pIdx = this.getPrimaryBodyIdx();
    const pBody = this.bodies[pIdx];
    const alt = Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py) - pBody.radius;

    // Allow 0.25x & 0.5x anytime for calm landings
    if (clamped <= NORMAL_WARP_INDEX) {
      this.timeWarpIndex = clamped;
      return;
    }

    // One-tap coast: stepping warp > 1x automatically disarms mobile latched ignition
    if (this.ignitionLatched && !this.controls.up) {
      this.ignitionLatched = false;
    }

    // Restrict fast-forward (> 1x) inside thick atmosphere, very low altitude, pre-launch, or while burning
    if (
      this.currentAtmoDrag > 0.05 ||
      !this.hasLaunched ||
      this.isMainEngineCommanded() ||
      (pIdx !== SUN_IDX && alt < Math.round(120 * WORLD_SCALE))
    ) {
      this.timeWarpIndex = NORMAL_WARP_INDEX;
      return;
    }

    // Restrict 200x / 500x to Sun orbit or high deep space (> 2500 * WORLD_SCALE km altitude)
    const maxAllowed =
      pIdx === SUN_IDX || alt > Math.round(2500 * WORLD_SCALE)
        ? WARP_LEVELS.length - 1
        : WARP_LEVELS.indexOf(50);
    this.timeWarpIndex = Math.min(clamped, maxAllowed);
  }

  public cycleTimeWarp(delta: 1 | -1): void {
    this.setTimeWarpIndex(this.timeWarpIndex + delta);
  }

  public cycleSlowMo(): void {
    if (this.timeWarpIndex >= NORMAL_WARP_INDEX) {
      this.timeWarpIndex = SLOW_MO_HALF_INDEX;
    } else if (this.timeWarpIndex === SLOW_MO_HALF_INDEX) {
      this.timeWarpIndex = SLOW_MO_QUARTER_INDEX;
    } else {
      this.timeWarpIndex = NORMAL_WARP_INDEX;
    }
  }

  public toggleLandingLegs(): void {
    const pIdx = this.getPrimaryBodyIdx();
    const pBody = this.bodies[pIdx];
    // If near a landable non-Earth world (Moon, Mars, Mercury, Venus) and still carrying lower stages, cleanly detach to Lander & deploy legs!
    if (this.hasLaunched && pIdx !== EARTH_IDX && pBody.landable && this.currentStage < 2) {
      while (this.currentStage < 2) {
        this.triggerStaging();
      }
      this.landingLegsDeployed = true;
      this.audio.playGearClunk(true);
      this.onMilestoneToast?.(`${pBody.name} Lander Ready`, 'Lower stages dropped — landing legs extended.');
      return;
    }
    this.landingLegsDeployed = !this.landingLegsDeployed;
    this.audio.playGearClunk(this.landingLegsDeployed);
  }

  public triggerStaging(): void {
    if (this.hasLandedEarth || this.isExploding) return;
    if (this.currentStage === 0) {
      this.currentStage = 1;
      this.audio.playStageSeparation();
      this.spawnSeparationPuff(this.rocketX, this.rocketY);
      this.debrisList.push(
        {
          type: 'SRB_LEFT',
          x: this.rocketX,
          y: this.rocketY,
          vx: this.rocketVX + Math.cos(this.rocketAngle - Math.PI / 2) * 1.35,
          vy: this.rocketVY + Math.sin(this.rocketAngle - Math.PI / 2) * 1.35,
          angle: this.rocketAngle,
          rot: (Math.random() - 0.5) * 0.04,
        },
        {
          type: 'SRB_RIGHT',
          x: this.rocketX,
          y: this.rocketY,
          vx: this.rocketVX + Math.cos(this.rocketAngle + Math.PI / 2) * 1.35,
          vy: this.rocketVY + Math.sin(this.rocketAngle + Math.PI / 2) * 1.35,
          angle: this.rocketAngle,
          rot: (Math.random() - 0.5) * 0.04,
        }
      );
    } else if (this.currentStage === 1) {
      this.currentStage = 2;
      this.jettisonLesTower(false);
      this.audio.playStageSeparation();
      this.spawnSeparationPuff(this.rocketX, this.rocketY);
      this.debrisList.push({
        type: 'CORE',
        x: this.rocketX,
        y: this.rocketY,
        vx: this.rocketVX + Math.cos(this.rocketAngle + Math.PI) * 1.15,
        vy: this.rocketVY + Math.sin(this.rocketAngle + Math.PI) * 1.15,
        angle: this.rocketAngle,
        rot: (Math.random() - 0.5) * 0.02,
      });
    }
  }

  private jettisonLesTower(announce: boolean): void {
    if (this.lesJettisoned) return;
    this.lesJettisoned = true;
    this.lesArmed = false;
    this.lesActive = false;
    this.debrisList.push({
      type: 'LES_TOWER',
      x: this.rocketX + Math.cos(this.rocketAngle) * 20,
      y: this.rocketY + Math.sin(this.rocketAngle) * 20,
      vx: this.rocketVX + Math.cos(this.rocketAngle) * 1.6 + Math.cos(this.rocketAngle + Math.PI / 2) * 0.4,
      vy: this.rocketVY + Math.sin(this.rocketAngle) * 1.6 + Math.sin(this.rocketAngle + Math.PI / 2) * 0.4,
      angle: this.rocketAngle,
      rot: 0.05,
    });
    if (announce) {
      this.onMilestoneToast?.(
        'Escape Tower Jettisoned',
        'Capsule clear! Wait for speed < 2.55 km/s, then press [P] for Parachutes.'
      );
    }
  }

  public triggerAbort(): boolean {
    if (
      !this.lesArmed ||
      this.lesActive ||
      this.lesJettisoned ||
      this.isExploding ||
      this.hasLandedEarth ||
      this.landedBodyIdx !== null
    ) {
      return false;
    }

    this.ignitionLatched = false;
    if (!this.hasLaunched) {
      this.hasLaunched = true;
      this.milestones.launched = true;
    }

    // Decouple lower booster stages away from the escaping Command Capsule
    if (this.currentStage === 0) {
      this.debrisList.push(
        {
          type: 'SRB_LEFT',
          x: this.rocketX,
          y: this.rocketY,
          vx: this.rocketVX + Math.cos(this.rocketAngle - Math.PI / 2) * 1.8,
          vy: this.rocketVY + Math.sin(this.rocketAngle - Math.PI / 2) * 1.8,
          angle: this.rocketAngle,
          rot: -0.05,
        },
        {
          type: 'SRB_RIGHT',
          x: this.rocketX,
          y: this.rocketY,
          vx: this.rocketVX + Math.cos(this.rocketAngle + Math.PI / 2) * 1.8,
          vy: this.rocketVY + Math.sin(this.rocketAngle + Math.PI / 2) * 1.8,
          angle: this.rocketAngle,
          rot: 0.05,
        },
        {
          type: 'CORE',
          x: this.rocketX,
          y: this.rocketY,
          vx: this.rocketVX - Math.cos(this.rocketAngle) * 1.5,
          vy: this.rocketVY - Math.sin(this.rocketAngle) * 1.5,
          angle: this.rocketAngle,
          rot: 0.03,
        }
      );
    } else if (this.currentStage === 1) {
      this.debrisList.push({
        type: 'CORE',
        x: this.rocketX,
        y: this.rocketY,
        vx: this.rocketVX - Math.cos(this.rocketAngle) * 1.6,
        vy: this.rocketVY - Math.sin(this.rocketAngle) * 1.6,
        angle: this.rocketAngle,
        rot: 0.03,
      });
    }

    this.currentStage = 2;
    this.stageFuels[0] = 0;
    this.stageFuels[1] = 0;
    this.lesArmed = false;
    this.lesActive = true;
    this.lesBurnTicks = Math.round(78 * WORLD_SCALE);
    this.abortedDuringFlight = true;
    this.rocketAngVel = 0;
    this.sasMode = 'FREE';
    this.timeWarpIndex = NORMAL_WARP_INDEX;

    // Kick the capsule clear immediately
    const earth = this.bodies[EARTH_IDX];
    const radialAngle = Math.atan2(this.rocketY - earth.py, this.rocketX - earth.px);
    // Bias escape pull upward away from Earth if the booster had tumbled downward
    let diff = radialAngle - this.rocketAngle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    if (Math.abs(diff) > Math.PI * 0.45) {
      this.rocketAngle = radialAngle;
    }

    this.spawnSeparationPuff(this.rocketX, this.rocketY);
    this.audio.playAbortRoar();
    this.onMilestoneToast?.(
      'LAUNCH ESCAPE ACTIVATED',
      'Solid abort motors pulling capsule clear of booster!'
    );
    return true;
  }

  public canDeployChutesNow(): boolean {
    if (!this.hasLaunched || this.parachuteDeployed || this.hasLandedEarth || this.landedBodyIdx !== null || this.isExploding || this.lesActive) {
      return false;
    }
    const pIdx = this.getPrimaryBodyIdx();
    const pBody = this.bodies[pIdx];
    if (!pBody.hasParachuteAtmo) return false;
    const alt = Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py) - pBody.radius;
    const chuteCeiling =
      pBody.id === 'mars'
        ? Math.min(pBody.atmoHeight * 0.85, 1_100)
        : Math.min(pBody.atmoHeight * 0.78, 2_200);
    return alt < chuteCeiling;
  }

  public deployParachutes(): void {
    if (!this.canDeployChutesNow()) return;
    const pIdx = this.getPrimaryBodyIdx();
    const pBody = this.bodies[pIdx];

    const relSpd = Math.hypot(this.rocketVX - pBody.vx, this.rocketVY - pBody.vy);

    while (this.currentStage < 2) {
      this.triggerStaging();
    }
    if (!this.lesJettisoned) {
      this.jettisonLesTower(false);
    }

    if (relSpd > 2.55) {
      this.triggerExplosion(this.rocketX, this.rocketY, pBody, {
        cause: 'CHUTE_RIP',
        title: 'Parachutes Torn at Overspeed',
        telemetryDetail: `Deployed at ${relSpd.toFixed(2)} km/s (max safe limit 2.55 km/s)`,
        tip: 'Let atmospheric drag or a short Brake [D] burn slow you below 2.55 km/s before pressing [P].',
        wasAscentFailure: false,
      });
    } else {
      this.parachuteDeployed = true;
      if (this.timeWarpIndex > NORMAL_WARP_INDEX) {
        this.timeWarpIndex = NORMAL_WARP_INDEX;
      }
      if (this.peakHeatLoadPct >= 25) {
        this.milestones.survivedReentryHeat = true;
      }
      this.audio.playChuteDeploy();
      this.onMilestoneToast?.(
        'Parachutes Deployed',
        `Triple canopies inflated in ${pBody.name}'s atmosphere.`
      );
    }
  }

  public finishFlightManually(): void {
    if (this.flightEnded || !this.hasLaunched) return;
    this.concludeFlight(false);
  }

  private concludeFlight(crashed: boolean): void {
    if (this.flightEnded) return;
    this.flightEnded = true;
    this.timeWarpIndex = NORMAL_WARP_INDEX;

    this.pushGhostSample(true);

    const totalFuelPct = this.getTotalFuelPct();
    const boatsAlive = this.boats.filter((b) => b.alive).length;
    const cluesDecodedCount = getDecodedCluesCount(this.dailyDecodedClues);
    const score = evaluateFlightScore({
      mission: this.mission,
      milestones: this.milestones,
      fuelRemainingPct: totalFuelPct,
      boatsAlive,
      totalBoats: this.boats.length,
      attemptNumber: this.attemptNumber,
      crashed,
      cluesDecoded: cluesDecodedCount,
    });

    const contractCompleted =
      this.mode === 'CAREER' && this.activeContractId
        ? evaluateContractObjectives(this.activeContractId, this.milestones).completed
        : false;
    if (contractCompleted && this.activeContractId) {
      this.onCareerContractCompleted?.(this.activeContractId);
    }

    const summary: FlightSummary = {
      missionDate: this.mission.dateKey,
      missionNumber: this.mission.missionNumber,
      missionTitle:
        this.mode === 'CAREER' && this.activeContractId
          ? getContractById(this.activeContractId)?.title ?? this.mission.title
          : this.mission.title,
      mode: this.mode,
      attemptNumber: this.attemptNumber,
      score,
      fuelRemainingPct: Math.round(totalFuelPct * 10) / 10,
      maxAltitudeKm: Math.round(this.milestones.maxAltitudeKm),
      minMoonDistKm: Math.min(99999, Math.round(this.milestones.minMoonDistKm)),
      reachedOrbit: this.milestones.reachedOrbit,
      reachedMoonSoi: this.milestones.reachedMoonSoi,
      landedMoon: this.milestones.landedMoon,
      splashedDown: this.milestones.splashedDown,
      boatsSafe: boatsAlive,
      ghostCoords: this.compressGhostSamples(),
      flightTimeSec: Math.round(this.missionElapsedTicks / 60),
      crashDiagnosis: this.crashDiagnosis,
      crewAbortedSafely: this.crewAbortedSafely,
      peakHeatLoadPct: Math.round(this.peakHeatLoadPct),
      careerContractId: this.activeContractId,
      careerContractCompleted: contractCompleted,
      refuelsCompleted: this.refuelsCompleted,
      eggDiscovered: this.milestones.eggDiscovered,
      cluesDecoded: cluesDecodedCount,
      discoveredArtifactName: this.milestones.eggDiscovered
        ? this.dailyEgg?.spec.artifactName ?? null
        : null,
      discoveredArtifactLore: this.milestones.eggDiscovered
        ? this.dailyEgg?.spec.lore ?? null
        : null,
      eggCodename: this.dailyEgg?.spec.codename ?? null,
    };

    this.onFlightFinished?.(summary);
  }

  private pushGhostSample(force = false): void {
    if (!force && this.ghostSampleCounter % 18 !== 0) return;
    const earth = this.bodies[EARTH_IDX];
    const rx = Math.round(this.rocketX - earth.px);
    const ry = Math.round(this.rocketY - earth.py);
    const len = this.ghostSamples.length;
    if (len >= 2) {
      const dx = rx - this.ghostSamples[len - 2];
      const dy = ry - this.ghostSamples[len - 1];
      if (!force && dx * dx + dy * dy < 900) return;
    }
    this.ghostSamples.push(rx, ry);
  }

  private compressGhostSamples(): number[] {
    const maxPoints = 78;
    const totalPoints = Math.floor(this.ghostSamples.length / 2);
    if (totalPoints <= maxPoints) {
      return [...this.ghostSamples];
    }
    const result: number[] = [];
    for (let i = 0; i < maxPoints; i++) {
      const idx = Math.min(
        totalPoints - 1,
        Math.round((i / (maxPoints - 1)) * (totalPoints - 1))
      );
      result.push(this.ghostSamples[idx * 2], this.ghostSamples[idx * 2 + 1]);
    }
    return result;
  }

  public getPrimaryBodyIdx(): number {
    // Check Moon SOI first (nested inside Earth's SOI)
    const moon = this.bodies[MOON_IDX];
    if (Math.hypot(this.rocketX - moon.px, this.rocketY - moon.py) < moon.soi) {
      return MOON_IDX;
    }

    // Check all planets
    let bestIdx = SUN_IDX;
    let bestSoi = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.bodies.length; i++) {
      if (i === MOON_IDX || i === SUN_IDX) continue;
      const b = this.bodies[i];
      const dist = Math.hypot(this.rocketX - b.px, this.rocketY - b.py);
      if (dist < b.soi && b.soi < bestSoi) {
        bestSoi = b.soi;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  public getOrbitTelemetry(): OrbitTelemetry {
    const pIdx = this.getPrimaryBodyIdx();
    const pBody = this.bodies[pIdx];
    const dx = this.rocketX - pBody.px;
    const dy = this.rocketY - pBody.py;
    const r = Math.max(Math.hypot(dx, dy), 1);
    const altitudeKm = Math.max(r - pBody.radius - 14, 0);

    const relVX = this.rocketVX - pBody.vx;
    const relVY = this.rocketVY - pBody.vy;
    const speed = Math.hypot(relVX, relVY);

    const mu = G_CONST * pBody.mass;
    const vCircular = Math.sqrt(mu / r);
    const totalE = 0.5 * speed * speed - mu / r;
    const isBound = totalE < 0;
    const speedRatio = vCircular > 0 ? speed / vCircular : 0;
    const angMom = Math.abs(dx * relVY - dy * relVX);

    let periapsisKm = 0;
    let apoapsisKm = altitudeKm;
    let eccentricity = 1;
    let timeToApoapsisSec: number | null = null;
    let timeToPeriapsisSec: number | null = null;

    if (isBound) {
      const a = -mu / (2 * totalE);
      const eSq = Math.max(0, 1 + (2 * totalE * angMom * angMom) / (mu * mu));
      eccentricity = Math.sqrt(eSq);
      periapsisKm = Math.max(0, a * (1 - eccentricity) - pBody.radius);
      apoapsisKm = Math.max(0, a * (1 + eccentricity) - pBody.radius);

      // Keplerian Time-to-Apoapsis & Time-to-Periapsis (60 ticks = 1 sec)
      if (this.hasLaunched && a > 0 && eccentricity < 0.998) {
        const periodTicks = 2 * Math.PI * Math.sqrt((a * a * a) / mu);
        const meanMotion = (2 * Math.PI) / Math.max(1, periodTicks);
        const radialVel = (dx * relVX + dy * relVY) / r;

        if (eccentricity < 0.002) {
          timeToApoapsisSec = Math.round(periodTicks / 240);
          timeToPeriapsisSec = Math.round(periodTicks / 240);
        } else {
          const cosE = Math.max(-1, Math.min(1, (1 - r / a) / eccentricity));
          let E = Math.acos(cosE);
          if (radialVel < 0) {
            E = Math.PI * 2 - E;
          }
          const M = E - eccentricity * Math.sin(E);
          const tPeTicks = (Math.PI * 2 - M) / meanMotion;
          const tApTicks = M <= Math.PI ? (Math.PI - M) / meanMotion : (Math.PI * 3 - M) / meanMotion;
          timeToPeriapsisSec = Math.max(0, Math.round(tPeTicks / 60));
          timeToApoapsisSec = Math.max(0, Math.round(tApTicks / 60));
        }
      }
    }

    const moon = this.bodies[MOON_IDX];
    const distToMoonSurfaceKm = Math.max(
      0,
      Math.hypot(this.rocketX - moon.px, this.rocketY - moon.py) - MOON_RADIUS
    );

    return {
      primary: pIdx,
      primaryId: pBody.id,
      primaryName: pBody.name,
      r,
      altitudeKm,
      speed,
      vCircular,
      speedRatio,
      isBound,
      periapsisKm,
      apoapsisKm,
      eccentricity,
      distToMoonSurfaceKm,
      timeToApoapsisSec,
      timeToPeriapsisSec,
    };
  }

  public getStageDeltaV(): [number, number, number] {
    const highIsp = this.mode !== 'DAILY' && this.activeKitId === 'HIGH_ISP';
    const dVs: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      if (i < this.currentStage || this.stageFuels[i] <= 0) {
        dVs[i] = 0;
        continue;
      }
      const cfg = STAGE_CONFIGS[i];
      const fuel = this.stageFuels[i];
      const burnRate = highIsp && i >= 1 ? cfg.fuelBurnRate * 0.85 : cfg.fuelBurnRate;
      const avgThrustMult = i === 0 ? 0.72 : 1.0;
      const vExhaust = (cfg.thrustPower * avgThrustMult) / (burnRate * cfg.fuelMassPerUnit);
      const wetMass = cfg.dryMass + Math.min(fuel, cfg.maxFuel) * cfg.fuelMassPerUnit;
      const extraBonusFuel = Math.max(0, fuel - cfg.maxFuel);
      const baseDv = vExhaust * Math.log(wetMass / cfg.dryMass);
      const extraDv =
        extraBonusFuel > 0
          ? ((cfg.thrustPower * avgThrustMult) / wetMass) * (extraBonusFuel / burnRate)
          : 0;
      dVs[i] = Math.round((baseDv + extraDv) * 10) / 10;
    }
    return dVs;
  }

  public getTargetNavTelemetry(): TargetNavTelemetry {
    // Priority 1: Locked onto an unlocked Orbital or Surface Fuel Station
    if (this.targetStationId) {
      const st = this.fuelStations.find((s) => s.id === this.targetStationId);
      if (st) {
        const dx = st.px - this.rocketX;
        const dy = st.py - this.rocketY;
        const distanceKm = Math.max(0, Math.round(Math.hypot(dx, dy)));
        const relSpeedKmS = Math.round(Math.hypot(this.rocketVX - st.vx, this.rocketVY - st.vy) * 100) / 100;
        const bearingRad = Math.atan2(dy, dx);
        const body = this.bodies[st.bodyIdx];
        const normDeg = (deg: number): number => {
          let d = (((deg + 180) % 360) + 360) % 360 - 180;
          if (d <= -180) d += 360;
          return d;
        };

        let phaseAngleDeg: number | null = null;
        let phaseDeltaDeg: number | null = null;
        if (this.getPrimaryBodyIdx() === st.bodyIdx) {
          const shipAngle = Math.atan2(this.rocketY - body.py, this.rocketX - body.px);
          const stAngle = Math.atan2(st.py - body.py, st.px - body.px);
          phaseAngleDeg = Math.round(normDeg(((stAngle - shipAngle) * 180) / Math.PI));
          phaseDeltaDeg = phaseAngleDeg;
        }

        return {
          targetId: st.bodyId,
          targetStationId: st.id,
          targetAlienSlot: null,
          targetName: st.name,
          distanceKm,
          relSpeedKmS,
          phaseAngleDeg,
          idealPhaseAngleDeg: 0,
          phaseDeltaDeg,
          transferWindowOpen: distanceKm <= st.dockRadius * 2.5,
          closestApproachKm: distanceKm,
          bearingRad,
        };
      }
    }

    // Priority 2: Locked onto a roaming Daily Alien Informant ship
    if (this.mode === 'DAILY' && this.targetAlienSlot !== null) {
      const ship = this.alienShips.find((s) => s.spec.slot === this.targetAlienSlot);
      if (ship) {
        const dx = ship.px - this.rocketX;
        const dy = ship.py - this.rocketY;
        const distanceKm = Math.max(0, Math.round(Math.hypot(dx, dy)));
        const relSpeedKmS =
          Math.round(Math.hypot(this.rocketVX - ship.vx, this.rocketVY - ship.vy) * 100) / 100;
        const bearingRad = Math.atan2(dy, dx);
        const host = this.bodies[ship.bodyIdx];
        const pIdx = this.getPrimaryBodyIdx();
        const normDeg = (deg: number): number => {
          let d = (((deg + 180) % 360) + 360) % 360 - 180;
          if (d <= -180) d += 360;
          return d;
        };

        let phaseAngleDeg: number | null = null;
        let idealPhaseAngleDeg: number | null = null;
        let phaseDeltaDeg: number | null = null;
        let transferWindowOpen = distanceKm <= ship.spec.commsRadiusKm;

        if (pIdx === ship.bodyIdx) {
          const shipAngle = Math.atan2(this.rocketY - host.py, this.rocketX - host.px);
          const alienAngle = Math.atan2(ship.py - host.py, ship.px - host.px);
          phaseAngleDeg = Math.round(normDeg(((alienAngle - shipAngle) * 180) / Math.PI));
          idealPhaseAngleDeg = 0;
          phaseDeltaDeg = phaseAngleDeg;
          transferWindowOpen = distanceKm <= ship.spec.commsRadiusKm;
        } else if (pIdx === EARTH_IDX && host.id === 'moon') {
          const earth = this.bodies[EARTH_IDX];
          const r1 = Math.max(
            EARTH_RADIUS + Math.round(400 * WORLD_SCALE),
            Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py)
          );
          const r2 = MOON_ORBIT_R;
          const shipAngle = Math.atan2(this.rocketY - earth.py, this.rocketX - earth.px);
          const moonAngle = Math.atan2(host.py - earth.py, host.px - earth.px);
          phaseAngleDeg = Math.round(normDeg(((moonAngle - shipAngle) * 180) / Math.PI));
          const aTrans = (r1 + r2) / 2;
          const tRatio = 0.5 * Math.pow(aTrans / r2, 1.5);
          idealPhaseAngleDeg = Math.round(normDeg(180 * (1 - 2 * tRatio)));
          phaseDeltaDeg = Math.round(normDeg(phaseAngleDeg - idealPhaseAngleDeg));
          transferWindowOpen = Math.abs(phaseDeltaDeg) <= 15;
        } else if (host.parentIdx === SUN_IDX && host.id !== 'earth') {
          const originX =
            pIdx === EARTH_IDX || pIdx === MOON_IDX ? this.bodies[EARTH_IDX].px : this.rocketX;
          const originY =
            pIdx === EARTH_IDX || pIdx === MOON_IDX ? this.bodies[EARTH_IDX].py : this.rocketY;
          const r1 = Math.max(Math.round(20_000 * WORLD_SCALE), Math.hypot(originX, originY));
          const r2 = host.orbitRadius;
          const originAngle = Math.atan2(originY, originX);
          const targetAngle = Math.atan2(host.py, host.px);
          phaseAngleDeg = Math.round(normDeg(((targetAngle - originAngle) * 180) / Math.PI));
          const aTrans = (r1 + r2) / 2;
          const tRatio = 0.5 * Math.pow(aTrans / r2, 1.5);
          idealPhaseAngleDeg = Math.round(normDeg(180 * (1 - 2 * tRatio)));
          phaseDeltaDeg = Math.round(normDeg(phaseAngleDeg - idealPhaseAngleDeg));
          transferWindowOpen = Math.abs(phaseDeltaDeg) <= 14;
        }

        return {
          targetId: ship.spec.bodyId,
          targetStationId: null,
          targetAlienSlot: ship.spec.slot,
          targetName: `${ship.spec.captainName} (${ship.spec.bodyName})`,
          distanceKm,
          relSpeedKmS,
          phaseAngleDeg,
          idealPhaseAngleDeg,
          phaseDeltaDeg,
          transferWindowOpen,
          closestApproachKm: distanceKm,
          bearingRad,
        };
      }
    }

    if (!this.targetBodyId) {
      return {
        targetId: null,
        targetStationId: null,
        targetAlienSlot: null,
        targetName: null,
        distanceKm: null,
        relSpeedKmS: null,
        phaseAngleDeg: null,
        idealPhaseAngleDeg: null,
        phaseDeltaDeg: null,
        transferWindowOpen: false,
        closestApproachKm: null,
        bearingRad: null,
      };
    }

    const target = this.getBodyById(this.targetBodyId);
    const dx = target.px - this.rocketX;
    const dy = target.py - this.rocketY;
    const distanceKm = Math.max(0, Math.round(Math.hypot(dx, dy) - target.radius));
    const relSpeedKmS =
      Math.round(Math.hypot(this.rocketVX - target.vx, this.rocketVY - target.vy) * 100) / 100;
    const bearingRad = Math.atan2(dy, dx);

    const pIdx = this.getPrimaryBodyIdx();
    let phaseAngleDeg: number | null = null;
    let idealPhaseAngleDeg: number | null = null;
    let phaseDeltaDeg: number | null = null;
    let transferWindowOpen = false;

    const normDeg = (deg: number): number => {
      let d = ((deg + 180) % 360 + 360) % 360 - 180;
      if (d <= -180) d += 360;
      return d;
    };

    // Case 1: Rocket orbiting Earth & Target is Moon -> Earth-centered Hohmann transfer window
    if (pIdx === EARTH_IDX && target.id === 'moon') {
      const earth = this.bodies[EARTH_IDX];
      const r1 = Math.max(
        EARTH_RADIUS + Math.round(400 * WORLD_SCALE),
        Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py)
      );
      const r2 = MOON_ORBIT_R;
      const shipAngle = Math.atan2(this.rocketY - earth.py, this.rocketX - earth.px);
      const moonAngle = Math.atan2(target.py - earth.py, target.px - earth.px);
      phaseAngleDeg = Math.round(normDeg(((moonAngle - shipAngle) * 180) / Math.PI));
      const aTrans = (r1 + r2) / 2;
      const tRatio = 0.5 * Math.pow(aTrans / r2, 1.5);
      idealPhaseAngleDeg = Math.round(normDeg(180 * (1 - 2 * tRatio)));
      phaseDeltaDeg = Math.round(normDeg(phaseAngleDeg - idealPhaseAngleDeg));
      transferWindowOpen = Math.abs(phaseDeltaDeg) <= 15;
    } else if (target.parentIdx === SUN_IDX && target.id !== 'earth') {
      // Case 2: Interplanetary transfer window around the Sun (from Earth orbit or Solar orbit)
      const originX = pIdx === EARTH_IDX || pIdx === MOON_IDX ? this.bodies[EARTH_IDX].px : this.rocketX;
      const originY = pIdx === EARTH_IDX || pIdx === MOON_IDX ? this.bodies[EARTH_IDX].py : this.rocketY;
      const r1 = Math.max(Math.round(20_000 * WORLD_SCALE), Math.hypot(originX, originY));
      const r2 = target.orbitRadius;
      const originAngle = Math.atan2(originY, originX);
      const targetAngle = Math.atan2(target.py, target.px);
      phaseAngleDeg = Math.round(normDeg(((targetAngle - originAngle) * 180) / Math.PI));
      const aTrans = (r1 + r2) / 2;
      const tRatio = 0.5 * Math.pow(aTrans / r2, 1.5);
      idealPhaseAngleDeg = Math.round(normDeg(180 * (1 - 2 * tRatio)));
      phaseDeltaDeg = Math.round(normDeg(phaseAngleDeg - idealPhaseAngleDeg));
      transferWindowOpen = Math.abs(phaseDeltaDeg) <= 14;
    }

    const closestApproachKm =
      this.trajectory?.targetClosestApproachKm !== null &&
      this.trajectory?.targetClosestApproachKm !== undefined
        ? Math.max(0, Math.round(this.trajectory.targetClosestApproachKm))
        : null;

    return {
      targetId: target.id,
      targetStationId: null,
      targetAlienSlot: null,
      targetName: target.name,
      distanceKm,
      relSpeedKmS,
      phaseAngleDeg,
      idealPhaseAngleDeg,
      phaseDeltaDeg,
      transferWindowOpen,
      closestApproachKm,
      bearingRad,
    };
  }

  public getTotalFuelPct(): number {
    const cur = this.stageFuels[0] + this.stageFuels[1] + this.stageFuels[2];
    const max = this.stageMaxFuels[0] + this.stageMaxFuels[1] + this.stageMaxFuels[2];
    return max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
  }

  public step(viewportWidth: number, viewportHeight: number): void {
    const currentSysZoom = Math.min(viewportWidth, viewportHeight) / (MOON_ORBIT_R * 2.42);

    if (this.isPaused) {
      this.updateCamera(viewportWidth, viewportHeight, currentSysZoom, null);
      this.audio.updateContinuous({
        thrusting: false,
        throttle: 0,
        stage: this.currentStage,
        atmoHeat: 0,
        maxQ: 0,
        rcsActive: false,
        lesActive: false,
        paused: true,
      });
      return;
    }

    // Capture pre-physics anchor position so camera tracking stays 100% velocity-compensated (zero orbital lag)
    const preAnchor = this.getCameraAnchor();

    // Drop fast-forward (> 1x) automatically if burning engines or inside atmosphere.
    // Keep slow-motion (0.25x / 0.5x) active while burning so pilots have extra time to land!
    if (
      this.timeWarpIndex > NORMAL_WARP_INDEX &&
      (this.isMainEngineCommanded() || this.controls.down || this.currentAtmoDrag > 0.02 || this.lesActive)
    ) {
      this.timeWarpIndex = NORMAL_WARP_INDEX;
    }

    const warp = this.isExploding || !this.hasLaunched || this.lesActive ? 1 : this.getTimeWarp();

    if (warp < 1) {
      this.stepSingleTick(warp);
    } else if (warp <= 50) {
      const subSteps = Math.round(warp);
      for (let s = 0; s < subSteps; s++) {
        this.stepSingleTick(1);
        if (this.isExploding || this.hasLandedEarth) break;
      }
    } else {
      // Interplanetary high warp (200x / 500x / 1500x) uses 50–60 substeps for smooth heliocentric curves
      const subSteps = warp >= 1000 ? 60 : 50;
      const stepDt = warp / subSteps;
      for (let s = 0; s < subSteps; s++) {
        this.stepSingleTick(stepDt);
        if (this.isExploding || this.hasLandedEarth || this.timeWarpIndex <= WARP_LEVELS.indexOf(50)) {
          break;
        }
      }
    }

    this.updateExplosionParticles();
    this.updateFireworks();

    // Update trajectory prediction every 3 frames
    this.trajTick++;
    if (
      this.trajTick % 3 === 0 &&
      this.hasLaunched &&
      !this.hasLandedEarth &&
      this.landedBodyIdx === null &&
      !this.isExploding
    ) {
      this.trajectory = this.computeTrajectory();
    }

    // Advance Orbit Achieved celebration timer in real visual frames (~60fps) so time warp never cuts the message short
    if (this.milestones.reachedOrbit && !this.isExploding) {
      this.postOrbitTimer += 1;
    }

    this.updateCamera(viewportWidth, viewportHeight, currentSysZoom, preAnchor);

    const stageFuel = this.stageFuels[this.currentStage];
    const thrusting =
      this.isMainEngineCommanded() &&
      this.throttle > 0 &&
      stageFuel > 0 &&
      !this.hasLandedEarth &&
      !this.isExploding;

    const rcsActive =
      (this.controls.left || this.controls.right || (this.controls.down && stageFuel > 0)) &&
      this.hasLaunched &&
      !this.hasLandedEarth &&
      this.landedBodyIdx === null &&
      !this.isExploding;

    const activeStagePct =
      this.stageMaxFuels[this.currentStage] > 0
        ? (this.stageFuels[this.currentStage] / this.stageMaxFuels[this.currentStage]) * 100
        : 0;

    this.audio.updateContinuous({
      thrusting,
      throttle: this.throttle,
      stage: this.currentStage,
      atmoHeat: Math.max(this.currentHeat, this.heatLoadPct / 45),
      maxQ: this.currentDynamicPressureQ,
      rcsActive,
      lesActive: this.lesActive,
      refueling: this.dockingState === 'DOCKED_FUELING',
      refuelPct: activeStagePct,
      paused: false,
    });

    // Rate-limited master caution audio chime for critical alerts
    if (this.hasLaunched && !this.hasLandedEarth && !this.isExploding && this.landedBodyIdx === null) {
      const criticalHeat = this.heatLoadPct >= 72 || (!this.heatShieldAligned && this.heatLoadPct >= 35);
      const criticalMaxQ = this.currentDynamicPressureQ >= 0.85 && this.currentAoaDeg >= 16;
      if (criticalHeat || criticalMaxQ) {
        this.audio.playCautionBeep(true);
      }
    }
  }

  private stepSingleTick(dt: number): void {
    advanceBodiesByDt(this.bodies, dt);

    if (this.isExploding) {
      return;
    }

    if (this.hasLaunched && !this.hasLandedEarth) {
      this.missionElapsedTicks += dt;
    }

    this.applyControls(dt);

    const earth = this.bodies[EARTH_IDX];

    if (!this.hasLaunched) {
      this.rocketX = earth.px;
      this.rocketY = earth.py - EARTH_RADIUS - 16;
      this.rocketVX = earth.vx;
      this.rocketVY = earth.vy;
    } else if (this.hasLandedEarth) {
      const angle = Math.atan2(this.rocketY - earth.py, this.rocketX - earth.px);
      this.rocketX = earth.px + Math.cos(angle) * (EARTH_RADIUS + 4);
      this.rocketY = earth.py + Math.sin(angle) * (EARTH_RADIUS + 4);
      this.rocketVX = earth.vx;
      this.rocketVY = earth.vy;
      this.rocketAngle = angle;
    } else if (this.landedBodyIdx !== null) {
      // Lock lander to Moon / Mars / Mercury / Venus surface until pilot fires engine to lift off!
      const body = this.bodies[this.landedBodyIdx];
      this.rocketX = body.px + Math.cos(this.landedRelAngle) * (body.radius + 14);
      this.rocketY = body.py + Math.sin(this.landedRelAngle) * (body.radius + 14);
      this.rocketVX = body.vx;
      this.rocketVY = body.vy;
      this.rocketAngle = this.landedRelAngle;

      if (this.isMainEngineCommanded() && this.throttle > 0.1 && this.stageFuels[this.currentStage] > 0) {
        const bodyName = body.name;
        this.landedBodyIdx = null;
        this.hasLandedMoon = false;
        this.parachuteDeployed = false;
        const liftImpulse = 0.28;
        this.rocketVX += Math.cos(this.landedRelAngle) * liftImpulse;
        this.rocketVY += Math.sin(this.landedRelAngle) * liftImpulse;
        this.onMilestoneToast?.(`${bodyName} Liftoff`, `Ascending from ${bodyName}'s surface.`);
      }
    } else {
      // Apply gravity from the Sun, all 8 planets, and the Moon
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        const dx = b.px - this.rocketX;
        const dy = b.py - this.rocketY;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0) {
          const dist = Math.sqrt(distSq);
          const f = (G_CONST * b.mass) / distSq;
          this.rocketVX += f * (dx / dist) * dt;
          this.rocketVY += f * (dy / dist) * dt;
        }
      }

      // Check atmospheres, heat-shield thermodynamics & solar corona across all bodies
      let maxAtmoDensity = 0;
      let maxQ = 0;
      let maxAoaDeg = 0;
      let activeCrosswind = 0;
      let maxHeat = 0;
      let activeHeatingRate = 0;
      let shieldAlignedThisTick = true;
      const ablativeKit = this.mode !== 'DAILY' && this.activeKitId === 'ABLATIVE_SHIELD';
      const safeRetroDeg = ablativeKit ? 120 : 135;

      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        if (b.atmoHeight <= 0) continue;
        const relX = this.rocketX - b.px;
        const relY = this.rocketY - b.py;
        const rLen = Math.max(1, Math.hypot(relX, relY));
        const alt = rLen - b.radius;
        if (alt > 0 && alt < b.atmoHeight) {
          const normalized = Math.max(0, 1 - alt / b.atmoHeight);
          const relVX = this.rocketVX - b.vx;
          const relVY = this.rocketVY - b.vy;
          const relSpd = Math.hypot(relVX, relVY);
          const radialVel = (relX * relVX + relY * relVY) / rLen;

          if (b.kind === 'star') {
            // Blistering solar corona heat
            maxHeat = Math.max(maxHeat, normalized * 5.0);
            maxAtmoDensity = Math.max(maxAtmoDensity, normalized * 0.6);
            activeHeatingRate = Math.max(activeHeatingRate, normalized * 2.2);
            if (normalized > 0.52) {
              this.triggerExplosion(this.rocketX, this.rocketY, b, {
                cause: 'SOLAR_CORONA',
                title: 'Vaporized in Solar Corona',
                telemetryDetail: `Solar proximity ${Math.round(alt).toLocaleString()} km`,
                tip: 'Raise Solar Periapsis above the dashed orange corona ring by burning Forward [A] early.',
                wasAscentFailure: false,
              });
              return;
            }
          } else {
            const atmoMult =
              i === EARTH_IDX && this.mode === 'DAILY' ? this.mission.atmoMultiplier : 1.0;
            // Realistic exponential scale-height falloff (H = 118 km on Earth)
            const scaleHeight = b.atmoHeight * (118 / 550);
            const rho =
              Math.exp(-alt / scaleHeight) *
              Math.pow(normalized, 0.25) *
              b.atmoDensity *
              atmoMult;

            // Angle-of-attack drag & heat-shield orientation
            let aoaSin = 0;
            let localAoaDeg = 0;
            let fullAoaDeg = 0;
            if (relSpd > 0.12) {
              const noseX = Math.cos(this.rocketAngle);
              const noseY = Math.sin(this.rocketAngle);
              const cosAoa = Math.max(-1, Math.min(1, (relVX * noseX + relVY * noseY) / relSpd));
              aoaSin = Math.sqrt(Math.max(0, 1 - cosAoa * cosAoa));
              fullAoaDeg = (Math.acos(cosAoa) * 180) / Math.PI;
              if (rho > 0.015) {
                localAoaDeg = Math.round((Math.asin(Math.min(1, aoaSin)) * 180) / Math.PI);
                if (localAoaDeg > maxAoaDeg) maxAoaDeg = localAoaDeg;
              }

              // Aerodynamic weathercock torque: thick high-speed airflow gently resists wrenching nose far off prograde
              if (rho > 0.06 && relSpd > 1.4 && !this.lesActive) {
                const cross = noseX * (relVY / relSpd) - noseY * (relVX / relSpd);
                const aeroTorque = cross * rho * Math.min(relSpd, 4.8) * (0.00028 / WORLD_SCALE) * dt;
                this.rocketAngVel += aeroTorque;
              }
            }

            // Real quadratic aerodynamic drag (1/2 rho v^2 Cd) — scaled by 1/WORLD_SCALE to preserve total drag Δv,
            // with +18% denser lower-atmosphere bite during prograde ascent (tail-first reentry braking stays unchanged)
            const aoaMult = 1 + 4.4 * aoaSin * aoaSin;
            const isTailFirst = fullAoaDeg >= safeRetroDeg;
            const bluntShieldDrag = isTailFirst ? 1.55 : 1.0;
            const ascentDragMult = isTailFirst ? 1.0 : 1.18;
            const linLoss = (0.0022 / WORLD_SCALE) * rho * bluntShieldDrag * ascentDragMult;
            const quadLoss = (0.0086 / WORLD_SCALE) * rho * relSpd * aoaMult * bluntShieldDrag * ascentDragMult;
            const baseDragFactor = Math.max(0.86, 1 - linLoss - quadLoss);
            const dragFactor = dt === 1 ? baseDragFactor : Math.pow(baseDragFactor, dt);
            this.rocketVX = b.vx + relVX * dragFactor;
            this.rocketVY = b.vy + relVY * dragFactor;

            maxAtmoDensity = Math.max(maxAtmoDensity, rho);
            const qLoad = (rho * relSpd * relSpd * aoaMult) / 1.95;
            if (qLoad > maxQ) maxQ = qLoad;

            const thermalLoad =
              (rho * relSpd * Math.min(relSpd, 6.2) * (0.55 + 0.65 * aoaSin)) / 2.0;
            maxHeat = Math.max(maxHeat, thermalLoad);

            // Orientation-dependent Reentry Heat Shield model:
            // Only accumulates significant heat during real atmospheric descent or extreme lower-atmo overspeed,
            // never during a normal upper-atmosphere Stage 2 orbital insertion burn.
            const isReentryRegime =
              !this.parachuteDeployed &&
              !this.lesActive &&
              rho > 0.03 &&
              ((radialVel < -0.45 && relSpd > 2.7 && alt < b.atmoHeight * 0.77) ||
                (relSpd > 5.6 && alt < b.atmoHeight * 0.65));

            if (isReentryRegime) {
              const tailFirst = fullAoaDeg >= safeRetroDeg;
              shieldAlignedThisTick = tailFirst;
              const rawFlux = rho * Math.pow(Math.max(0, relSpd - 2.1), 2.35);
              // Aft heat shield blocks 85% of reentry flux when pointed Retrograde!
              const orientationMult = tailFirst ? 0.15 : 1.0;
              const kitMult = ablativeKit ? 0.58 : 1.0;
              const rate = rawFlux * orientationMult * kitMult * (0.58 / WORLD_SCALE);
              activeHeatingRate = Math.max(activeHeatingRate, rate);
            }

            if (b.kind === 'gas' || b.kind === 'ice') {
              // Crushing gas giant pressure deep inside clouds
              if (normalized > 0.72) {
                this.triggerExplosion(this.rocketX, this.rocketY, b, {
                  cause: 'GAS_GIANT_PRESSURE',
                  title: `Crushed in ${b.name}'s Atmosphere`,
                  telemetryDetail: `Cloud depth ${Math.round(normalized * 100)}% · No solid surface`,
                  tip: `${b.name} has no solid ground—keep Periapsis above its cloud deck for a safe orbital flyby.`,
                  wasAscentFailure: false,
                });
                return;
              }
            } else if (
              qLoad > 1.35 &&
              localAoaDeg > 22 &&
              rho > 0.12 &&
              !this.parachuteDeployed &&
              !this.lesActive
            ) {
              this.onMilestoneToast?.(
                'Max-Q Structural Failure',
                'Aerodynamic shear tore the rocket apart — stay near prograde through Max-Q!'
              );
              this.triggerExplosion(this.rocketX, this.rocketY, b, {
                cause: 'MAX_Q_SHEAR',
                title: 'Max-Q Structural Shear',
                telemetryDetail: `${localAoaDeg}° off prograde @ Q=${qLoad.toFixed(2)} (${Math.round(alt)} km)`,
                tip: 'Pitch gradually during Max-Q and keep your nose within 20° of your flight path until upper atmosphere clears—or hit [Backspace] to fire the Launch Escape Tower!',
                wasAscentFailure: true,
              });
              return;
            }
          }
        }
      }

      this.currentAtmoDensity = maxAtmoDensity;
      this.currentAtmoDrag = Math.min(1, maxAtmoDensity);
      this.currentDynamicPressureQ = maxQ;
      this.currentAoaDeg = maxAoaDeg;
      this.currentCrosswind = activeCrosswind;
      this.currentHeat = maxHeat;
      this.heatShieldAligned = shieldAlignedThisTick;

      // Integrate capsule thermal heat load (0–100%)
      if (activeHeatingRate > 0.02 / WORLD_SCALE) {
        this.heatLoadPct = Math.min(100, this.heatLoadPct + activeHeatingRate * dt);
        if (this.heatLoadPct > this.peakHeatLoadPct) {
          this.peakHeatLoadPct = this.heatLoadPct;
        }
        if (this.heatLoadPct >= 100) {
          const pBody = this.bodies[this.getPrimaryBodyIdx()];
          const relSpd = Math.hypot(this.rocketVX - pBody.vx, this.rocketVY - pBody.vy);
          this.onMilestoneToast?.(
            'Thermal Reentry Breakup',
            this.heatShieldAligned
              ? 'Entry speed overwhelmed the heat shield — brake before entering atmosphere!'
              : 'Heat shield unaligned! Turn Brake [D] (Retrograde) before hitting the atmosphere.'
          );
          this.triggerExplosion(this.rocketX, this.rocketY, pBody, {
            cause: 'REENTRY_HEAT',
            title: 'Thermal Reentry Breakup',
            telemetryDetail: `${relSpd.toFixed(2)} km/s · Shield ${
              this.heatShieldAligned ? 'Overloaded (too steep)' : 'Unaligned (nose/side exposed)'
            }`,
            tip: this.heatShieldAligned
              ? 'Burn Brake [D] in orbit for a shallower reentry angle so the atmosphere slows you gradually.'
              : 'Point tail-first with Brake [D] (Retrograde) before hitting the atmosphere so the bottom heat shield absorbs the plasma.',
            wasAscentFailure: false,
          });
          return;
        }
      } else if (this.heatLoadPct > 0) {
        const coolRate = (maxAtmoDensity > 0.01 ? 0.16 : 0.12) / WORLD_SCALE;
        this.heatLoadPct = Math.max(0, this.heatLoadPct - coolRate * dt);
        if (this.peakHeatLoadPct >= 25 && this.heatLoadPct < 15 && !this.milestones.survivedReentryHeat) {
          this.milestones.survivedReentryHeat = true;
          this.onMilestoneToast?.(
            'Heat Shield Held!',
            'Peak reentry plasma survived — prepare parachutes [P] below 2.55 km/s.'
          );
        }
      }

      const earthAlt = Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py) - EARTH_RADIUS;
      if (earthAlt >= ATMO_HEIGHT && !this.milestones.clearedAtmo) {
        this.milestones.clearedAtmo = true;
        // Automatically jettison unused Escape Tower once safely in vacuum above atmosphere
        if (!this.lesJettisoned && !this.lesActive) {
          this.jettisonLesTower(false);
        }
      }

      // Compute subtle gravity-turn pitch target during Earth atmospheric ascent
      if (
        !this.milestones.reachedOrbit &&
        earthAlt >= Math.round(95 * WORLD_SCALE) &&
        earthAlt <= ATMO_HEIGHT - Math.round(20 * WORLD_SCALE) &&
        this.getPrimaryBodyIdx() === EARTH_IDX
      ) {
        const rx = this.rocketX - earth.px;
        const ry = this.rocketY - earth.py;
        const rLen = Math.max(1, Math.hypot(rx, ry));
        const nx = rx / rLen;
        const ny = ry / rLen;
        const relVX = this.rocketVX - earth.vx;
        const relVY = this.rocketVY - earth.vy;
        const vVert = relVX * nx + relVY * ny;
        const vTang = relVX * -ny + relVY * nx;

        if (vVert > -0.15) {
          const radialAngle = Math.atan2(ry, rx);
          let signedTilt = this.rocketAngle - radialAngle;
          while (signedTilt < -Math.PI) signedTilt += Math.PI * 2;
          while (signedTilt > Math.PI) signedTilt -= Math.PI * 2;

          if (vTang < -0.25 || signedTilt < -0.16) {
            this.recommendedTurnDir = -1;
          } else if (vTang > 0.25 || signedTilt > 0.16) {
            this.recommendedTurnDir = 1;
          }

          const turnStartAlt = Math.round(280 * WORLD_SCALE);
          const climbFrac = Math.max(
            0,
            Math.min(1, (earthAlt - turnStartAlt) / (ATMO_HEIGHT - turnStartAlt))
          );
          const recDeg = Math.round(74 * Math.pow(climbFrac, 1.45));
          this.recommendedPitchDeg = recDeg;
          this.recommendedPitchAngleRad =
            radialAngle + this.recommendedTurnDir * ((recDeg * Math.PI) / 180);
        } else {
          this.recommendedPitchDeg = null;
          this.recommendedPitchAngleRad = null;
        }
      } else {
        this.recommendedPitchDeg = null;
        this.recommendedPitchAngleRad = null;
      }

      if (this.parachuteDeployed) {
        const pBody = this.bodies[this.getPrimaryBodyIdx()];
        if (pBody.hasParachuteAtmo) {
          // Two-stage Drogue (>450 km: brisk ~1.4 km/s) -> Main Canopy (<=260 km: gentle ~0.5 km/s splashdown)
          const pAlt = Math.max(
            0,
            Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py) - pBody.radius
          );
          const drogueBlend = Math.max(0, Math.min(1, (pAlt - 260) / 240));
          const baseChuteFactor = 0.945 + drogueBlend * (0.974 - 0.945);
          const chuteDrag = Math.pow(baseChuteFactor, dt / WORLD_SCALE);
          this.rocketVX = pBody.vx + (this.rocketVX - pBody.vx) * chuteDrag;
          this.rocketVY = pBody.vy + (this.rocketVY - pBody.vy) * chuteDrag;
        }
      }

      this.rocketX += this.rocketVX * dt;
      this.rocketY += this.rocketVY * dt;

      // Record trail & ghost at consistent simulation spacing even during slow-motion
      this.trailAccum += Math.min(dt, 1);
      if (this.trailAccum >= 1) {
        this.trailAccum -= 1;
        this.ghostSampleCounter++;
        this.pushGhostSample(false);
        const curP = this.getPrimaryBodyIdx();
        const pb = this.bodies[curP];
        this.trail.push({
          dx: this.rocketX - pb.px,
          dy: this.rocketY - pb.py,
          bodyIdx: curP,
        });
        if (this.trail.length > 1400) this.trail.shift();
      }

      this.updateMilestonesAndCollisions(dt);
    }

    this.updateFuelStations(dt);
    this.updateDailyEasterEgg(dt);
    this.updateAlienShips(dt);
    this.updateDebris(dt);
  }

  private updateDailyEasterEgg(dt: number): void {
    const egg = this.dailyEgg;
    if (!egg || this.mode !== 'DAILY') return;

    const hostBody = this.bodies[egg.bodyIdx];
    egg.orbitAngle += egg.angularVel * dt;
    const c = Math.cos(egg.orbitAngle);
    const s = Math.sin(egg.orbitAngle);
    const vOrb = egg.angularVel * egg.orbitRadius;
    egg.px = hostBody.px + c * egg.orbitRadius;
    egg.py = hostBody.py + s * egg.orbitRadius;
    egg.vx = hostBody.vx - s * vOrb;
    egg.vy = hostBody.vy + c * vOrb;

    if (!this.hasLaunched || this.isExploding || this.hasLandedEarth) return;

    const primaryIdx = this.getPrimaryBodyIdx();
    if (primaryIdx === egg.bodyIdx) {
      this.milestones.reachedEggBodySoi = true;
    }

    const dist = Math.hypot(this.rocketX - egg.px, this.rocketY - egg.py);
    if (!this.milestones.eggDiscovered && dist <= egg.spec.captureRadiusKm) {
      this.milestones.eggDiscovered = true;
      this.milestones.reachedEggBodySoi = true;
      if (this.timeWarpIndex > NORMAL_WARP_INDEX) {
        this.timeWarpIndex = NORMAL_WARP_INDEX;
      }
      this.shockwaves.push({
        x: egg.px,
        y: egg.py,
        frame: 0,
        maxRadius: egg.spec.captureRadiusKm * 1.45,
      });
      this.audio.playDiscoveryFanfare();
      this.onMilestoneToast?.(
        `✦ Relic Found: ${egg.spec.artifactName}`,
        `${egg.spec.lore} Press Score to lock your Daily result!`
      );
      return;
    }

    // Subtle proximity sonar ping when Tip 3 Radar is active and ship is closing in
    if (
      this.dailyDecodedClues[2] &&
      !this.milestones.eggDiscovered &&
      (primaryIdx === egg.bodyIdx || dist < 14_000 * WORLD_SCALE)
    ) {
      const strength = Math.max(
        5,
        Math.min(
          100,
          Math.round(100 * Math.exp(-Math.max(0, dist - egg.spec.captureRadiusKm) / (4800 * WORLD_SCALE)))
        )
      );
      const pingCadenceTicks = Math.max(38, Math.round(150 - strength * 1.05));
      if (this.missionElapsedTicks - this.lastRadarPingTick >= pingCadenceTicks) {
        this.lastRadarPingTick = this.missionElapsedTicks;
        this.audio.playRadarPing(strength);
      }
    }
  }

  private updateAlienShips(dt: number): void {
    if (this.mode !== 'DAILY' || this.alienShips.length === 0) return;

    for (const ship of this.alienShips) {
      const hostBody = this.bodies[ship.bodyIdx];
      ship.orbitAngle += ship.angularVel * dt;
      const c = Math.cos(ship.orbitAngle);
      const s = Math.sin(ship.orbitAngle);
      const vOrb = ship.angularVel * ship.orbitRadius;
      ship.px = hostBody.px + c * ship.orbitRadius;
      ship.py = hostBody.py + s * ship.orbitRadius;
      ship.vx = hostBody.vx - s * vOrb;
      ship.vy = hostBody.vy + c * vOrb;
    }

    if (!this.hasLaunched || this.isExploding || this.hasLandedEarth) {
      return;
    }

    for (const ship of this.alienShips) {
      const slot = ship.spec.slot;
      const dist = Math.hypot(this.rocketX - ship.px, this.rocketY - ship.py);

      // Organic discovery if pilot flies near Ship 2 or Ship 3 before convincing prior alien
      if (!this.dailyRevealedStops[slot] && dist <= ship.spec.commsRadiusKm * 2.2) {
        this.dailyRevealedStops[slot] = true;
        this.onAlienSpotted?.(slot);
      }

      const inRange = dist <= ship.spec.commsRadiusKm;
      const wasInRange = this.lastInRangeAlienSlots.has(slot);
      if (inRange && !wasInRange) {
        this.lastInRangeAlienSlots.add(slot);
        if (!this.dailyConvincedAliens[slot]) {
          // Drop high time warp gently so pilot can hail without overshooting comms range
          if (this.timeWarpIndex > NORMAL_WARP_INDEX + 1) {
            this.timeWarpIndex = NORMAL_WARP_INDEX;
          }
          this.audio.playAlienHailChime();
          this.onAlienInRange?.(slot);
        }
      } else if (!inRange && wasInRange) {
        this.lastInRangeAlienSlots.delete(slot);
      }
    }
  }

  private updateFuelStations(dt: number): void {
    if (this.undockGraceTicks > 0) {
      this.undockGraceTicks = Math.max(0, this.undockGraceTicks - dt);
    }

    if (this.fuelStations.length === 0) {
      this.dockedStationId = null;
      this.dockingState = 'NONE';
      this.nearestStationId = null;
      this.nearestStationDistKm = null;
      this.nearestStationRelSpeedKmS = null;
      return;
    }

    // 1. Advance every unlocked orbital & surface fuel station in sync with its host body
    for (const st of this.fuelStations) {
      const body = this.bodies[st.bodyIdx];
      if (st.cooldownTicks > 0) {
        st.cooldownTicks = Math.max(0, st.cooldownTicks - dt);
      }
      if (st.kind === 'ORBITAL') {
        st.orbitAngle += st.angularVel * dt;
        const vOrb = st.angularVel * st.orbitRadius;
        st.px = body.px + Math.cos(st.orbitAngle) * st.orbitRadius;
        st.py = body.py + Math.sin(st.orbitAngle) * st.orbitRadius;
        st.vx = body.vx - Math.sin(st.orbitAngle) * vOrb;
        st.vy = body.vy + Math.cos(st.orbitAngle) * vOrb;
      } else {
        st.px = body.px + Math.cos(st.orbitAngle) * st.orbitRadius;
        st.py = body.py + Math.sin(st.orbitAngle) * st.orbitRadius;
        st.vx = body.vx;
        st.vy = body.vy;
      }
    }

    if (!this.hasLaunched || this.hasLandedEarth || this.isExploding || this.lesActive) {
      this.dockedStationId = null;
      this.dockingState = 'NONE';
      this.nearestStationId = null;
      this.nearestStationDistKm = null;
      this.nearestStationRelSpeedKmS = null;
      return;
    }

    const mods = getDockingModifiers(this.unlockedTechIds);

    // 2. Find nearest station to spacecraft
    let nearest: FuelStationRuntime | null = null;
    let nearestDist = Number.POSITIVE_INFINITY;
    for (const st of this.fuelStations) {
      const d = Math.hypot(this.rocketX - st.px, this.rocketY - st.py);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = st;
      }
    }

    if (!nearest) return;
    const relSpeed = Math.hypot(this.rocketVX - nearest.vx, this.rocketVY - nearest.vy);
    this.nearestStationId = nearest.id;
    this.nearestStationDistKm = Math.round(nearestDist);
    this.nearestStationRelSpeedKmS = Math.round(relSpeed * 100) / 100;

    // Helper: check if tanks need fuel & pump propellant
    const needsFuel = (): boolean => {
      if (this.stageFuels[this.currentStage] < this.stageMaxFuels[this.currentStage] - 0.5) {
        return true;
      }
      if (mods.crossStageFill) {
        for (let s = this.currentStage + 1; s < 3; s++) {
          if (this.stageFuels[s] < this.stageMaxFuels[s] - 0.5) return true;
        }
      }
      return false;
    };

    const pumpFuel = (ratePerTick: number): boolean => {
      let filledAny = false;
      const curMax = this.stageMaxFuels[this.currentStage];
      if (this.stageFuels[this.currentStage] < curMax) {
        this.stageFuels[this.currentStage] = Math.min(
          curMax,
          this.stageFuels[this.currentStage] + ratePerTick * dt
        );
        filledAny = true;
      }
      if (mods.crossStageFill) {
        for (let s = this.currentStage + 1; s < 3; s++) {
          const maxF = this.stageMaxFuels[s];
          if (this.stageFuels[s] < maxF) {
            this.stageFuels[s] = Math.min(maxF, this.stageFuels[s] + ratePerTick * 0.85 * dt);
            filledAny = true;
          }
        }
      }
      return filledAny;
    };

    // 3. Surface Fuel Pad refueling (when safely landed near a pad)
    if (this.landedBodyIdx !== null) {
      const surfacePad = this.fuelStations.find(
        (st) =>
          st.kind === 'SURFACE' &&
          st.bodyIdx === this.landedBodyIdx &&
          Math.hypot(this.rocketX - st.px, this.rocketY - st.py) <= st.dockRadius * 1.45
      );
      if (surfacePad) {
        const wasDocked = this.dockedStationId === surfacePad.id;
        this.dockedStationId = surfacePad.id;
        this.nearestStationId = surfacePad.id;
        this.nearestStationDistKm = Math.round(
          Math.hypot(this.rocketX - surfacePad.px, this.rocketY - surfacePad.py)
        );
        this.nearestStationRelSpeedKmS = 0;

        if (!wasDocked) {
          this.dockedFullNotified = !needsFuel();
          this.audio.playDockingLock();
          this.onMilestoneToast?.(
            `Connected: ${surfacePad.name}`,
            'Surface fuel hose locked — transferring cryo propellant.'
          );
        }

        if (needsFuel()) {
          pumpFuel(1.9 * mods.pumpRateMultiplier);
          this.dockingState = 'DOCKED_FUELING';
        } else {
          this.dockingState = 'TANK_FULL';
          if (!this.dockedFullNotified) {
            this.dockedFullNotified = true;
            this.refuelsCompleted++;
            this.audio.playTankFullChime();
            this.onMilestoneToast?.(
              'Tanks Refilled · 100%',
              `${surfacePad.shortName} transfer complete. Ready for liftoff!`
            );
          }
        }
      } else {
        this.dockedStationId = null;
        this.dockingState = 'NONE';
        this.dockedFullNotified = false;
      }
      return;
    }

    // 4. Orbital Fuel Station docking & refueling
    const orbitalStations = this.fuelStations.filter((st) => st.kind === 'ORBITAL');
    let activeOrbital: FuelStationRuntime | null = null;
    let activeOrbDist = Number.POSITIVE_INFINITY;
    for (const st of orbitalStations) {
      const d = Math.hypot(this.rocketX - st.px, this.rocketY - st.py);
      if (d < activeOrbDist) {
        activeOrbDist = d;
        activeOrbital = st;
      }
    }

    if (!activeOrbital) {
      this.dockedStationId = null;
      this.dockingState = 'NONE';
      return;
    }

    const orbRelSpeed = Math.hypot(
      this.rocketVX - activeOrbital.vx,
      this.rocketVY - activeOrbital.vy
    );
    const isThrustingToLeave =
      this.isMainEngineCommanded() && this.throttle > 0.15 && this.stageFuels[this.currentStage] > 0;

    // Allow pilot to smoothly undock simply by firing main engine!
    if (this.dockedStationId && isThrustingToLeave) {
      this.undockFromStation();
      return;
    }

    const alreadyDockedHere = this.dockedStationId === activeOrbital.id;
    const insideDockRing = activeOrbDist <= activeOrbital.dockRadius;
    const insideApproachRing = activeOrbDist <= activeOrbital.dockRadius * 2.6;

    if (
      (alreadyDockedHere && activeOrbDist <= activeOrbital.dockRadius * 1.35) ||
      (insideDockRing &&
        this.undockGraceTicks <= 0 &&
        activeOrbital.cooldownTicks <= 0 &&
        orbRelSpeed <= mods.maxRelSpeedKmS)
    ) {
      if (!alreadyDockedHere) {
        this.dockedStationId = activeOrbital.id;
        this.dockedFullNotified = !needsFuel();
        this.ignitionLatched = false;
        if (this.timeWarpIndex > NORMAL_WARP_INDEX) {
          this.timeWarpIndex = NORMAL_WARP_INDEX;
        }
        this.audio.playDockingLock();
        this.onMilestoneToast?.(
          `Docked: ${activeOrbital.name}`,
          needsFuel()
            ? 'Magnetic tether locked — pumping propellant. Burn [↑] anytime to undock.'
            : 'Magnetic tether locked — tanks already at 100%.'
        );
      }

      // Gentle magnetic station-keeping velocity damping & clean visual standoff
      const dampT = 1 - Math.pow(1 - mods.magneticDamping, Math.min(dt, 1));
      this.rocketVX += (activeOrbital.vx - this.rocketVX) * dampT;
      this.rocketVY += (activeOrbital.vy - this.rocketVY) * dampT;

      // Keep rocket cleanly positioned at ~42 km standoff beside station hub so they never overlap
      const offX = this.rocketX - activeOrbital.px;
      const offY = this.rocketY - activeOrbital.py;
      const offLen = Math.max(1, Math.hypot(offX, offY));
      const idealStandoff = Math.min(52, activeOrbital.dockRadius * 0.22);
      if (offLen > idealStandoff * 1.15 || offLen < idealStandoff * 0.72) {
        const pull = (idealStandoff - offLen) * 0.045 * Math.min(dt, 1);
        this.rocketX += (offX / offLen) * pull;
        this.rocketY += (offY / offLen) * pull;
      }

      if (needsFuel()) {
        pumpFuel(1.85 * mods.pumpRateMultiplier);
        this.dockingState = 'DOCKED_FUELING';
      } else {
        this.dockingState = 'TANK_FULL';
        if (!this.dockedFullNotified) {
          this.dockedFullNotified = true;
          this.refuelsCompleted++;
          this.audio.playTankFullChime();
          this.onMilestoneToast?.(
            'Tanks Full · 100%',
            `${activeOrbital.shortName} refuel complete! Fire [↑] or click Undock to depart.`
          );
        }
      }
    } else if (insideApproachRing && this.undockGraceTicks <= 0) {
      this.dockedStationId = null;
      this.dockedFullNotified = false;
      this.dockingState = orbRelSpeed > mods.maxRelSpeedKmS ? 'APPROACH_FAST' : 'NONE';
    } else {
      this.dockedStationId = null;
      this.dockedFullNotified = false;
      this.dockingState = 'NONE';
    }
  }

  /**
   * Real-rocketry sea-level SRB nozzle profile for Stage 1 boosters:
   * delivers peak 100% thrust off the launchpad (TWR ~1.13x) and tapers with altitude
   * to keep climb TWR steady (~1.08–1.13x) through Max-Q without runaway SSTO acceleration.
   */
  private getStageThrustMultiplier(stageIdx: 0 | 1 | 2): number {
    if (stageIdx === 0) {
      const earth = this.bodies[EARTH_IDX];
      const r = Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py);
      const rRatio = Math.min(1, (EARTH_RADIUS + 16) / Math.max(EARTH_RADIUS + 16, r));
      // Heavy Saturn-V ~6.5s ignition spool (0.976->1.006) so the massive stack visibly crawls off the clamps
      const ignitionSpool = this.hasLaunched
        ? 0.976 + 0.03 * Math.min(1, this.missionElapsedTicks / 390)
        : 1.0;
      return Math.max(0.24, Math.pow(rRatio, 2.28)) * ignitionSpool;
    }
    if (stageIdx === 1) {
      // Stage 2 vacuum bell loses slight efficiency in dense lower air while delivering full thrust above upper air
      return 1 - 0.10 * Math.min(1, this.currentAtmoDensity);
    }
    return 1.0;
  }

  private applyControls(dt: number): void {
    if (this.hasLandedEarth) return;

    const ctrlScale = dt < 1 ? Math.sqrt(dt) : Math.min(dt, 1);

    // Active Launch Escape Tower solid-motor pull-away sequence
    if (this.lesActive) {
      const abortAccel = 0.088 / WORLD_SCALE;
      this.rocketVX += Math.cos(this.rocketAngle) * abortAccel * dt;
      this.rocketVY += Math.sin(this.rocketAngle) * abortAccel * dt;
      this.lesBurnTicks -= dt;

      if (Math.random() < 0.85) {
        this.explosionParticles.push({
          x: this.rocketX - Math.cos(this.rocketAngle) * 6 + (Math.random() - 0.5) * 6,
          y: this.rocketY - Math.sin(this.rocketAngle) * 6 + (Math.random() - 0.5) * 6,
          vx: this.rocketVX - Math.cos(this.rocketAngle) * (1.8 + Math.random() * 1.4),
          vy: this.rocketVY - Math.sin(this.rocketAngle) * (1.8 + Math.random() * 1.4),
          life: 20 + Math.random() * 18,
          maxLife: 38,
          r: 254,
          g: 240,
          b: 199,
          size: 4 + Math.random() * 6,
          type: 'fire',
        });
      }

      if (this.lesBurnTicks <= 0) {
        this.jettisonLesTower(true);
        this.sasMode = 'RETROGRADE';
      }
      return;
    }

    const rcsKit = this.mode !== 'DAILY' && this.activeKitId === 'PRECISION_RCS';
    const highIspKit = this.mode !== 'DAILY' && this.activeKitId === 'HIGH_ISP';
    const rcsBoost = rcsKit ? 1.32 : 1.0;

    // Stage-dependent heavy rotational inertia: massive stacks feel weighty yet responsive enough for smooth gravity turns
    const angAccel = (this.currentStage === 0 ? 0.00058 : this.currentStage === 1 ? 0.00078 : 0.00135) * rcsBoost;
    const maxAngVel = (this.currentStage === 0 ? 0.0115 : this.currentStage === 1 ? 0.0148 : 0.0215) * (rcsKit ? 1.15 : 1.0);

    const manualRot = this.controls.left || this.controls.right;
    if (this.controls.left) this.rocketAngVel -= angAccel * ctrlScale;
    if (this.controls.right) this.rocketAngVel += angAccel * ctrlScale;

    if (manualRot) {
      this.sasMode = 'FREE';
    } else if (this.sasMode !== 'FREE' && this.hasLaunched && this.landedBodyIdx === null) {
      this.milestones.usedSas = true;
      const pIdx = this.getPrimaryBodyIdx();
      const pBody = this.bodies[pIdx];
      let targetAngle: number | null = null;

      if (this.sasMode === 'RADIAL_OUT') {
        targetAngle = Math.atan2(this.rocketY - pBody.py, this.rocketX - pBody.px);
      } else if (this.sasMode === 'TARGET' && this.targetStationId) {
        const st = this.fuelStations.find((s) => s.id === this.targetStationId);
        if (st) {
          targetAngle = Math.atan2(st.py - this.rocketY, st.px - this.rocketX);
        } else if (this.targetBodyId) {
          const tgt = this.getBodyById(this.targetBodyId);
          targetAngle = Math.atan2(tgt.py - this.rocketY, tgt.px - this.rocketX);
        }
      } else if (this.sasMode === 'TARGET' && this.targetAlienSlot !== null) {
        const ship = this.alienShips.find((s) => s.spec.slot === this.targetAlienSlot);
        if (ship) {
          targetAngle = Math.atan2(ship.py - this.rocketY, ship.px - this.rocketX);
        } else if (this.targetBodyId) {
          const tgt = this.getBodyById(this.targetBodyId);
          targetAngle = Math.atan2(tgt.py - this.rocketY, tgt.px - this.rocketX);
        }
      } else if (this.sasMode === 'TARGET' && this.targetBodyId) {
        const tgt = this.getBodyById(this.targetBodyId);
        targetAngle = Math.atan2(tgt.py - this.rocketY, tgt.px - this.rocketX);
      } else {
        const relVX = this.rocketVX - pBody.vx;
        const relVY = this.rocketVY - pBody.vy;
        if (Math.hypot(relVX, relVY) > 0.04) {
          targetAngle = Math.atan2(relVY, relVX);
          if (this.sasMode === 'RETROGRADE') targetAngle += Math.PI;
        }
      }

      if (targetAngle !== null) {
        let diff = targetAngle - this.rocketAngle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        // Mass-limited PD controller: Auto-Steer obeys heavy stage inertia so pilots must start turning early before apoapsis
        const desiredVel = Math.max(-maxAngVel, Math.min(maxAngVel, diff * 0.10));
        const velErr = desiredVel - this.rocketAngVel;
        const sasTorque = angAccel * 0.96 * ctrlScale;
        this.rocketAngVel += Math.max(-sasTorque, Math.min(sasTorque, velErr));
      }
    } else {
      // Lighter reaction-wheel auto-damping so heavy stages carry realistic rotational momentum
      const baseDamp =
        this.currentStage === 0
          ? rcsKit ? 0.955 : 0.972
          : this.currentStage === 1
          ? rcsKit ? 0.930 : 0.952
          : rcsKit ? 0.915 : 0.940;
      const damp = Math.pow(baseDamp, ctrlScale);
      this.rocketAngVel *= damp;
      if (Math.abs(this.rocketAngVel) < 0.00002) this.rocketAngVel = 0;
    }

    this.rocketAngVel = Math.max(-maxAngVel, Math.min(maxAngVel, this.rocketAngVel));
    if (this.landedBodyIdx === null) {
      this.rocketAngle += this.rocketAngVel * ctrlScale;
    } else {
      this.rocketAngVel = 0;
    }

    if (this.controls.throttleUp) this.throttle = Math.min(1, this.throttle + 0.015 * ctrlScale);
    if (this.controls.throttleDown) this.throttle = Math.max(0, this.throttle - 0.015 * ctrlScale);

    const stageCfg = STAGE_CONFIGS[this.currentStage];
    const currentFuel = this.stageFuels[this.currentStage];

    if (currentFuel > 0 && this.landedBodyIdx === null) {
      if (this.isMainEngineCommanded() && this.throttle > 0) {
        if (!this.hasLaunched) {
          this.hasLaunched = true;
          this.milestones.launched = true;
          const earthForLiftoff = this.bodies[EARTH_IDX];
          const padAlt =
            Math.hypot(this.rocketX - earthForLiftoff.px, this.rocketY - earthForLiftoff.py) -
            EARTH_RADIUS;
          if (padAlt < 90) {
            this.triggerLiftoffFireworks();
          }
        }
        // True Tsiolkovsky mass depletion: lighter tank accelerates as propellant burns (bonus sandbox fuel won't reduce pad TWR)
        const effFuelMassUnits = Math.min(currentFuel, stageCfg.maxFuel);
        const stageMass = stageCfg.dryMass + effFuelMassUnits * stageCfg.fuelMassPerUnit;
        const thrustMult = this.getStageThrustMultiplier(this.currentStage);
        const accel = (stageCfg.thrustPower / stageMass) * this.throttle * thrustMult;
        this.rocketVX += accel * Math.cos(this.rocketAngle) * dt;
        this.rocketVY += accel * Math.sin(this.rocketAngle) * dt;
        const effBurnRate =
          highIspKit && this.currentStage >= 1
            ? stageCfg.fuelBurnRate * 0.85
            : stageCfg.fuelBurnRate;
        const nextFuel = Math.max(
          0,
          currentFuel - effBurnRate * this.throttle * dt
        );
        this.stageFuels[this.currentStage] = nextFuel;

        // Automatic stage separation the instant Stage 1 or Stage 2 runs dry (manual early decouple still available)
        if (nextFuel <= 0 && this.currentStage < 2) {
          const spentName = stageCfg.shortName;
          const nextStageName = STAGE_CONFIGS[this.currentStage + 1].shortName;
          this.triggerStaging();
          this.onMilestoneToast?.(
            `${spentName} Separated`,
            `${nextStageName} stage is now active.`
          );
        } else if (nextFuel <= 0 && this.currentStage === 2) {
          this.ignitionLatched = false;
        }

        // Billowing pad steam clouds near Earth launchpad (< 115 km)
        const earth = this.bodies[EARTH_IDX];
        const earthAlt = Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py) - EARTH_RADIUS;
        if (earthAlt < 115 && Math.random() < 0.75) {
          const side = Math.random() > 0.5 ? 1 : -1;
          this.explosionParticles.push({
            x: this.rocketX + (Math.random() - 0.5) * 14,
            y: earth.py - EARTH_RADIUS - 2,
            vx: earth.vx + side * (0.4 + Math.random() * 1.4),
            vy: earth.vy - 0.15 - Math.random() * 0.4,
            life: 32 + Math.random() * 28,
            maxLife: 60,
            r: 226,
            g: 232,
            b: 240,
            size: 5 + Math.random() * 10,
            type: 'debris',
          });
        }

        // Surface dust kicking up when hovering near any rocky planet/Moon (< 195 km)
        const pIdx = this.getPrimaryBodyIdx();
        const pBody = this.bodies[pIdx];
        if (pIdx !== EARTH_IDX && pBody.landable) {
          const pDist = Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py);
          const pAlt = pDist - pBody.radius;
          if (pAlt < 195 && pAlt > 0 && Math.random() < 0.7) {
            const surfAngle = Math.atan2(this.rocketY - pBody.py, this.rocketX - pBody.px);
            const tangX = -Math.sin(surfAngle);
            const tangY = Math.cos(surfAngle);
            const side = Math.random() > 0.5 ? 1 : -1;
            const surfX = pBody.px + Math.cos(surfAngle) * (pBody.radius + 2);
            const surfY = pBody.py + Math.sin(surfAngle) * (pBody.radius + 2);
            this.explosionParticles.push({
              x: surfX + tangX * (Math.random() - 0.5) * 12,
              y: surfY + tangY * (Math.random() - 0.5) * 12,
              vx: pBody.vx + tangX * side * (0.45 + Math.random() * 1.1) + Math.cos(surfAngle) * 0.15,
              vy: pBody.vy + tangY * side * (0.45 + Math.random() * 1.1) + Math.sin(surfAngle) * 0.15,
              life: 24 + Math.random() * 24,
              maxLife: 48,
              r: pIdx === MARS_IDX ? 234 : 203,
              g: pIdx === MARS_IDX ? 120 : 213,
              b: pIdx === MARS_IDX ? 80 : 225,
              size: 3 + Math.random() * 6,
              type: 'debris',
            });
          }
        }
      }

      if (this.controls.down && this.stageFuels[this.currentStage] > 0) {
        if (!this.hasLaunched) {
          this.hasLaunched = true;
          this.milestones.launched = true;
        }
        // Fine-tuning RCS reverse puffs — rotate to Brake (Retrograde) for real orbital deceleration
        const rcsAccel = 0.0032 / WORLD_SCALE;
        this.rocketVX -= rcsAccel * Math.cos(this.rocketAngle) * dt;
        this.rocketVY -= rcsAccel * Math.sin(this.rocketAngle) * dt;
        const rcsNextFuel = Math.max(0, this.stageFuels[this.currentStage] - (0.35 / WORLD_SCALE) * dt);
        this.stageFuels[this.currentStage] = rcsNextFuel;
        if (rcsNextFuel <= 0 && this.currentStage < 2) {
          const spentName = STAGE_CONFIGS[this.currentStage].shortName;
          const nextStageName = STAGE_CONFIGS[this.currentStage + 1].shortName;
          this.triggerStaging();
          this.onMilestoneToast?.(
            `${spentName} Separated`,
            `${nextStageName} stage is now active.`
          );
        }
      }
    }
  }

  private updateMilestonesAndCollisions(dt: number): void {
    const info = this.getOrbitTelemetry();
    const earth = this.bodies[EARTH_IDX];
    const earthAlt = Math.max(0, Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py) - EARTH_RADIUS);
    if (earthAlt > this.milestones.maxAltitudeKm) {
      this.milestones.maxAltitudeKm = earthAlt;
    }
    if (info.distToMoonSurfaceKm < this.milestones.minMoonDistKm) {
      this.milestones.minMoonDistKm = info.distToMoonSurfaceKm;
    }

    const stampPassport = (
      bodyId: CelestialBodyId,
      kind: 'flyby' | 'orbit' | 'landed' | 'flagged'
    ) => {
      const list =
        kind === 'flyby'
          ? this.milestones.flybyBodies
          : kind === 'orbit'
          ? this.milestones.orbitBodies
          : kind === 'landed'
          ? this.milestones.landedBodies
          : this.milestones.flaggedBodies;
      if (!list.includes(bodyId)) {
        list.push(bodyId);
        this.onPassportStamp?.(bodyId, kind);
      }
    };

    // Notify & clamp warp when crossing into a new planet's SOI
    if (info.primary !== this.lastPrimaryIdx) {
      const enteredBody = this.bodies[info.primary];
      this.lastPrimaryIdx = info.primary;
      if (info.primary !== SUN_IDX && this.timeWarpIndex > WARP_LEVELS.indexOf(5)) {
        this.timeWarpIndex = WARP_LEVELS.indexOf(5);
      }
      stampPassport(enteredBody.id, 'flyby');
      if (!this.visitedBodyIds.has(enteredBody.id)) {
        this.visitedBodyIds.add(enteredBody.id);
        if (info.primary !== EARTH_IDX && info.primary !== MOON_IDX) {
          this.audio.playMilestoneChime([440, 554.37, 659.25, 880]);
          this.onMilestoneToast?.(
            info.primary === SUN_IDX
              ? 'Entered Interplanetary Space'
              : `Entered ${enteredBody.name} Gravity`,
            info.primary === SUN_IDX
              ? 'You escaped Earth! Open Solar Map [M] or warp to 500x/1500x to visit other planets.'
              : enteredBody.landable
              ? `Now pulled by ${enteredBody.name} — brake with [D] to orbit or prepare to land.`
              : `Now pulled by ${enteredBody.name} — watch out for crushing clouds during flybys!`
          );
        }
      }
    }

    // Track Earth orbit stability
    if (info.primary === EARTH_IDX && info.isBound && info.periapsisKm > ATMO_HEIGHT + 20) {
      this.orbitTimer += dt;
      const avgOrbitAlt = (info.periapsisKm + info.apoapsisKm) / 2;
      const err =
        Math.abs(avgOrbitAlt - this.mission.targetOrbitKm) +
        Math.abs(info.apoapsisKm - info.periapsisKm) * 0.35;
      if (err < this.milestones.bestOrbitErrorKm) {
        this.milestones.bestOrbitErrorKm = err;
      }
      if (
        !this.milestones.hitTargetOrbit &&
        Math.abs(info.periapsisKm - this.mission.targetOrbitKm) <= this.mission.targetOrbitToleranceKm &&
        Math.abs(info.apoapsisKm - this.mission.targetOrbitKm) <= this.mission.targetOrbitToleranceKm
      ) {
        this.milestones.hitTargetOrbit = true;
        this.audio.playMilestoneChime([587.33, 739.99, 880]);
        this.onMilestoneToast?.(
          'Target Orbit Locked',
          `Within ±${this.mission.targetOrbitToleranceKm} km of ${this.mission.targetOrbitKm.toLocaleString()} km.`
        );
      }

      if (!this.milestones.reachedOrbit && this.orbitTimer >= 90) {
        this.milestones.reachedOrbit = true;
        stampPassport('earth', 'orbit');
        this.timeWarpIndex = NORMAL_WARP_INDEX;
        this.audio.playMilestoneChime([523.25, 659.25, 783.99, 1046.5]);
        this.onMilestoneToast?.(
          'Orbit Achieved!',
          'You are circling Earth above the atmosphere — press [V] for Orbit View or aim for the Moon.'
        );
      }
    } else if (!this.milestones.reachedOrbit) {
      this.orbitTimer = Math.max(0, this.orbitTimer - dt);
    }

    // Track Moon Gravity Zone & Lunar Orbit
    if (info.primary === MOON_IDX) {
      if (!this.milestones.reachedMoonSoi) {
        this.milestones.reachedMoonSoi = true;
        stampPassport('moon', 'flyby');
        this.timeWarpIndex = Math.min(this.timeWarpIndex, NORMAL_WARP_INDEX + 1);
        this.audio.playMilestoneChime([440, 554.37, 659.25, 880]);
        this.onMilestoneToast?.(
          'Entered Moon Gravity',
          'You are now pulled by the Moon — use Brake [D] to slow into orbit or land.'
        );
      }
      if (info.isBound && info.periapsisKm > 15 && info.apoapsisKm < MOON_SOI) {
        this.lunarOrbitTimer += dt;
        if (!this.milestones.reachedLunarOrbit && this.lunarOrbitTimer >= 95) {
          this.milestones.reachedLunarOrbit = true;
          stampPassport('moon', 'orbit');
          this.audio.playMilestoneChime([523.25, 659.25, 783.99, 1046.5]);
          this.onMilestoneToast?.('Moon Orbit Achieved!', 'Closed orbit locked around the Moon.');
        }
      }
    } else if (info.primary !== EARTH_IDX) {
      // Track closed orbit around ANY other planet or Sun for Planet Passport
      const pBody = this.bodies[info.primary];
      const safePe = Math.max(20, pBody.atmoHeight);
      if (info.isBound && info.periapsisKm > safePe && (info.primary === SUN_IDX || info.apoapsisKm < pBody.soi)) {
        const key = pBody.id;
        this.bodyOrbitTimers[key] = (this.bodyOrbitTimers[key] || 0) + dt;
        if (this.bodyOrbitTimers[key] >= 80 && !this.milestones.orbitBodies.includes(pBody.id)) {
          stampPassport(pBody.id, 'orbit');
          this.audio.playMilestoneChime([523.25, 659.25, 783.99, 1046.5]);
          this.onMilestoneToast?.(`${pBody.name} Orbit Achieved!`, `Passport stamped for ${pBody.name} orbit.`);
        }
      }
    }

    // Live check for Career Contract completion toast
    if (this.mode === 'CAREER' && this.activeContractId && !this.careerContractToastFired) {
      const check = evaluateContractObjectives(this.activeContractId, this.milestones);
      if (check.completed) {
        this.careerContractToastFired = true;
        const contract = getContractById(this.activeContractId);
        this.onCareerContractCompleted?.(this.activeContractId);
        this.audio.playMilestoneChime([523.25, 659.25, 783.99, 1046.5]);
        this.onMilestoneToast?.(
          `Contract Complete: ${contract?.title ?? 'Career'}`,
          contract?.unlockLabel
            ? `${contract.unlockLabel} — click Score & End Flight or keep exploring!`
            : 'Click Score & End Flight or continue exploring!'
        );
      }
    }

    // Auto-engage 0.5x Landing Slow-Mo when descending close to ANY landable non-Earth world (Moon, Mars, Mercury, Venus)
    const primaryBody = this.bodies[info.primary];
    if (info.primary !== EARTH_IDX && primaryBody.landable && this.landedBodyIdx === null) {
      const triggerAlt = Math.max(Math.round(760 * WORLD_SCALE), primaryBody.radius * 0.9);
      const resetAlt = triggerAlt + Math.round(480 * WORLD_SCALE);
      if (info.altitudeKm > resetAlt) {
        if (this.slowMoTriggeredForBody === info.primary) {
          this.slowMoTriggeredForBody = null;
        }
      } else if (
        this.slowMoTriggeredForBody !== info.primary &&
        info.altitudeKm < triggerAlt &&
        this.timeWarpIndex >= NORMAL_WARP_INDEX
      ) {
        this.slowMoTriggeredForBody = info.primary;
        this.timeWarpIndex = SLOW_MO_HALF_INDEX;
        this.onMilestoneToast?.(
          `Landing Slow-Mo (0.5x)`,
          `Time slowed for ${primaryBody.name} descent — press [S] for 0.25x or 1x anytime.`
        );
      }
    }

    // Check spectator boat proximity around Earth
    for (const boat of this.boats) {
      if (!boat.alive) continue;
      const bx = earth.px + Math.cos(boat.angle) * EARTH_RADIUS;
      const by = earth.py + Math.sin(boat.angle) * EARTH_RADIUS;
      if (Math.hypot(this.rocketX - bx, this.rocketY - by) < 80) {
        boat.alive = false;
      }
    }

    // Surface collisions across ALL bodies in the Solar System
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      const dist = Math.hypot(this.rocketX - b.px, this.rocketY - b.py);
      const hitRadius = i === EARTH_IDX ? b.radius + 4 : b.radius + 14;
      if (dist > hitRadius) continue;

      const relVX = this.rocketVX - b.vx;
      const relVY = this.rocketVY - b.vy;
      const relSpd = Math.hypot(relVX, relVY);
      const surfaceAngle = Math.atan2(this.rocketY - b.py, this.rocketX - b.px);

      if (i === EARTH_IDX) {
        if (this.parachuteDeployed && relSpd < 0.78) {
          this.hasLandedEarth = true;
          this.ignitionLatched = false;
          this.milestones.splashedDown = true;
          if (this.peakHeatLoadPct >= 25) {
            this.milestones.survivedReentryHeat = true;
          }
          if (this.abortedDuringFlight) {
            this.crewAbortedSafely = true;
            this.milestones.crewAbortedSafely = true;
          }
          stampPassport('earth', 'landed');

          let angleDiff = Math.abs(surfaceAngle - this.mission.recoveryTargetAngle);
          angleDiff = Math.min(angleDiff, Math.PI * 2 - angleDiff);
          if (angleDiff < 0.14) {
            this.milestones.hitRecoveryZone = true;
          }

          this.audio.playMilestoneChime([523.25, 659.25, 783.99, 1046.5]);
          this.onMilestoneToast?.(
            this.crewAbortedSafely ? 'Abort Successful — Crew Saved!' : 'Safe Splashdown!',
            this.crewAbortedSafely
              ? 'Launch Escape capsule splashed down safely under triple canopies.'
              : 'Crew recovered safely in the ocean.'
          );
          this.concludeFlight(false);
        } else {
          this.triggerExplosion(this.rocketX, this.rocketY, b, {
            cause: 'HARD_SPLASHDOWN',
            title: 'Hard Ocean Impact',
            telemetryDetail: `${relSpd.toFixed(2)} km/s · Parachutes ${
              this.parachuteDeployed ? 'Deployed (too fast)' : 'Stowed'
            }`,
            tip: this.parachuteDeployed
              ? 'Use a brief Brake [D] burn before splashdown so impact speed stays under 0.78 km/s.'
              : `Press [P] to deploy parachutes below ${Math.round(ATMO_HEIGHT * 0.86).toLocaleString()} km once speed drops under 2.55 km/s.`,
            wasAscentFailure: !this.milestones.clearedAtmo,
          });
        }
        return;
      }

      if (b.landable) {
        let uprightDiff = Math.abs(surfaceAngle - this.rocketAngle);
        while (uprightDiff > Math.PI) uprightDiff = Math.abs(uprightDiff - Math.PI * 2);
        const tiltDeg = Math.round((uprightDiff * 180) / Math.PI);

        const safeByLegs = this.landingLegsDeployed && relSpd < 0.78 && uprightDiff < 0.44;
        const safeByChutes = b.hasParachuteAtmo && this.parachuteDeployed && relSpd < 0.80;

        if (safeByLegs || safeByChutes) {
          while (this.currentStage < 2) {
            this.triggerStaging();
          }
          this.landedBodyIdx = i;
          this.landedRelAngle = surfaceAngle;
          this.ignitionLatched = false;
          this.rocketVX = b.vx;
          this.rocketVY = b.vy;
          this.timeWarpIndex = NORMAL_WARP_INDEX;

          const alreadyFlagged = this.plantedFlags.some((f) => f.bodyIdx === i);
          if (!alreadyFlagged) {
            this.plantedFlags.push({ bodyIdx: i, angle: surfaceAngle + 18 / Math.max(180, b.radius) });
          }

          stampPassport(b.id, 'landed');
          stampPassport(b.id, 'flagged');

          if (i === MOON_IDX) {
            this.hasLandedMoon = true;
            if (!this.milestones.landedMoon) {
              this.milestones.landedMoon = true;
              this.milestones.plantedFlag = true;
            }
          }

          this.audio.playMilestoneChime([392, 523.25, 659.25, 783.99, 1046.5]);
          this.onMilestoneToast?.(
            `Touchdown on ${b.name}!`,
            `Flag planted! Hold [↑] to lift off, or click Score Mission.`
          );
        } else {
          let diagnosis: CrashDiagnosis;
          if (!this.landingLegsDeployed && !(b.hasParachuteAtmo && this.parachuteDeployed)) {
            diagnosis = {
              cause: 'NO_LEGS',
              title: `${b.name} Crash — Legs Stowed`,
              telemetryDetail: `${relSpd.toFixed(2)} km/s · ${tiltDeg}° tilt · Legs Retracted`,
              tip: 'Press [L] to extend Landing Legs well before touchdown (also detaches lower stages automatically).',
              wasAscentFailure: false,
            };
          } else if (relSpd >= 0.78) {
            diagnosis = {
              cause: 'HARD_LANDING_SPEED',
              title: `${b.name} Hard Impact`,
              telemetryDetail: `Touchdown at ${relSpd.toFixed(2)} km/s (max 0.78 km/s) · ${tiltDeg}° tilt`,
              tip: 'Select Brake [D], drop into 0.5x Slow-Mo [S], and throttle smoothly to get below 0.78 km/s before contact.',
              wasAscentFailure: false,
            };
          } else {
            diagnosis = {
              cause: 'LANDING_TILT',
              title: `${b.name} Tip-Over Crash`,
              telemetryDetail: `Tilt ${tiltDeg}° at touchdown (max 25°) · ${relSpd.toFixed(2)} km/s`,
              tip: 'Switch Auto-Steer to Level [W] in the final 100 km so the lander stands upright onto its legs.',
              wasAscentFailure: false,
            };
          }
          this.triggerExplosion(this.rocketX, this.rocketY, b, diagnosis);
        }
        return;
      }

      // Star or gas/ice giant core collision
      this.triggerExplosion(this.rocketX, this.rocketY, b, {
        cause: b.kind === 'star' ? 'SOLAR_CORONA' : 'GAS_GIANT_PRESSURE',
        title: `Lost in ${b.name}`,
        telemetryDetail: `Impact speed ${relSpd.toFixed(2)} km/s`,
        tip: `${b.name} cannot be landed on—maintain orbital velocity to swing around it safely.`,
        wasAscentFailure: false,
      });
      return;
    }
  }

  private updateDebris(dt: number): void {
    const earth = this.bodies[EARTH_IDX];
    for (let i = this.debrisList.length - 1; i >= 0; i--) {
      const d = this.debrisList[i];
      for (let bIdx = 0; bIdx < this.bodies.length; bIdx++) {
        const b = this.bodies[bIdx];
        const dx = b.px - d.x;
        const dy = b.py - d.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0) {
          const dist = Math.sqrt(distSq);
          const f = (G_CONST * b.mass) / distSq;
          d.vx += f * (dx / dist) * dt;
          d.vy += f * (dy / dist) * dt;
        }
      }

      const earthAlt = Math.hypot(d.x - earth.px, d.y - earth.py) - EARTH_RADIUS;
      if (earthAlt > 0 && earthAlt < ATMO_HEIGHT) {
        const baseDrag = 1 - (0.03 / WORLD_SCALE) * (1 - earthAlt / ATMO_HEIGHT);
        const drag = dt === 1 ? baseDrag : Math.pow(baseDrag, dt);
        d.vx = earth.vx + (d.vx - earth.vx) * drag;
        d.vy = earth.vy + (d.vy - earth.vy) * drag;
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.rot * dt;

      let hit = false;
      for (let bIdx = 0; bIdx < this.bodies.length; bIdx++) {
        const b = this.bodies[bIdx];
        if (Math.hypot(d.x - b.px, d.y - b.py) <= b.radius) {
          this.spawnDebrisImpact(d.x, d.y, b);
          hit = true;
          if (bIdx === EARTH_IDX) {
            const impactAngle = Math.atan2(d.y - earth.py, d.x - earth.px);
            for (const boat of this.boats) {
              if (!boat.alive) continue;
              let diff = Math.abs(impactAngle - boat.angle);
              diff = Math.min(diff, Math.PI * 2 - diff);
              if (diff < 0.038 / WORLD_SCALE) {
                boat.alive = false;
              }
            }
          }
          break;
        }
      }

      if (hit) {
        this.debrisList.splice(i, 1);
      }
    }
  }

  private spawnSeparationPuff(x: number, y: number): void {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 2.2;
      const life = 22 + Math.random() * 24;
      this.explosionParticles.push({
        x,
        y,
        vx: this.rocketVX + Math.cos(a) * spd,
        vy: this.rocketVY + Math.sin(a) * spd,
        life,
        maxLife: life,
        r: 220,
        g: 235,
        b: 255,
        size: 3 + Math.random() * 4,
        type: 'spark',
      });
    }
  }

  private spawnDebrisImpact(x: number, y: number, hitBody: CelestialBody): void {
    this.shockwaves.push({ x, y, frame: 0, maxRadius: 420 });
    const nx = (x - hitBody.px) / Math.max(1, Math.hypot(x - hitBody.px, y - hitBody.py));
    const ny = (y - hitBody.py) / Math.max(1, Math.hypot(x - hitBody.px, y - hitBody.py));
    for (let i = 0; i < 90; i++) {
      const spd = 1.5 + Math.random() * 9;
      const life = 30 + Math.random() * 60;
      this.explosionParticles.push({
        x,
        y,
        vx: hitBody.vx + nx * spd + (Math.random() - 0.5) * 4,
        vy: hitBody.vy + ny * spd + (Math.random() - 0.5) * 4,
        life,
        maxLife: life,
        r: 255,
        g: 100 + Math.random() * 120,
        b: 20,
        size: 4 + Math.random() * 14,
        type: 'fire',
      });
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    hitBody: CelestialBody,
    diagnosis?: CrashDiagnosis
  ): void {
    if (this.isExploding) return;
    this.isExploding = true;
    this.ignitionLatched = false;
    this.explosionX = x;
    this.explosionY = y;
    this.explosionFrame = 0;
    this.timeWarpIndex = NORMAL_WARP_INDEX;
    this.crashDiagnosis = diagnosis ?? {
      cause: 'SURFACE_IMPACT',
      title: `Vehicle Lost Near ${hitBody.name}`,
      telemetryDetail: 'High-energy structural impact',
      tip: 'Use Brake [D] to reduce orbital speed before descending.',
      wasAscentFailure: false,
    };
    this.audio.playExplosion();
    this.shockwaves.push({ x, y, frame: 0, maxRadius: 900 });

    const dist = Math.max(1, Math.hypot(x - hitBody.px, y - hitBody.py));
    const nx = (x - hitBody.px) / dist;
    const ny = (y - hitBody.py) / dist;

    for (let i = 0; i < 260; i++) {
      const rRoll = Math.random();
      const type = rRoll < 0.5 ? 'fire' : rRoll < 0.8 ? 'spark' : 'debris';
      const spd = 2 + Math.random() * 14;
      const life = type === 'fire' ? 35 + Math.random() * 45 : 50 + Math.random() * 80;
      this.explosionParticles.push({
        x,
        y,
        vx: hitBody.vx + nx * spd + (Math.random() - 0.5) * 5 + (this.rocketVX - hitBody.vx) * 0.4,
        vy: hitBody.vy + ny * spd + (Math.random() - 0.5) * 5 + (this.rocketVY - hitBody.vy) * 0.4,
        life,
        maxLife: life,
        r: type === 'fire' ? 255 : type === 'spark' ? 255 : 180,
        g: type === 'fire' ? 80 + Math.random() * 90 : type === 'spark' ? 230 : 175,
        b: type === 'fire' ? 15 : type === 'spark' ? 140 : 190,
        size: type === 'fire' ? 8 + Math.random() * 24 : 3 + Math.random() * 7,
        type,
      });
    }

    this.concludeFlight(true);
  }

  private updateExplosionParticles(): void {
    if (this.isExploding) this.explosionFrame++;

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].frame++;
      if (this.shockwaves[i].frame > 55) this.shockwaves.splice(i, 1);
    }

    for (let i = this.explosionParticles.length - 1; i >= 0; i--) {
      const p = this.explosionParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) this.explosionParticles.splice(i, 1);
    }
  }

  private triggerLiftoffFireworks(): void {
    this.liftoffFireworksRemainingTicks = 660; // ~11 seconds of celebratory barrages matching Saturn-V gantry crawl
    this.fireworkSpawnCooldown = 14;

    // Opening salvo from boats closest to the launchpad so bursts bloom immediately on liftoff
    const openingBoatIndices = [3, 4, 5, 6];
    for (const idx of openingBoatIndices) {
      const boat = this.boats[idx];
      if (boat?.alive) {
        this.launchFireworkFromBoat(boat, 18 + Math.floor(Math.random() * 14));
      }
    }
  }

  private launchFireworkFromBoat(boat: SpectatorBoat, customFuse?: number): void {
    const palettes: ReadonlyArray<[string, string]> = [
      ['#38BDF8', '#F8FAFC'], // Orbital Cyan + Star White
      ['#FACC15', '#FB923C'], // Solar Gold + Amber
      ['#FB7185', '#FDE047'], // Booster Coral + Gold
      ['#34D399', '#A7F3D0'], // Mission Emerald + Mint
      ['#C084FC', '#F472B6'], // Nebula Violet + Rose
      ['#F97316', '#FEF08A'], // Ignition Orange + Spark Gold
    ];
    const [color, secondaryColor] = palettes[Math.floor(Math.random() * palettes.length)];
    const styles: ReadonlyArray<BoatFireworkShell['style']> = [
      'chrysanthemum',
      'double_ring',
      'willow',
    ];
    const style = styles[Math.floor(Math.random() * styles.length)];

    // Radial outward direction from boat on Earth's surface with a slight playful fan angle
    const fan = (Math.random() - 0.5) * 0.28;
    const launchAngle = boat.angle + fan;
    const startR = EARTH_RADIUS + 9;
    const startX = Math.cos(boat.angle) * startR;
    const startY = Math.sin(boat.angle) * startR;
    const speed = 3.2 + Math.random() * 2.1;
    const fuse = customFuse ?? 20 + Math.floor(Math.random() * 22);

    this.fireworkShells.push({
      x: startX,
      y: startY,
      vx: Math.cos(launchAngle) * speed,
      vy: Math.sin(launchAngle) * speed,
      fuse,
      maxFuse: fuse,
      color,
      secondaryColor,
      style,
      trail: [{ x: startX, y: startY }],
    });
  }

  private detonateFireworkShell(shell: BoatFireworkShell): void {
    const maxRadius = shell.style === 'willow' ? 28 : 22;
    this.fireworkFlashes.push({
      x: shell.x,
      y: shell.y,
      radius: 3,
      maxRadius,
      life: 14,
      maxLife: 14,
      color: shell.color,
    });

    if (this.zoom > 0.22) {
      this.audio.playFireworkPop();
    }

    const sparkCount = shell.style === 'double_ring' ? 30 : shell.style === 'willow' ? 26 : 24;
    const baseAngle = Math.random() * Math.PI * 2;

    for (let i = 0; i < sparkCount; i++) {
      if (this.fireworkSparks.length >= 420) break;

      const isInnerRing = shell.style === 'double_ring' && i >= 18;
      const ringIndex = isInnerRing ? i - 18 : i;
      const ringTotal = shell.style === 'double_ring' ? (isInnerRing ? 12 : 18) : sparkCount;
      const angle =
        baseAngle + (ringIndex / ringTotal) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;

      const speed = isInnerRing
        ? 1.15 + Math.random() * 0.45
        : shell.style === 'willow'
        ? 1.6 + Math.random() * 1.15
        : 1.9 + Math.random() * 1.25;

      const life = shell.style === 'willow' ? 54 + Math.random() * 24 : 38 + Math.random() * 20;
      const color = isInnerRing
        ? shell.secondaryColor
        : i % 4 === 0
        ? shell.secondaryColor
        : shell.color;

      this.fireworkSparks.push({
        x: shell.x,
        y: shell.y,
        prevX: shell.x,
        prevY: shell.y,
        vx: shell.vx * 0.18 + Math.cos(angle) * speed,
        vy: shell.vy * 0.18 + Math.sin(angle) * speed,
        life,
        maxLife: life,
        color,
        size: isInnerRing ? 1.8 : shell.style === 'willow' ? 2.0 : 2.3,
        drag: shell.style === 'willow' ? 0.968 : 0.952,
        gravity: shell.style === 'willow' ? 0.048 : 0.032,
        twinkle: Math.random() < 0.65,
      });
    }
  }

  private updateFireworks(): void {
    // Spawn staggered celebratory fireworks from alive spectator boats during liftoff
    if (this.liftoffFireworksRemainingTicks > 0 && !this.isExploding) {
      this.liftoffFireworksRemainingTicks--;
      this.fireworkSpawnCooldown--;

      const aliveBoats = this.boats.filter((b) => b.alive);
      if (aliveBoats.length > 0 && this.fireworkSpawnCooldown <= 0) {
        const isFinale = this.liftoffFireworksRemainingTicks < 36;
        const volleyCount = isFinale ? 3 : Math.random() < 0.45 ? 2 : 1;

        for (let v = 0; v < volleyCount; v++) {
          const boat = aliveBoats[Math.floor(Math.random() * aliveBoats.length)];
          this.launchFireworkFromBoat(boat);
        }

        this.fireworkSpawnCooldown = isFinale ? 10 : 12 + Math.floor(Math.random() * 11);
      }
    }

    // Advance rising firework mortar shells in Earth-local space
    for (let i = this.fireworkShells.length - 1; i >= 0; i--) {
      const shell = this.fireworkShells[i];
      shell.trail.push({ x: shell.x, y: shell.y });
      if (shell.trail.length > 7) shell.trail.shift();

      const r = Math.max(1, Math.hypot(shell.x, shell.y));
      // Gentle radial pull back toward Earth's center
      shell.vx -= (shell.x / r) * 0.055;
      shell.vy -= (shell.y / r) * 0.055;
      shell.x += shell.vx;
      shell.y += shell.vy;
      shell.fuse--;

      if (shell.fuse <= 0) {
        this.detonateFireworkShell(shell);
        this.fireworkShells.splice(i, 1);
      }
    }

    // Advance starburst sparks with drag + radial gravity
    for (let i = this.fireworkSparks.length - 1; i >= 0; i--) {
      const sp = this.fireworkSparks[i];
      sp.prevX = sp.x;
      sp.prevY = sp.y;
      const r = Math.max(1, Math.hypot(sp.x, sp.y));
      sp.vx = sp.vx * sp.drag - (sp.x / r) * sp.gravity;
      sp.vy = sp.vy * sp.drag - (sp.y / r) * sp.gravity;
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life--;

      if (sp.life <= 0 || r < EARTH_RADIUS - 2) {
        this.fireworkSparks.splice(i, 1);
      }
    }

    // Advance detonation flash halos
    for (let i = this.fireworkFlashes.length - 1; i >= 0; i--) {
      const fl = this.fireworkFlashes[i];
      fl.life--;
      fl.radius = fl.maxRadius * (1 - fl.life / fl.maxLife);
      if (fl.life <= 0) this.fireworkFlashes.splice(i, 1);
    }
  }

  private computeTrajectory(): TrajectoryPrediction {
    const refIdx = this.getPrimaryBodyIdx();
    const refBody = this.bodies[refIdx];
    const curRefX = refBody.px;
    const curRefY = refBody.py;

    const isSunFrame = refIdx === SUN_IDX;
    const SIM_DT = (isSunFrame ? 140 : 6) * WORLD_SCALE;
    const STEPS = isSunFrame ? 1200 : 1300;

    // Clone body angles for fast forward propagation
    const simAngles = this.bodies.map((b) => b.orbitAngle);
    const simPx = new Float64Array(this.bodies.length);
    const simPy = new Float64Array(this.bodies.length);

    let px = this.rocketX;
    let py = this.rocketY;
    let pvx = this.rocketVX;
    let pvy = this.rocketVY;

    const r0 = Math.max(1, Math.hypot(px - curRefX, py - curRefY));
    const v0 = Math.hypot(pvx - refBody.vx, pvy - refBody.vy);
    const isBoundRef = 0.5 * v0 * v0 - (G_CONST * refBody.mass) / r0 < 0;

    let minRefDist = r0;
    let maxRefDist = r0;
    let refPeriX = px;
    let refPeriY = py;
    let refApoX = px;
    let refApoY = py;

    let prevRefDist = r0;
    let prevPlotX = px;
    let prevPlotY = py;
    let trend = 0;
    let firstPeri: { x: number; y: number; dist: number } | null = null;
    let firstApo: { x: number; y: number; dist: number } | null = null;

    let bestEncBodyIdx = -1;
    let bestEncDist = Number.POSITIVE_INFINITY;
    let bestEncX = 0;
    let bestEncY = 0;

    const lockedTargetIdx = this.targetBodyId
      ? this.bodies.findIndex((b) => b.id === this.targetBodyId)
      : -1;
    let minTargetSurfDist = Number.POSITIVE_INFINITY;

    const points: TrajectoryPoint[] = [];
    let hitBody = false;
    let hitX = px;
    let hitY = py;

    const bodyCount = this.bodies.length;

    for (let i = 0; i < STEPS; i++) {
      // Advance cloned orbital positions
      simPx[SUN_IDX] = 0;
      simPy[SUN_IDX] = 0;
      for (let b = 0; b < bodyCount; b++) {
        const body = this.bodies[b];
        if (body.angularVel !== 0) {
          simAngles[b] += body.angularVel * SIM_DT;
        }
        if (body.parentIdx === SUN_IDX) {
          simPx[b] = Math.cos(simAngles[b]) * body.orbitRadius;
          simPy[b] = Math.sin(simAngles[b]) * body.orbitRadius;
        }
      }
      simPx[MOON_IDX] = simPx[EARTH_IDX] + Math.cos(simAngles[MOON_IDX]) * MOON_ORBIT_R;
      simPy[MOON_IDX] = simPy[EARTH_IDX] + Math.sin(simAngles[MOON_IDX]) * MOON_ORBIT_R;

      let fvx = 0;
      let fvy = 0;

      for (let b = 0; b < bodyCount; b++) {
        const body = this.bodies[b];
        const dx = simPx[b] - px;
        const dy = simPy[b] - py;
        const distSq = dx * dx + dy * dy;
        const dist = Math.sqrt(distSq);

        if (b === lockedTargetIdx) {
          const surfD = Math.max(0, dist - body.radius);
          if (surfD < minTargetSurfDist) minTargetSurfDist = surfD;
        }

        if (dist <= body.radius) {
          hitBody = true;
          hitX = px - simPx[refIdx] + curRefX;
          hitY = py - simPy[refIdx] + curRefY;
          break;
        }

        const f = (G_CONST * body.mass) / distSq;
        fvx += f * (dx / dist);
        fvy += f * (dy / dist);

        // Track closest encounter with any non-primary body inside its SOI
        if (b !== refIdx && b !== SUN_IDX && dist < body.soi && dist < bestEncDist) {
          bestEncDist = dist;
          bestEncBodyIdx = b;
          bestEncX = px - simPx[refIdx] + curRefX;
          bestEncY = py - simPy[refIdx] + curRefY;
        }
      }

      if (hitBody) break;

      pvx += fvx * SIM_DT;
      pvy += fvy * SIM_DT;
      px += pvx * SIM_DT;
      py += pvy * SIM_DT;

      // Co-moving plot coordinates centered on the primary body's current visual position
      const plotX = px - simPx[refIdx] + curRefX;
      const plotY = py - simPy[refIdx] + curRefY;
      const curRefDist = Math.hypot(px - simPx[refIdx], py - simPy[refIdx]);

      if (curRefDist < minRefDist) {
        minRefDist = curRefDist;
        refPeriX = plotX;
        refPeriY = plotY;
      }
      if (curRefDist > maxRefDist) {
        maxRefDist = curRefDist;
        refApoX = plotX;
        refApoY = plotY;
      }

      if (i > 0) {
        if (curRefDist > prevRefDist) {
          if (trend === -1 && !firstPeri) {
            firstPeri = { x: prevPlotX, y: prevPlotY, dist: prevRefDist };
          }
          trend = 1;
        } else if (curRefDist < prevRefDist) {
          if (trend === 1 && !firstApo) {
            firstApo = { x: prevPlotX, y: prevPlotY, dist: prevRefDist };
          }
          trend = -1;
        }
      }

      prevRefDist = curRefDist;
      prevPlotX = plotX;
      prevPlotY = plotY;

      if (i % 3 === 0) {
        let accentColor = refBody.accentColor;
        if (refIdx === EARTH_IDX) {
          const mDist = Math.hypot(px - simPx[MOON_IDX], py - simPy[MOON_IDX]);
          if (mDist < MOON_SOI) accentColor = '#C084FC';
        }
        points.push({ x: plotX, y: plotY, accentColor });
      }
    }

    const upPe = firstPeri ?? { x: refPeriX, y: refPeriY, dist: minRefDist };
    const upAp = firstApo ?? { x: refApoX, y: refApoY, dist: maxRefDist };

    const peDiff = Math.hypot(upPe.x - refPeriX, upPe.y - refPeriY);
    const apDiff = Math.hypot(upAp.x - refApoX, upAp.y - refApoY);
    const minSep = (isSunFrame ? 6600 : 260) * WORLD_SCALE;
    const encBody = bestEncBodyIdx >= 0 ? this.bodies[bestEncBodyIdx] : null;
    const minApsisOffset = 80 * WORLD_SCALE;

    return {
      points,
      hitBody,
      hitX,
      hitY,
      refBodyIdx: refIdx,
      upcomingPe:
        upPe.dist > refBody.radius &&
        Math.hypot(upPe.x - this.rocketX, upPe.y - this.rocketY) > minApsisOffset
          ? { x: upPe.x, y: upPe.y, altKm: upPe.dist - refBody.radius }
          : null,
      upcomingAp:
        isBoundRef && upAp.dist > refBody.radius + minApsisOffset
          ? { x: upAp.x, y: upAp.y, altKm: upAp.dist - refBody.radius }
          : null,
      futurePe:
        minRefDist > refBody.radius && peDiff > minSep
          ? { x: refPeriX, y: refPeriY, altKm: minRefDist - refBody.radius }
          : null,
      futureAp:
        isBoundRef && maxRefDist > refBody.radius + minApsisOffset && apDiff > minSep
          ? { x: refApoX, y: refApoY, altKm: maxRefDist - refBody.radius }
          : null,
      encounterPe:
        encBody && bestEncDist > encBody.radius
          ? {
              x: bestEncX,
              y: bestEncY,
              altKm: bestEncDist - encBody.radius,
              bodyName: encBody.name,
              color: encBody.id === 'moon' ? 'rgba(192, 132, 252, 0.95)' : encBody.accentColor,
            }
          : null,
      targetClosestApproachKm: Number.isFinite(minTargetSurfDist) ? minTargetSurfDist : null,
    };
  }

  private getCameraAnchor(): { key: string; x: number; y: number } {
    if (this.freePan) {
      const idx = this.freePanAnchorBodyIdx ?? SUN_IDX;
      const body = this.bodies[idx] ?? this.bodies[SUN_IDX];
      return { key: `FREEPAN_${body.id}`, x: body.px, y: body.py };
    }
    if (this.cameraFocus === 'ROCKET') {
      return { key: 'ROCKET', x: this.rocketX, y: this.rocketY };
    }
    if (this.cameraFocus === 'SOLAR_MAP') {
      return { key: 'SOLAR_MAP', x: 0, y: 0 };
    }
    if (this.cameraFocus === 'ORBIT_VIEW') {
      const pIdx = this.getPrimaryBodyIdx();
      const pBody = this.bodies[pIdx];
      return { key: `ORBIT_${pBody.id}`, x: pBody.px, y: pBody.py };
    }
    const targetBody = this.getBodyById(this.cameraFocus);
    return { key: `BODY_${targetBody.id}`, x: targetBody.px, y: targetBody.py };
  }

  private updateCamera(
    width: number,
    height: number,
    currentSysZoom: number,
    preAnchor: { key: string; x: number; y: number } | null
  ): void {
    if (this.freePan) {
      // Ride along with the active reference planet so Earth/Moon/Mars stay steady while panned
      const postAnchor = this.getCameraAnchor();
      if (preAnchor && preAnchor.key === postAnchor.key) {
        const dx = postAnchor.x - preAnchor.x;
        const dy = postAnchor.y - preAnchor.y;
        this.camX += dx;
        this.camY += dy;
        this.targetCamX = this.camX;
        this.targetCamY = this.camY;
      }
      return;
    }

    const safeW = Number.isFinite(width) && width > 0 ? width : 1280;
    const safeH = Number.isFinite(height) && height > 0 ? height : 720;
    const safeMin = Math.min(safeW, safeH);

    // Perceptual (logarithmic) zoom helper so pulling out across wide zoom ratios glides at a steady visual speed
    const lerpZoomLog = (zFrom: number, zTo: number, t: number): number => {
      const clamped = Math.max(0, Math.min(1, t));
      const safeFrom = Number.isFinite(zFrom) ? Math.max(0.00002, zFrom) : 1;
      const safeTo = Number.isFinite(zTo) ? Math.max(0.00002, zTo) : 1;
      return safeFrom * Math.pow(safeTo / safeFrom, clamped);
    };

    // 1. Velocity-compensated position lock: add the anchor's exact per-frame displacement
    //    before smoothing any mode-transition offset so tracking lag is 0.0 px at any speed or time warp.
    const postAnchor = this.getCameraAnchor();
    if (preAnchor && preAnchor.key === postAnchor.key && this.lastCameraAnchorKey === postAnchor.key) {
      this.camX += postAnchor.x - preAnchor.x;
      this.camY += postAnchor.y - preAnchor.y;
    }
    this.lastCameraAnchorKey = postAnchor.key;

    this.targetCamX = postAnchor.x;
    this.targetCamY = postAnchor.y;

    const errX = this.targetCamX - this.camX;
    const errY = this.targetCamY - this.camY;
    if (Math.hypot(errX, errY) * this.zoom < 0.25) {
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
    } else {
      this.camX += errX * 0.16;
      this.camY += errY * 0.16;
    }

    // If the player manually adjusted zoom via wheel/pinch/+/-, preserve their exact zoom
    // while continuing to track the ship/body at zero lag!
    if (!this.autoZoom) return;

    // 2. Compute mode-specific target zoom
    let zoomRate = 0.065;

    if (this.cameraFocus === 'SOLAR_MAP') {
      this.targetZoom = safeMin / (1_740_000 * WORLD_SCALE);
      zoomRate = 0.085;
    } else if (this.cameraFocus === 'ORBIT_VIEW') {
      const pIdx = this.getPrimaryBodyIdx();
      const pBody = this.bodies[pIdx];
      const orbitPreview = this.getOrbitTelemetry();
      const pDist = Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py);

      if (pIdx === SUN_IDX) {
        const sunDist = Math.hypot(this.rocketX, this.rocketY);
        const targetBody =
          this.targetBodyId && this.targetBodyId !== 'sun'
            ? this.getBodyById(this.targetBodyId)
            : null;
        const targetDist = targetBody ? Math.hypot(targetBody.px, targetBody.py) : 0;
        const maxOrbitR = Math.max(130_000 * WORLD_SCALE, sunDist * 1.15, targetDist * 1.12);
        this.targetZoom = safeMin / (maxOrbitR * 2.35);
      } else if (pIdx === EARTH_IDX) {
        const altEarth = Math.max(0, pDist - EARTH_RADIUS);
        const apKm = orbitPreview.isBound
          ? Math.max(0, orbitPreview.apoapsisKm)
          : Math.max(altEarth, 3000 * WORLD_SCALE);
        const showEarthMoonSystem =
          (this.milestones.reachedOrbit && (this.targetBodyId === 'moon' || apKm > 9_000 * WORLD_SCALE)) ||
          altEarth > 9_000 * WORLD_SCALE;
        if (showEarthMoonSystem) {
          const span = Math.max(MOON_ORBIT_R * 2.38, (EARTH_RADIUS + Math.min(apKm, MOON_ORBIT_R * 1.15)) * 2.35);
          this.targetZoom = safeMin / span;
        } else {
          const span = Math.max(
            10_500 * WORLD_SCALE,
            (EARTH_RADIUS + Math.max(1950 * WORLD_SCALE, Math.min(apKm, 22_000 * WORLD_SCALE))) * 2.48
          );
          this.targetZoom = safeMin / span;
        }
      } else {
        const apKm = orbitPreview.isBound ? Math.max(0, orbitPreview.apoapsisKm) : pDist - pBody.radius;
        const maxR = Math.max(pBody.radius * 2.6, pDist * 1.25, pBody.radius + Math.min(apKm, pBody.soi * 0.85));
        this.targetZoom = safeMin / (maxR * 2.35);
      }
      zoomRate = 0.085;
    } else if (this.cameraFocus !== 'ROCKET') {
      // Specific planet or Sun inspector
      const targetBody = this.getBodyById(this.cameraFocus);
      const span = targetBody.ringOuter
        ? targetBody.radius * targetBody.ringOuter * 2.7
        : Math.max(
            targetBody.radius * 4.5,
            (targetBody.id === 'moon' ? 3000 : 7000) * WORLD_SCALE
          );
      this.targetZoom = safeMin / span;
      zoomRate = 0.085;
    } else {
      // Strictly Ship-Centered Flight Camera ('ROCKET')
      const earth = this.bodies[EARTH_IDX];
      const pIdx = this.getPrimaryBodyIdx();
      const pBody = this.bodies[pIdx];
      const altEarth = Math.max(0, Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py) - EARTH_RADIUS);
      const pDist = Math.hypot(this.rocketX - pBody.px, this.rocketY - pBody.py);
      const pAlt = Math.max(0, pDist - pBody.radius);

      if (this.hasLandedEarth) {
        this.targetZoom = 2.4;
      } else if (this.landedBodyIdx !== null) {
        this.targetZoom = 2.5;
      } else if (!this.hasLaunched) {
        this.targetZoom = 2.15;
      } else if (this.dockedStationId && this.landedBodyIdx === null) {
        const st = this.fuelStations.find((s) => s.id === this.dockedStationId);
        this.targetZoom = st
          ? Math.min(1.25, safeMin / Math.max(680 * WORLD_SCALE, st.dockRadius * 2.8))
          : 1.1;
      } else if (
        this.nearestStationDistKm !== null &&
        this.nearestStationDistKm < 480 * WORLD_SCALE &&
        (this.dockingState === 'APPROACH_FAST' || this.nearestStationDistKm < 380 * WORLD_SCALE)
      ) {
        this.targetZoom = 0.72 / Math.sqrt(WORLD_SCALE);
      } else if (pIdx === SUN_IDX) {
        // Interplanetary cruise: keep ship clearly centered & readable; Orbit View [V] frames full transfer
        this.targetZoom = Math.max(
          0.018 / WORLD_SCALE,
          Math.min(0.16, safeMin / (14_000 * WORLD_SCALE))
        );
      } else if (pIdx !== EARTH_IDX && pBody.landable && pAlt < Math.max(880 * WORLD_SCALE, pBody.radius * 1.15)) {
        // Dedicated close-up ship-centered landing camera for Moon, Mars, Mercury, Venus
        const maxSpan = Math.max(880 * WORLD_SCALE, pBody.radius * 1.15);
        const altT = Math.max(0, Math.min(1, pAlt / maxSpan));
        this.targetZoom = lerpZoomLog(2.45, 0.36 / WORLD_SCALE, altT);
      } else if (pIdx !== EARTH_IDX) {
        // Orbiting Moon or another planet — ship stays dead-center with planet limb clearly in view
        this.targetZoom = Math.max(
          0.09 / WORLD_SCALE,
          Math.min(0.45, safeMin / Math.max(pBody.radius * 4.5, pDist * 2.1))
        );
      } else {
        // Earth Ascent, Low/High Earth Orbit, and Re-entry — strictly centered on the spacecraft
        const orbitPreview = this.getOrbitTelemetry();
        const plannedAp = orbitPreview.isBound
          ? Math.min(3800 * WORLD_SCALE, Math.max(0, orbitPreview.apoapsisKm))
          : 2600 * WORLD_SCALE;
        const earthFlightSpan = Math.max(
          7_600 * WORLD_SCALE,
          Math.min(12_800 * WORLD_SCALE, (EARTH_RADIUS + Math.max(altEarth * 0.7, plannedAp * 0.85)) * 2.2)
        );
        const earthFlightZoom = safeMin / earthFlightSpan;

        const rvx = this.rocketVX - earth.vx;
        const rvy = this.rocketVY - earth.vy;
        const radialDist = Math.max(1, Math.hypot(this.rocketX - earth.px, this.rocketY - earth.py));
        const radialSpeed =
          ((this.rocketX - earth.px) * rvx + (this.rocketY - earth.py) * rvy) / radialDist;
        const isReentryDescent =
          (this.milestones.reachedOrbit || this.milestones.maxAltitudeKm > 550 * WORLD_SCALE) &&
          altEarth < 950 * WORLD_SCALE &&
          radialSpeed < -0.15;

        if (isReentryDescent) {
          const descentT = Math.max(0, Math.min(1, (altEarth - 35) / (915 * WORLD_SCALE)));
          this.targetZoom = lerpZoomLog(2.2, earthFlightZoom, descentT);
          zoomRate = 0.06;
        } else if (this.milestones.reachedOrbit && this.postOrbitTimer < 300) {
          // ~5s smooth close-up celebration centered on spacecraft in orbit
          this.targetZoom = Math.max(0.55, Math.min(0.85, safeMin / 1_350));
          zoomRate = 0.045;
        } else if (this.milestones.reachedOrbit) {
          // Steady ship-centered orbital zoom (never abandons ship to Earth's core or Moon distance)
          this.targetZoom = Math.max(currentSysZoom * 1.8, earthFlightZoom);
          zoomRate = 0.04;
        } else {
          // Smooth post-liftoff pull-back across the 3.2x atmosphere while keeping ship dead-center
          const rawT = Math.max(0, Math.min(1, (altEarth - 40) / (840 * WORLD_SCALE)));
          const easedT = 1 - Math.pow(1 - rawT, 2.1);
          this.targetZoom = lerpZoomLog(2.15, earthFlightZoom, easedT);
          zoomRate = this.targetZoom < this.zoom ? 0.06 : 0.055;
        }
      }
    }

    this.zoom = lerpZoomLog(this.zoom, this.targetZoom, zoomRate);
  }

  public getHUDSnapshot(): HUDTelemetrySnapshot {
    const orbit = this.getOrbitTelemetry();
    const boatsAlive = this.boats.filter((b) => b.alive).length;

    const pBody = this.bodies[orbit.primary];
    const dx = this.rocketX - pBody.px;
    const dy = this.rocketY - pBody.py;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;
    const relVX = this.rocketVX - pBody.vx;
    const relVY = this.rocketVY - pBody.vy;
    const verticalSpeed = relVX * nx + relVY * ny;
    const horizontalSpeed = Math.abs(relVX * -ny + relVY * nx);

    const localGravity = (G_CONST * pBody.mass) / (dist * dist);
    const stageCfg = STAGE_CONFIGS[this.currentStage];
    const effFuelMassUnits = Math.min(this.stageFuels[this.currentStage], stageCfg.maxFuel);
    const stageMass = stageCfg.dryMass + effFuelMassUnits * stageCfg.fuelMassPerUnit;
    const thrustMult = this.getStageThrustMultiplier(this.currentStage);
    const effectiveAccel =
      this.stageFuels[this.currentStage] > 0
        ? (stageCfg.thrustPower / stageMass) * this.throttle * thrustMult
        : 0;
    const twr = localGravity > 0 ? effectiveAccel / localGravity : 0;

    const surfaceNormalAngle = Math.atan2(dy, dx);
    let tiltRad = Math.abs(surfaceNormalAngle - this.rocketAngle);
    while (tiltRad > Math.PI) tiltRad = Math.abs(tiltRad - Math.PI * 2);
    const lunarTiltDeg = Math.round((tiltRad * 180) / Math.PI);

    const radarAltThreshold = Math.max(Math.round(1900 * WORLD_SCALE), pBody.radius * 1.5);
    const lunarRadarActive =
      orbit.primary !== EARTH_IDX &&
      pBody.landable &&
      orbit.altitudeKm < radarAltThreshold &&
      this.landedBodyIdx === null &&
      !this.isExploding;

    let statusLabel = 'Ready on Launchpad';
    let statusTone: HUDTelemetrySnapshot['statusTone'] = 'nominal';

    if (this.isExploding) {
      statusLabel = 'Rocket Crashed';
      statusTone = 'critical';
    } else if (this.hasLandedEarth) {
      statusLabel = 'Safe Splashdown';
      statusTone = 'complete';
    } else if (this.landedBodyIdx !== null) {
      statusLabel = `Landed on ${this.bodies[this.landedBodyIdx].name}`;
      statusTone = 'lunar';
    } else if (!this.hasLaunched) {
      statusLabel = 'Ready on Launchpad';
      statusTone = 'nominal';
    } else if (orbit.primary === SUN_IDX) {
      statusLabel = orbit.isBound ? 'Solar System Orbit' : 'Escaping Solar System';
      statusTone = 'lunar';
    } else if (orbit.primary !== EARTH_IDX) {
      if (!orbit.isBound) {
        statusLabel = `${pBody.name} Flyby`;
        statusTone = 'warning';
      } else if (orbit.periapsisKm > Math.max(15, pBody.atmoHeight)) {
        statusLabel = `Orbiting ${pBody.name}`;
        statusTone = 'lunar';
      } else {
        statusLabel = `${pBody.name} Descent`;
        statusTone = 'warning';
      }
    } else if (!orbit.isBound) {
      statusLabel = 'Escaping Earth';
      statusTone = 'warning';
    } else if (orbit.periapsisKm > ATMO_HEIGHT + 10) {
      statusLabel = 'In Stable Orbit';
      statusTone = 'complete';
    } else {
      statusLabel = 'Sub-Orbital Path';
      statusTone = 'warning';
    }

    let quote = '“Sweat the small stuff.” — Chris Hadfield';
    if (this.hasLandedEarth) {
      quote = '“A successful mission is a safe return.” — Chris Hadfield';
    } else if (this.landedBodyIdx !== null) {
      quote = '“Decide in your heart of hearts what really excites and challenges you.”';
    } else if (!this.hasLaunched) {
      quote = '“To get to space, you have to be willing to ride a controlled explosion.”';
    } else if (this.currentAtmoDrag > 0.05) {
      quote = '“There is no problem so bad that you can’t make it worse.”';
    } else if (orbit.primary === SUN_IDX) {
      quote = '“Every planet in the Solar System is just one well-timed burn away.”';
    } else if (orbit.primary !== EARTH_IDX) {
      quote = '“A successful mission is a series of successful small decisions.”';
    } else if (this.milestones.reachedOrbit) {
      quote = '“Orbit isn’t flying; it’s falling fast enough to miss the ground.”';
    }

    // Lower stages separate automatically once empty, so no manual decouple warning is needed
    const stageEmptyWarning = false;

    const stageDeltaV = this.getStageDeltaV();
    const totalDeltaV = Math.round((stageDeltaV[0] + stageDeltaV[1] + stageDeltaV[2]) * 10) / 10;
    const targetNav = this.getTargetNavTelemetry();
    const canDeployChutes = this.canDeployChutesNow();
    const totalFuelPct = this.getTotalFuelPct();

    // Non-hue-only Cockpit Master Caution Alerts (explicit text + glyph)
    const cockpitAlerts: CockpitAlert[] = [];
    if (this.hasLaunched && !this.hasLandedEarth && !this.isExploding && this.landedBodyIdx === null) {
      if (this.lesActive) {
        cockpitAlerts.push({
          id: 'les',
          label: '▲ LAUNCH ESCAPE ACTIVE · PULLING CLEAR',
          tone: 'critical',
        });
      }
      if (this.heatLoadPct >= 70 || (!this.heatShieldAligned && this.heatLoadPct >= 25)) {
        cockpitAlerts.push({
          id: 'heat',
          label: this.heatShieldAligned
            ? `▲ HEAT SHIELD ${Math.round(this.heatLoadPct)}% · HOLD BRAKE [D]`
            : `▲ HEAT ${Math.round(this.heatLoadPct)}% · TURN BRAKE [D] NOW`,
          tone: 'critical',
        });
      } else if (this.heatLoadPct >= 30) {
        cockpitAlerts.push({
          id: 'heat',
          label: `▲ REENTRY PLASMA ${Math.round(this.heatLoadPct)}% · SHIELD OK`,
          tone: 'warning',
        });
      }
      if (this.currentDynamicPressureQ >= 0.78 && this.currentAoaDeg >= 15 && !this.parachuteDeployed) {
        cockpitAlerts.push({
          id: 'maxq',
          label: `▲ MAX-Q STRESS (${this.currentAoaDeg}° AoA) · ALIGN NOSE`,
          tone: 'critical',
        });
      }
      if (lunarRadarActive && orbit.speed >= 0.78) {
        cockpitAlerts.push({
          id: 'descent',
          label: `▲ HIGH DESCENT SPEED (${orbit.speed.toFixed(2)} km/s)`,
          tone: 'critical',
        });
      }
      if (totalFuelPct < 14 && totalFuelPct > 0) {
        cockpitAlerts.push({
          id: 'fuel',
          label: `▲ LOW PROPELLANT (${Math.round(totalFuelPct)}%)`,
          tone: 'warning',
        });
      }
    }

    // Compute subtle single-line flight cue (Reentry Heat, Max-Q, AoA drag, Crosswind Shear, or Gravity-Turn tip)
    let ascentCue: HUDTelemetrySnapshot['ascentCue'] = null;
    if (this.hasLaunched && !this.hasLandedEarth && !this.isExploding && this.landedBodyIdx === null) {
      if (this.lesActive) {
        ascentCue = { label: '▲ LES Abort Burn · Clearing Booster', tone: 'critical' };
      } else if (this.heatLoadPct >= 25 && !this.heatShieldAligned) {
        ascentCue = { label: '▲ Reentry Heat · Turn Brake [D]!', tone: 'critical' };
      } else if (this.heatLoadPct >= 25) {
        ascentCue = { label: `▲ Reentry Plasma · Shield Holding (${Math.round(this.heatLoadPct)}%)`, tone: 'warning' };
      } else if (
        this.currentDynamicPressureQ >= 0.72 &&
        this.currentAoaDeg >= 14 &&
        this.currentAtmoDensity > 0.1 &&
        !this.parachuteDeployed
      ) {
        ascentCue = { label: '▲ Max-Q Stress · Align Nose!', tone: 'critical' };
      } else if (
        this.currentDynamicPressureQ >= 0.36 &&
        this.currentAoaDeg >= 12 &&
        !this.parachuteDeployed
      ) {
        ascentCue = { label: '▲ High AoA Drag · Align Nose', tone: 'warning' };
      } else if (this.currentDynamicPressureQ >= 0.24 && !this.parachuteDeployed) {
        const windTag =
          Math.abs(this.currentCrosswind) >= 0.2
            ? this.currentCrosswind > 0
              ? ' · Wind →'
              : ' · Wind ←'
            : '';
        ascentCue = { label: `▲ Max-Q · Hold Steady${windTag}`, tone: 'warning' };
      } else if (Math.abs(this.currentCrosswind) >= 0.22 && !this.parachuteDeployed) {
        const arrow = this.currentCrosswind > 0 ? '→' : '←';
        ascentCue = {
          label: `▲ Jet-Stream Crosswind ${arrow} · Counter-Steer`,
          tone: 'warning',
        };
      } else if (
        orbit.primary === EARTH_IDX &&
        !this.milestones.reachedOrbit &&
        orbit.isBound &&
        orbit.apoapsisKm >= ATMO_HEIGHT + Math.round(90 * WORLD_SCALE) &&
        orbit.periapsisKm < ATMO_HEIGHT + 20
      ) {
        if (
          orbit.altitudeKm < ATMO_HEIGHT - Math.round(70 * WORLD_SCALE) &&
          orbit.apoapsisKm > ATMO_HEIGHT + Math.round(200 * WORLD_SCALE) &&
          verticalSpeed > 0.25
        ) {
          ascentCue = { label: '→ Coast to Ap · Turn Fwd Early', tone: 'info' };
        } else if (orbit.altitudeKm >= ATMO_HEIGHT - Math.round(150 * WORLD_SCALE)) {
          ascentCue = { label: '→ Burn Fwd [A] at Ap', tone: 'info' };
        }
      } else if (
        this.recommendedPitchDeg !== null &&
        orbit.primary === EARTH_IDX &&
        orbit.altitudeKm >= Math.round(120 * WORLD_SCALE) &&
        orbit.altitudeKm <= ATMO_HEIGHT - Math.round(60 * WORLD_SCALE)
      ) {
        const turnArrow = this.recommendedTurnDir > 0 ? '↗' : '↖';
        if (this.recommendedPitchDeg - lunarTiltDeg > 14) {
          ascentCue = { label: `${turnArrow} Pitch ~${this.recommendedPitchDeg}°`, tone: 'info' };
        } else if (lunarTiltDeg - this.recommendedPitchDeg > 18 && this.currentAtmoDensity > 0.12) {
          ascentCue = { label: '↑ Pitch Up Slightly', tone: 'info' };
        } else if (orbit.altitudeKm < Math.round(380 * WORLD_SCALE)) {
          ascentCue = { label: `${turnArrow} Gravity Turn ~${this.recommendedPitchDeg}°`, tone: 'info' };
        } else {
          ascentCue = { label: '→ Follow Gravity Turn', tone: 'info' };
        }
      }
    }

    const dockMods = getDockingModifiers(this.unlockedTechIds);
    const activeDockStation =
      this.fuelStations.find((s) => s.id === (this.dockedStationId ?? this.nearestStationId)) ?? null;
    const activeStageFuelPct =
      this.stageMaxFuels[this.currentStage] > 0
        ? Math.round((this.stageFuels[this.currentStage] / this.stageMaxFuels[this.currentStage]) * 100)
        : 0;
    const docking: DockingTelemetry = {
      state: this.dockingState,
      stationId: activeDockStation?.id ?? null,
      stationName: activeDockStation?.name ?? null,
      stationKind: activeDockStation?.kind ?? null,
      distanceKm: this.nearestStationDistKm,
      relSpeedKmS: this.nearestStationRelSpeedKmS,
      maxDockSpeedKmS: dockMods.maxRelSpeedKmS,
      dockRadiusKm: activeDockStation ? Math.round(activeDockStation.dockRadius) : Math.round(280 * WORLD_SCALE),
      activeStageFuelPct,
      refuelCountThisFlight: this.refuelsCompleted,
    };

    const availableStationTargets = this.fuelStations.map((st) => ({
      id: st.id,
      name: st.name,
      shortName: st.shortName,
      bodyId: st.bodyId,
      kind: st.kind,
    }));

    const relSpeed = Math.hypot(relVX, relVY);
    const progradeAngleRad = relSpeed > 0.04 ? Math.atan2(relVY, relVX) : null;

    let targetAngleRad: number | null = null;
    if (this.targetStationId) {
      const targetSt = this.fuelStations.find((s) => s.id === this.targetStationId);
      if (targetSt) {
        const tdx = targetSt.px - this.rocketX;
        const tdy = targetSt.py - this.rocketY;
        if (Math.hypot(tdx, tdy) > 1) {
          targetAngleRad = Math.atan2(tdy, tdx);
        }
      }
    } else if (this.mode === 'DAILY' && this.targetAlienSlot !== null) {
      const targetAlien = this.alienShips.find((s) => s.spec.slot === this.targetAlienSlot);
      if (targetAlien) {
        const tdx = targetAlien.px - this.rocketX;
        const tdy = targetAlien.py - this.rocketY;
        if (Math.hypot(tdx, tdy) > 1) {
          targetAngleRad = Math.atan2(tdy, tdx);
        }
      }
    } else if (this.targetBodyId) {
      const targetBody = this.bodies.find((b) => b.id === this.targetBodyId);
      if (targetBody) {
        const tdx = targetBody.px - this.rocketX;
        const tdy = targetBody.py - this.rocketY;
        if (Math.hypot(tdx, tdy) > 1) {
          targetAngleRad = Math.atan2(tdy, tdx);
        }
      }
    }

    const staticAtmoDensity =
      pBody.atmoHeight > 0 && orbit.altitudeKm < pBody.atmoHeight
        ? Math.max(0, Math.pow(1 - Math.max(0, orbit.altitudeKm) / pBody.atmoHeight, 2.2) * pBody.atmoDensity)
        : 0;
    const effectiveAtmoDensity = Math.max(this.currentAtmoDensity, staticAtmoDensity);
    let atmosphereBand: AtmosphereBand = 'VAC';
    if (effectiveAtmoDensity >= 0.45) {
      atmosphereBand = 'DENSE';
    } else if (effectiveAtmoDensity >= 0.12) {
      atmosphereBand = 'MID';
    } else if (effectiveAtmoDensity > 0.001) {
      atmosphereBand = 'THIN';
    }
    const atmospherePct =
      atmosphereBand === 'VAC'
        ? 0
        : Math.max(1, Math.min(100, Math.round(Math.min(1, effectiveAtmoDensity) * 100)));

    // Daily Hidden Exploration Telemetry (strictly anti-spoiler until Clue 3, close range, or discovered)
    const egg = this.mode === 'DAILY' ? this.dailyEgg : null;
    const cluesDecodedCount = getDecodedCluesCount(this.dailyDecodedClues);
    const radarActive = Boolean(egg && this.dailyDecodedClues[2]);
    let anomalyAngleRad: number | null = null;
    let easterEgg: EasterEggTelemetry = {
      active: false,
      codename: '',
      discovered: false,
      artifactName: null,
      lore: null,
      radarActive: false,
      distanceKm: null,
      signalStrengthPct: 0,
      bearingRad: null,
      cluesDecodedCount,
      inHostSoi: false,
    };

    if (egg) {
      const edx = egg.px - this.rocketX;
      const edy = egg.py - this.rocketY;
      const rawDist = Math.hypot(edx, edy);
      const inHostSoi = orbit.primary === egg.bodyIdx;
      const discovered = this.milestones.eggDiscovered;
      const exposeSignal = radarActive || discovered || rawDist < 1800;

      let signalStrengthPct = 0;
      if (discovered) {
        signalStrengthPct = 100;
      } else if (exposeSignal) {
        const effDist = Math.max(0, rawDist - egg.spec.captureRadiusKm);
        if (inHostSoi || rawDist < 16_000) {
          signalStrengthPct = Math.max(
            12,
            Math.min(99, Math.round(100 * Math.exp(-effDist / 5200)))
          );
        } else {
          signalStrengthPct = Math.max(
            2,
            Math.min(18, Math.round(18 * Math.exp(-effDist / 160_000)))
          );
        }
      }

      if (exposeSignal && rawDist > 1) {
        anomalyAngleRad = Math.atan2(edy, edx);
      }

      easterEgg = {
        active: true,
        codename: egg.spec.codename,
        discovered,
        artifactName: discovered ? egg.spec.artifactName : null,
        lore: discovered ? egg.spec.lore : null,
        radarActive,
        distanceKm: exposeSignal ? Math.round(rawDist) : null,
        signalStrengthPct,
        bearingRad: anomalyAngleRad,
        cluesDecodedCount,
        inHostSoi,
      };
    }

    // Build Daily Alien Informants telemetry snapshot
    const alienTelemetryShips: AlienShipTelemetry[] = [];
    let nearestInRangeSlot: 0 | 1 | 2 | null = null;
    let nearestInRangeDist = Number.POSITIVE_INFINITY;
    if (this.mode === 'DAILY' && this.alienShips.length > 0) {
      for (const ship of this.alienShips) {
        const dx = ship.px - this.rocketX;
        const dy = ship.py - this.rocketY;
        const dist = Math.hypot(dx, dy);
        const inCommsRange =
          this.hasLaunched && !this.isExploding && !this.hasLandedEarth && dist <= ship.spec.commsRadiusKm;
        const slot = ship.spec.slot;
        const locationRevealed = this.dailyRevealedStops[slot] || inCommsRange;
        const convinced = this.dailyConvincedAliens[slot];
        if (inCommsRange && dist < nearestInRangeDist) {
          nearestInRangeDist = dist;
          nearestInRangeSlot = slot;
        }
        alienTelemetryShips.push({
          slot,
          personaId: ship.spec.personaId,
          captainName: ship.spec.captainName,
          shipName: ship.spec.shipName,
          callsign: ship.spec.callsign,
          shipClass: ship.spec.shipClass,
          accentColor: ship.spec.accentColor,
          bodyId: ship.spec.bodyId,
          bodyName: ship.spec.bodyName,
          commsRadiusKm: ship.spec.commsRadiusKm,
          distanceKm: Math.round(dist),
          inCommsRange,
          locationRevealed,
          convinced,
          bearingRad: Math.atan2(dy, dx),
        });
      }
    }

    const alienComms: AlienCommsTelemetry = {
      active: this.mode === 'DAILY' && alienTelemetryShips.length > 0,
      ships: alienTelemetryShips,
      nearestInRangeSlot,
      targetedSlot: this.mode === 'DAILY' ? this.targetAlienSlot : null,
    };

    const attitude: AttitudeTelemetry = {
      rocketAngleRad: this.rocketAngle,
      localUpAngleRad: surfaceNormalAngle,
      progradeAngleRad,
      targetAngleRad,
      recommendedPitchAngleRad: this.recommendedPitchAngleRad,
      anomalyAngleRad,
      atmosphereBand,
      atmospherePct,
    };

    return {
      mode: this.mode,
      attemptNumber: this.attemptNumber,
      hasLaunched: this.hasLaunched,
      hasLandedEarth: this.hasLandedEarth,
      hasLandedMoon: this.hasLandedMoon,
      landedBodyName: this.landedBodyIdx !== null ? this.bodies[this.landedBodyIdx].name : null,
      isExploding: this.isExploding,
      isPaused: this.isPaused,
      timeWarp: this.getTimeWarp(),
      currentStage: this.currentStage,
      stageFuels: [...this.stageFuels] as [number, number, number],
      stageMaxFuels: [...this.stageMaxFuels] as [number, number, number],
      totalFuelPct,
      stageDeltaV,
      totalDeltaV,
      throttle: this.throttle,
      ignitionLatched: this.ignitionLatched,
      sasMode: this.sasMode,
      activeKitId: this.activeKitId,
      activeContractId: this.activeContractId,
      landingLegsDeployed: this.landingLegsDeployed,
      parachuteDeployed: this.parachuteDeployed,
      canDeployChutes,
      safeLandingSpeed: 0.78,
      safeLandingTiltDeg: 25,
      atmoDrag: this.currentAtmoDrag,
      heatLevel: this.currentHeat,
      heatLoadPct: Math.round(this.heatLoadPct),
      peakHeatLoadPct: Math.round(this.peakHeatLoadPct),
      heatShieldAligned: this.heatShieldAligned,
      lesArmed: this.lesArmed,
      lesActive: this.lesActive,
      lesJettisoned: this.lesJettisoned,
      crewAbortedSafely: this.crewAbortedSafely,
      autoCamera: this.autoCamera,
      autoZoom: this.autoZoom,
      freePan: this.freePan,
      cameraFocus: this.cameraFocus,
      targetNav,
      boatsAlive,
      totalBoats: this.boats.length,
      missionElapsedSec: Math.floor(this.missionElapsedTicks / 60),
      orbit,
      milestones: {
        ...this.milestones,
        flybyBodies: [...this.milestones.flybyBodies],
        orbitBodies: [...this.milestones.orbitBodies],
        landedBodies: [...this.milestones.landedBodies],
        flaggedBodies: [...this.milestones.flaggedBodies],
      },
      statusLabel: this.crewAbortedSafely
        ? 'Abort · Crew Saved'
        : this.milestones.eggDiscovered && !this.hasLandedEarth && !this.isExploding
        ? '✦ Relic Found · Score Anytime'
        : this.dockingState === 'DOCKED_FUELING'
        ? 'Docked · Refueling'
        : this.dockingState === 'TANK_FULL'
        ? 'Docked · Tanks Full'
        : statusLabel,
      statusTone:
        this.crewAbortedSafely ||
        (this.milestones.eggDiscovered && !this.isExploding) ||
        this.dockingState === 'DOCKED_FUELING' ||
        this.dockingState === 'TANK_FULL'
          ? 'complete'
          : statusTone,
      quote,
      stageEmptyWarning,
      zoom: this.zoom,
      twr,
      verticalSpeed,
      horizontalSpeed,
      lunarTiltDeg,
      lunarRadarActive,
      landingTargetName: pBody.name,
      sandboxPreset: this.sandboxPreset,
      visitedBodies: Array.from(this.visitedBodyIds),
      dynamicPressureQ: this.currentDynamicPressureQ,
      aoaDeg: this.currentAoaDeg,
      crosswindShear: this.currentCrosswind,
      recommendedPitchDeg: this.recommendedPitchDeg,
      ascentCue,
      cockpitAlerts,
      crashDiagnosis: this.crashDiagnosis,
      docking,
      activeStationsCount: this.fuelStations.length,
      availableStationTargets,
      attitude,
      easterEgg,
      alienComms,
    };
  }
}
