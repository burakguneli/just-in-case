import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Flame,
  Fuel,
  Ghost,
  Globe,
  MessageSquare,
  Minus,
  Orbit,
  Pause,
  Play,
  Plus,
  Radio,
  Rocket,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CameraFocusMode,
  CelestialBodyId,
  DailyClueProgress,
  DailyMission,
  FlightMode,
  FuelStationId,
  HUDTelemetrySnapshot,
  SandboxStartPreset,
  SasMode,
} from '../types/game';
import { NORMAL_WARP_INDEX, STAGE_CONFIGS, WARP_LEVELS } from '../sim/physicsEngine';
import { SOLAR_MAP_ORDER } from '../sim/solarSystem';
import { ChuteIcon, LandingLegsIcon, RcsRetroIcon, StageSepIcon } from './CockpitIcons';
import { SignalDecoderPanel } from './SignalDecoderPanel';

export interface MobileFlightHUDProps {
  hud: HUDTelemetrySnapshot;
  mission: DailyMission;
  dailyAttemptsUsed: number;
  maxDailyAttempts: number;
  muted: boolean;
  ghostCount: number;
  showGhosts: boolean;
  researchPoints: number;
  isLandscape: boolean;
  onToggleMode: (mode: FlightMode) => void;
  onSelectSandboxPreset: (preset: SandboxStartPreset) => void;
  onSetTimeWarp: (idx: number) => void;
  onCycleSlowMo: () => void;
  onSetThrottle: (value: number) => void;
  onToggleIgnition: (active: boolean) => void;
  onSetSas: (mode: SasMode) => void;
  onSetTargetBody: (bodyId: CelestialBodyId | null) => void;
  onSetTargetStation: (stationId: FuelStationId | null) => void;
  onSetTargetAlien: (slot: 0 | 1 | 2 | null) => void;
  onHailAlien: (slot: 0 | 1 | 2) => void;
  onUndockStation: () => void;
  onAbort: () => void;
  onOpenCareer: () => void;
  onOpenFuelNetwork: () => void;
  onStage: () => void;
  onToggleLegs: () => void;
  onDeployChutes: () => void;
  onResetCamera: () => void;
  onToggleOrbitView: () => void;
  onToggleSolarMap: () => void;
  onEnableAutoZoom: () => void;
  onSetCameraFocus: (focus: CameraFocusMode) => void;
  onResetFlight: () => void;
  onFinishFlight: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleGhosts: () => void;
  onTouchControl: (key: 'left' | 'right' | 'up' | 'down', active: boolean) => void;
  clueProgress: DailyClueProgress;
  signalOpenNonce?: number;
}

function formatKmCompact(km: number): string {
  const rounded = Math.max(0, Math.round(km));
  if (rounded >= 100_000) return `${(rounded / 1000).toFixed(0)}k`;
  if (rounded >= 10_000) return `${(rounded / 1000).toFixed(1)}k`;
  return rounded.toLocaleString();
}

const BODY_LABELS: Record<string, string> = {
  sun: 'Sun',
  mercury: 'Mercury',
  venus: 'Venus',
  earth: 'Earth',
  moon: 'Moon',
  mars: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
  uranus: 'Uranus',
  neptune: 'Neptune',
};

