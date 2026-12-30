import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutPilot } from './firebase/config';
import {
  createPrivateLeague,
  ensurePilotProfile,
  fetchGlobalDailyBoard,
  fetchLeagueStandingsAndFlights,
  fetchPersonalFlights,
  fetchUserMemberships,
  fetchUserProgression,
  joinLeagueByCode,
  saveUserProgression,
  submitOfficialDailyFlight,
  updatePilotCallsign,
} from './firebase/leagueService';
import { getDailyMission, getTodayUtcDateKey } from './sim/dailyMission';
import {
  applyAlienConvincedProgress,
  applyAlienStopSpotted,
  getDecodedCluesCount,
  loadDailyClueProgress,
  saveDailyClueProgress,
} from './sim/easterEggs';
import {
  CAREER_CONTRACTS,
  getContractById,
  isKitUnlocked,
  loadLocalProgression,
  mergeProgressions,
  recordCodexEncounter,
  saveLocalProgression,
} from './sim/careerProgression';
import {
  calculateFlightResearchReward,
  canUnlockStation,
  canUnlockTech,
  getFuelStationById,
  getResearchTechById,
} from './sim/fuelStations';
import { FlightAudioEngine } from './sim/audioEngine';
import { NORMAL_WARP_INDEX, OrbitalSimulationEngine } from './sim/physicsEngine';
import {
  hitTestSponsorTargets,
  renderSimulationFrame,
  type SponsorHitTarget,
} from './sim/canvasRenderer';
import {
  loadSponsorPreview,
  saveSponsorPreview,
  type SponsorConfig,
} from './sim/sponsors';
import { TopBar, type ActivePanel } from './components/TopBar';
import { FlightHUD } from './components/FlightHUD';
import { DailyDebriefModal } from './components/DailyDebriefModal';
import { LeaguesDrawer } from './components/LeaguesDrawer';
import { MissionBriefingDrawer } from './components/MissionBriefingDrawer';
import { FlightLogDrawer } from './components/FlightLogDrawer';
import { CareerPassportDrawer, type CareerDrawerTab } from './components/CareerPassportDrawer';
import { SponsorModal } from './components/SponsorModal';
import { AlienCommsModal, type AlienChatSessionState } from './components/AlienCommsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import type {
  CelestialBodyId,
  DailyClueProgress,
  FlightKitId,
  FlightMode,
  FlightRecordDoc,
  FlightSummary,
  FuelStationId,
  GhostTrajectory,
  HUDTelemetrySnapshot,
  LeagueMemberDoc,
  PassportStamp,
  ResearchTechId,
  SandboxStartPreset,
  SasMode,
  UserMembershipDoc,
  UserProfileDoc,
  UserProgression,
} from './types/game';

const MAX_DAILY_ATTEMPTS = 3;
const LOCAL_HISTORY_KEY = 'jic_local_daily_history_v1';
const PAN_DRAG_THRESHOLD_PX = 14;

interface LocalDailyState {
  attemptsByDate: Record<string, number>;
  flights: {
    missionDate: string;
    missionNumber: number;
    missionTitle: string;
    score: number;
    outcome: string;
    fuelRemainingPct: number;
  }[];
}

function loadLocalState(): LocalDailyState {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (raw) return JSON.parse(raw) as LocalDailyState;
  } catch {
    // Ignore storage read error
  }
  return { attemptsByDate: {}, flights: [] };
}

function saveLocalState(state: LocalDailyState): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write error
  }
}

