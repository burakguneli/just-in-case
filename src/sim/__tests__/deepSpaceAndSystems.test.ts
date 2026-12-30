import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OrbitalSimulationEngine, WORLD_SCALE } from '../physicsEngine';
import { FlightAudioEngine } from '../audioEngine';
import { evaluateFlightScore, getDailyMission } from '../dailyMission';
import {
  CAREER_CONTRACTS,
  createDefaultProgression,
  evaluateContractObjectives,
  isKitUnlocked,
  mergeProgressions,
} from '../careerProgression';
import {
  calculateFlightResearchReward,
  canUnlockStation,
  canUnlockTech,
  FUEL_STATIONS,
  getDockingModifiers,
} from '../fuelStations';
import type { SandboxStartPreset } from '../../types/game';

const FIXED_DATE = '2026-12-29';
const VIEW_W = 1280;
const VIEW_H = 720;

function createEngine() {
  const mission = getDailyMission(FIXED_DATE);
  const audio = new FlightAudioEngine();
  audio.setMuted(true);
  const engine = new OrbitalSimulationEngine(mission, audio);
  return { engine, mission };
}

function stepTicks(engine: OrbitalSimulationEngine, count: number): void {
  for (let i = 0; i < count; i++) {
    engine.step(VIEW_W, VIEW_H);
  }
}