export function MobileFlightHUD({
  hud,
  mission,
  dailyAttemptsUsed,
  maxDailyAttempts,
  muted,
  ghostCount,
  showGhosts,
  researchPoints,
  isLandscape,
  onToggleMode,
  onSelectSandboxPreset,
  onSetTimeWarp,
  onCycleSlowMo,
  onSetThrottle,
  onToggleIgnition,
  onSetSas,
  onSetTargetBody,
  onSetTargetStation,
  onSetTargetAlien,
  onHailAlien,
  onUndockStation,
  onAbort,
  onOpenCareer,
  onOpenFuelNetwork,
  onStage,
  onToggleLegs,
  onDeployChutes,
  onResetCamera,
  onToggleOrbitView,
  onToggleSolarMap,
  onEnableAutoZoom,
  onSetCameraFocus,
  onResetFlight,
  onFinishFlight,
  onTogglePause,
  onToggleMute,
  onToggleGhosts,
  onTouchControl,
  clueProgress,
  signalOpenNonce = 0,
}: MobileFlightHUDProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signalModalOpen, setSignalModalOpen] = useState(false);

  useEffect(() => {
    if (signalOpenNonce > 0) {
      setDrawerOpen(false);
      setSignalModalOpen(true);
    }
  }, [signalOpenNonce]);
  const [pressedKeys, setPressedKeys] = useState<{
    left: boolean;
    right: boolean;
    down: boolean;
  }>({
    left: false,
    right: false,
    down: false,
  });
  const throttleTrackRef = useRef<HTMLDivElement | null>(null);
  const throttlePointerIdRef = useRef<number | null>(null);

  // Clean up held touch controls if viewport switches away from compact HUD
  useEffect(() => {
    return () => {
      onTouchControl('left', false);
      onTouchControl('right', false);
      onTouchControl('down', false);
    };
  }, [onTouchControl]);

  const isShipMode = hud.cameraFocus === 'ROCKET' && !hud.freePan;
  const isOrbitView = hud.cameraFocus === 'ORBIT_VIEW' && !hud.freePan;
  const isSolarMapOpen = hud.cameraFocus !== 'ROCKET' && hud.cameraFocus !== 'ORBIT_VIEW';

  const canDeployChutes = hud.canDeployChutes;
  const safeSpd = hud.safeLandingSpeed;
  const safeTilt = hud.safeLandingTiltDeg;
  const topAlert = hud.cockpitAlerts[0] ?? null;
  const inRangeAlien =
    hud.mode === 'DAILY' && hud.alienComms.nearestInRangeSlot !== null
      ? hud.alienComms.ships.find((s) => s.slot === hud.alienComms.nearestInRangeSlot) ?? null
      : null;
  const hasUnconvincedInRange = hud.alienComms.ships.some(
    (s) => s.inCommsRange && !s.convinced
  );

  const statusToneClass =
    hud.statusTone === 'complete'
      ? 'text-emerald-400'
      : hud.statusTone === 'lunar'
      ? 'text-violet-300'
      : hud.statusTone === 'warning'
      ? 'text-amber-400'
      : hud.statusTone === 'critical'
      ? 'text-rose-400'
      : 'text-cyan-300';

  const bindHoldButton = (key: 'left' | 'right' | 'down') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unavailable
      }
      setPressedKeys((prev) => ({ ...prev, [key]: true }));
      onTouchControl(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      setPressedKeys((prev) => ({ ...prev, [key]: false }));
      onTouchControl(key, false);
    },
    onPointerCancel: () => {
      setPressedKeys((prev) => ({ ...prev, [key]: false }));
      onTouchControl(key, false);
    },
    onLostPointerCapture: () => {
      setPressedKeys((prev) => ({ ...prev, [key]: false }));
      onTouchControl(key, false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const updateThrottleFromClientY = (clientY: number) => {
    const track = throttleTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / Math.max(1, rect.height);
    const clamped = Math.max(0, Math.min(1, ratio));
    const snapped = clamped < 0.03 ? 0 : clamped > 0.97 ? 1 : Math.round(clamped * 100) / 100;
    onSetThrottle(snapped);
  };

  const handleThrottleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    throttlePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    updateThrottleFromClientY(e.clientY);
  };

  const handleThrottleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (throttlePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateThrottleFromClientY(e.clientY);
  };

  const handleThrottleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (throttlePointerIdRef.current !== e.pointerId) return;
    throttlePointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const activeStageFuel = hud.stageFuels[hud.currentStage];
  const currentWarpIdxRaw = WARP_LEVELS.findIndex((w) => w === hud.timeWarp);
  const currentWarpIdx = currentWarpIdxRaw >= 0 ? currentWarpIdxRaw : NORMAL_WARP_INDEX;
  const isSlowMo = hud.timeWarp < 1;
  const isFastWarp = hud.timeWarp > 1;
  const showQuickSlowMo =
    hud.lunarRadarActive ||
    isSlowMo ||
    (hud.hasLaunched && hud.orbit.altitudeKm < 260 && hud.verticalSpeed < -0.08);
  const engineLit = hud.ignitionLatched && activeStageFuel > 0 && !hud.isExploding && !hud.hasLandedEarth;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between select-none touch-none overflow-hidden">
      {/* TOP SLIM READOUT BAR + CONTEXTUAL STRIP */}
      <div className="pointer-events-auto relative z-20 w-full flex flex-col">
        {/* Ultra-slim single-line telemetry bar */}
        <div
          className={`bg-[#0B0E17]/90 backdrop-blur-sm border-b border-slate-800/90 px-safe flex items-center justify-between gap-2 ${
            isLandscape ? 'py-0.5' : 'py-1'
          }`}
        >
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left min-h-[44px] [@media(max-height:520px)]:min-h-[36px] active:opacity-80"
            aria-expanded={drawerOpen}
            aria-label="Toggle flight telemetry drawer"
          >
            <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-200 overflow-hidden whitespace-nowrap">
              <span className={`font-semibold ${statusToneClass}`}>{hud.orbit.primaryName}</span>
              <span className="text-slate-600">·</span>
              <span>
                <span className="text-slate-400">Alt </span>
                {formatKmCompact(hud.orbit.altitudeKm)}
              </span>
              <span className="text-slate-600">·</span>
              <span>{hud.orbit.speed.toFixed(2)}</span>
              <span className="hidden min-[400px]:inline text-slate-600">·</span>
              <span className="hidden min-[400px]:inline text-slate-300">
                Pe {formatKmCompact(hud.orbit.periapsisKm)} / Ap {formatKmCompact(hud.orbit.apoapsisKm)}
              </span>
              <span className="text-slate-600">·</span>
              <span className={hud.totalFuelPct < 20 ? 'text-amber-400 font-semibold' : 'text-cyan-300'}>
                {Math.round(hud.totalFuelPct)}%
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {hud.mode === 'DAILY' && mission.easterEgg && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSignalModalOpen((v) => !v);
                }}
                className={`min-h-[44px] [@media(max-height:520px)]:min-h-[36px] px-2 py-1 text-[11px] font-mono rounded-lg flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  signalModalOpen || hud.easterEgg.discovered
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : hasUnconvincedInRange
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/70 font-semibold'
                    : 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/40'
                }`}
                aria-label="Open Alien Informants and Intel"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>
                  {hud.easterEgg.discovered
                    ? '✦'
                    : hasUnconvincedInRange
                    ? 'HAIL'
                    : `${hud.easterEgg.cluesDecodedCount}/3`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleOrbitView}
              className={`min-h-[44px] [@media(max-height:520px)]:min-h-[36px] min-w-[40px] px-2 py-1 text-[11px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                isOrbitView
                  ? 'bg-sky-400 text-slate-950 font-semibold'
                  : 'bg-slate-800/80 text-sky-300'
              }`}
              aria-label="Toggle Orbit View"
            >
              <Orbit className="w-3.5 h-3.5" />
              <span className="hidden min-[410px]:inline">Orbit</span>
            </button>

            <button
              type="button"
              onClick={onToggleSolarMap}
              className={`min-h-[44px] [@media(max-height:520px)]:min-h-[36px] min-w-[40px] px-2 py-1 text-[11px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                isSolarMapOpen && !hud.freePan
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'bg-slate-800/80 text-amber-300'
              }`}
              aria-label="Toggle Solar System Map"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden min-[410px]:inline">Solar</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className={`min-h-[44px] [@media(max-height:520px)]:min-h-[36px] min-w-[44px] px-2 py-1 rounded-lg flex items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                drawerOpen
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'bg-slate-800/80 text-slate-200'
              }`}
              aria-label={drawerOpen ? 'Close flight drawer' : 'Open flight drawer'}
            >
              {drawerOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* One-Tap On-Screen Time Warp Stepper (always reachable without opening drawer) */}
        {!drawerOpen && !signalModalOpen && (
          <div className="pointer-events-none px-safe pt-1.5 flex items-center justify-between gap-2">
            <div className="pointer-events-auto inline-flex items-center bg-[#0B0E17]/88 backdrop-blur-sm border border-slate-700/85 rounded-xl p-0.5 shadow-sm">
              <button
                type="button"
                disabled={currentWarpIdx <= 0}
                onClick={() => onSetTimeWarp(Math.max(0, currentWarpIdx - 1))}
                aria-label="Decrease Time Warp"
                className={`${
                  isLandscape ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
                } rounded-lg flex items-center justify-center text-slate-200 active:bg-slate-800 disabled:opacity-35 transition-colors`}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  hud.timeWarp !== 1
                    ? onSetTimeWarp(NORMAL_WARP_INDEX)
                    : onCycleSlowMo()
                }
                aria-label={hud.timeWarp !== 1 ? 'Reset Time Warp to 1x' : 'Toggle Slow Motion'}
                className={`${
                  isLandscape ? 'min-h-[34px] min-w-[50px]' : 'min-h-[38px] min-w-[54px]'
                } px-2 rounded-lg font-mono tabular-nums text-[11px] font-bold flex items-center justify-center transition-colors ${
                  isSlowMo
                    ? 'bg-violet-400 text-slate-950'
                    : isFastWarp
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-200 active:bg-slate-800'
                }`}
              >
                {hud.timeWarp}x
              </button>
              <button
                type="button"
                disabled={currentWarpIdx >= WARP_LEVELS.length - 1}
                onClick={() => onSetTimeWarp(Math.min(WARP_LEVELS.length - 1, currentWarpIdx + 1))}
                aria-label="Increase Time Warp"
                className={`${
                  isLandscape ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
                } rounded-lg flex items-center justify-center text-slate-200 active:bg-slate-800 disabled:opacity-35 transition-colors`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              {showQuickSlowMo && (
                <button
                  type="button"
                  onClick={onCycleSlowMo}
                  className={`${
                    isLandscape ? 'min-h-[34px]' : 'min-h-[38px]'
                  } ml-0.5 px-2 rounded-lg font-mono text-[10px] font-semibold transition-colors ${
                    isSlowMo
                      ? 'bg-violet-500/25 text-violet-200 border border-violet-400/50'
                      : 'bg-slate-800/80 text-violet-300'
                  }`}
                >
                  Slow
                </button>
              )}
            </div>

            {/* Quick Recenter Ship pill whenever user panned away or zoomed manually */}
            {(hud.freePan || (!isShipMode && !isSolarMapOpen)) && (
              <button
                type="button"
                onClick={onResetCamera}
                className={`pointer-events-auto ${
                  isLandscape ? 'min-h-[34px]' : 'min-h-[38px]'
                } px-2.5 rounded-xl bg-cyan-500/90 text-slate-950 font-semibold text-[11px] flex items-center gap-1 shadow`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Ship</span>
              </button>
            )}
          </div>
        )}

        {/* Mobile Daily Signal / Relic Proximity Strip */}
        {hud.mode === 'DAILY' &&
          hud.easterEgg.active &&
          !drawerOpen &&
          !signalModalOpen &&
          (hud.easterEgg.discovered || hud.easterEgg.distanceKm !== null) && (
            <div className="bg-[#0B0E17]/92 border-b border-amber-500/45 px-safe py-1 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
              {hud.easterEgg.discovered ? (
                <>
                  <span className="text-amber-200 font-semibold truncate">
                    ✦ FOUND: {hud.easterEgg.artifactName}
                  </span>
                  {hud.hasLaunched && !hud.hasLandedEarth && !hud.isExploding && (
                    <button
                      type="button"
                      onClick={onFinishFlight}
                      className="px-2.5 py-0.5 bg-amber-400 text-slate-950 font-semibold rounded text-[10px] shrink-0"
                    >
                      Score
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span className="text-amber-300 font-semibold">
                    ◈ {hud.easterEgg.codename} · {hud.easterEgg.signalStrengthPct}%
                  </span>
                  <span className="text-slate-300">
                    {formatKmCompact(hud.easterEgg.distanceKm ?? 0)} km
                  </span>
                </>
              )}
            </div>
          )}

        {/* Mobile In-Range Alien Hail Strip */}
        {inRangeAlien && !drawerOpen && !signalModalOpen && (
          <div className="bg-[#0B0E17]/95 border-b border-emerald-400/60 px-safe py-1 flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-emerald-200 font-semibold truncate flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                {inRangeAlien.captainName} · {formatKmCompact(inRangeAlien.distanceKm)} km
              </span>
            </span>
            <button
              type="button"
              onClick={() => onHailAlien(inRangeAlien.slot)}
              className="px-2.5 py-1 bg-emerald-400 text-slate-950 font-semibold rounded text-[10px] shrink-0"
            >
              {inRangeAlien.convinced ? 'Log' : 'Hail'}
            </button>
          </div>
        )}

        {/* Mobile Signal Intel Sheet */}
        {signalModalOpen && hud.mode === 'DAILY' && mission.easterEgg && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 touch-auto">
            <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-[#0B0E17] border border-slate-700 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-sm font-semibold text-emerald-200 flex items-center gap-1.5">
                  <Radio className="w-4 h-4 text-emerald-400" />
                  Alien Informants &amp; Intel
                </span>
                <button
                  type="button"
                  onClick={() => setSignalModalOpen(false)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded bg-slate-900 border border-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <SignalDecoderPanel
                mission={mission}
                clueProgress={clueProgress}
                easterEgg={hud.easterEgg}
                alienComms={hud.alienComms}
                onLockBodyTarget={(bodyId) => {
                  onSetTargetAlien(null);
                  onSetTargetStation(null);
                  onSetTargetBody(bodyId);
                  setSignalModalOpen(false);
                }}
                onLockAlienTarget={(slot) => {
                  onSetTargetAlien(slot);
                  setSignalModalOpen(false);
                }}
                onHailAlien={(slot) => {
                  setSignalModalOpen(false);
                  onHailAlien(slot);
                }}
                onFinishFlight={() => {
                  setSignalModalOpen(false);
                  onFinishFlight();
                }}
                hasLaunched={hud.hasLaunched}
              />
            </div>
          </div>
        )}

        {/* Contextual Strip 1: Solar Map Planet Scroller */}
        {isSolarMapOpen && !drawerOpen && (
          <div className="bg-[#0B0E17]/90 backdrop-blur-sm border-b border-amber-500/30 px-safe py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={onResetCamera}
              className="min-h-[36px] px-2.5 py-1 text-[11px] font-semibold bg-cyan-500 text-slate-950 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <Camera className="w-3 h-3" />
              My Ship
            </button>
            <button
              type="button"
              onClick={() => onSetCameraFocus('SOLAR_MAP')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                hud.cameraFocus === 'SOLAR_MAP'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'bg-slate-800/80 text-slate-300'
              }`}
            >
              All System
            </button>
            {SOLAR_MAP_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onSetCameraFocus(id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                  hud.cameraFocus === id
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'bg-slate-900/90 text-slate-300 border border-slate-800'
                }`}
              >
                {BODY_LABELS[id]}
              </button>
            ))}
          </div>
        )}

        {/* Contextual Strip 2: Slim 1-Line Planetary Landing Readiness Bar (never blocks center view!) */}
        {!isSolarMapOpen && !drawerOpen && hud.lunarRadarActive && (
          <div className="bg-[#0B0E17]/88 backdrop-blur-sm border-b border-violet-500/35 px-safe py-1.5 flex items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
            <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap">
              <span className="text-violet-200 font-semibold">{hud.landingTargetName}</span>
              <span className={hud.orbit.speed < safeSpd ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                Spd {hud.orbit.speed.toFixed(2)}
              </span>
              <span className="text-slate-600">·</span>
              <span className={hud.lunarTiltDeg < safeTilt ? 'text-emerald-400' : 'text-amber-300'}>
                Tilt {hud.lunarTiltDeg}°
              </span>
              <span className="text-slate-600">·</span>
              <span className={hud.landingLegsDeployed ? 'text-emerald-400' : 'text-amber-300'}>
                {hud.landingLegsDeployed ? 'Legs ✓' : 'Legs —'}
              </span>
            </div>
            <button
              type="button"
              onClick={onCycleSlowMo}
              className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-lg shrink-0 ${
                hud.timeWarp < 1
                  ? 'bg-violet-400 text-slate-950'
                  : 'bg-slate-800 text-violet-200 border border-violet-500/40'
              }`}
            >
              Slow-Mo {hud.timeWarp < 1 ? `${hud.timeWarp}x` : 'Off'}
            </button>
          </div>
        )}

        {/* Contextual Strip 3: Docking & Refueling Banner */}
        {!isSolarMapOpen && !drawerOpen && hud.docking.state !== 'NONE' && hud.docking.stationName && (
          <div
            className={`border-b px-safe py-1.5 flex items-center justify-between gap-2 font-mono tabular-nums text-[11px] ${
              hud.docking.state === 'APPROACH_FAST'
                ? 'bg-amber-950/92 border-amber-500/50 text-amber-200'
                : 'bg-emerald-950/92 border-emerald-500/50 text-emerald-200'
            }`}
          >
            <span className="truncate font-semibold flex items-center gap-1.5">
              <Fuel className="w-3.5 h-3.5 shrink-0" />
              {hud.docking.state === 'APPROACH_FAST'
                ? `${hud.docking.stationName} · Brake < ${hud.docking.maxDockSpeedKmS.toFixed(2)}`
                : hud.docking.state === 'DOCKED_FUELING'
                ? `Refueling · ${hud.docking.activeStageFuelPct}%`
                : `Tanks Full · 100%`}
            </span>
            {hud.docking.stationKind === 'ORBITAL' && hud.docking.state !== 'APPROACH_FAST' && (
              <button
                type="button"
                onClick={onUndockStation}
                className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold bg-slate-800 text-slate-100 border border-slate-600 rounded-lg shrink-0"
              >
                Undock
              </button>
            )}
          </div>
        )}

        {/* Contextual Strip 3b: Landed Banner */}
        {!isSolarMapOpen && !drawerOpen && hud.landedBodyName && (
          <div className="bg-[#0B0E17]/92 border-b border-emerald-500/45 px-safe py-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-300 truncate">
              ✓ Landed on {hud.landedBodyName} · Flag Planted
            </span>
            <button
              type="button"
              onClick={onFinishFlight}
              className="min-h-[36px] px-3 py-1 text-[11px] font-semibold bg-emerald-400 text-slate-950 rounded-lg shrink-0"
            >
              Score Flight
            </button>
          </div>
        )}

        {/* Contextual Strip 4: Master Caution / Thermal Shield OR Subtle Ascent Cue (1-line cap) */}
        {!isSolarMapOpen &&
          !drawerOpen &&
          !hud.lunarRadarActive &&
          !hud.landedBodyName &&
          (topAlert ? (
            <div
              className={`border-b px-safe py-1 flex items-center justify-between gap-2 font-mono tabular-nums text-[11px] ${
                topAlert.tone === 'critical'
                  ? 'bg-rose-950/90 border-rose-500/60 text-rose-200'
                  : 'bg-amber-950/90 border-amber-500/50 text-amber-200'
              }`}
            >
              <span className="font-semibold truncate">
                {topAlert.tone === 'critical' ? '✖' : '▲'} {topAlert.label}
              </span>
              {hud.heatLoadPct > 8 && (
                <span className="text-[10px] shrink-0">Heat {Math.round(hud.heatLoadPct)}%</span>
              )}
            </div>
          ) : hud.ascentCue ? (
            <div className="bg-[#07090E]/75 backdrop-blur-sm border-b border-slate-800/70 px-safe py-0.5 flex items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
              <span
                className={
                  hud.ascentCue.tone === 'critical'
                    ? 'text-rose-400 font-medium truncate'
                    : hud.ascentCue.tone === 'warning'
                    ? 'text-amber-300 font-medium truncate'
                    : 'text-cyan-300/90 truncate'
                }
              >
                {hud.ascentCue.label}
              </span>
              <span className="text-[10px] text-slate-400 shrink-0">
                {hud.dynamicPressureQ >= 0.24
                  ? `AoA ${hud.aoaDeg}°`
                  : Math.abs(hud.crosswindShear) >= 0.22
                  ? `Wind ${hud.crosswindShear > 0 ? '→' : '←'}`
                  : hud.recommendedPitchDeg !== null
                  ? `Pitch ${hud.lunarTiltDeg}°`
                  : `Q ${hud.dynamicPressureQ.toFixed(1)}`}
              </span>
            </div>
          ) : null)}

        {/* Floating Contextual Camera Recovery when Free Panning, in Orbit View, or Manual Zoom */}
        {!isSolarMapOpen && !drawerOpen && (hud.freePan || isOrbitView || !hud.autoZoom) && (
          <div className="px-safe pt-2 flex justify-end gap-1.5 pointer-events-none">
            {hud.freePan || isOrbitView ? (
              <button
                type="button"
                onClick={onResetCamera}
                className="pointer-events-auto min-h-[44px] px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-[#0B0E17]/90 border border-cyan-500/40 rounded-xl flex items-center gap-1.5 shadow whitespace-nowrap"
              >
                <Rocket className="w-3.5 h-3.5" />
                {hud.freePan ? 'Re-center Ship' : 'Ship View'}
              </button>
            ) : !hud.autoZoom ? (
              <button
                type="button"
                onClick={onEnableAutoZoom}
                className="pointer-events-auto min-h-[44px] px-3 py-1.5 text-xs font-semibold text-sky-200 bg-[#0B0E17]/90 border border-sky-500/40 rounded-xl flex items-center gap-1.5 shadow whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Auto-Zoom
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* EXPANDABLE FLIGHT DRAWER (Top Overlay Sheet anchored cleanly below telemetry bar) */}
      {drawerOpen && (
        <div
          className={`pointer-events-auto absolute inset-x-0 bottom-0 z-30 bg-black/60 backdrop-blur-[2px] flex flex-col ${
            isLandscape ? 'top-[40px]' : 'top-[52px]'
          }`}
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="bg-[#0B0E17]/98 border-b border-slate-800 rounded-b-2xl max-h-[88%] overflow-y-auto px-4 px-safe py-3.5 pb-4 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header & Mode Switch */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {hud.mode === 'DAILY'
                    ? `Daily #${mission.missionNumber}: ${mission.title}`
                    : 'Sandbox · Solar System'}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {hud.mode === 'DAILY'
                    ? `Attempt ${Math.min(hud.attemptNumber, maxDailyAttempts)}/${maxDailyAttempts} · ${hud.statusLabel}`
                    : `${hud.statusLabel} · ${hud.orbit.primaryName}`}
                </div>
              </div>
              <div className="flex items-center bg-slate-900 p-0.5 rounded border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleMode('DAILY')}
                  className={`px-2 py-1 text-xs font-medium rounded ${
                    hud.mode === 'DAILY'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  Daily
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    if (hud.mode === 'CAREER') onOpenCareer();
                    else onToggleMode('CAREER');
                  }}
                  className={`px-2 py-1 text-xs font-medium rounded ${
                    hud.mode === 'CAREER'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  Career
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMode('SANDBOX')}
                  className={`px-2 py-1 text-xs font-medium rounded ${
                    hud.mode === 'SANDBOX'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  Sandbox
                </button>
              </div>
            </div>

            {/* 3-Mode Camera Switcher */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-900/90 border border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => {
                  onResetCamera();
                  setDrawerOpen(false);
                }}
                className={`min-h-[40px] px-2 py-1.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  isShipMode
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Rocket className="w-3.5 h-3.5" />
                Ship
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleOrbitView();
                  setDrawerOpen(false);
                }}
                className={`min-h-[40px] px-2 py-1.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  isOrbitView
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Orbit className="w-3.5 h-3.5" />
                Orbit View
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleSolarMap();
                  setDrawerOpen(false);
                }}
                className={`min-h-[40px] px-2 py-1.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  isSolarMapOpen && !hud.freePan
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-amber-300 hover:bg-slate-800'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Solar Map
              </button>
            </div>

            {/* Sandbox Starting Presets */}
            {hud.mode === 'SANDBOX' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { id: 'LAUNCHPAD', label: 'Earth Pad' },
                    { id: 'EARTH_ORBIT', label: 'Earth Orbit' },
                    { id: 'LUNAR_DESCENT', label: 'Moon Landing' },
                    { id: 'SOLAR_ORBIT', label: 'Solar Orbit' },
                    { id: 'MARS_ORBIT', label: 'Mars Orbit' },
                  ] as { id: SandboxStartPreset; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onSelectSandboxPreset(preset.id);
                      setDrawerOpen(false);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                      hud.sandboxPreset === preset.id
                        ? 'bg-violet-500/30 text-violet-200 border border-violet-400/50'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            {/* Full Telemetry Grid */}
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums bg-[#07090E] border border-slate-800 rounded-lg p-2.5 text-xs">
              <div>
                <div className="text-[10px] text-slate-500">Periapsis (Pe)</div>
                <div className="text-amber-300 font-semibold">
                  {formatKmCompact(hud.orbit.periapsisKm)} km
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Apoapsis (Ap)</div>
                <div className="text-sky-300 font-semibold">
                  {formatKmCompact(hud.orbit.apoapsisKm)} km
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Orbit Speed</div>
                <div className="text-slate-100 font-semibold">
                  {hud.orbit.vCircular.toFixed(2)} km/s
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Lift Power</div>
                <div className={hud.twr >= 1 ? 'text-emerald-300 font-semibold' : 'text-amber-400 font-semibold'}>
                  {hud.twr.toFixed(2)}x
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Climb / Fall</div>
                <div className={hud.verticalSpeed >= 0 ? 'text-cyan-300 font-semibold' : 'text-amber-300 font-semibold'}>
                  {hud.verticalSpeed >= 0 ? '+' : ''}
                  {hud.verticalSpeed.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Δv · Heat</div>
                <div className="text-slate-200 font-semibold">
                  {hud.totalDeltaV.toFixed(1)} · {Math.round(hud.heatLoadPct)}%
                </div>
              </div>
            </div>

            {/* Target Lock & Transfer Window Row */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Orbital Target Lock</span>
                {hud.targetNav.targetId && (
                  <span
                    className={
                      hud.targetNav.transferWindowOpen
                        ? 'text-emerald-400 font-mono font-semibold'
                        : 'text-cyan-300 font-mono'
                    }
                  >
                    {hud.targetNav.transferWindowOpen
                      ? '● WINDOW OPEN'
                      : hud.targetNav.phaseDeltaDeg !== null
                      ? `Δ ${Math.round(hud.targetNav.phaseDeltaDeg)}° · ${formatKmCompact(hud.targetNav.distanceKm ?? 0)} km`
                      : `${formatKmCompact(hud.targetNav.distanceKm ?? 0)} km`}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onSetTargetStation(null);
                    onSetTargetBody(null);
                  }}
                  className={`px-2.5 py-1 text-xs rounded shrink-0 ${
                    !hud.targetNav.targetId && !hud.targetNav.targetStationId
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  None
                </button>
                {hud.availableStationTargets.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSetTargetStation(st.id)}
                    className={`px-2.5 py-1 text-xs rounded shrink-0 ${
                      hud.targetNav.targetStationId === st.id
                        ? 'bg-emerald-400 text-slate-950 font-semibold'
                        : 'bg-emerald-950/50 text-emerald-200 border border-emerald-500/40'
                    }`}
                  >
                    ⛽ {st.shortName}
                  </button>
                ))}
                {(['moon', 'mars', 'venus', 'mercury', 'jupiter', 'saturn', 'uranus', 'neptune'] as CelestialBodyId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSetTargetStation(null);
                      onSetTargetBody(id);
                    }}
                    className={`px-2.5 py-1 text-xs rounded shrink-0 ${
                      !hud.targetNav.targetStationId && hud.targetNav.targetId === id
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {BODY_LABELS[id]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenFuelNetwork();
                }}
                className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold text-emerald-200 bg-emerald-950/40 border border-emerald-500/40 rounded-lg flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5 text-emerald-400" />
                  Research &amp; Fuel Station Network
                </span>
                <span className="font-mono text-emerald-300">{researchPoints} RP</span>
              </button>
            </div>

            {/* Per-Stage Fuel Gauges */}
            <div className="grid grid-cols-3 gap-2">
              {STAGE_CONFIGS.map((cfg) => {
                const isSpent = hud.currentStage > cfg.id;
                const isCurrent = hud.currentStage === cfg.id;
                const frac = isSpent
                  ? 0
                  : hud.stageMaxFuels[cfg.id] > 0
                  ? (hud.stageFuels[cfg.id] / hud.stageMaxFuels[cfg.id]) * 100
                  : 0;
                return (
                  <div key={cfg.id} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-400">
                      <span className={isCurrent ? 'text-cyan-300 font-semibold' : ''}>
                        {cfg.shortName}
                      </span>
                      <span>{Math.round(frac)}%</span>
                    </div>
                    <div className="h-2 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                      <div
                        className={`h-full ${
                          isSpent
                            ? 'bg-slate-700'
                            : frac > 25
                            ? 'bg-cyan-400'
                            : frac > 0
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${frac}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Time Speed Bar (Slow-Mo to 500x) */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">Time Speed (Slow-Mo &amp; Warp)</div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {WARP_LEVELS.map((w, idx) => {
                  const isSlowMo = w < 1;
                  const isActive = hud.timeWarp === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSetTimeWarp(idx)}
                      className={`min-h-[44px] px-3 text-xs font-mono tabular-nums rounded-lg shrink-0 ${
                        isActive
                          ? isSlowMo
                            ? 'bg-violet-400 text-slate-950 font-semibold'
                            : 'bg-cyan-500 text-slate-950 font-semibold'
                          : isSlowMo
                          ? 'bg-slate-900 text-violet-300 border border-violet-500/30'
                          : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {w}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Flight & Utility Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={hud.currentStage >= 2 || hud.hasLandedEarth}
                onClick={() => {
                  onStage();
                  setDrawerOpen(false);
                }}
                className="min-h-[44px] px-2 text-xs font-medium bg-slate-800 text-slate-100 disabled:opacity-40 rounded-lg flex items-center justify-center gap-1.5"
              >
                <StageSepIcon className="w-4 h-4 text-cyan-400" />
                Drop Stage
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleLegs();
                  setDrawerOpen(false);
                }}
                className={`min-h-[44px] px-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 ${
                  hud.landingLegsDeployed
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-100'
                }`}
              >
                <LandingLegsIcon className="w-4 h-4" />
                {hud.landingLegsDeployed ? 'Legs ✓' : 'Legs'}
              </button>
              <button
                type="button"
                disabled={!canDeployChutes}
                onClick={() => {
                  onDeployChutes();
                  setDrawerOpen(false);
                }}
                className={`min-h-[44px] px-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 ${
                  canDeployChutes
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'bg-slate-900 text-slate-500'
                }`}
              >
                <ChuteIcon className="w-4 h-4" />
                Chutes
              </button>
            </div>

            {hud.lesArmed && !hud.lesActive && (
              <button
                type="button"
                onClick={() => {
                  onAbort();
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[44px] px-3 text-xs font-semibold bg-rose-950/85 text-rose-200 border border-rose-500/60 rounded-lg flex items-center justify-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Emergency Abort — Fire Launch Escape Tower (LES)
              </button>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-200 rounded-lg flex items-center justify-center"
                  aria-label={hud.isPaused ? 'Resume' : 'Pause'}
                >
                  {hud.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-200 rounded-lg flex items-center justify-center"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onToggleGhosts}
                  className={`min-h-[44px] px-2.5 text-xs rounded-lg flex items-center gap-1 ${
                    showGhosts && ghostCount > 0
                      ? 'bg-violet-500/25 text-violet-200 border border-violet-500/40'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Ghost className="w-3.5 h-3.5" />
                  <span>{ghostCount}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {hud.hasLaunched && !hud.hasLandedEarth && !hud.isExploding && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onFinishFlight();
                    }}
                    className="min-h-[44px] px-3 text-xs font-semibold bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 rounded-lg"
                  >
                    Score &amp; End
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onResetFlight();
                  }}
                  className="min-h-[44px] px-3 text-xs font-medium bg-slate-800 text-slate-200 rounded-lg flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM TWO-THUMB FLIGHT COCKPIT (Edge-pinned Portrait & Landscape so controls never shift off-screen) */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 w-full px-safe pb-safe ${
          isLandscape ? 'pb-2' : 'pb-2.5'
        }`}
      >
        <div className="relative w-full">
          {/* LEFT THUMB CLUSTER: SAS (portrait) / Contextual Stage (landscape) + Enlarged Left/Right Steering */}
          <div className="pointer-events-auto absolute left-0 bottom-0 flex flex-col items-start gap-1.5 max-w-[52%]">
            {!isLandscape && (
              <div className="flex items-center gap-0.5 bg-[#0B0E17]/85 backdrop-blur-sm border border-slate-800/90 p-0.5 rounded-xl max-w-full overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'PROGRADE', label: 'Pro' },
                    { id: 'RETROGRADE', label: 'Ret' },
                    { id: 'RADIAL_OUT', label: 'Lvl' },
                    ...(hud.targetNav.targetId ||
                    hud.targetNav.targetStationId ||
                    hud.targetNav.targetAlienSlot !== null
                      ? [{ id: 'TARGET' as SasMode, label: 'Tgt' }]
                      : []),
                  ] as { id: SasMode; label: string }[]
                ).map((opt) => {
                  const active = hud.sasMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetSas(active ? 'FREE' : opt.id)}
                      className={`min-h-[38px] px-1.5 min-[380px]:px-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? opt.id === 'RETROGRADE'
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 active:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {isLandscape && (
              <div className="flex flex-wrap items-center gap-1.5">
                {hud.lesArmed && !hud.lesActive && topAlert?.tone === 'critical' && (
                  <button
                    type="button"
                    onClick={onAbort}
                    aria-label="Emergency Abort — Fire Launch Escape Tower"
                    title="Emergency Abort"
                    className="h-[46px] w-[46px] bg-rose-600 text-white rounded-xl flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform shrink-0"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span className="font-mono text-[8px] font-bold leading-none tracking-tight">ABORT</span>
                  </button>
                )}

                {canDeployChutes && (
                  <button
                    type="button"
                    onClick={onDeployChutes}
                    aria-label="Deploy Parachutes"
                    title="Deploy Parachutes"
                    className="h-[46px] w-[46px] bg-amber-400 text-slate-950 rounded-xl flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform shrink-0"
                  >
                    <ChuteIcon className="w-[19px] h-[19px]" />
                    <span className="font-mono text-[8px] font-bold leading-none tracking-tight">CHUTE</span>
                  </button>
                )}

                {hud.lunarRadarActive && !canDeployChutes && (
                  <button
                    type="button"
                    onClick={onToggleLegs}
                    aria-label={hud.landingLegsDeployed ? 'Retract Landing Legs' : 'Deploy Landing Legs'}
                    title="Toggle Landing Legs"
                    className={`h-[46px] w-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shrink-0 ${
                      hud.landingLegsDeployed
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-violet-500 text-slate-950 shadow-lg'
                    }`}
                  >
                    <LandingLegsIcon className="w-[19px] h-[19px]" />
                    <span className="font-mono text-[8px] font-bold leading-none tracking-tight">
                      {hud.landingLegsDeployed ? 'LEGS ✓' : 'LEGS'}
                    </span>
                  </button>
                )}

                {hud.currentStage < 2 && !hud.hasLandedEarth && !hud.lunarRadarActive && (
                  <button
                    type="button"
                    onClick={onStage}
                    aria-label="Separate Rocket Stage"
                    title="Stage separation"
                    className={`h-[46px] w-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform border backdrop-blur-sm shrink-0 ${
                      hud.stageEmptyWarning
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-500/25'
                        : 'bg-[#0B0E17]/88 text-slate-100 border-slate-700/90'
                    }`}
                  >
                    <StageSepIcon className="w-[19px] h-[19px]" />
                    <span className="font-mono text-[8px] font-bold leading-none tracking-tight">
                      {hud.stageEmptyWarning ? 'STAGE!' : 'STAGE'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Enlarged Tactile Left / Right Steering Pads */}
            <div className="flex items-center gap-2 min-[400px]:gap-2.5">
              <button
                type="button"
                {...bindHoldButton('left')}
                aria-label="Turn Rocket Left"
                className={`${
                  isLandscape
                    ? 'h-[62px] w-[64px]'
                    : 'h-[68px] w-[64px] min-[400px]:h-[72px] min-[400px]:w-[72px]'
                } rounded-2xl border font-mono text-2xl font-bold flex items-center justify-center transition-transform shrink-0 ${
                  pressedKeys.left
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 scale-95'
                    : 'bg-[#0B0E17]/88 text-slate-100 border-slate-700/90 backdrop-blur-sm'
                }`}
              >
                ←
              </button>
              <button
                type="button"
                {...bindHoldButton('right')}
                aria-label="Turn Rocket Right"
                className={`${
                  isLandscape
                    ? 'h-[62px] w-[64px]'
                    : 'h-[68px] w-[64px] min-[400px]:h-[72px] min-[400px]:w-[72px]'
                } rounded-2xl border font-mono text-2xl font-bold flex items-center justify-center transition-transform shrink-0 ${
                  pressedKeys.right
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 scale-95'
                    : 'bg-[#0B0E17]/88 text-slate-100 border-slate-700/90 backdrop-blur-sm'
                }`}
              >
                →
              </button>
            </div>
          </div>

          {/* CENTER BOTTOM (Landscape only): Compact SAS strip */}
          {isLandscape && (
            <div className="pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-0.5 flex items-end justify-center">
              <div className="flex items-center gap-1 bg-[#0B0E17]/88 backdrop-blur-sm border border-slate-800/90 p-1 rounded-xl">
                {(
                  [
                    { id: 'PROGRADE', label: 'Pro' },
                    { id: 'RETROGRADE', label: 'Ret' },
                    { id: 'RADIAL_OUT', label: 'Lvl' },
                    ...(hud.targetNav.targetId ||
                    hud.targetNav.targetStationId ||
                    hud.targetNav.targetAlienSlot !== null
                      ? [{ id: 'TARGET' as SasMode, label: 'Tgt' }]
                      : []),
                  ] as { id: SasMode; label: string }[]
                ).map((opt) => {
                  const active = hud.sasMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetSas(active ? 'FREE' : opt.id)}
                      className={`min-h-[38px] px-2.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? opt.id === 'RETROGRADE'
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 active:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* RIGHT THUMB CLUSTER: Pinned strictly to right safe edge so Ignite never shifts */}
          <div className="pointer-events-auto absolute right-0 bottom-0 flex flex-col items-end gap-1.5 max-w-[48%]">
            {/* Smart Contextual Action Row (Compact spacecraft icon tiles with micro-labels) */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {hud.hasLaunched && !hud.hasLandedEarth && !hud.landedBodyName && (
                <button
                  type="button"
                  {...bindHoldButton('down')}
                  aria-label="Hold for Reverse Fine RCS Thruster"
                  title="Hold for Reverse RCS Thruster"
                  className={`${
                    isLandscape ? 'h-[46px] w-[46px]' : 'h-[48px] w-[48px]'
                  } rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-transform shrink-0 ${
                    pressedKeys.down
                      ? 'bg-amber-400 text-slate-950 border-amber-300 scale-95'
                      : 'bg-[#0B0E17]/88 text-slate-200 border-slate-700/90 backdrop-blur-sm'
                  }`}
                >
                  <RcsRetroIcon className="w-[20px] h-[20px]" />
                  <span className="font-mono text-[8px] font-bold leading-none tracking-tight">RCS</span>
                </button>
              )}

              {!isLandscape && hud.lesArmed && !hud.lesActive && topAlert?.tone === 'critical' && (
                <button
                  type="button"
                  onClick={onAbort}
                  aria-label="Emergency Abort — Fire Launch Escape Tower"
                  title="Emergency Abort"
                  className="h-[48px] w-[48px] bg-rose-600 text-white rounded-xl flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform shrink-0"
                >
                  <AlertTriangle className="w-[18px] h-[18px]" />
                  <span className="font-mono text-[8px] font-bold leading-none tracking-tight">ABORT</span>
                </button>
              )}

              {!isLandscape && canDeployChutes && (
                <button
                  type="button"
                  onClick={onDeployChutes}
                  aria-label="Deploy Parachutes"
                  title="Deploy Parachutes"
                  className="h-[48px] w-[48px] bg-amber-400 text-slate-950 rounded-xl flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform shrink-0"
                >
                  <ChuteIcon className="w-[20px] h-[20px]" />
                  <span className="font-mono text-[8px] font-bold leading-none tracking-tight">CHUTE</span>
                </button>
              )}

              {!isLandscape && hud.lunarRadarActive && !canDeployChutes && (
                <button
                  type="button"
                  onClick={onToggleLegs}
                  aria-label={hud.landingLegsDeployed ? 'Retract Landing Legs' : 'Deploy Landing Legs'}
                  title="Toggle Landing Legs"
                  className={`h-[48px] w-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shrink-0 ${
                    hud.landingLegsDeployed
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                      : 'bg-violet-500 text-slate-950 shadow-lg'
                  }`}
                >
                  <LandingLegsIcon className="w-[20px] h-[20px]" />
                  <span className="font-mono text-[8px] font-bold leading-none tracking-tight">
                    {hud.landingLegsDeployed ? 'LEGS ✓' : 'LEGS'}
                  </span>
                </button>
              )}

              {!isLandscape && hud.currentStage < 2 && !hud.hasLandedEarth && !hud.lunarRadarActive && (
                <button
                  type="button"
                  onClick={onStage}
                  aria-label="Separate Rocket Stage"
                  title="Stage separation"
                  className={`h-[48px] w-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform border backdrop-blur-sm shrink-0 ${
                    hud.stageEmptyWarning
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-500/25'
                      : 'bg-[#0B0E17]/88 text-slate-100 border-slate-700/90'
                  }`}
                >
                  <StageSepIcon className="w-[20px] h-[20px]" />
                  <span className="font-mono text-[8px] font-bold leading-none tracking-tight">
                    {hud.stageEmptyWarning ? 'STAGE!' : 'STAGE'}
                  </span>
                </button>
              )}
            </div>

            {/* Vertical Throttle Slider + Toggle Ignition Switch */}
            <div className="flex items-end gap-1.5 min-[400px]:gap-2 shrink-0">
              {/* Tactile Vertical Touch Throttle Slider with Reference Ticks */}
              <div className="flex flex-col items-center gap-1 shrink-0">
                <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-300 bg-[#0B0E17]/85 border border-slate-800/80 px-1.5 py-0.5 rounded">
                  {Math.round(hud.throttle * 100)}%
                </span>
                <div
                  ref={throttleTrackRef}
                  onPointerDown={handleThrottleDown}
                  onPointerMove={handleThrottleMove}
                  onPointerUp={handleThrottleUp}
                  onPointerCancel={handleThrottleUp}
                  role="slider"
                  aria-label="Engine Power Throttle"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(hud.throttle * 100)}
                  className={`relative w-10 min-[400px]:w-11 ${
                    isLandscape ? 'h-24' : 'h-28'
                  } bg-[#0B0E17]/90 border border-slate-700/90 rounded-2xl overflow-hidden touch-none cursor-ns-resize`}
                >
                  {/* 50% reference tick */}
                  <div className="absolute inset-x-2 top-1/2 h-px bg-slate-600/60 pointer-events-none" />
                  <div
                    className={`absolute inset-x-0 bottom-0 pointer-events-none ${
                      engineLit
                        ? 'bg-gradient-to-t from-amber-500/90 to-amber-300/95'
                        : 'bg-gradient-to-t from-amber-500/50 to-amber-300/60'
                    }`}
                    style={{ height: `${hud.throttle * 100}%` }}
                  />
                  {/* Crisp horizontal thumb notch */}
                  <div
                    className="absolute inset-x-1 h-1.5 bg-white rounded-full shadow pointer-events-none"
                    style={{ bottom: `calc(${hud.throttle * 100}% - 3px)` }}
                  />
                </div>
              </div>

              {/* Ergonomic Toggle Ignition Switch (ENG ON / OFF — no continuous hold fatigue!) */}
              <button
                type="button"
                onClick={() => {
                  if (activeStageFuel <= 0 && hud.currentStage < 2) {
                    onStage();
                    return;
                  }
                  onToggleIgnition(!hud.ignitionLatched);
                }}
                aria-pressed={engineLit}
                aria-label={engineLit ? 'Cut Main Engine Ignition' : 'Ignite Main Engine'}
                className={`relative overflow-hidden shrink-0 ${
                  isLandscape
                    ? 'h-24 w-[76px]'
                    : 'h-28 w-[74px] min-[400px]:w-[82px]'
                } rounded-2xl border flex flex-col items-center justify-center gap-1 font-display font-bold tracking-wide active:scale-95 transition-colors ${
                  activeStageFuel <= 0
                    ? hud.currentStage < 2
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/70'
                      : 'bg-slate-900/90 text-rose-400 border-rose-500/40'
                    : engineLit
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-500/35'
                    : 'bg-[#0E1726]/92 text-cyan-100 border-cyan-400/70 shadow-lg shadow-cyan-500/15'
                }`}
              >
                {/* Top ignition status bar */}
                <span
                  className={`absolute top-2 inset-x-3 h-1 rounded-full ${
                    activeStageFuel <= 0
                      ? 'bg-rose-500/50'
                      : engineLit
                      ? 'bg-slate-950/75'
                      : 'bg-cyan-400/40'
                  }`}
                />
                <Flame
                  className={`w-5 h-5 mt-1 ${
                    activeStageFuel <= 0
                      ? 'opacity-50'
                      : engineLit
                      ? 'text-slate-950 fill-slate-950'
                      : 'text-cyan-300'
                  }`}
                />
                <span className="text-xs leading-none">
                  {activeStageFuel <= 0
                    ? hud.currentStage < 2
                      ? 'STAGE'
                      : 'EMPTY'
                    : engineLit
                    ? 'ENG ON'
                    : !hud.hasLaunched
                    ? 'LIFTOFF'
                    : 'IGNITE'}
                </span>
                <span className="font-mono text-[9px] font-semibold opacity-80 uppercase">
                  {activeStageFuel <= 0
                    ? hud.currentStage < 2
                      ? 'TAP NEXT'
                      : 'NO FUEL'
                    : engineLit
                    ? 'TAP CUT'
                    : 'TOGGLE'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