function FlightDeckApp() {
  const todayKey = useMemo(() => getTodayUtcDateKey(), []);
  const dailyMission = useMemo(() => getDailyMission(todayKey), [todayKey]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<FlightAudioEngine | null>(null);
  const engineRef = useRef<OrbitalSimulationEngine | null>(null);
  const ghostsRef = useRef<GhostTrajectory[]>([]);
  const showGhostsRef = useRef<boolean>(true);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const pointerTapRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    panActive: boolean;
  } | null>(null);
  const wasPausedBeforeChatRef = useRef<boolean>(false);
  const activeAlienChatSlotRef = useRef<0 | 1 | 2 | null>(null);
  const sponsorHitTargetsRef = useRef<SponsorHitTarget[]>([]);
  const hoveredSponsorIdRef = useRef<string | null>(null);

  // UI & Navigation state
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const [isHoveringSponsorSign, setIsHoveringSponsorSign] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [careerTab, setCareerTab] = useState<CareerDrawerTab>('CONTRACTS');
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<{ title: string; detail: string } | null>(null);
  const [debriefSummary, setDebriefSummary] = useState<FlightSummary | null>(null);
  const [submittingFlight, setSubmittingFlight] = useState(false);
  const [submittedToCloud, setSubmittedToCloud] = useState(false);

  // Local guest state, Daily Intel progress & Career/Passport progression
  const [localState, setLocalState] = useState<LocalDailyState>(() => loadLocalState());
  const [clueProgress, setClueProgress] = useState<DailyClueProgress>(() =>
    loadDailyClueProgress(todayKey)
  );
  const [signalOpenNonce, setSignalOpenNonce] = useState(0);
  const [activeAlienChatSlot, setActiveAlienChatSlot] = useState<0 | 1 | 2 | null>(null);
  const [newlyMetCodexSlot, setNewlyMetCodexSlot] = useState<0 | 1 | 2 | null>(null);
  const [alienSessions, setAlienSessions] = useState<
    Partial<Record<0 | 1 | 2, AlienChatSessionState>>
  >({});
  const [progression, setProgression] = useState<UserProgression>(() => loadLocalProgression());
  const [sponsor, setSponsor] = useState<SponsorConfig>(() => loadSponsorPreview());
  const [showSponsorModal, setShowSponsorModal] = useState(false);

  // Firebase Auth & League state
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [pilotProfile, setPilotProfile] = useState<UserProfileDoc | null>(null);
  const [memberships, setMemberships] = useState<UserMembershipDoc[]>([]);
  const [personalFlights, setPersonalFlights] = useState<FlightRecordDoc[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);
  const [globalFlights, setGlobalFlights] = useState<FlightRecordDoc[]>([]);
  const [leagueMembers, setLeagueMembers] = useState<LeagueMemberDoc[]>([]);
  const [leagueTodayFlights, setLeagueTodayFlights] = useState<FlightRecordDoc[]>([]);
  const [leaguesLoading, setLeaguesLoading] = useState(false);
  const [ghosts, setGhosts] = useState<GhostTrajectory[]>([]);
  const [showGhosts, setShowGhosts] = useState(true);

  // Keep refs synced for 60fps canvas loop
  useEffect(() => {
    ghostsRef.current = ghosts;
  }, [ghosts]);

  useEffect(() => {
    showGhostsRef.current = showGhosts;
  }, [showGhosts]);

  // Keep latest profile/memberships/progression in refs for flight-finish & stamp handlers
  const profileRef = useRef<UserProfileDoc | null>(null);
  const membershipsRef = useRef<UserMembershipDoc[]>([]);
  const progressionRef = useRef<UserProgression>(progression);
  const sponsorRef = useRef<SponsorConfig>(sponsor);
  const clueProgressRef = useRef<DailyClueProgress>(clueProgress);
  useEffect(() => {
    profileRef.current = pilotProfile;
  }, [pilotProfile]);
  useEffect(() => {
    membershipsRef.current = memberships;
  }, [memberships]);
  useEffect(() => {
    progressionRef.current = progression;
    engineRef.current?.syncResearchUnlocks(
      progression.unlockedStationIds,
      progression.unlockedTechIds
    );
  }, [progression]);
  useEffect(() => {
    clueProgressRef.current = clueProgress;
    engineRef.current?.syncDailyClues(
      clueProgress.decodedClues,
      clueProgress.revealedStops,
      clueProgress.convincedAliens
    );
  }, [clueProgress]);
  useEffect(() => {
    activeAlienChatSlotRef.current = activeAlienChatSlot;
  }, [activeAlienChatSlot]);
  useEffect(() => {
    sponsorRef.current = sponsor;
  }, [sponsor]);

  // Initialize simulation engine once
  if (!audioRef.current) {
    audioRef.current = new FlightAudioEngine();
  }
  if (!engineRef.current) {
    engineRef.current = new OrbitalSimulationEngine(dailyMission, audioRef.current);
  }

  const [hud, setHud] = useState<HUDTelemetrySnapshot>(() =>
    engineRef.current!.getHUDSnapshot()
  );

  const triggerToast = useCallback((title: string, detail: string) => {
    setToast({ title, detail });
  }, []);

  const persistProgression = useCallback((updater: (prev: UserProgression) => UserProgression) => {
    setProgression((prev) => {
      const next = updater(prev);
      saveLocalProgression(next);
      const uid = auth.currentUser?.uid;
      if (uid) {
        void saveUserProgression(uid, next).catch((err) => {
          console.error('Failed saving cloud progression:', err);
        });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Convert flight records to overlayable GhostTrajectory items
  const syncGhostsFromFlights = useCallback((flights: FlightRecordDoc[], scopeKey: string) => {
    setGhosts((prev) => {
      const prevVis = new Map(prev.map((g) => [g.id, g.visible]));
      return flights
        .filter((f) => Array.isArray(f.ghostCoords) && f.ghostCoords.length >= 4)
        .slice(0, 8)
        .map((f, idx) => {
          const id = `${scopeKey}_${f.missionDate}_${f.userId}`;
          return {
            id,
            userId: f.userId,
            callsign: f.callsign,
            avatarColor: f.avatarColor,
            score: f.score,
            outcome: f.outcome,
            coords: f.ghostCoords,
            visible: prevVis.has(id) ? Boolean(prevVis.get(id)) : idx < 3,
          };
        });
    });
  }, []);

  // Load league or global standings
  const loadBoardData = useCallback(
    async (leagueId: string | null) => {
      if (!auth.currentUser) return;
      setLeaguesLoading(true);
      try {
        if (leagueId) {
          const data = await fetchLeagueStandingsAndFlights(leagueId, todayKey);
          setLeagueMembers(data.members);
          setLeagueTodayFlights(data.todayFlights);
          syncGhostsFromFlights(data.todayFlights, leagueId);
        } else {
          const flights = await fetchGlobalDailyBoard(todayKey);
          setGlobalFlights(flights);
          syncGhostsFromFlights(flights, 'global');
        }
      } finally {
        setLeaguesLoading(false);
      }
    },
    [syncGhostsFromFlights, todayKey]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setPilotProfile(null);
        setMemberships([]);
        setPersonalFlights([]);
        setGlobalFlights([]);
        setLeagueMembers([]);
        setLeagueTodayFlights([]);
        setGhosts([]);
        return;
      }

      try {
        const defaultName = fbUser.displayName?.split(' ')[0] || 'Commander';
        const [prof, mems, pFlights, cloudProg] = await Promise.all([
          ensurePilotProfile(fbUser.uid, defaultName),
          fetchUserMemberships(fbUser.uid),
          fetchPersonalFlights(fbUser.uid),
          fetchUserProgression(fbUser.uid).catch(() => null),
        ]);
        setPilotProfile(prof);
        setMemberships(mems);
        setPersonalFlights(pFlights);

        if (cloudProg) {
          const merged = mergeProgressions(progressionRef.current, cloudProg);
          setProgression(merged);
          saveLocalProgression(merged);
          void saveUserProgression(fbUser.uid, merged).catch(() => {});
        } else {
          void saveUserProgression(fbUser.uid, progressionRef.current).catch(() => {});
        }

        await loadBoardData(null);
      } catch (err) {
        console.error('Failed loading pilot dossier:', err);
      }
    });
    return unsub;
  }, [loadBoardData]);

  // Reload standings whenever selected league changes
  useEffect(() => {
    if (!authReady || !user) return;
    void loadBoardData(selectedLeagueId);
  }, [authReady, user, selectedLeagueId, loadBoardData]);

  // Submit flight helper
  const submitFlightToCloud = useCallback(
    async (summary: FlightSummary, prof: UserProfileDoc, mems: UserMembershipDoc[]) => {
      setSubmittingFlight(true);
      try {
        const updated = await submitOfficialDailyFlight({
          profile: prof,
          memberships: mems,
          summary,
        });
        setPilotProfile(updated);
        setSubmittedToCloud(true);
        const pFlights = await fetchPersonalFlights(prof.userId);
        setPersonalFlights(pFlights);
        await loadBoardData(selectedLeagueId);
      } catch (err) {
        console.error('Flight submission failed:', err);
      } finally {
        setSubmittingFlight(false);
      }
    },
    [loadBoardData, selectedLeagueId]
  );

  // Attach engine callbacks
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    engine.onMilestoneToast = (title, detail) => {
      triggerToast(title, detail);
    };

    engine.onPassportStamp = (bodyId: CelestialBodyId, kind: keyof PassportStamp) => {
      persistProgression((prev) => {
        const currentStamp = prev.passport[bodyId] ?? {
          flyby: false,
          orbit: false,
          landed: false,
          flagged: false,
        };
        if (currentStamp[kind]) return prev;
        return {
          ...prev,
          passport: {
            ...prev.passport,
            [bodyId]: {
              ...currentStamp,
              [kind]: true,
            },
          },
        };
      });
    };

    engine.onCareerContractCompleted = (contractId: string) => {
      const contract = getContractById(contractId);
      persistProgression((prev) => {
        if (prev.completedContractIds.includes(contractId)) return prev;
        return {
          ...prev,
          completedContractIds: [...prev.completedContractIds, contractId],
        };
      });
      triggerToast(
        `Contract Complete: ${contract?.title ?? contractId}`,
        contract?.unlockLabel ?? 'Career progress and unlocks updated!'
      );
    };

    engine.onAlienInRange = (slot: 0 | 1 | 2) => {
      const ship = dailyMission.alienShips?.[slot];
      if (!ship) return;
      triggerToast(
        `Comms Signal · ${ship.captainName}`,
        `${ship.shipName} is in range! Click Hail Captain to persuade them for Tip ${slot + 1}.`
      );
    };

    engine.onAlienSpotted = (slot: 0 | 1 | 2) => {
      const ship = dailyMission.alienShips?.[slot];
      if (!ship) return;
      const prev = clueProgressRef.current;
      if (prev.revealedStops[slot]) return;
      const next = applyAlienStopSpotted(prev, slot);
      clueProgressRef.current = next;
      saveDailyClueProgress(next);
      setClueProgress(next);
      engine.syncDailyClues(next.decodedClues, next.revealedStops, next.convincedAliens);
      triggerToast(
        `Alien Vessel Spotted · ${ship.captainName}`,
        `Detected drifting near ${ship.bodyName}! Close into comms range to hail.`
      );
    };

    engine.onFlightFinished = (summary) => {
      const researchEarned = calculateFlightResearchReward(
        summary,
        engine.milestones,
        progressionRef.current
      );
      const enrichedSummary: FlightSummary = {
        ...summary,
        researchEarned,
      };
      setDebriefSummary(enrichedSummary);
      setSubmittedToCloud(false);

      if (
        summary.crewAbortedSafely ||
        (summary.careerContractCompleted && summary.careerContractId) ||
        researchEarned.totalRp > 0
      ) {
        persistProgression((prev) => {
          const nextContracts =
            summary.careerContractCompleted &&
            summary.careerContractId &&
            !prev.completedContractIds.includes(summary.careerContractId)
              ? [...prev.completedContractIds, summary.careerContractId]
              : prev.completedContractIds;
          return {
            ...prev,
            completedContractIds: nextContracts,
            totalAbortsSaved: prev.totalAbortsSaved + (summary.crewAbortedSafely ? 1 : 0),
            researchPoints: Math.min(100000, prev.researchPoints + researchEarned.totalRp),
            totalResearchEarned: Math.min(
              100000,
              prev.totalResearchEarned + researchEarned.totalRp
            ),
          };
        });
      }

      if (summary.mode === 'DAILY') {
        // Persist local attempt count and best score
        setLocalState((prev) => {
          const prevAttempts = prev.attemptsByDate[summary.missionDate] || 0;
          const nextAttempts = Math.min(MAX_DAILY_ATTEMPTS + 1, prevAttempts + 1);
          const existingIdx = prev.flights.findIndex(
            (f) => f.missionDate === summary.missionDate
          );
          const nextFlights = [...prev.flights];
          const row = {
            missionDate: summary.missionDate,
            missionNumber: summary.missionNumber,
            missionTitle: summary.missionTitle,
            score: summary.score.total,
            outcome: summary.score.outcome,
            fuelRemainingPct: summary.fuelRemainingPct,
          };
          if (existingIdx >= 0) {
            if (summary.score.total >= nextFlights[existingIdx].score) {
              nextFlights[existingIdx] = row;
            }
          } else {
            nextFlights.unshift(row);
          }
          const updated: LocalDailyState = {
            attemptsByDate: { ...prev.attemptsByDate, [summary.missionDate]: nextAttempts },
            flights: nextFlights.slice(0, 30),
          };
          saveLocalState(updated);
          return updated;
        });

        // Submit to Firebase if signed in and within official 3 attempts
        const prof = profileRef.current;
        if (prof && summary.attemptNumber <= MAX_DAILY_ATTEMPTS) {
          void submitFlightToCloud(summary, prof, membershipsRef.current);
        }
      }
    };
  }, [persistProgression, submitFlightToCloud, triggerToast]);

  // Main 60fps requestAnimationFrame Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frameCount = 0;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const tick = () => {
      frameCount++;
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;

      engine.step(w, h);
      renderSimulationFrame(
        ctx,
        engine,
        w,
        h,
        frameCount,
        showGhostsRef.current ? ghostsRef.current : [],
        sponsorRef.current,
        {
          hitTargets: sponsorHitTargetsRef.current,
          hoveredId: hoveredSponsorIdRef.current,
        }
      );

      // Sync React HUD at ~15Hz for snappy zero-jitter telemetry without React overhead
      if (frameCount % 4 === 0) {
        setHud(engine.getHUDSnapshot());
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
    };
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  // Keyboard flight controls
  const resetFlight = useCallback(
    (nextMode?: FlightMode, nextPreset?: SandboxStartPreset, nextContractId?: string | null) => {
      const engine = engineRef.current;
      if (!engine) return;
      const targetMode = nextMode ?? engine.mode;
      const targetPreset =
        targetMode === 'SANDBOX' ? (nextPreset ?? engine.sandboxPreset) : 'LAUNCHPAD';
      let contractId: string | null = null;
      if (targetMode === 'CAREER') {
        if (nextContractId !== undefined) {
          contractId = nextContractId;
        } else if (engine.activeContractId) {
          contractId = engine.activeContractId;
        } else {
          const nextOpen =
            CAREER_CONTRACTS.find(
              (c) => !progressionRef.current.completedContractIds.includes(c.id)
            ) ?? CAREER_CONTRACTS[0];
          contractId = nextOpen.id;
        }
      }
      const kitId: FlightKitId =
        targetMode === 'DAILY' ? 'STANDARD' : progressionRef.current.activeKitId;
      const usedAttempts = localState.attemptsByDate[todayKey] || 0;
      const nextAttempt = Math.min(MAX_DAILY_ATTEMPTS, usedAttempts + 1);
      setDebriefSummary(null);
      engine.reset(dailyMission, targetMode, nextAttempt, targetPreset, {
        kitId,
        contractId,
        unlockedStationIds: progressionRef.current.unlockedStationIds,
        unlockedTechIds: progressionRef.current.unlockedTechIds,
      });
      engine.syncDailyClues(
        clueProgressRef.current.decodedClues,
        clueProgressRef.current.revealedStops,
        clueProgressRef.current.convincedAliens
      );
      setActiveAlienChatSlot(null);
      setHud(engine.getHUDSnapshot());
    },
    [dailyMission, localState.attemptsByDate, todayKey]
  );

  const handleHailAlien = useCallback(
    (slot: 0 | 1 | 2) => {
      const engine = engineRef.current;
      const ship = dailyMission.alienShips?.[slot];
      if (!engine || !ship) return;

      audioRef.current?.unlock();
      const runtime = engine.alienShips[slot];
      const alreadyConvinced = clueProgressRef.current.convincedAliens[slot];
      const distKm = runtime
        ? Math.hypot(engine.rocketX - runtime.px, engine.rocketY - runtime.py)
        : Number.POSITIVE_INFINITY;
      const inCommsRange = runtime ? distKm <= runtime.spec.commsRadiusKm : false;

      if (!runtime || (!inCommsRange && !alreadyConvinced)) {
        engine.setTargetAlien(slot);
        setHud(engine.getHUDSnapshot());
        const distStr = runtime ? `${Math.round(distKm).toLocaleString()} km` : 'deep space';
        triggerToast(
          `Out of Comms Range · ${ship.captainName}`,
          `Target locked (${distStr} away near ${ship.bodyName}). Fly within ${ship.commsRadiusKm.toLocaleString()} km to hail.`
        );
        return;
      }

      wasPausedBeforeChatRef.current = engine.isPaused;
      engine.isPaused = true;
      engine.setTimeWarpIndex(NORMAL_WARP_INDEX);
      engine.controls.left = false;
      engine.controls.right = false;
      engine.controls.up = false;
      engine.controls.down = false;
      engine.controls.throttleUp = false;
      engine.controls.throttleDown = false;
      engine.setIgnitionLatched(false);
      setHud(engine.getHUDSnapshot());

      const wasAlreadyInCodex = Boolean(progressionRef.current.codex?.[ship.personaId]);
      persistProgression((prev) => {
        const res = recordCodexEncounter(prev.codex ?? {}, ship.personaId, {
          dateKey: dailyMission.dateKey,
          incrementMet: true,
          convinced: alreadyConvinced,
        });
        return { ...prev, codex: res.codex };
      });
      setNewlyMetCodexSlot(wasAlreadyInCodex ? null : slot);

      setAlienSessions((prev) => {
        if (prev[slot]) return prev;
        const existingCodex = progressionRef.current.codex?.[ship.personaId];
        return {
          ...prev,
          [slot]: {
            messages: [
              {
                id: `greet-${slot}`,
                role: 'alien',
                text: ship.openingGreeting,
              },
            ],
            mood: alreadyConvinced ? 100 : ship.initialMood,
            moodLabel: alreadyConvinced
              ? 'Won Over'
              : ship.initialMood <= 25
              ? 'Grumpy'
              : 'Skeptical',
            turnsUsed: 0,
            convinced: alreadyConvinced,
            requestSolved: Boolean(existingCodex?.requestSolved),
            cooldownUntilMs: null,
          },
        };
      });
      setActiveAlienChatSlot(slot);
    },
    [dailyMission.alienShips, dailyMission.dateKey, persistProgression, triggerToast]
  );

  const handleCloseAlienChat = useCallback(() => {
    setActiveAlienChatSlot(null);
    setNewlyMetCodexSlot(null);
    const engine = engineRef.current;
    if (engine) {
      engine.isPaused = wasPausedBeforeChatRef.current;
      setHud(engine.getHUDSnapshot());
    }
  }, []);

  const handleUpdateAlienSession = useCallback(
    (slot: 0 | 1 | 2, next: AlienChatSessionState) => {
      setAlienSessions((prev) => ({
        ...prev,
        [slot]: next,
      }));
    },
    []
  );

  const handleAlienRequestSolved = useCallback(
    (slot: 0 | 1 | 2) => {
      const ship = dailyMission.alienShips?.[slot];
      if (!ship) return;
      persistProgression((prev) => {
        const res = recordCodexEncounter(prev.codex ?? {}, ship.personaId, {
          dateKey: dailyMission.dateKey,
          requestSolved: true,
        });
        return { ...prev, codex: res.codex };
      });
    },
    [dailyMission.alienShips, dailyMission.dateKey, persistProgression]
  );

  const handleAlienConvinced = useCallback(
    (slot: 0 | 1 | 2, requestSolved: boolean) => {
      const spec = dailyMission.easterEgg;
      const ships = dailyMission.alienShips;
      if (!spec || !ships) return;

      const convincedShip = ships[slot];
      if (convincedShip) {
        persistProgression((prev) => {
          const res = recordCodexEncounter(prev.codex ?? {}, convincedShip.personaId, {
            dateKey: dailyMission.dateKey,
            convinced: true,
            requestSolved,
          });
          return { ...prev, codex: res.codex };
        });
      }

      const prev = clueProgressRef.current;
      const alreadyDecoded = prev.decodedClues[slot];
      const next = applyAlienConvincedProgress(prev, slot);
      clueProgressRef.current = next;
      saveDailyClueProgress(next);
      setClueProgress(next);
      engineRef.current?.syncDailyClues(
        next.decodedClues,
        next.revealedStops,
        next.convincedAliens
      );
      if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
      if (!alreadyDecoded) {
        audioRef.current?.playClueDecodedChime();
      }

      const nextShip = slot < 2 ? ships[slot + 1] : null;
      if (slot === 0) {
        triggerToast(
          `Tip 1 Extracted · ${spec.bodyName}`,
          nextShip
            ? `Relic orbits ${spec.bodyName}. Informant 02 (${nextShip.captainName}) spotted near ${nextShip.bodyName}!`
            : `Today's hidden relic orbits ${spec.bodyName}.`
        );
      } else if (slot === 1) {
        triggerToast(
          `Tip 2 Extracted · ${spec.orbitZoneLabel}`,
          nextShip
            ? `Altitude ~${Math.round(spec.orbitAltitudeKm / 50) * 50} km. Informant 03 (${nextShip.captainName}) spotted near ${nextShip.bodyName}!`
            : `Altitude band ~${Math.round(spec.orbitAltitudeKm / 50) * 50} km.`
        );
      } else {
        triggerToast(
          'Tip 3 Extracted · Live Radar Active',
          'Golden ◈ anomaly beacon is now live on your Attitude Compass & orbital map!'
        );
      }
    },
    [dailyMission.alienShips, dailyMission.dateKey, dailyMission.easterEgg, persistProgression, triggerToast]
  );

  const handleSelectKit = useCallback(
    (kitId: FlightKitId) => {
      if (!isKitUnlocked(kitId, progressionRef.current)) return;
      persistProgression((prev) => ({ ...prev, activeKitId: kitId }));
      const engine = engineRef.current;
      if (engine && engine.mode !== 'DAILY') {
        engine.setFlightKit(kitId);
        setHud(engine.getHUDSnapshot());
      }
      triggerToast('Flight Kit Equipped', 'Active in Career & Sandbox flights (Daily remains Standard).');
    },
    [persistProgression, triggerToast]
  );

  const handleUnlockStation = useCallback(
    (stationId: FuelStationId) => {
      const check = canUnlockStation(stationId, progressionRef.current);
      const spec = getFuelStationById(stationId);
      if (!check.ok || !spec) return;
      persistProgression((prev) => {
        if (prev.unlockedStationIds.includes(stationId) || prev.researchPoints < spec.costRp) {
          return prev;
        }
        return {
          ...prev,
          researchPoints: prev.researchPoints - spec.costRp,
          unlockedStationIds: [...prev.unlockedStationIds, stationId],
        };
      });
      triggerToast(
        `Station Deployed: ${spec.name}`,
        engineRef.current?.mode === 'DAILY'
          ? 'Online in Career & Sandbox flights (Daily stays Standard).'
          : `${spec.shortName} is now active! Lock it in Target Nav to rendezvous & refuel.`
      );
    },
    [persistProgression, triggerToast]
  );

  const handleUnlockTech = useCallback(
    (techId: ResearchTechId) => {
      const check = canUnlockTech(techId, progressionRef.current);
      const spec = getResearchTechById(techId);
      if (!check.ok || !spec) return;
      persistProgression((prev) => {
        if (prev.unlockedTechIds.includes(techId) || prev.researchPoints < spec.costRp) {
          return prev;
        }
        return {
          ...prev,
          researchPoints: prev.researchPoints - spec.costRp,
          unlockedTechIds: [...prev.unlockedTechIds, techId],
        };
      });
      triggerToast(`Research Complete: ${spec.name}`, spec.effectBadge);
    },
    [persistProgression, triggerToast]
  );

  const handleStartContract = useCallback(
    (contractId: string) => {
      const contract = getContractById(contractId);
      resetFlight('CAREER', 'LAUNCHPAD', contractId);
      setActivePanel('NONE');
      if (contract) {
        triggerToast(`Contract ${contract.order}: ${contract.title}`, contract.subtitle);
      }
    },
    [resetFlight, triggerToast]
  );

  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      return (
        el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (activeAlienChatSlotRef.current !== null) return;
      const engine = engineRef.current;
      if (!engine) return;

      audioRef.current?.unlock();

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        engine.controls.left = true;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        engine.controls.right = true;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        engine.controls.up = true;
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        engine.controls.down = true;
      } else if (e.key === 'Shift') {
        engine.controls.throttleUp = true;
      } else if (e.key === 'Control') {
        engine.controls.throttleDown = true;
      } else if (e.key === 'z' || e.key === 'Z') {
        engine.throttle = 1.0;
      } else if (e.key === 'x' || e.key === 'X') {
        engine.throttle = 0.0;
        engine.setIgnitionLatched(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        engine.triggerStaging();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        engine.triggerAbort();
      } else if (e.key === 'a' || e.key === 'A') {
        engine.sasMode = 'PROGRADE';
      } else if (e.key === 'd' || e.key === 'D') {
        engine.sasMode = 'RETROGRADE';
      } else if (e.key === 'w' || e.key === 'W') {
        engine.sasMode = 'RADIAL_OUT';
      } else if (e.key === 't' || e.key === 'T') {
        if (!engine.targetBodyId && !engine.targetStationId && engine.targetAlienSlot === null) {
          engine.setTargetBody('moon');
        }
        engine.sasMode = 'TARGET';
      } else if (e.key === 'l' || e.key === 'L') {
        engine.toggleLandingLegs();
      } else if (e.key === 'p' || e.key === 'P') {
        engine.deployParachutes();
      } else if (e.key === 'c' || e.key === 'C') {
        engine.setCameraFocus('ROCKET');
        setHud(engine.getHUDSnapshot());
      } else if (e.key === 'v' || e.key === 'V') {
        engine.toggleOrbitView();
        setHud(engine.getHUDSnapshot());
      } else if (e.key === 'm' || e.key === 'M') {
        engine.toggleSolarMap();
        setHud(engine.getHUDSnapshot());
      } else if (e.key === '+' || e.key === '=') {
        engine.zoomByFactor(1.22);
        setHud(engine.getHUDSnapshot());
      } else if (e.key === '-' || e.key === '_') {
        engine.zoomByFactor(0.82);
        setHud(engine.getHUDSnapshot());
      } else if (e.key === 'r' || e.key === 'R') {
        resetFlight();
      } else if (e.key === 's' || e.key === 'S') {
        engine.cycleSlowMo();
      } else if (e.key === '.') {
        engine.cycleTimeWarp(1);
      } else if (e.key === ',') {
        engine.cycleTimeWarp(-1);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.key === 'ArrowLeft') engine.controls.left = false;
      else if (e.key === 'ArrowRight') engine.controls.right = false;
      else if (e.key === 'ArrowUp') engine.controls.up = false;
      else if (e.key === 'ArrowDown') engine.controls.down = false;
      else if (e.key === 'Shift') engine.controls.throttleUp = false;
      else if (e.key === 'Control') engine.controls.throttleDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetFlight]);

  // Canvas mouse zoom & pan handlers
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left - rect.width / 2;
    const my = e.clientY - rect.top - rect.height / 2;
    engine.zoomByFactor(e.deltaY > 0 ? 0.85 : 1.18, mx, my);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    audioRef.current?.unlock();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }
    const pts = activePointersRef.current;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pts.size === 1) {
      pointerTapRef.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panActive: false,
      };
      pinchStateRef.current = null;
    } else if (pts.size === 2) {
      pointerTapRef.current = null;
      setIsDraggingCanvas(false);
      const [p1, p2] = Array.from(pts.values());
      pinchStateRef.current = {
        dist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
      };
    } else {
      pointerTapRef.current = null;
      pinchStateRef.current = null;
      setIsDraggingCanvas(false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pts = activePointersRef.current;
    const canvas = canvasRef.current;
    if (!pts.has(e.pointerId)) {
      // Hover detection for clickable in-world sponsor billboards when not dragging
      if (pts.size === 0 && canvas) {
        const rect = canvas.getBoundingClientRect();
        const hit = hitTestSponsorTargets(
          sponsorHitTargetsRef.current,
          e.clientX - rect.left,
          e.clientY - rect.top
        );
        const nextId = hit ? hit.id : null;
        if (hoveredSponsorIdRef.current !== nextId) {
          hoveredSponsorIdRef.current = nextId;
          setIsHoveringSponsorSign(Boolean(nextId));
        }
      }
      return;
    }
    const engine = engineRef.current;
    if (!engine || !canvas) return;

    const prev = pts.get(e.pointerId)!;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pts.size === 1) {
      const tap = pointerTapRef.current;
      if (tap && tap.id === e.pointerId && !tap.panActive) {
        const totalDrag = Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY);
        if (totalDrag < PAN_DRAG_THRESHOLD_PX) {
          // Ignore small focus clicks & jitter so the camera stays locked on the rocket
          return;
        }
        tap.panActive = true;
        if (hoveredSponsorIdRef.current !== null) {
          hoveredSponsorIdRef.current = null;
          setIsHoveringSponsorSign(false);
        }
        setIsDraggingCanvas(true);
      }

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 0) {
        engine.panByScreenDelta(dx, dy);
      }
    } else if (pts.size === 2) {
      const [p1, p2] = Array.from(pts.values());
      const newDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const newMidX = (p1.x + p2.x) / 2;
      const newMidY = (p1.y + p2.y) / 2;
      const prevPinch = pinchStateRef.current;

      if (prevPinch) {
        const rect = canvas.getBoundingClientRect();
        const newLocalX = newMidX - rect.left - rect.width / 2;
        const newLocalY = newMidY - rect.top - rect.height / 2;
        const scaleFactor = newDist / prevPinch.dist;

        // Keep ship/body centered during pinch zoom; only pan midpoint when already in Free Pan or Solar Map
        if (engine.freePan || engine.cameraFocus === 'SOLAR_MAP') {
          engine.panByScreenDelta(newMidX - prevPinch.midX, newMidY - prevPinch.midY);
        }
        engine.zoomByFactor(scaleFactor, newLocalX, newLocalY);
      }

      pinchStateRef.current = { dist: newDist, midX: newMidX, midY: newMidY };
    }
  };

  const handlePointerLeave = () => {
    if (hoveredSponsorIdRef.current !== null) {
      hoveredSponsorIdRef.current = null;
      setIsHoveringSponsorSign(false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const tap = pointerTapRef.current;
    if (tap && tap.id === e.pointerId && !tap.panActive && e.type === 'pointerup') {
      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (engine && canvas) {
        const rect = canvas.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;

        let handledClick = false;
        if (engine.mode === 'DAILY') {
          const hitSlot = engine.getAlienShipAtScreenPoint(localX, localY, rect.width, rect.height);
          if (hitSlot !== null) {
            handledClick = true;
            const ship = engine.alienShips[hitSlot];
            if (ship) {
              const distKm = Math.hypot(engine.rocketX - ship.px, engine.rocketY - ship.py);
              const inCommsRange = distKm <= ship.spec.commsRadiusKm;
              const convinced = clueProgressRef.current.convincedAliens[hitSlot];
              if (inCommsRange || convinced) {
                handleHailAlien(hitSlot);
              } else {
                engine.setTargetAlien(hitSlot);
                setHud(engine.getHUDSnapshot());
                triggerToast(
                  `Target Locked · ${ship.spec.captainName}`,
                  `Drifting near ${ship.spec.bodyName} (${Math.round(distKm).toLocaleString()} km away). Fly within ${ship.spec.commsRadiusKm.toLocaleString()} km to hail.`
                );
              }
            }
          }
        }

        // Open sponsorship & logo preview modal when clicking any in-world gantry, boat, rocket pennant, or recovery ship sign
        if (!handledClick) {
          const sponsorHit = hitTestSponsorTargets(sponsorHitTargetsRef.current, localX, localY);
          if (sponsorHit) {
            hoveredSponsorIdRef.current = null;
            setIsHoveringSponsorSign(false);
            setShowSponsorModal(true);
          }
        }
      }
    }
    if (tap && tap.id === e.pointerId) {
      pointerTapRef.current = null;
    }

    const pts = activePointersRef.current;
    pts.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (pts.size < 2) {
      pinchStateRef.current = null;
    }
    if (pts.size === 0) {
      setIsDraggingCanvas(false);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    if (engine.mode === 'DAILY') {
      const hitSlot = engine.getAlienShipAtScreenPoint(localX, localY, rect.width, rect.height);
      if (hitSlot !== null) return;
    }
    if (hitTestSponsorTargets(sponsorHitTargetsRef.current, localX, localY)) {
      return;
    }
    engine.setCameraFocus('ROCKET');
    setHud(engine.getHUDSnapshot());
  };

  // Sign-In handler (also submits any pending debrief flight!)
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      const fbUser = await signInWithGoogle();
      if (fbUser) {
        const prof = await ensurePilotProfile(
          fbUser.uid,
          fbUser.displayName?.split(' ')[0] || 'Commander'
        );
        const mems = await fetchUserMemberships(fbUser.uid);
        setPilotProfile(prof);
        setMemberships(mems);
        if (debriefSummary && debriefSummary.mode === 'DAILY' && !submittedToCloud) {
          await submitFlightToCloud(debriefSummary, prof, mems);
        } else {
          await loadBoardData(selectedLeagueId);
        }
        triggerToast('Signed In', `Welcome aboard, ${prof.callsign}.`);
      }
    } catch (err) {
      console.error('Sign in cancelled or failed:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutPilot();
    setSelectedLeagueId(null);
    triggerToast('Signed Out', 'You can continue flying locally anytime.');
  };

  const handleCreateLeague = async (name: string, description: string) => {
    if (!pilotProfile) return;
    const created = await createPrivateLeague({ profile: pilotProfile, name, description });
    setMemberships((prev) => [...prev, created]);
    setSelectedLeagueId(created.leagueId);
    triggerToast('League Created', `Share invite code ${created.code} with your squadron.`);
  };

  const handleJoinLeague = async (code: string) => {
    if (!pilotProfile) return;
    const joined = await joinLeagueByCode({ profile: pilotProfile, rawCode: code });
    setMemberships((prev) =>
      prev.some((m) => m.leagueId === joined.leagueId) ? prev : [...prev, joined]
    );
    setSelectedLeagueId(joined.leagueId);
    triggerToast('Joined League', `You are now flying with ${joined.leagueName}.`);
  };

  const handleUpdateCallsign = async (callsign: string, avatarColor: string) => {
    if (!pilotProfile) return;
    await updatePilotCallsign(pilotProfile.userId, callsign, avatarColor);
    setPilotProfile({ ...pilotProfile, callsign, avatarColor });
    triggerToast('Callsign Updated', `Active callsign set to ${callsign}.`);
  };

  const dailyAttemptsUsed = localState.attemptsByDate[todayKey] || 0;
  const bestDailyToday = useMemo(() => {
    const cloudToday = personalFlights.find((f) => f.missionDate === todayKey);
    const localToday = localState.flights.find((f) => f.missionDate === todayKey);
    if (cloudToday && localToday) return Math.max(cloudToday.score, localToday.score);
    return cloudToday?.score ?? localToday?.score ?? null;
  }, [localState.flights, personalFlights, todayKey]);

  const activeLeagueName = memberships.find((m) => m.leagueId === selectedLeagueId)?.leagueName;

  return (
    <div className="h-[100dvh] w-screen bg-[#07090E] text-slate-100 flex flex-col overflow-hidden">
      <TopBar
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        pilotProfile={pilotProfile}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onOpenProfile={() => setActivePanel(activePanel === 'LOG' ? 'NONE' : 'LOG')}
      />

      <main className="relative flex-1 w-full overflow-hidden">
        {/* Live 2D Orbital Mechanics Canvas (supports Wheel Zoom + Multi-Touch Pinch & Drag) */}
        <canvas
          ref={canvasRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onLostPointerCapture={handlePointerUp}
          onDoubleClick={handleCanvasDoubleClick}
          className={`block w-full h-full touch-none ${
            isDraggingCanvas
              ? 'cursor-grabbing'
              : isHoveringSponsorSign
              ? 'cursor-pointer'
              : 'cursor-default'
          }`}
        />

        {/* Milestone Toast Banner */}
        {toast && (
          <div className="pointer-events-none absolute top-14 md:top-4 left-1/2 -translate-x-1/2 z-40 max-w-[90vw] bg-[#0F1420]/95 border border-cyan-500/40 rounded-lg px-4 py-2 text-center shadow-lg">
            <div className="text-xs font-semibold text-cyan-300">{toast.title}</div>
            <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">{toast.detail}</div>
          </div>
        )}

        {/* Flight Telemetry & Control HUD */}
        <FlightHUD
          hud={hud}
          mission={dailyMission}
          dailyAttemptsUsed={dailyAttemptsUsed}
          maxDailyAttempts={MAX_DAILY_ATTEMPTS}
          muted={muted}
          ghostCount={ghosts.filter((g) => g.visible).length}
          showGhosts={showGhosts}
          researchPoints={progression.researchPoints}
          onToggleMode={(mode) => {
            if (mode === 'CAREER') {
              resetFlight('CAREER', 'LAUNCHPAD');
            } else {
              resetFlight(mode, 'LAUNCHPAD');
            }
          }}
          onSelectSandboxPreset={(preset) => resetFlight('SANDBOX', preset)}
          onSetTimeWarp={(idx) => {
            engineRef.current?.setTimeWarpIndex(idx);
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onCycleSlowMo={() => {
            engineRef.current?.cycleSlowMo();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetThrottle={(val) => {
            if (!engineRef.current) return;
            engineRef.current.throttle = Math.max(0, Math.min(1, val));
            setHud(engineRef.current.getHUDSnapshot());
          }}
          onToggleIgnition={(active) => {
            audioRef.current?.unlock();
            if (!engineRef.current) return;
            engineRef.current.setIgnitionLatched(active);
            setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetSas={(sas: SasMode) => {
            if (!engineRef.current) return;
            if (
              sas === 'TARGET' &&
              !engineRef.current.targetBodyId &&
              !engineRef.current.targetStationId &&
              engineRef.current.targetAlienSlot === null
            ) {
              engineRef.current.setTargetBody('moon');
            }
            engineRef.current.sasMode = sas;
            setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetTargetBody={(bodyId) => {
            engineRef.current?.setTargetBody(bodyId);
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetTargetStation={(stationId) => {
            engineRef.current?.setTargetStation(stationId);
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetTargetAlien={(slot) => {
            engineRef.current?.setTargetAlien(slot);
            if (engineRef.current) {
              setHud(engineRef.current.getHUDSnapshot());
              if (slot !== null) {
                const ship = engineRef.current.alienShips[slot];
                if (ship) {
                  triggerToast(
                    `Target Locked · ${ship.spec.captainName}`,
                    `Orbital nav locked onto ${ship.spec.shipName} near ${ship.spec.bodyName}.`
                  );
                }
              }
            }
          }}
          onHailAlien={handleHailAlien}
          onUndockStation={() => {
            engineRef.current?.undockFromStation();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onAbort={() => {
            audioRef.current?.unlock();
            engineRef.current?.triggerAbort();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onOpenCareer={() => {
            setCareerTab('CONTRACTS');
            setActivePanel('CAREER');
          }}
          onOpenFuelNetwork={() => {
            setCareerTab('FUEL_NETWORK');
            setActivePanel('CAREER');
          }}
          onOpenSponsorModal={() => setShowSponsorModal(true)}
          onStage={() => {
            audioRef.current?.unlock();
            engineRef.current?.triggerStaging();
          }}
          onToggleLegs={() => {
            audioRef.current?.unlock();
            engineRef.current?.toggleLandingLegs();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onDeployChutes={() => {
            audioRef.current?.unlock();
            engineRef.current?.deployParachutes();
          }}
          onResetCamera={() => {
            engineRef.current?.setCameraFocus('ROCKET');
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onToggleOrbitView={() => {
            engineRef.current?.toggleOrbitView();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onToggleSolarMap={() => {
            engineRef.current?.toggleSolarMap();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onEnableAutoZoom={() => {
            engineRef.current?.enableAutoZoom();
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onSetCameraFocus={(focus) => {
            engineRef.current?.setCameraFocus(focus);
            if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
          }}
          onResetFlight={() => resetFlight()}
          onFinishFlight={() => engineRef.current?.finishFlightManually()}
          onTogglePause={() => {
            if (!engineRef.current) return;
            engineRef.current.isPaused = !engineRef.current.isPaused;
            if (engineRef.current.isPaused) {
              engineRef.current.setIgnitionLatched(false);
            }
            setHud(engineRef.current.getHUDSnapshot());
          }}
          onToggleMute={() => {
            audioRef.current?.unlock();
            if (audioRef.current) setMuted(audioRef.current.toggleMute());
          }}
          onToggleGhosts={() => setShowGhosts((v) => !v)}
          onTouchControl={(key, active) => {
            audioRef.current?.unlock();
            if (!engineRef.current) return;
            engineRef.current.controls[key] = active;
          }}
          clueProgress={clueProgress}
          signalOpenNonce={signalOpenNonce}
        />

        {/* Side Drawers */}
        {activePanel === 'CAREER' && (
          <CareerPassportDrawer
            progression={progression}
            mode={hud.mode}
            activeContractId={hud.activeContractId}
            activeKitId={hud.activeKitId}
            targetBodyId={hud.targetNav.targetId}
            targetStationId={hud.targetNav.targetStationId}
            initialTab={careerTab}
            onStartContract={handleStartContract}
            onSelectKit={handleSelectKit}
            onSelectTarget={(bodyId) => {
              engineRef.current?.setTargetBody(bodyId);
              if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
              setActivePanel('NONE');
              triggerToast('Target Locked', `Orbital nav locked onto ${bodyId.toUpperCase()}.`);
            }}
            onSelectStationTarget={(stationId) => {
              engineRef.current?.setTargetStation(stationId);
              if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
              setActivePanel('NONE');
              const st = getFuelStationById(stationId);
              triggerToast('Station Locked', `Nav & Target SAS locked onto ${st?.name ?? stationId}.`);
            }}
            onUnlockStation={handleUnlockStation}
            onUnlockTech={handleUnlockTech}
            onStartSandbox={() => {
              resetFlight('SANDBOX', 'LAUNCHPAD');
              setActivePanel('NONE');
            }}
            onClose={() => setActivePanel('NONE')}
          />
        )}

        {activePanel === 'MISSION' && (
          <MissionBriefingDrawer
            mission={dailyMission}
            mode={hud.mode}
            dailyAttemptsUsed={dailyAttemptsUsed}
            maxDailyAttempts={MAX_DAILY_ATTEMPTS}
            bestDailyScoreToday={bestDailyToday}
            cluesDecodedCount={getDecodedCluesCount(clueProgress.decodedClues)}
            eggDiscovered={hud.easterEgg.discovered}
            onOpenSignalDecoder={() => {
              if (hud.mode !== 'DAILY') {
                resetFlight('DAILY');
              }
              setActivePanel('NONE');
              setSignalOpenNonce((n) => n + 1);
            }}
            onStartDaily={() => {
              resetFlight('DAILY');
              setActivePanel('NONE');
            }}
            onStartSandbox={() => {
              resetFlight('SANDBOX');
              setActivePanel('NONE');
            }}
            sponsor={sponsor}
            onOpenSponsorModal={() => {
              setActivePanel('NONE');
              setShowSponsorModal(true);
            }}
            onClose={() => setActivePanel('NONE')}
          />
        )}

        {activePanel === 'LEAGUES' && (
          <LeaguesDrawer
            mission={dailyMission}
            pilotProfile={pilotProfile}
            memberships={memberships}
            selectedLeagueId={selectedLeagueId}
            globalFlights={globalFlights}
            leagueMembers={leagueMembers}
            leagueTodayFlights={leagueTodayFlights}
            ghosts={ghosts}
            loading={leaguesLoading}
            onSelectLeague={(id) => setSelectedLeagueId(id)}
            onCreateLeague={handleCreateLeague}
            onJoinLeague={handleJoinLeague}
            onRefresh={() => void loadBoardData(selectedLeagueId)}
            onToggleGhostVisibility={(ghostId) => {
              setShowGhosts(true);
              setGhosts((prev) =>
                prev.map((g) => (g.id === ghostId ? { ...g, visible: !g.visible } : g))
              );
            }}
            onToggleAllGhosts={(visible) => {
              setShowGhosts(visible);
              setGhosts((prev) => prev.map((g) => ({ ...g, visible })));
            }}
            onSignIn={handleSignIn}
            onClose={() => setActivePanel('NONE')}
          />
        )}

        {activePanel === 'LOG' && (
          <FlightLogDrawer
            pilotProfile={pilotProfile}
            personalFlights={personalFlights}
            localFlights={localState.flights}
            onUpdateProfile={handleUpdateCallsign}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onClose={() => setActivePanel('NONE')}
          />
        )}

        {/* Post-Flight Debrief Modal */}
        {debriefSummary && (
          <DailyDebriefModal
            summary={debriefSummary}
            pilotProfile={pilotProfile}
            activeLeagueName={activeLeagueName}
            maxDailyAttempts={MAX_DAILY_ATTEMPTS}
            researchPointsTotal={progression.researchPoints}
            submitting={submittingFlight}
            submittedToCloud={submittedToCloud}
            onCopyShare={() => triggerToast('Share Card Copied', 'Paste into WhatsApp or Slack!')}
            onFlyAgain={() =>
              resetFlight(
                debriefSummary.mode,
                undefined,
                debriefSummary.careerContractId ?? undefined
              )
            }
            onOpenLeagues={() => {
              setDebriefSummary(null);
              setActivePanel('LEAGUES');
            }}
            onOpenCareer={() => {
              setDebriefSummary(null);
              setCareerTab('CONTRACTS');
              setActivePanel('CAREER');
            }}
            onOpenFuelNetwork={() => {
              setDebriefSummary(null);
              setCareerTab('FUEL_NETWORK');
              setActivePanel('CAREER');
            }}
            sponsor={sponsor}
            onOpenSponsorModal={() => {
              setDebriefSummary(null);
              setShowSponsorModal(true);
            }}
            onSignInAndSave={handleSignIn}
            onClose={() => setDebriefSummary(null)}
          />
        )}

        {/* Grumpy Alien Comms Multi-Turn Persuasion Console */}
        {activeAlienChatSlot !== null &&
          dailyMission.easterEgg &&
          dailyMission.alienShips?.[activeAlienChatSlot] &&
          alienSessions[activeAlienChatSlot] && (
            <AlienCommsModal
              ship={dailyMission.alienShips[activeAlienChatSlot]}
              nextShip={
                activeAlienChatSlot < 2
                  ? dailyMission.alienShips[activeAlienChatSlot + 1] ?? null
                  : null
              }
              easterEgg={dailyMission.easterEgg}
              session={alienSessions[activeAlienChatSlot]!}
              distanceKm={
                hud.alienComms.ships.find((s) => s.slot === activeAlienChatSlot)?.distanceKm ?? 0
              }
              newlyMetInCodex={newlyMetCodexSlot === activeAlienChatSlot}
              onUpdateSession={handleUpdateAlienSession}
              onConvinced={handleAlienConvinced}
              onRequestSolved={handleAlienRequestSolved}
              onMoodAudio={(delta, convinced) => {
                audioRef.current?.playAlienMoodTone(delta, convinced);
              }}
              onLockBodyTarget={(bodyId) => {
                engineRef.current?.setTargetBody(bodyId);
                if (engineRef.current) setHud(engineRef.current.getHUDSnapshot());
                triggerToast('Target Locked', `Orbital nav locked onto ${bodyId.toUpperCase()}.`);
              }}
              onLockAlienTarget={(slot) => {
                engineRef.current?.setTargetAlien(slot);
                if (engineRef.current) {
                  setHud(engineRef.current.getHUDSnapshot());
                  const ship = engineRef.current.alienShips[slot];
                  if (ship) {
                    triggerToast(
                      `Target Locked · ${ship.spec.captainName}`,
                      `Tracking ${ship.spec.shipName} near ${ship.spec.bodyName}.`
                    );
                  }
                }
              }}
              onClose={handleCloseAlienChat}
            />
          )}

        {/* Interactive In-World Sponsor Preview & Contact Modal */}
        {showSponsorModal && (
          <SponsorModal
            sponsor={sponsor}
            onUpdateSponsor={(next) => {
              setSponsor(next);
              saveSponsorPreview(next);
              triggerToast(
                next.isPlaceholder ? 'Sponsor Reset' : `Previewing ${next.brandName}`,
                next.isPlaceholder
                  ? 'Restored default launchpad & boat ad slots.'
                  : 'Check the top of your rocket, gantry tower, and spectator boats!'
              );
            }}
            onClose={() => setShowSponsorModal(false)}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FlightDeckApp />
    </ErrorBoundary>
  );
}
