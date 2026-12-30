import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OrbitalSimulationEngine, WARP_LEVELS } from '../physicsEngine';
import { FlightAudioEngine } from '../audioEngine';
import { buildShareCardText, evaluateFlightScore, getDailyMission } from '../dailyMission';
import {
  applyAlienConvincedProgress,
  applyAlienStopSpotted,
  createEmptyClueProgress,
  EASTER_EGG_CATALOG,
} from '../easterEggs';
import { ALIEN_PERSONAS, getAlienPersonaById } from '../alienPersonas';
import { calculateFlightResearchReward } from '../fuelStations';
import {
  countCodexStats,
  createDefaultProgression,
  decodeCodexTokens,
  encodeCodexTokens,
  mergeProgressions,
  recordCodexEncounter,
} from '../careerProgression';
import type {
  CelestialBodyId,
  DailyAlienShipSpec,
  FlightMilestones,
  FlightSummary,
} from '../../types/game';

const VIEW_W = 1280;
const VIEW_H = 720;

const ALL_REACHABLE_BODIES: CelestialBodyId[] = [
  'earth',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

function createDailyEngine(dateKey: string) {
  const mission = getDailyMission(dateKey);
  const audio = new FlightAudioEngine();
  audio.setMuted(true);
  const engine = new OrbitalSimulationEngine(mission, audio);
  engine.reset(mission, 'DAILY', 1, 'LAUNCHPAD');
  return { engine, mission };
}

function makeBaseMilestones(overrides: Partial<FlightMilestones> = {}): FlightMilestones {
  return {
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
    usedSas: true,
    maxAltitudeKm: 45000,
    minMoonDistKm: 35000,
    bestOrbitErrorKm: 0,
    survivedReentryHeat: false,
    crewAbortedSafely: false,
    flybyBodies: ['earth'],
    orbitBodies: ['earth'],
    landedBodies: [],
    flaggedBodies: [],
    eggDiscovered: false,
    reachedEggBodySoi: false,
    ...overrides,
  };
}

describe('Daily Hidden Exploration & Grumpy Alien Informant Scenarios', () => {
  it('covers all 9 reachable Solar System bodies safely above atmospheres/rings inside SOI with tightened 1.06x upper-stage fuel', () => {
    const { engine } = createDailyEngine('2026-01-01');

    assert.equal(EASTER_EGG_CATALOG.length, 18);
    assert.ok(ALIEN_PERSONAS.length >= 9, 'Must have at least 9 unique grumpy alien personas');

    const catalogBodies = new Set<CelestialBodyId>();
    for (const relic of EASTER_EGG_CATALOG) {
      catalogBodies.add(relic.bodyId);
      const body = engine.getBodyById(relic.bodyId);
      assert.ok(body, `Host body ${relic.bodyId} must exist in simulation`);

      const orbitRadius = body.radius + relic.orbitAltitudeKm;
      if (body.atmoHeight > 0) {
        assert.ok(
          relic.orbitAltitudeKm > body.atmoHeight + 250,
          `Relic ${relic.id} altitude (${relic.orbitAltitudeKm}) must clear ${body.name} atmosphere (${body.atmoHeight})`
        );
      }
      if (body.ringOuter) {
        const ringOuterRadius = body.radius * body.ringOuter;
        assert.ok(
          orbitRadius > ringOuterRadius + 100,
          `Relic ${relic.id} orbit radius (${orbitRadius}) must clear ${body.name} rings (${ringOuterRadius})`
        );
      }
      assert.ok(
        orbitRadius < body.soi * 0.85,
        `Relic ${relic.id} orbit radius (${orbitRadius}) must sit well inside ${body.name} SOI (${body.soi})`
      );
      assert.ok(relic.captureRadiusKm >= 400, `Relic ${relic.id} capture radius must be generous`);
    }

    for (const bodyId of ALL_REACHABLE_BODIES) {
      assert.ok(catalogBodies.has(bodyId), `Catalog must include relics around ${bodyId}`);
    }

    // Over a full 18-day cycle, all 18 relics & all 9 bodies appear with fuelMultiplier=1.06 and 3 valid alien ships
    const seenRelicIds = new Set<string>();
    const seenBodies = new Set<CelestialBodyId>();
    for (let day = 1; day <= 18; day++) {
      const dateKey = `2026-01-${String(day).padStart(2, '0')}`;
      const mission = getDailyMission(dateKey);
      assert.equal(mission.archetype, 'HIDDEN_SIGNAL');
      assert.equal(mission.fuelMultiplier, 1.06);
      assert.ok(mission.easterEgg);
      assert.ok(mission.alienShips && mission.alienShips.length === 3);

      seenRelicIds.add(mission.easterEgg.id);
      seenBodies.add(mission.easterEgg.bodyId);

      // Anti-spoiler: mission title must NOT leak destination planet or artifact name
      const titleLower = mission.title.toLowerCase();
      assert.equal(
        titleLower.includes(mission.easterEgg.bodyName.toLowerCase()),
        false,
        `Mission title "${mission.title}" must not leak host body ${mission.easterEgg.bodyName}`
      );
      assert.equal(
        titleLower.includes(mission.easterEgg.artifactName.toLowerCase()),
        false,
        `Mission title "${mission.title}" must not leak artifact name ${mission.easterEgg.artifactName}`
      );

      // Verify 3 distinct alien personas on 3 distinct worlds, all clear of atmospheres/rings & inside SOI
      const shipPersonas = new Set<string>();
      const shipBodies = new Set<CelestialBodyId>();
      for (const i of [0, 1, 2] as const) {
        const ship: DailyAlienShipSpec = mission.alienShips[i];
        assert.equal(ship.slot, i);
        assert.ok(getAlienPersonaById(ship.personaId), `Persona ${ship.personaId} must exist`);
        shipPersonas.add(ship.personaId);
        shipBodies.add(ship.bodyId);

        const host = engine.getBodyById(ship.bodyId);
        assert.ok(host, `Alien host body ${ship.bodyId} must exist`);
        const shipOrbitRadius = host.radius + ship.orbitAltitudeKm;
        if (host.atmoHeight > 0) {
          assert.ok(
            ship.orbitAltitudeKm > host.atmoHeight + 250,
            `Alien ${ship.captainName} altitude (${ship.orbitAltitudeKm}) must clear ${host.name} atmo`
          );
        }
        if (host.ringOuter) {
          assert.ok(
            shipOrbitRadius > host.radius * host.ringOuter + 100,
            `Alien ${ship.captainName} orbit must clear ${host.name} rings`
          );
        }
        assert.ok(
          shipOrbitRadius < host.soi * 0.85,
          `Alien ${ship.captainName} orbit must sit inside ${host.name} SOI`
        );
        assert.ok(ship.commsRadiusKm >= 2200, 'Comms radius must be generous for orbital rendezvous');
      }

      assert.equal(shipPersonas.size, 3, 'All 3 daily alien informants must be distinct captains');
      assert.equal(shipBodies.size, 3, 'All 3 daily alien informants must orbit 3 distinct worlds');
      assert.ok(
        mission.alienShips[0].bodyId === 'earth' || mission.alienShips[0].bodyId === 'moon',
        'Stop 1 informant must start in the Earth-Moon system'
      );
      assert.notEqual(
        mission.alienShips[1].bodyId,
        mission.easterEgg.bodyId,
        'Stop 2 must not give away the relic host body before Tip 1'
      );
      assert.notEqual(
        mission.alienShips[2].bodyId,
        mission.easterEgg.bodyId,
        'Stop 3 must orbit a sector-adjacent world distinct from the relic host'
      );
    }

    assert.equal(seenRelicIds.size, 18, '18-day cycle should rotate through all 18 unique relics');
    assert.equal(seenBodies.size, 9, '18-day cycle should visit all 9 reachable Solar System bodies');

    // Verify Daily rocket keeps Stage 1 authentic (1.0x) and gives Stage 2 & Stage 3 the 1.06x deep-space reserve
    const { engine: dailyEngine, mission: dailyMission } = createDailyEngine('2026-03-07');
    const baselineAudio = new FlightAudioEngine();
    baselineAudio.setMuted(true);
    const careerEngine = new OrbitalSimulationEngine(dailyMission, baselineAudio);
    careerEngine.reset(dailyMission, 'CAREER', 1, 'LAUNCHPAD');
    assert.equal(dailyEngine.stageMaxFuels[0], careerEngine.stageMaxFuels[0]);
    assert.equal(dailyEngine.stageMaxFuels[1], Math.round(careerEngine.stageMaxFuels[1] * 1.06));
    assert.equal(dailyEngine.stageMaxFuels[2], Math.round(careerEngine.stageMaxFuels[2] * 1.06));
  });

  it('orbits alien ships smoothly, triggers comms range + auto warp-drop, supports organic spotting, and locks Target Nav + SAS onto alien ships', () => {
    const { engine, mission } = createDailyEngine('2026-03-08');
    assert.equal(engine.alienShips.length, 3);
    assert.ok(mission.alienShips);

    // 1. Verify initial chain visibility: only Stop 0 is revealed at start
    const initialProgress = createEmptyClueProgress('2026-03-08');
    assert.deepEqual(initialProgress.revealedStops, [true, false, false]);
    assert.deepEqual(initialProgress.convincedAliens, [false, false, false]);
    assert.deepEqual(initialProgress.decodedClues, [false, false, false]);

    // 2. Verify Keplerian motion advances alien ship position cleanly
    const stop0 = engine.alienShips[0];
    const startX = stop0.px;
    const startY = stop0.py;
    engine.step(VIEW_W, VIEW_H);
    assert.ok(
      Math.hypot(stop0.px - startX, stop0.py - startY) > 0,
      'Alien ship should advance along its Keplerian orbit each simulation tick'
    );

    // 3. Verify Target Nav & Target SAS lock onto an alien ship
    engine.setTargetAlien(0);
    engine.sasMode = 'TARGET';
    engine.step(VIEW_W, VIEW_H);
    const navHud = engine.getHUDSnapshot();
    assert.equal(navHud.targetNav.targetAlienSlot, 0);
    assert.ok(navHud.targetNav.targetName?.includes(stop0.spec.captainName));
    assert.ok(navHud.attitude.targetAngleRad !== null && Number.isFinite(navHud.attitude.targetAngleRad));

    // 4. Verify entering comms range triggers onAlienInRange AND drops warp to <= 1x
    const hailedSlots: number[] = [];
    engine.onAlienInRange = (slot) => {
      hailedSlots.push(slot);
    };
    engine.hasLaunched = true;
    engine.milestones.launched = true;
    engine.timeWarpIndex = WARP_LEVELS.indexOf(50);
    engine.rocketX = stop0.px + stop0.spec.commsRadiusKm * 0.4;
    engine.rocketY = stop0.py;
    engine.rocketVX = stop0.vx;
    engine.rocketVY = stop0.vy;

    engine.step(VIEW_W, VIEW_H);
    assert.deepEqual(hailedSlots, [0], 'Entering comms range must trigger onAlienInRange for Stop 0');
    assert.ok(
      engine.getTimeWarp() <= 1,
      `Expected warp <= 1x upon entering alien comms range, got ${engine.getTimeWarp()}x`
    );
    const rangeHud = engine.getHUDSnapshot();
    assert.equal(rangeHud.alienComms.nearestInRangeSlot, 0);
    assert.equal(rangeHud.alienComms.ships[0].inCommsRange, true);

    // 5. Verify organic early spotting: flying near Stop 1 before convincing Stop 0 reveals Stop 1!
    const spottedSlots: number[] = [];
    engine.onAlienSpotted = (slot) => {
      spottedSlots.push(slot);
    };
    const stop1 = engine.alienShips[1];
    engine.rocketX = stop1.px + stop1.spec.commsRadiusKm * 1.4;
    engine.rocketY = stop1.py;
    engine.rocketVX = stop1.vx;
    engine.rocketVY = stop1.vy;
    engine.step(VIEW_W, VIEW_H);
    assert.deepEqual(spottedSlots, [1], 'Flying near an unrevealed alien ship should organically spot it');

    // 6. Verify chain progress helpers unlock tips and reveal the next stop deterministically
    const afterSpot = applyAlienStopSpotted(initialProgress, 1);
    assert.deepEqual(afterSpot.revealedStops, [true, true, false]);
    const afterStop0 = applyAlienConvincedProgress(initialProgress, 0);
    assert.deepEqual(afterStop0.decodedClues, [true, false, false]);
    assert.deepEqual(afterStop0.convincedAliens, [true, false, false]);
    assert.deepEqual(afterStop0.revealedStops, [true, true, false]);
    const afterStop1 = applyAlienConvincedProgress(afterStop0, 1);
    assert.deepEqual(afterStop1.decodedClues, [true, true, false]);
    assert.deepEqual(afterStop1.revealedStops, [true, true, true]);
    const afterStop2 = applyAlienConvincedProgress(afterStop1, 2);
    assert.deepEqual(afterStop2.decodedClues, [true, true, true]);
    assert.deepEqual(afterStop2.convincedAliens, [true, true, true]);
  });

  it('enforces anti-spoiler telemetry gating before Tip 3 and never spawns Daily alien ships or relics in Sandbox/Career', () => {
    let targetDate = '2026-03-01';
    for (let day = 1; day <= 18; day++) {
      const candidate = `2026-03-${String(day).padStart(2, '0')}`;
      const m = getDailyMission(candidate);
      if (m.easterEgg && m.easterEgg.bodyId !== 'earth') {
        targetDate = candidate;
        break;
      }
    }

    const { engine, mission } = createDailyEngine(targetDate);
    engine.step(VIEW_W, VIEW_H);

    const lockedHud = engine.getHUDSnapshot();
    assert.equal(lockedHud.easterEgg.active, true);
    assert.equal(lockedHud.easterEgg.radarActive, false);
    assert.equal(lockedHud.easterEgg.discovered, false);
    assert.equal(lockedHud.easterEgg.distanceKm, null, 'Must not leak relic distance before Tip 3');
    assert.equal(lockedHud.easterEgg.signalStrengthPct, 0);
    assert.equal(lockedHud.attitude.anomalyAngleRad, null, 'Must not leak compass bearing before Tip 3');

    engine.syncDailyClues([true, true, false], [true, true, true], [true, true, false]);
    engine.step(VIEW_W, VIEW_H);
    const tip2Hud = engine.getHUDSnapshot();
    assert.equal(tip2Hud.easterEgg.radarActive, false);
    assert.equal(tip2Hud.easterEgg.distanceKm, null);
    assert.equal(tip2Hud.attitude.anomalyAngleRad, null);

    engine.syncDailyClues([true, true, true], [true, true, true], [true, true, true]);
    engine.step(VIEW_W, VIEW_H);
    const radarHud = engine.getHUDSnapshot();
    assert.equal(radarHud.easterEgg.radarActive, true);
    assert.ok(radarHud.easterEgg.distanceKm !== null && radarHud.easterEgg.distanceKm > 0);
    assert.ok(
      radarHud.attitude.anomalyAngleRad !== null && Number.isFinite(radarHud.attitude.anomalyAngleRad)
    );

    // Sandbox and Career modes never spawn Daily Easter Egg or Daily Alien Informants
    engine.reset(mission, 'SANDBOX', 1, 'EARTH_ORBIT');
    engine.step(VIEW_W, VIEW_H);
    const sandboxHud = engine.getHUDSnapshot();
    assert.equal(sandboxHud.easterEgg.active, false);
    assert.equal(sandboxHud.alienComms.ships.length, 0);

    engine.reset(mission, 'CAREER', 1, 'LAUNCHPAD');
    engine.step(VIEW_W, VIEW_H);
    const careerHud = engine.getHUDSnapshot();
    assert.equal(careerHud.easterEgg.active, false);
    assert.equal(careerHud.alienComms.ships.length, 0);
  });

  it('triggers live relic discovery on close spacecraft flyby, drops warp to <= 1x, completes the Daily run, and awards +85 RP', () => {
    const { engine, mission } = createDailyEngine('2026-03-04');
    assert.ok(engine.dailyEgg && mission.easterEgg);

    let capturedSummary: FlightSummary | null = null;
    engine.onFlightFinished = (s) => {
      capturedSummary = s;
    };

    engine.syncDailyClues([true, false, false], [true, true, false], [true, false, false]);
    engine.hasLaunched = true;
    engine.milestones.launched = true;
    engine.milestones.clearedAtmo = true;
    engine.milestones.reachedOrbit = true;
    engine.currentStage = 2;
    engine.timeWarpIndex = WARP_LEVELS.indexOf(50);

    const egg = engine.dailyEgg;
    engine.rocketX = egg.px + egg.spec.captureRadiusKm * 0.45;
    engine.rocketY = egg.py;
    engine.rocketVX = egg.vx;
    engine.rocketVY = egg.vy;

    engine.step(VIEW_W, VIEW_H);
    engine.step(VIEW_W, VIEW_H);

    const discoveredHud = engine.getHUDSnapshot();
    assert.equal(discoveredHud.easterEgg.discovered, true);
    assert.equal(discoveredHud.milestones.eggDiscovered, true);
    assert.equal(discoveredHud.milestones.reachedEggBodySoi, true);
    assert.ok(engine.getTimeWarp() <= 1, `Expected warp <= 1x on discovery, got ${engine.getTimeWarp()}x`);

    engine.finishFlightManually();
    assert.ok(capturedSummary !== null);
    const summary: FlightSummary = capturedSummary;
    assert.equal(summary.eggDiscovered, true);
    assert.equal(summary.cluesDecoded, 1);
    assert.equal(summary.discoveredArtifactName, mission.easterEgg.artifactName);
    assert.equal(summary.discoveredArtifactLore, mission.easterEgg.lore);
    assert.equal(summary.score.outcome, 'COMPLETE');
    assert.equal(summary.score.primaryPoints, 500);
    assert.equal(summary.score.returnPoints, 190);
    assert.equal(summary.score.firstTryBonus, 25);

    const rp = calculateFlightResearchReward(summary, engine.milestones, createDefaultProgression());
    assert.ok(
      rp.lines.some((line) => line.label === 'Deep-Space Anomaly Scan' && line.rp === 85),
      'Expected +85 RP Deep-Space Anomaly Scan reward on discovery'
    );
  });

  it('scores Blind vs Tip-Assisted discovery cleanly and keeps Share Cards 100% spoiler-free', () => {
    const mission = getDailyMission('2026-03-11');
    assert.ok(mission.easterEgg);

    const discoveredMilestones = makeBaseMilestones({
      eggDiscovered: true,
      reachedEggBodySoi: true,
    });

    const blindScore = evaluateFlightScore({
      mission,
      milestones: discoveredMilestones,
      fuelRemainingPct: 60,
      boatsAlive: 11,
      totalBoats: 11,
      attemptNumber: 1,
      crashed: false,
      cluesDecoded: 0,
    });
    assert.equal(blindScore.total, 1000);
    assert.equal(blindScore.returnPoints, 250);

    const oneTipScore = evaluateFlightScore({
      mission,
      milestones: discoveredMilestones,
      fuelRemainingPct: 60,
      boatsAlive: 11,
      totalBoats: 11,
      attemptNumber: 1,
      crashed: false,
      cluesDecoded: 1,
    });
    assert.equal(oneTipScore.returnPoints, 190);

    const twoTipScore = evaluateFlightScore({
      mission,
      milestones: discoveredMilestones,
      fuelRemainingPct: 60,
      boatsAlive: 11,
      totalBoats: 11,
      attemptNumber: 1,
      crashed: false,
      cluesDecoded: 2,
    });
    assert.equal(twoTipScore.returnPoints, 130);

    const threeTipScore = evaluateFlightScore({
      mission,
      milestones: discoveredMilestones,
      fuelRemainingPct: 60,
      boatsAlive: 11,
      totalBoats: 11,
      attemptNumber: 1,
      crashed: false,
      cluesDecoded: 3,
    });
    assert.equal(threeTipScore.returnPoints, 75);

    assert.ok(blindScore.total > oneTipScore.total);
    assert.ok(oneTipScore.total > twoTipScore.total);
    assert.ok(twoTipScore.total > threeTipScore.total);

    const partialScore = evaluateFlightScore({
      mission,
      milestones: makeBaseMilestones({ eggDiscovered: false, reachedEggBodySoi: true }),
      fuelRemainingPct: 40,
      boatsAlive: 11,
      totalBoats: 11,
      attemptNumber: 1,
      crashed: false,
      cluesDecoded: 2,
    });
    assert.equal(partialScore.outcome, 'PARTIAL');
    assert.equal(partialScore.primaryPoints, 220);
    assert.equal(partialScore.returnPoints, 0);

    const shareText = buildShareCardText(
      {
        missionDate: mission.dateKey,
        missionNumber: mission.missionNumber,
        missionTitle: mission.title,
        mode: 'DAILY',
        attemptNumber: 1,
        score: oneTipScore,
        fuelRemainingPct: 60,
        maxAltitudeKm: 245000,
        minMoonDistKm: 18000,
        reachedOrbit: true,
        reachedMoonSoi: false,
        landedMoon: false,
        splashedDown: false,
        boatsSafe: 11,
        ghostCoords: [],
        flightTimeSec: 210,
        eggDiscovered: true,
        cluesDecoded: 1,
        discoveredArtifactName: mission.easterEgg.artifactName,
        discoveredArtifactLore: mission.easterEgg.lore,
        eggCodename: mission.easterEgg.codename,
      },
      'Apollo Test Wing'
    );

    assert.ok(shareText.includes('Tips 🔓🔒🔒 (1/3)'));
    assert.ok(shareText.includes('✦ Hidden Relic Discovered'));
    assert.equal(
      shareText.toLowerCase().includes(mission.easterEgg.bodyName.toLowerCase()),
      false,
      `Share card must NEVER leak destination planet (${mission.easterEgg.bodyName})`
    );
    assert.equal(
      shareText.toLowerCase().includes(mission.easterEgg.artifactName.toLowerCase()),
      false,
      `Share card must NEVER leak artifact name (${mission.easterEgg.artifactName})`
    );
  });

  it('provides 36 unique diverse space travelers (18 humans incl. Turkish & Irish + 18 aliens) and round-trips Crew Codex progression safely', () => {
    assert.equal(ALIEN_PERSONAS.length, 36, 'Cast must contain exactly 36 diverse travelers');

    const humans = ALIEN_PERSONAS.filter((p) => p.originType === 'HUMAN');
    const aliens = ALIEN_PERSONAS.filter((p) => p.originType === 'ALIEN');
    assert.equal(humans.length, 18, 'Cast must contain 18 international human captains');
    assert.equal(aliens.length, 18, 'Cast must contain 18 alien captains');

    const ids = new Set<string>();
    const callsigns = new Set<string>();
    for (const p of ALIEN_PERSONAS) {
      assert.ok(!ids.has(p.id), `Duplicate persona id: ${p.id}`);
      assert.ok(!callsigns.has(p.callsign), `Duplicate callsign: ${p.callsign}`);
      ids.add(p.id);
      callsigns.add(p.callsign);
      assert.ok(p.originLabel.length >= 4, `${p.id} must have an originLabel`);
      assert.ok(p.bio.length >= 20, `${p.id} must have a bio`);
      assert.ok(p.personalRequest.topic.length >= 4, `${p.id} must have a personalRequest.topic`);
      assert.ok(p.personalRequest.hintLabel.length >= 10, `${p.id} must have a personalRequest.hintLabel`);
      assert.ok(p.personalRequest.judgeClues.length >= 20, `${p.id} must have judgeClues`);
      assert.ok(p.portrait.skinColor.startsWith('#'), `${p.id} must have valid portrait skinColor`);
    }

    assert.ok(
      humans.some((p) => p.originLabel.includes('Türkiye')),
      'Cast must include a Turkish captain'
    );
    assert.ok(
      humans.some((p) => p.originLabel.includes('Ireland')),
      'Cast must include an Irish captain'
    );

    // Record encounters, encode/decode tokens, and verify lossless progression merge
    const base = createDefaultProgression();
    const firstMeet = recordCodexEncounter(base.codex, 'human_turkish_kemal', {
      dateKey: '2026-12-30',
      incrementMet: true,
    });
    assert.equal(firstMeet.isNew, true);
    assert.equal(firstMeet.codex.human_turkish_kemal.timesMet, 1);
    assert.equal(firstMeet.codex.human_turkish_kemal.convinced, false);
    assert.equal(firstMeet.codex.human_turkish_kemal.requestSolved, false);

    const solvedWin = recordCodexEncounter(firstMeet.codex, 'human_turkish_kemal', {
      dateKey: '2026-12-31',
      convinced: true,
      requestSolved: true,
    });
    assert.equal(solvedWin.isNew, false);
    assert.equal(solvedWin.codex.human_turkish_kemal.convinced, true);
    assert.equal(solvedWin.codex.human_turkish_kemal.requestSolved, true);
    assert.equal(solvedWin.codex.human_turkish_kemal.firstMetDate, '2026-12-30');

    const withIrish = recordCodexEncounter(solvedWin.codex, 'human_irish_niamh', {
      dateKey: '2026-12-30',
      incrementMet: true,
    });

    const tokens = encodeCodexTokens(withIrish.codex);
    assert.equal(tokens.length, 2);
    assert.ok(tokens.every((t) => t.length <= 64));

    const decoded = decodeCodexTokens([...tokens, 'invalid_id:1:1:2026-01-01', 'malformed']);
    assert.deepEqual(decoded, withIrish.codex);

    const stats = countCodexStats(decoded);
    assert.deepEqual(stats, { met: 2, convinced: 1, requestsSolved: 1, total: 36 });

    const merged = mergeProgressions(
      { ...base, codex: firstMeet.codex },
      { ...base, codex: withIrish.codex }
    );
    assert.equal(merged.codex.human_turkish_kemal.convinced, true);
    assert.equal(merged.codex.human_turkish_kemal.requestSolved, true);
    assert.equal(merged.codex.human_irish_niamh.timesMet, 1);
  });
});
