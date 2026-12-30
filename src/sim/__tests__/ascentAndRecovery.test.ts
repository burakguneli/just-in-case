import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OrbitalSimulationEngine, ATMO_HEIGHT, WORLD_SCALE } from '../physicsEngine';
import { FlightAudioEngine } from '../audioEngine';
import { getDailyMission } from '../dailyMission';
import type { FlightSummary } from '../../types/game';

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

describe('Ascent, Staging, Reentry & Abort Flight Scenarios', () => {
  it('initializes launchpad with valid upright geometry, full fuel, armed LES, and DENSE atmosphere', () => {
    const { engine } = createEngine();
    const hud = engine.getHUDSnapshot();

    assert.equal(hud.hasLaunched, false);
    assert.equal(hud.isExploding, false);
    assert.equal(hud.currentStage, 0);
    assert.equal(Math.round(hud.totalFuelPct), 100);
    assert.equal(hud.lesArmed, true);
    assert.equal(hud.boatsAlive, hud.totalBoats);
    assert.ok(hud.boatsAlive >= 9, 'Expected full spectator boat fleet on launchpad');
    assert.equal(hud.orbit.primaryId, 'earth');
    assert.ok(hud.orbit.altitudeKm < 25, `Expected launchpad altitude near 0, got ${hud.orbit.altitudeKm}`);
    assert.equal(hud.attitude.atmosphereBand, 'DENSE');
    assert.equal(hud.attitude.atmospherePct, 100);
    assert.ok(
      Math.abs(hud.attitude.rocketAngleRad - hud.attitude.localUpAngleRad) < 0.05,
      'Rocket should start upright aligned with local vertical'
    );
    assert.ok(hud.twr > 1.0, `Expected launchpad TWR > 1.0, got ${hud.twr}`);
  });

  it('flies a complete gravity-turn ascent from Earth launchpad into stable closed Earth orbit', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'LAUNCHPAD');

    let reachedOrbit = false;
    let sawAutoStage = false;
    const maxTicks = Math.round(9500 * WORLD_SCALE);
    const turnStartAlt = Math.round(120 * WORLD_SCALE);
    const turnSpanAlt = Math.round(880 * WORLD_SCALE);
    const targetApOffset = Math.round(450 * WORLD_SCALE);
    const coastMargin = Math.round(140 * WORLD_SCALE);
    const targetPeOffset = Math.round(180 * WORLD_SCALE);

    for (let t = 0; t < maxTicks; t++) {
      const hud = engine.getHUDSnapshot();
      assert.equal(
        hud.isExploding,
        false,
        `Rocket exploded during ascent at tick ${t}: ${hud.crashDiagnosis?.title ?? 'unknown'}`
      );
      if (hud.currentStage >= 1) sawAutoStage = true;

      if (hud.milestones.reachedOrbit && hud.orbit.periapsisKm > ATMO_HEIGHT + 20) {
        reachedOrbit = true;
        break;
      }

      const alt = hud.orbit.altitudeKm;
      const ap = hud.orbit.apoapsisKm;
      const pe = hud.orbit.periapsisKm;
      const needsMoreAp = hud.orbit.isBound && ap < ATMO_HEIGHT + targetApOffset;

      // Clean KSP-style gravity-turn + coast to Ap + circularization burn
      if (alt < turnStartAlt) {
        engine.sasMode = 'RADIAL_OUT';
        engine.controls.up = true;
        engine.controls.left = false;
        engine.controls.right = false;
      } else if (needsMoreAp) {
        engine.sasMode = 'FREE';
        engine.controls.up = true;
        const pitchFrac = Math.min(1, Math.max(0, (alt - turnStartAlt) / turnSpanAlt));
        const targetAngle =
          engine.recommendedPitchAngleRad ??
          hud.attitude.localUpAngleRad + pitchFrac * (Math.PI * 0.48);
        let diff = targetAngle - engine.rocketAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        engine.controls.right = diff > 0.03;
        engine.controls.left = diff < -0.03;
      } else if (hud.orbit.isBound && alt < ap - coastMargin && hud.verticalSpeed > 0.15) {
        // Coast up to Apoapsis aligned horizontally/prograde
        engine.sasMode = 'PROGRADE';
        engine.controls.up = false;
        engine.controls.left = false;
        engine.controls.right = false;
      } else if (pe < ATMO_HEIGHT + targetPeOffset) {
        // Circularization burn near Apoapsis along local horizontal prograde
        engine.sasMode = 'PROGRADE';
        engine.controls.up = hud.orbit.isBound;
        engine.controls.left = false;
        engine.controls.right = false;
      } else {
        engine.controls.up = false;
      }

      engine.step(VIEW_W, VIEW_H);
    }

    const finalHud = engine.getHUDSnapshot();
    const ascentSeconds = Math.round(engine.missionElapsedTicks / 60);
    assert.equal(
      reachedOrbit,
      true,
      `Failed to reach stable Earth orbit (Ap=${Math.round(finalHud.orbit.apoapsisKm)}, Pe=${Math.round(finalHud.orbit.periapsisKm)}, alt=${Math.round(finalHud.orbit.altitudeKm)}, bound=${finalHud.orbit.isBound}, fuel=${finalHud.totalFuelPct.toFixed(1)}%)`
    );
    assert.equal(sawAutoStage, true, 'Expected Stage 1 to automatically separate during orbital climb');
    assert.equal(finalHud.milestones.clearedAtmo, true);
    assert.equal(finalHud.attitude.atmosphereBand, 'VAC');
    assert.equal(finalHud.attitude.atmospherePct, 0);
    assert.ok(
      ascentSeconds >= 85,
      `Expected weightier 3.2x orbital ascent (>= 85s), got ${ascentSeconds}s`
    );
    assert.ok(finalHud.totalFuelPct > 10, `Expected remaining fuel in orbit, got ${finalHud.totalFuelPct}%`);
  });

  it('supports manual staging cleanly from Stage 1 to Stage 2 to Stage 3 without over-staging', () => {
    const { engine } = createEngine();
    engine.controls.up = true;
    stepTicks(engine, 40);
    engine.controls.up = false;

    assert.equal(engine.currentStage, 0);
    engine.triggerStaging();
    assert.equal(engine.currentStage, 1);
    assert.ok(engine.debrisList.length >= 1, 'Expected separated Stage 1 booster debris');

    engine.triggerStaging();
    assert.equal(engine.currentStage, 2);

    // Extra staging call at top stage should be a safe no-op
    engine.triggerStaging();
    assert.equal(engine.currentStage, 2);
    assert.equal(engine.isExploding, false);
  });

  it('executes Launch Escape System (LES) emergency abort during ascent and saves crew by parachute splashdown', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'CAREER', 1, 'LAUNCHPAD', { contractId: 'c4_les_abort' });

    // Ascend briefly on Stage 1
    engine.controls.up = true;
    stepTicks(engine, Math.round(110 * WORLD_SCALE));
    engine.controls.up = false;

    const preAbort = engine.getHUDSnapshot();
    assert.equal(preAbort.hasLaunched, true);
    assert.equal(preAbort.lesArmed, true);

    const triggered = engine.triggerAbort();
    assert.equal(triggered, true, 'Expected LES abort to trigger while armed');
    assert.equal(engine.lesActive, true);
    assert.equal(engine.currentStage, 2, 'LES should immediately separate capsule (stage 2)');

    // Let capsule clear booster, arc over, deploy chutes once slowed below safe limit, and splash down
    let deployedChutes = false;
    for (let t = 0; t < Math.round(6500 * WORLD_SCALE); t++) {
      engine.step(VIEW_W, VIEW_H);
      const hud = engine.getHUDSnapshot();
      if (!deployedChutes && engine.canDeployChutesNow() && hud.orbit.speed < 2.2) {
        engine.deployParachutes();
        deployedChutes = true;
      }
      if (engine.hasLandedEarth || engine.isExploding) break;
    }

    const postHud = engine.getHUDSnapshot();
    assert.equal(deployedChutes, true, 'Expected parachutes to become deployable after LES pull-away');
    assert.equal(postHud.isExploding, false, `Abort capsule crashed: ${postHud.crashDiagnosis?.title}`);
    assert.equal(postHud.hasLandedEarth, true, 'Expected capsule to splash down safely');
    assert.equal(postHud.crewAbortedSafely, true, 'Expected crewAbortedSafely milestone flag');
    assert.equal(postHud.milestones.crewAbortedSafely, true);
  });

  it('completes orbital de-orbit burn, heat-shielded thermal reentry, parachute deployment, and safe Earth splashdown', () => {
    const { engine, mission } = createEngine();
    let finishedSummary: FlightSummary | null = null;
    engine.onFlightFinished = (s) => {
      finishedSummary = s;
    };

    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT');
    engine.sasMode = 'RETROGRADE';

    // Let SAS lock retrograde before de-orbit burn
    stepTicks(engine, 90);

    // Burn retrograde until periapsis drops deeply into Earth's atmosphere (~350 * WORLD_SCALE km)
    engine.controls.up = true;
    for (let t = 0; t < Math.round(1600 * WORLD_SCALE); t++) {
      engine.step(VIEW_W, VIEW_H);
      const hud = engine.getHUDSnapshot();
      if (hud.orbit.periapsisKm < Math.round(350 * WORLD_SCALE)) break;
    }
    engine.controls.up = false;

    let sawReentryHeat = false;
    let heatShieldHeld = false;
    let deployedChutes = false;

    for (let t = 0; t < Math.round(15000 * WORLD_SCALE); t++) {
      engine.step(VIEW_W, VIEW_H);
      const hud = engine.getHUDSnapshot();

      if (hud.heatLoadPct >= 10) {
        sawReentryHeat = true;
        if (hud.heatShieldAligned) heatShieldHeld = true;
      }
      // Wait for atmospheric drag to slow capsule below 2.2 km/s before deploying chutes (limit 2.55 km/s)
      if (!deployedChutes && engine.canDeployChutesNow() && hud.orbit.speed < 2.2) {
        engine.deployParachutes();
        deployedChutes = true;
      }
      if (hud.hasLandedEarth || hud.isExploding) break;
    }

    const finalHud = engine.getHUDSnapshot();
    assert.equal(finalHud.isExploding, false, `Reentry failed: ${finalHud.crashDiagnosis?.title ?? 'explosion'}`);
    assert.equal(sawReentryHeat, true, 'Expected thermal reentry heating during atmospheric entry');
    assert.equal(heatShieldHeld, true, 'Expected bottom heat shield to stay aligned in Retrograde');
    assert.equal(deployedChutes, true, 'Expected chutes to deploy after atmospheric braking');
    assert.equal(finalHud.hasLandedEarth, true, 'Expected safe Earth splashdown');
    assert.equal(finalHud.milestones.splashedDown, true);
    assert.ok(finishedSummary !== null, 'Expected onFlightFinished callback to fire on splashdown');
  });

  it('detects high-speed ground impact and produces structured crash diagnostics', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'LAUNCHPAD');

    // Climb briefly, then pitch upside-down and thrust straight into the ground
    engine.controls.up = true;
    stepTicks(engine, Math.round(160 * WORLD_SCALE));

    engine.sasMode = 'FREE';
    engine.rocketAngle = Math.PI / 2; // Point straight down toward Earth surface
    engine.rocketAngVel = 0;

    for (let t = 0; t < Math.round(1400 * WORLD_SCALE); t++) {
      engine.step(VIEW_W, VIEW_H);
      if (engine.isExploding) break;
    }

    const hud = engine.getHUDSnapshot();
    assert.equal(hud.isExploding, true, 'Expected rocket to explode on high-speed impact');
    assert.ok(hud.crashDiagnosis !== null, 'Expected crashDiagnosis to be populated');
    assert.ok(hud.crashDiagnosis.title.length > 0);
    assert.ok(hud.crashDiagnosis.tip.length > 0);
  });

  it('rips parachutes with CHUTE_RIP diagnosis if deployed above safe 2.55 km/s atmospheric speed limit', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT');
    const earth = engine.getBodyById('earth');

    // Place capsule inside upper atmosphere moving faster than 2.55 km/s
    engine.rocketX = earth.px;
    engine.rocketY = earth.py - (earth.radius + 700);
    engine.rocketVX = earth.vx + 4.2;
    engine.rocketVY = earth.vy;

    assert.equal(engine.canDeployChutesNow(), true);
    engine.deployParachutes();

    const hud = engine.getHUDSnapshot();
    assert.equal(hud.isExploding, true);
    assert.equal(hud.crashDiagnosis?.cause, 'CHUTE_RIP');
  });

  it('supports mobile ignition latch toggle with safe auto-cutoff on warp, abort, and reset', () => {
    const { engine, mission } = createEngine();
    engine.reset(mission, 'SANDBOX', 1, 'LAUNCHPAD');

    // Turning ignition ON when throttle is 0% nudges throttle to 100% on pad and lifts off cleanly
    engine.throttle = 0;
    engine.setIgnitionLatched(true);
    assert.equal(engine.ignitionLatched, true);
    assert.equal(engine.throttle, 1.0);
    assert.equal(engine.getHUDSnapshot().ignitionLatched, true);

    stepTicks(engine, 90);
    assert.equal(engine.hasLaunched, true, 'Expected latched ignition to launch without controls.up');

    // Launch abort immediately disarms latched ignition
    engine.triggerAbort();
    assert.equal(engine.ignitionLatched, false);

    // In orbit, stepping warp > 1x automatically disarms latched ignition in one tap
    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT');
    engine.setIgnitionLatched(true);
    assert.equal(engine.ignitionLatched, true);
    engine.cycleTimeWarp(1);
    assert.equal(engine.ignitionLatched, false, 'Expected fast-forward warp to disarm latched ignition');
    assert.ok(engine.getTimeWarp() > 1, 'Expected warp to engage above 1x');

    // Turning ignition back ON while fast-warped automatically drops warp to 1x
    engine.setIgnitionLatched(true);
    assert.equal(engine.getTimeWarp(), 1);
    assert.equal(engine.ignitionLatched, true);

    // Resetting flight disarms latched ignition
    engine.reset(mission, 'SANDBOX', 1, 'LAUNCHPAD');
    assert.equal(engine.ignitionLatched, false);
  });
});