describe('Planetary Landing, Docking Network, Camera & Progression Scenarios', () => {
  it('completes a Lunar powered descent, soft touchdown with flag, and subsequent lunar liftoff', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'LUNAR_DESCENT');

    const startHud = engine.getHUDSnapshot();
    assert.equal(startHud.orbit.primaryId, 'moon');
    assert.equal(startHud.lunarRadarActive, true, 'Expected lunar landing radar active in LUNAR_DESCENT preset');

    // Ensure landing legs are deployed (LUNAR_DESCENT preset starts ready or deploys on toggle)
    if (!engine.landingLegsDeployed) {
      engine.toggleLandingLegs();
    }
    assert.equal(engine.landingLegsDeployed, true);

    let horizontalKilled = false;
    for (let t = 0; t < Math.round(7500 * WORLD_SCALE); t++) {
      const hud = engine.getHUDSnapshot();
      if (hud.hasLandedMoon || hud.isExploding) break;

      const alt = hud.orbit.altitudeKm;
      const spd = hud.orbit.speed;
      const vSpd = hud.verticalSpeed;

      if (!horizontalKilled && hud.horizontalSpeed < 0.1) {
        horizontalKilled = true;
      }

      if (!horizontalKilled) {
        // Phase 1: Kill initial orbital velocity via RETROGRADE
        engine.sasMode = 'RETROGRADE';
        const proAngle = hud.attitude.progradeAngleRad;
        let aligned = true;
        if (proAngle !== null) {
          let err = proAngle + Math.PI - engine.rocketAngle;
          while (err > Math.PI) err -= Math.PI * 2;
          while (err < -Math.PI) err += Math.PI * 2;
          aligned = Math.abs(err) < 0.45;
        }
        engine.controls.up = aligned;
        engine.throttle = 0.7;
      } else if (alt > 28 * WORLD_SCALE && spd > 0.38) {
        // Phase 2: Suicide-burn along RETROGRADE (cancels both vertical sink AND Earth-tidal sideways drift)
        engine.sasMode = 'RETROGRADE';
        const safeSpeedAtAlt = Math.max(
          0.32,
          Math.sqrt((Math.max(0, alt - 15 * WORLD_SCALE) * 0.018) / WORLD_SCALE)
        );
        engine.controls.up = spd > safeSpeedAtAlt;
        engine.throttle = 1.0;
      } else {
        // Phase 3: Final upright touchdown alignment with RADIAL_OUT
        engine.sasMode = 'RADIAL_OUT';
        engine.controls.up = vSpd < -0.24;
        engine.throttle = 0.65;
      }

      engine.step(VIEW_W, VIEW_H);
    }

    engine.controls.up = false;
    const landedHud = engine.getHUDSnapshot();
    assert.equal(
      landedHud.isExploding,
      false,
      `Lunar lander crashed: ${landedHud.crashDiagnosis?.title ?? 'unknown'} (spd=${landedHud.orbit.speed.toFixed(2)}, tilt=${landedHud.lunarTiltDeg})`
    );
    assert.equal(landedHud.hasLandedMoon, true, 'Expected soft Moon touchdown');
    assert.equal(landedHud.landedBodyName, 'Moon');
    assert.equal(landedHud.milestones.plantedFlag, true, 'Expected flag to be planted on Moon');

    // Now test lunar liftoff back off the Moon!
    engine.throttle = 1.0;
    engine.sasMode = 'RADIAL_OUT';
    engine.controls.up = true;
    stepTicks(engine, Math.round(180 * WORLD_SCALE));
    engine.controls.up = false;

    const liftoffHud = engine.getHUDSnapshot();
    assert.equal(liftoffHud.landedBodyName, null, 'Expected lander to lift off Moon cleanly');
    assert.ok(liftoffHud.orbit.altitudeKm > 20, `Expected climb above Moon surface, got ${liftoffHud.orbit.altitudeKm} km`);
    assert.equal(liftoffHud.isExploding, false);
  });

  it('refuels a landed lunar spacecraft automatically at the Tranquility Surface Pad', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'LUNAR_DESCENT', {
      unlockedStationIds: ['leo_depot', 'lunar_gateway', 'tranquility_pad'],
      unlockedTechIds: ['fast_pumps'],
    });

    const pad = engine.fuelStations.find((s) => s.id === 'tranquility_pad');
    assert.ok(pad, 'Expected Tranquility Surface Pad to spawn on Moon');
    const moon = engine.getBodyById('moon');

    // Approach gently from 22 km directly above the Tranquility pad apron with low fuel and perform a real touchdown
    engine.currentStage = 2;
    engine.landingLegsDeployed = true;
    engine.sasMode = 'RADIAL_OUT';
    engine.stageFuels[2] = engine.stageMaxFuels[2] * 0.25;
    const fuelStart = engine.stageFuels[2];
    const padAngle = Math.atan2(pad.py - moon.py, pad.px - moon.px);
    engine.rocketX = moon.px + Math.cos(padAngle) * (moon.radius + 22);
    engine.rocketY = moon.py + Math.sin(padAngle) * (moon.radius + 22);
    engine.rocketVX = moon.vx - Math.cos(padAngle) * 0.2;
    engine.rocketVY = moon.vy - Math.sin(padAngle) * 0.2;
    engine.rocketAngle = padAngle;

    for (let t = 0; t < 400; t++) {
      engine.step(VIEW_W, VIEW_H);
      if (engine.hasLandedMoon || engine.isExploding) break;
    }
    assert.equal(engine.isExploding, false, 'Expected soft touchdown on Tranquility Pad');
    assert.equal(engine.hasLandedMoon, true, 'Expected lander to touch down on Tranquility Pad');

    stepTicks(engine, 25);
    const midHud = engine.getHUDSnapshot();
    assert.ok(
      midHud.docking.state === 'DOCKED_FUELING' || midHud.docking.state === 'TANK_FULL',
      `Expected surface pad refueling state, got ${midHud.docking.state}`
    );
    assert.ok(engine.stageFuels[2] > fuelStart, 'Expected surface pad to pump propellant into lander');

    stepTicks(engine, 300);
    assert.equal(engine.getHUDSnapshot().docking.state, 'TANK_FULL');
    assert.ok(engine.stageFuels[2] >= engine.stageMaxFuels[2] - 1, 'Expected lander tank to reach 100%');
  });

  it('boots every Sandbox starting preset cleanly with valid finite physics and no instant crashes', () => {
    const presets: { id: SandboxStartPreset; expectedPrimary: string; expectVac: boolean }[] = [
      { id: 'LAUNCHPAD', expectedPrimary: 'earth', expectVac: false },
      { id: 'EARTH_ORBIT', expectedPrimary: 'earth', expectVac: true },
      { id: 'LUNAR_DESCENT', expectedPrimary: 'moon', expectVac: true },
      { id: 'SOLAR_ORBIT', expectedPrimary: 'sun', expectVac: true },
      { id: 'MARS_ORBIT', expectedPrimary: 'mars', expectVac: true },
    ];

    const { engine, mission } = createEngine();
    for (const preset of presets) {
      engine.reset(mission, 'SANDBOX', 1, preset.id);
      stepTicks(engine, 120);
      const hud = engine.getHUDSnapshot();

      assert.equal(hud.isExploding, false, `Preset ${preset.id} exploded unexpectedly`);
      assert.equal(hud.orbit.primaryId, preset.expectedPrimary, `Preset ${preset.id} primary mismatch`);
      assert.ok(Number.isFinite(hud.orbit.altitudeKm), `Preset ${preset.id} altitude is non-finite`);
      assert.ok(Number.isFinite(hud.orbit.speed), `Preset ${preset.id} speed is non-finite`);
      assert.equal(
        hud.attitude.atmosphereBand === 'VAC',
        preset.expectVac,
        `Preset ${preset.id} atmosphere band mismatch: ${hud.attitude.atmosphereBand}`
      );
    }
  });

  it('enforces Fair Daily station isolation and runs orbital docking, refueling, undocking, and tech upgrades in Sandbox/Career', () => {
    const { engine, mission } = createEngine();
    const allStations = FUEL_STATIONS.map((s) => s.id);

    // 1. DAILY mode must NEVER spawn refuel stations even if unlocked
    engine.reset(mission, 'DAILY', 1, 'LAUNCHPAD', {
      unlockedStationIds: allStations,
      unlockedTechIds: ['auto_docking', 'fast_pumps', 'cross_stage_transfer'],
    });
    assert.equal(engine.getHUDSnapshot().activeStationsCount, 0, 'Daily mode must have 0 fuel stations');

    // 2. SANDBOX mode spawns unlocked stations and supports orbital rendezvous + refueling
    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT', {
      unlockedStationIds: ['leo_depot', 'tranquility_pad'],
      unlockedTechIds: ['cross_stage_transfer'],
    });
    assert.equal(engine.getHUDSnapshot().activeStationsCount, 2);

    const leoDepot = engine.fuelStations.find((s) => s.id === 'leo_depot');
    assert.ok(leoDepot, 'Expected leo_depot runtime station');

    // Drain Stage 1/2/3 partially so we verify cross-stage refuel works
    engine.currentStage = 1;
    engine.stageFuels[1] = engine.stageMaxFuels[1] * 0.35;
    engine.stageFuels[2] = engine.stageMaxFuels[2] * 0.5;
    const fuelBeforeS2 = engine.stageFuels[1];
    const fuelBeforeS3 = engine.stageFuels[2];

    // Approach too fast inside capture ring -> APPROACH_FAST warning
    engine.rocketX = leoDepot.px + 20;
    engine.rocketY = leoDepot.py;
    engine.rocketVX = leoDepot.vx + 2.2;
    engine.rocketVY = leoDepot.vy;
    engine.step(VIEW_W, VIEW_H);
    assert.equal(engine.getHUDSnapshot().docking.state, 'APPROACH_FAST');

    // Match velocity inside capture ring -> DOCKED_FUELING -> TANK_FULL
    engine.rocketX = leoDepot.px + 15;
    engine.rocketY = leoDepot.py;
    engine.rocketVX = leoDepot.vx + 0.05;
    engine.rocketVY = leoDepot.vy;
    stepTicks(engine, 15);
    assert.equal(engine.getHUDSnapshot().docking.state, 'DOCKED_FUELING');
    assert.ok(engine.stageFuels[1] > fuelBeforeS2, 'Expected active stage fuel to rise while docked');

    // Wait for tanks to top off completely
    stepTicks(engine, 600);
    const fullHud = engine.getHUDSnapshot();
    assert.equal(fullHud.docking.state, 'TANK_FULL');
    assert.ok(
      engine.stageFuels[2] > fuelBeforeS3,
      'Expected cross_stage_transfer tech to also top up Stage 3'
    );
    assert.ok(fullHud.docking.refuelCountThisFlight >= 1);

    // Undock cleanly
    engine.undockFromStation();
    stepTicks(engine, 5);
    assert.equal(engine.getHUDSnapshot().docking.state, 'NONE');
  });

  it('maintains 0px Ship camera centering lag, preserves follow during manual zoom, and switches 3 camera modes cleanly', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT');
    engine.setCameraFocus('ROCKET');

    // Step in high-speed orbit and verify dead-center ship lock (< 0.01 px drift)
    stepTicks(engine, 90);
    const dxShip = Math.hypot(engine.camX - engine.rocketX, engine.camY - engine.rocketY);
    assert.ok(dxShip < 0.05, `Expected 0px Ship camera lag in ROCKET mode, got ${dxShip}`);

    // Manual zoom should turn off autoZoom WITHOUT entering freePan (camera still tracks ship!)
    const zoomBefore = engine.zoom;
    engine.zoomByFactor(1.4, 220, -140);
    assert.equal(engine.autoZoom, false);
    assert.equal(engine.freePan, false, 'Manual zoom in Ship mode must NOT detach from ship');
    assert.ok(engine.zoom > zoomBefore);

    stepTicks(engine, 30);
    const dxAfterManualZoom = Math.hypot(engine.camX - engine.rocketX, engine.camY - engine.rocketY);
    assert.ok(dxAfterManualZoom < 0.05, 'Camera must remain locked on ship after manual zoom');

    // Drag pan enters planet-anchored Free Pan so Earth never drifts off-screen; Reset Camera ('ROCKET') snaps back cleanly
    const earthBody = engine.getBodyById('earth');
    engine.panByScreenDelta(80, -40);
    assert.equal(engine.freePan, true);
    const relXBefore = engine.camX - earthBody.px;
    const relYBefore = engine.camY - earthBody.py;
    const earthXBefore = earthBody.px;
    const earthYBefore = earthBody.py;
    stepTicks(engine, 45);
    const earthMoved = Math.hypot(earthBody.px - earthXBefore, earthBody.py - earthYBefore);
    assert.ok(earthMoved > 1, 'Earth should advance in its heliocentric orbit during Free Pan test');
    const relDrift = Math.hypot(
      engine.camX - earthBody.px - relXBefore,
      engine.camY - earthBody.py - relYBefore
    );
    assert.ok(
      relDrift < 0.05,
      `Free Pan must co-move with Earth so the planet stays put (drift: ${relDrift})`
    );
    engine.setCameraFocus('ROCKET');
    assert.equal(engine.freePan, false);
    assert.equal(engine.autoZoom, true);

    // Toggle Orbit View [V] and Solar Map [M]
    engine.toggleOrbitView();
    assert.equal(engine.cameraFocus, 'ORBIT_VIEW');
    engine.toggleSolarMap();
    assert.equal(engine.cameraFocus, 'SOLAR_MAP');
    engine.toggleSolarMap();
    assert.equal(engine.cameraFocus, 'ROCKET');

    // Verify Earth Orbit attitude compass geometry: flying parallel to horizon (-90 deg)
    stepTicks(engine, 5);
    const hud = engine.getHUDSnapshot();
    const horizonDeg = Math.round(((hud.attitude.localUpAngleRad - hud.attitude.rocketAngleRad) * 180) / Math.PI);
    assert.ok(Math.abs(horizonDeg + 90) <= 5, `Expected orbital horizon ~ -90°, got ${horizonDeg}°`);
    assert.ok(hud.attitude.progradeAngleRad !== null);
    assert.ok(hud.attitude.targetAngleRad !== null);
  });

  it('validates Daily Hidden Exploration generation, 10 Career Contracts, RP station unlocks, and progression merging', () => {
    // 1. Daily Hidden Exploration missions generate deterministically across days with bounded scores (0..1000)
    const bodiesSeen = new Set<string>();
    for (let day = 1; day <= 18; day++) {
      const dateKey = `2026-01-${String(day).padStart(2, '0')}`;
      const m1 = getDailyMission(dateKey);
      const m2 = getDailyMission(dateKey);
      assert.deepEqual(m1, m2, `Daily mission ${dateKey} must be deterministic`);
      assert.equal(m1.archetype, 'HIDDEN_SIGNAL');
      assert.ok(m1.easterEgg, `Daily mission ${dateKey} must define an easterEgg spec`);
      bodiesSeen.add(m1.easterEgg.bodyId);

      const perfectScore = evaluateFlightScore({
        mission: m1,
        milestones: {
          launched: true,
          clearedAtmo: true,
          reachedOrbit: true,
          hitTargetOrbit: true,
          reachedMoonSoi: true,
          reachedLunarOrbit: true,
          landedMoon: true,
          plantedFlag: true,
          splashedDown: true,
          hitRecoveryZone: true,
          usedSas: false,
          maxAltitudeKm: 3000,
          minMoonDistKm: 100,
          bestOrbitErrorKm: 5,
          survivedReentryHeat: true,
          crewAbortedSafely: false,
          flybyBodies: ['earth', 'moon'],
          orbitBodies: ['earth', 'moon'],
          landedBodies: ['earth', 'moon'],
          flaggedBodies: ['moon'],
          eggDiscovered: true,
          reachedEggBodySoi: true,
        },
        fuelRemainingPct: 65,
        boatsAlive: 11,
        totalBoats: 11,
        attemptNumber: 1,
        crashed: false,
        cluesDecoded: 0,
      });
      assert.equal(perfectScore.outcome, 'COMPLETE', `Daily ${dateKey} should score COMPLETE on discovery`);
      assert.ok(perfectScore.total >= 950 && perfectScore.total <= 1000);
    }
    assert.equal(bodiesSeen.size, 9, 'Expected all 9 reachable Solar System bodies over an 18-day cycle');

    // 2. Research Station prerequisites & tech modifiers
    const prog = createDefaultProgression();
    assert.equal(canUnlockStation('leo_depot', prog).ok, false, 'Cannot buy LEO Depot with 0 RP');
    prog.researchPoints = 200;
    assert.equal(canUnlockStation('leo_depot', prog).ok, true);
    assert.equal(
      canUnlockStation('lunar_gateway', prog).ok,
      false,
      'Lunar Gateway requires LEO Depot prerequisite'
    );
    prog.unlockedStationIds.push('leo_depot');
    assert.equal(canUnlockStation('lunar_gateway', prog).ok, true);
    assert.equal(canUnlockTech('auto_docking', prog).ok, true);

    const mods = getDockingModifiers(['auto_docking', 'fast_pumps', 'cross_stage_transfer']);
    assert.equal(mods.radiusMultiplier, 1.35);
    assert.equal(mods.maxRelSpeedKmS, 1.05);
    assert.equal(mods.pumpRateMultiplier, 2.0);
    assert.equal(mods.crossStageFill, true);

    // 3. RP calculation & Career Contract evaluation + progression merge
    const rp = calculateFlightResearchReward(
      {
        missionDate: FIXED_DATE,
        missionNumber: 363,
        missionTitle: 'Test Flight',
        mode: 'CAREER',
        attemptNumber: 1,
        score: {
          total: 900,
          primaryPoints: 400,
          fuelPoints: 200,
          returnPoints: 200,
          safetyPoints: 100,
          firstTryBonus: 0,
          outcome: 'COMPLETE',
          summaryLines: [],
        },
        fuelRemainingPct: 50,
        maxAltitudeKm: 1800,
        minMoonDistKm: 50000,
        reachedOrbit: true,
        reachedMoonSoi: false,
        landedMoon: false,
        splashedDown: true,
        boatsSafe: 11,
        ghostCoords: [],
        flightTimeSec: 180,
        careerContractId: 'c2_first_orbit',
        careerContractCompleted: true,
      },
      {
        launched: true,
        clearedAtmo: true,
        reachedOrbit: true,
        hitTargetOrbit: false,
        reachedMoonSoi: false,
        reachedLunarOrbit: false,
        landedMoon: false,
        plantedFlag: false,
        splashedDown: true,
        hitRecoveryZone: false,
        usedSas: true,
        maxAltitudeKm: 1800,
        minMoonDistKm: 50000,
        bestOrbitErrorKm: 100,
        survivedReentryHeat: true,
        crewAbortedSafely: false,
        flybyBodies: ['earth'],
        orbitBodies: ['earth'],
        landedBodies: [],
        flaggedBodies: [],
        eggDiscovered: false,
        reachedEggBodySoi: false,
      },
      createDefaultProgression()
    );
    assert.ok(rp.totalRp >= 150, `Expected substantial RP for orbit + reentry + splashdown + contract, got ${rp.totalRp}`);

    // All 10 contracts exist and kit unlock gates properly
    assert.equal(CAREER_CONTRACTS.length, 10);
    const merged = mergeProgressions(
      { ...createDefaultProgression(), completedContractIds: ['c2_first_orbit'], researchPoints: 120 },
      { ...createDefaultProgression(), unlockedStationIds: ['leo_depot'], researchPoints: 80 }
    );
    assert.equal(isKitUnlocked('PRECISION_RCS', merged), true);
    assert.equal(isKitUnlocked('HIGH_ISP', merged), false);
    assert.deepEqual(merged.unlockedStationIds, ['leo_depot']);
    assert.equal(
      evaluateContractObjectives('c2_first_orbit', {
        launched: true,
        clearedAtmo: true,
        reachedOrbit: true,
        hitTargetOrbit: false,
        reachedMoonSoi: false,
        reachedLunarOrbit: false,
        landedMoon: false,
        plantedFlag: false,
        splashedDown: false,
        hitRecoveryZone: false,
        usedSas: false,
        maxAltitudeKm: 1500,
        minMoonDistKm: 50000,
        bestOrbitErrorKm: 0,
        survivedReentryHeat: false,
        crewAbortedSafely: false,
        flybyBodies: [],
        orbitBodies: [],
        landedBodies: [],
        flaggedBodies: [],
        eggDiscovered: false,
        reachedEggBodySoi: false,
      }).completed,
      true
    );
  });
});
