import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  FastForward,
  Flag,
  Flame,
  Fuel,
  Ghost,
  Globe,
  HelpCircle,
  Layers,
  MessageSquare,
  Orbit,
  Pause,
  Play,
  Radio,
  Rocket,
  RotateCcw,
  Umbrella,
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
import {
  NORMAL_WARP_INDEX,
  SLOW_MO_HALF_INDEX,
  SLOW_MO_QUARTER_INDEX,
  STAGE_CONFIGS,
  WARP_LEVELS,
} from '../sim/physicsEngine';
import { SOLAR_MAP_ORDER } from '../sim/solarSystem';
import { FLIGHT_KITS, getContractById } from '../sim/careerProgression';
import { AttitudeCompass } from './AttitudeCompass';
import { MobileFlightHUD } from './MobileFlightHUD';
import { SignalDecoderPanel } from './SignalDecoderPanel';

interface FlightHUDProps {
  hud: HUDTelemetrySnapshot;
  mission: DailyMission;
  dailyAttemptsUsed: number;
  maxDailyAttempts: number;
  muted: boolean;
  ghostCount: number;
  showGhosts: boolean;
  researchPoints: number;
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
  onOpenSponsorModal: () => void;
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

type EdgeAppId = 'NONE' | 'SIGNAL' | 'NAV' | 'MISSION' | 'CONTROLS';

function formatMET(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `T+${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCountdown(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${s}s`;
}

function formatKmCompact(km: number): string {
  const rounded = Math.max(0, Math.round(km));
  if (rounded >= 100_000) return `${(rounded / 1000).toFixed(0)}k`;
  if (rounded >= 10_000) return `${(rounded / 1000).toFixed(1)}k`;
  return rounded.toLocaleString();
}

const TARGET_OPTIONS: { id: CelestialBodyId; label: string }[] = [
  { id: 'moon', label: 'Moon' },
  { id: 'mars', label: 'Mars' },
  { id: 'venus', label: 'Venus' },
  { id: 'mercury', label: 'Mercury' },
  { id: 'jupiter', label: 'Jupiter' },
  { id: 'saturn', label: 'Saturn' },
  { id: 'uranus', label: 'Uranus' },
  { id: 'neptune', label: 'Neptune' },
];

const SANDBOX_PRESET_OPTIONS: { id: SandboxStartPreset; label: string }[] = [
  { id: 'LAUNCHPAD', label: 'Earth Pad' },
  { id: 'EARTH_ORBIT', label: 'Earth Orbit' },
  { id: 'LUNAR_DESCENT', label: 'Moon Landing' },
  { id: 'SOLAR_ORBIT', label: 'Solar Orbit' },
  { id: 'MARS_ORBIT', label: 'Mars Orbit' },
];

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

const SAS_OPTIONS: { id: SasMode; label: string; keyHint: string; tip: string }[] = [
  { id: 'FREE', label: 'Free', keyHint: '', tip: 'Manual attitude steering with Left / Right arrows' },
  { id: 'PROGRADE', label: 'Pro', keyHint: 'A', tip: 'Align nose along flight path (prograde) to raise Apoapsis [A]' },
  { id: 'RETROGRADE', label: 'Ret', keyHint: 'D', tip: 'Align tail along flight path (retrograde) to brake or shield reentry [D]' },
  { id: 'RADIAL_OUT', label: 'Rad', keyHint: 'W', tip: 'Stand upright away from local surface for landing [W]' },
  { id: 'TARGET', label: 'Tgt', keyHint: 'T', tip: 'Point nose directly toward locked Target body or station [T]' },
];

function readViewportLayout(): { isCompact: boolean; isLandscape: boolean } {
  if (typeof window === 'undefined') {
    return { isCompact: false, isLandscape: false };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isCoarseTouch =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isCompact = w < 768 || h < 540 || (isCoarseTouch && w <= 1024);
  const isLandscape = isCompact && w > h && (h < 600 || w >= 600);
  return {
    isCompact,
    isLandscape,
  };
}

export function FlightHUD(props: FlightHUDProps) {
  const {
    hud,
    mission,
    dailyAttemptsUsed,
    maxDailyAttempts,
    muted,
    ghostCount,
    showGhosts,
    researchPoints,
    onToggleMode,
    onSelectSandboxPreset,
    onSetTimeWarp,
    onSetThrottle,
    onSetSas,
    onSetTargetBody,
    onSetTargetStation,
    onSetTargetAlien,
    onHailAlien,
    onUndockStation,
    onAbort,
    onOpenCareer,
    onOpenFuelNetwork,
    onOpenSponsorModal,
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
    clueProgress,
    signalOpenNonce = 0,
  } = props;

  const [viewport, setViewport] = useState(readViewportLayout);
  const [zenHud, setZenHud] = useState(false);
  const [activeEdgeApp, setActiveEdgeApp] = useState<EdgeAppId>('NONE');
  const [landingGuideMinimized, setLandingGuideMinimized] = useState(false);
  const throttleTrackRef = useRef<HTMLDivElement | null>(null);
  const draggingThrottleRef = useRef(false);

  useEffect(() => {
    if (signalOpenNonce > 0) {
      setZenHud(false);
      setActiveEdgeApp('SIGNAL');
    }
  }, [signalOpenNonce]);

  useEffect(() => {
    const handleResize = () => setViewport(readViewportLayout());
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    const coarseMql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    coarseMql?.addEventListener?.('change', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      coarseMql?.removeEventListener?.('change', handleResize);
    };
  }, []);

  // Keyboard shortcuts: H toggles Zen HUD, Escape closes open edge drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'KeyH') {
        e.preventDefault();
        setZenHud((prev) => !prev);
      } else if (e.code === 'Escape') {
        setActiveEdgeApp((prev) => (prev !== 'NONE' ? 'NONE' : prev));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const updateThrottleFromPointer = useCallback(
    (clientY: number) => {
      const el = throttleTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      const raw = 1 - (clientY - rect.top) / rect.height;
      const clamped = Math.max(0, Math.min(1, raw));
      const snapped = clamped < 0.04 ? 0 : clamped > 0.96 ? 1 : Math.round(clamped * 20) / 20;
      onSetThrottle(snapped);
    },
    [onSetThrottle]
  );

  if (viewport.isCompact) {
    return <MobileFlightHUD {...props} isLandscape={viewport.isLandscape} />;
  }

  const toggleEdgeApp = (app: EdgeAppId) => {
    setActiveEdgeApp((prev) => (prev === app ? 'NONE' : app));
  };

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

  const statusSymbol =
    hud.statusTone === 'complete'
      ? '✓'
      : hud.statusTone === 'critical'
      ? '✖'
      : hud.statusTone === 'warning'
      ? '▲'
      : '●';

  const speedBarPct = Math.min(100, (hud.orbit.speedRatio / 2) * 100);
  const speedBarColor =
    hud.orbit.speedRatio > 0.85 && hud.orbit.speedRatio < 1.45
      ? 'bg-emerald-400'
      : hud.orbit.speedRatio > 0.55 && hud.orbit.speedRatio < 1.75
      ? 'bg-amber-400'
      : 'bg-rose-500';

  const canDeployChutes = hud.canDeployChutes;
  const safeSpd = hud.safeLandingSpeed;
  const safeTilt = hud.safeLandingTiltDeg;
  const activeContract = getContractById(hud.activeContractId);
  const activeKit = FLIGHT_KITS.find((k) => k.id === hud.activeKitId);

  const isShipMode = hud.cameraFocus === 'ROCKET' && !hud.freePan;
  const isOrbitView = hud.cameraFocus === 'ORBIT_VIEW' && !hud.freePan;
  const isSolarMapOpen = hud.cameraFocus !== 'ROCKET' && hud.cameraFocus !== 'ORBIT_VIEW';

  const atmoFilledSegments =
    hud.attitude.atmosphereBand === 'DENSE'
      ? 4
      : hud.attitude.atmosphereBand === 'MID'
      ? 3
      : hud.attitude.atmosphereBand === 'THIN'
      ? 1
      : 0;

  const navHasHighlight =
    Boolean(hud.targetNav.targetStationId) ||
    hud.targetNav.targetAlienSlot !== null ||
    Boolean(hud.targetNav.transferWindowOpen);

  const inRangeAlien =
    hud.mode === 'DAILY' && hud.alienComms.nearestInRangeSlot !== null
      ? hud.alienComms.ships.find((s) => s.slot === hud.alienComms.nearestInRangeSlot) ?? null
      : null;
  const hasUnconvincedInRange = hud.alienComms.ships.some(
    (s) => s.inCommsRange && !s.convinced
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden">
      {/* =====================================================================
          TOP ROW: Left Mode & Warp | Center KSP Altimeter Pod | Right Camera & Zen
         ===================================================================== */}
      <div className="absolute top-3 left-3 right-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
        {/* TOP-LEFT: Compact Mode, MET, Warp & Audio/Pause (Hidden in Zen HUD) */}
        <div className="flex flex-col items-start gap-1.5 min-w-0">
          {!zenHud && (
            <>
              <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0B0E17]/88 border border-slate-800 rounded-md px-2 py-1">
                {/* Mode Switcher */}
                <div className="flex items-center bg-slate-900/90 p-0.5 rounded border border-slate-800 shrink-0">
                  {(
                    [
                      { id: 'DAILY', label: 'Daily' },
                      { id: 'CAREER', label: 'Career' },
                      { id: 'SANDBOX', label: 'Sandbox' },
                    ] as { id: FlightMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        m.id === 'CAREER' && hud.mode === 'CAREER'
                          ? onOpenCareer()
                          : onToggleMode(m.id)
                      }
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                        hud.mode === m.id
                          ? 'bg-cyan-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Inline Sandbox Starting Preset Select (Sandbox only) */}
                {hud.mode === 'SANDBOX' && (
                  <select
                    aria-label="Sandbox starting scenario"
                    value={hud.sandboxPreset}
                    onChange={(e) => onSelectSandboxPreset(e.target.value as SandboxStartPreset)}
                    className="bg-slate-900 border border-violet-500/45 rounded px-1.5 py-0.5 text-[11px] font-medium text-violet-200 focus:outline-none focus:border-violet-400 shrink-0"
                  >
                    {SANDBOX_PRESET_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}

                <span className="h-3.5 w-px bg-slate-800 shrink-0" />

                <span className="font-mono tabular-nums text-[11px] text-slate-300 whitespace-nowrap">
                  {formatMET(hud.missionElapsedSec)}
                </span>

                <span className="h-3.5 w-px bg-slate-800 shrink-0" />

                <button
                  type="button"
                  onClick={onTogglePause}
                  className="p-1 text-slate-300 hover:text-cyan-300 rounded hover:bg-slate-800/80 transition-colors shrink-0"
                  title={hud.isPaused ? 'Resume simulation' : 'Pause simulation'}
                >
                  {hud.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="p-1 text-slate-300 hover:text-cyan-300 rounded hover:bg-slate-800/80 transition-colors shrink-0"
                  title={muted ? 'Unmute flight audio' : 'Mute flight audio'}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Compact Time Warp Strip */}
              <div className="pointer-events-auto flex items-center gap-0.5 bg-[#0B0E17]/88 border border-slate-800 rounded-md px-1.5 py-1">
                <FastForward className="w-3 h-3 text-slate-500 mr-0.5 shrink-0" />
                {WARP_LEVELS.map((w, idx) => {
                  const isSlowMo = w < 1;
                  const isActive = hud.timeWarp === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSetTimeWarp(idx)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                        isActive
                          ? isSlowMo
                            ? 'bg-violet-400 text-slate-950 font-semibold'
                            : 'bg-cyan-500 text-slate-950 font-semibold'
                          : isSlowMo
                          ? 'text-violet-300/80 hover:text-violet-200 hover:bg-violet-500/15'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
                      }`}
                      title={
                        isSlowMo
                          ? `Slow-Motion ${w}x (Press S or , / .)`
                          : w >= 200
                          ? `Deep-space warp ${w}x`
                          : `Set time speed to ${w}x (, / .)`
                      }
                    >
                      {w}x
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* TOP-CENTER: KSP-Style Altimeter Pod + Contextual Strips */}
        <div className="flex flex-col items-center gap-1.5">
          {/* Altimeter Pod (Always visible; subtle translucent glass in Zen HUD) */}
          <div
            className={`pointer-events-auto rounded-md border px-3.5 py-1.5 min-w-[292px] transition-colors ${
              zenHud
                ? 'bg-[#0B0E17]/68 border-slate-800/70'
                : 'bg-[#0B0E17]/90 border-slate-800'
            }`}
          >
            {/* Primary Body & Status Micro-Line */}
            <div className="flex items-center justify-between gap-4 text-[10px] font-mono uppercase tracking-wider border-b border-slate-800/80 pb-1 mb-1">
              <span className="text-slate-400">{hud.orbit.primaryName}</span>
              <span className={`font-medium normal-case tracking-normal whitespace-nowrap ${statusToneClass}`}>
                {statusSymbol} {hud.statusLabel}
              </span>
            </div>

            {/* Altitude | Vertical Speed | 4-Segment Atmosphere Density */}
            <div className="flex items-center justify-between gap-4">
              {/* Altitude */}
              <div className="flex items-baseline gap-1">
                <span className="font-mono tabular-nums text-xl font-bold text-slate-50 leading-none">
                  {formatKmCompact(hud.orbit.altitudeKm)}
                </span>
                <span className="text-[10px] font-mono text-slate-400">km</span>
              </div>

              {/* Vertical Speed (Climb / Sink) */}
              <div
                className="flex flex-col items-end font-mono tabular-nums leading-tight"
                title="Vertical speed relative to surface (positive = climbing, negative = descending)"
              >
                <span className="text-[9px] uppercase tracking-wider text-slate-500">V/S</span>
                <span
                  className={`text-xs font-semibold ${
                    hud.verticalSpeed >= 0
                      ? 'text-cyan-300'
                      : hud.verticalSpeed < -safeSpd
                      ? 'text-rose-400'
                      : 'text-amber-300'
                  }`}
                >
                  {hud.verticalSpeed >= 0 ? '↑ +' : '↓ '}
                  {hud.verticalSpeed.toFixed(2)}
                </span>
              </div>

              {/* KSP-Style 4-Segment Atmosphere Density Gauge */}
              <div
                className="flex flex-col items-end gap-0.5"
                title={`Atmospheric density: ${hud.attitude.atmosphereBand} (${hud.attitude.atmospherePct}%)`}
              >
                <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                  {hud.attitude.atmosphereBand}
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4].map((seg) => {
                    const active = seg <= atmoFilledSegments;
                    const segColor =
                      seg === 4
                        ? 'bg-sky-300'
                        : seg === 3
                        ? 'bg-sky-400'
                        : seg === 2
                        ? 'bg-cyan-400'
                        : 'bg-cyan-500/80';
                    return (
                      <span
                        key={seg}
                        className={`h-2 w-2.5 rounded-[1px] border border-slate-800 ${
                          active ? segColor : 'bg-slate-900/90'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Contextual Solar System Planet Focus Strip (Solar Map only) */}
          {isSolarMapOpen && !zenHud && (
            <div className="pointer-events-auto bg-[#0B0E17]/92 border border-amber-500/40 rounded-md px-2 py-1 flex items-center gap-1 flex-wrap justify-center max-w-[600px]">
              <button
                type="button"
                onClick={() => onSetCameraFocus('SOLAR_MAP')}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  hud.cameraFocus === 'SOLAR_MAP'
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                All System
              </button>
              {SOLAR_MAP_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSetCameraFocus(id)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    hud.cameraFocus === id
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  {BODY_LABELS[id]}
                </button>
              ))}
            </div>
          )}

          {/* Contextual Master Caution Cockpit Alerts (Always shown when critical/warning) */}
          {hud.cockpitAlerts.length > 0 && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-[620px]">
              {hud.cockpitAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`px-2.5 py-1 rounded border font-mono text-[11px] font-semibold flex items-center gap-1.5 ${
                    alert.tone === 'critical'
                      ? 'bg-rose-950/92 border-rose-500/75 text-rose-200'
                      : 'bg-amber-950/92 border-amber-500/65 text-amber-200'
                  }`}
                >
                  <span>{alert.tone === 'critical' ? '✖' : '▲'}</span>
                  <span>{alert.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Contextual Orbital Docking & Surface Refueling Strip */}
          {hud.docking.state !== 'NONE' && hud.docking.stationName && (
            <div
              className={`pointer-events-auto bg-[#0B0E17]/94 border rounded-md px-3 py-1.5 flex items-center gap-3 font-mono tabular-nums text-[11px] ${
                hud.docking.state === 'APPROACH_FAST'
                  ? 'border-amber-500/65 text-amber-200'
                  : 'border-emerald-500/65 text-emerald-200'
              }`}
            >
              <Fuel className="w-4 h-4 shrink-0" />
              <div className="space-y-0.5 min-w-[205px]">
                <div className="flex items-center justify-between gap-3 font-semibold">
                  <span>{hud.docking.stationName}</span>
                  <span>
                    {hud.docking.state === 'APPROACH_FAST'
                      ? `▲ BRAKE < ${hud.docking.maxDockSpeedKmS.toFixed(2)} km/s`
                      : hud.docking.state === 'DOCKED_FUELING'
                      ? `● PUMPING · ${hud.docking.activeStageFuelPct}%`
                      : '✓ TANKS FULL · 100%'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[10px] text-slate-300">
                  <span>Dist {hud.docking.distanceKm ?? 0} km</span>
                  <span>Rel {(hud.docking.relSpeedKmS ?? 0).toFixed(2)} km/s</span>
                </div>
                {hud.docking.state !== 'APPROACH_FAST' && (
                  <div className="h-1.5 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-100"
                      style={{ width: `${hud.docking.activeStageFuelPct}%` }}
                    />
                  </div>
                )}
              </div>
              {hud.docking.stationKind === 'ORBITAL' &&
                (hud.docking.state === 'DOCKED_FUELING' || hud.docking.state === 'TANK_FULL') && (
                  <button
                    type="button"
                    onClick={onUndockStation}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    Undock
                  </button>
                )}
            </div>
          )}

          {/* Contextual Grumpy Alien Comms Hail Strip (Visible whenever within alien comms range) */}
          {inRangeAlien && (
            <div
              className={`pointer-events-auto bg-[#0B0E17]/95 border rounded-md px-3 py-1.5 flex items-center gap-3 font-mono text-[11px] ${
                inRangeAlien.convinced
                  ? 'border-amber-500/45 text-amber-200'
                  : 'border-emerald-400/75 text-emerald-100'
              }`}
            >
              <MessageSquare
                className={`w-4 h-4 shrink-0 ${
                  inRangeAlien.convinced ? 'text-amber-300' : 'text-emerald-400'
                }`}
              />
              <div className="min-w-[180px] leading-tight">
                <div className="font-semibold flex items-center gap-1.5">
                  <span>{inRangeAlien.captainName}</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    · {inRangeAlien.shipName}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 tabular-nums">
                  {inRangeAlien.convinced
                    ? `Tip ${inRangeAlien.slot + 1} extracted · ${inRangeAlien.distanceKm.toLocaleString()} km`
                    : `In Comms Range (${inRangeAlien.distanceKm.toLocaleString()} km) · Persuade for Tip ${inRangeAlien.slot + 1}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onHailAlien(inRangeAlien.slot)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  inRangeAlien.convinced
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600'
                    : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                }`}
              >
                {inRangeAlien.convinced ? 'Review Log' : 'Hail Captain'}
              </button>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: 3-Mode Camera Switcher + Auto-Zoom/Re-center + Zen [H] Toggle */}
        <div className="flex flex-col items-end gap-1.5">
          {zenHud ? (
            <button
              type="button"
              onClick={() => setZenHud(false)}
              className="pointer-events-auto px-2.5 py-1 bg-[#0B0E17]/70 hover:bg-[#0B0E17]/95 border border-slate-800 hover:border-cyan-500/50 rounded-md text-[11px] font-mono text-slate-300 hover:text-cyan-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Restore full HUD [H]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>HUD [H]</span>
            </button>
          ) : (
            <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0B0E17]/88 border border-slate-800 rounded-md px-1.5 py-1">
              {/* 3-Mode Camera Switcher */}
              <div
                className="flex items-center gap-0.5 bg-slate-900/90 border border-slate-800 rounded p-0.5"
                role="group"
                aria-label="Camera mode"
              >
                <button
                  type="button"
                  onClick={onResetCamera}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    isShipMode
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-cyan-200 hover:bg-slate-800/90'
                  }`}
                  title="Lock camera dead-center on your spacecraft [C]"
                >
                  <Rocket className="w-3 h-3" />
                  <span>Ship [C]</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleOrbitView}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    isOrbitView
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-sky-200 hover:bg-slate-800/90'
                  }`}
                  title="Frame primary body, full orbit, and transfer window [V]"
                >
                  <Orbit className="w-3 h-3" />
                  <span>Orbit [V]</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleSolarMap}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    isSolarMapOpen && !hud.freePan
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-amber-300/90 hover:text-amber-200 hover:bg-amber-500/15'
                  }`}
                  title="View full Solar System map & inspect all planets [M]"
                >
                  <Globe className="w-3 h-3" />
                  <span>Solar [M]</span>
                </button>
              </div>

              {/* Clean-View Zen Toggle */}
              <button
                type="button"
                onClick={() => setZenHud(true)}
                className="px-2 py-1 text-[11px] font-mono text-slate-400 hover:text-cyan-200 hover:bg-slate-800/80 rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                title="Toggle Clean-View Zen HUD (keeps minimal Altimeter + Compass) [H]"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Zen [H]</span>
              </button>
            </div>
          )}

          {/* Contextual Free Pan / Manual Zoom indicator */}
          {!zenHud && hud.freePan && (
            <button
              type="button"
              onClick={onResetCamera}
              className="pointer-events-auto px-2.5 py-1 text-[11px] font-medium text-cyan-200 bg-[#0B0E17]/90 border border-cyan-500/45 rounded-md hover:bg-cyan-500/20 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="Exit Free Pan and lock back onto your ship (Press C or double-click space)"
            >
              <Camera className="w-3 h-3" />
              <span>Free Pan · Re-center [C]</span>
            </button>
          )}
          {!zenHud && !hud.freePan && !hud.autoZoom && (
            <button
              type="button"
              onClick={onEnableAutoZoom}
              className="pointer-events-auto px-2.5 py-1 text-[11px] font-medium text-sky-200 bg-[#0B0E17]/90 border border-sky-500/45 rounded-md hover:bg-sky-500/20 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="Manual zoom active (still tracking ship) — click to resume automatic altitude zoom"
            >
              <Camera className="w-3 h-3" />
              <span>Manual Zoom · Auto</span>
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          RIGHT-EDGE KSP-STYLE COLLAPSIBLE APP RAIL (Collapsed by default!)
         ===================================================================== */}
      {!zenHud && (
        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {/* Active Pop-Out App Drawer (Single-open; wider for Signal Decoder readability) */}
          {activeEdgeApp !== 'NONE' && (
            <aside
              className={`pointer-events-auto ${
                activeEdgeApp === 'SIGNAL' ? 'w-[324px]' : 'w-[280px]'
              } max-h-[calc(100vh-220px)] overflow-y-auto bg-[#0B0E17]/94 border border-slate-800 rounded-md p-3 space-y-3`}
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  {activeEdgeApp === 'SIGNAL' && (
                    <>
                      <Radio className="w-3.5 h-3.5 text-emerald-400" />
                      Alien Informants &amp; Intel
                    </>
                  )}
                  {activeEdgeApp === 'NAV' && (
                    <>
                      <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                      Target Nav &amp; Orbit
                    </>
                  )}
                  {activeEdgeApp === 'MISSION' && (
                    <>
                      <Flag className="w-3.5 h-3.5 text-emerald-400" />
                      Mission &amp; Milestones
                    </>
                  )}
                  {activeEdgeApp === 'CONTROLS' && (
                    <>
                      <HelpCircle className="w-3.5 h-3.5 text-sky-400" />
                      Flight Controls
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveEdgeApp('NONE')}
                  className="p-0.5 text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800"
                  title="Close panel [Esc]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* SIGNAL APP: 3-Stop Alien Informants Comms Directory & Intel Readout */}
              {activeEdgeApp === 'SIGNAL' && (
                <SignalDecoderPanel
                  mission={mission}
                  clueProgress={clueProgress}
                  easterEgg={hud.easterEgg}
                  alienComms={hud.alienComms}
                  onLockBodyTarget={(bodyId) => {
                    onSetTargetAlien(null);
                    onSetTargetStation(null);
                    onSetTargetBody(bodyId);
                  }}
                  onLockAlienTarget={(slot) => {
                    onSetTargetAlien(slot);
                  }}
                  onHailAlien={(slot) => {
                    onHailAlien(slot);
                  }}
                  onFinishFlight={onFinishFlight}
                  hasLaunched={hud.hasLaunched}
                />
              )}

              {/* NAV APP: Target Lock, Transfer Window, Full Orbital Parameters & Aero */}
              {activeEdgeApp === 'NAV' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400">Target Lock</span>
                      <select
                        aria-label="Select Orbital Navigation Target"
                        value={
                          hud.targetNav.targetStationId
                            ? `station:${hud.targetNav.targetStationId}`
                            : hud.targetNav.targetId ?? ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            onSetTargetStation(null);
                            onSetTargetBody(null);
                          } else if (val.startsWith('station:')) {
                            onSetTargetStation(val.slice('station:'.length) as FuelStationId);
                          } else {
                            onSetTargetStation(null);
                            onSetTargetBody(val as CelestialBodyId);
                          }
                        }}
                        className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-100 focus:outline-none focus:border-cyan-400 max-w-[168px]"
                      >
                        <option value="">No Target</option>
                        {hud.availableStationTargets.length > 0 && (
                          <optgroup label="Fuel Stations">
                            {hud.availableStationTargets.map((st) => (
                              <option key={st.id} value={`station:${st.id}`}>
                                ⛽ {st.shortName}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Worlds">
                          {TARGET_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    {(hud.targetNav.targetId || hud.targetNav.targetStationId) && (
                      <div className="bg-[#07090E]/90 border border-slate-800 rounded p-2 font-mono tabular-nums text-[10px] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">
                            Dist {formatKmCompact(hud.targetNav.distanceKm ?? 0)} km
                          </span>
                          <span
                            className={
                              hud.targetNav.transferWindowOpen
                                ? 'text-emerald-400 font-semibold'
                                : 'text-cyan-300'
                            }
                          >
                            {hud.targetNav.targetStationId
                              ? hud.targetNav.relSpeedKmS !== null
                                ? `Rel ${hud.targetNav.relSpeedKmS.toFixed(2)} km/s`
                                : 'STATION LOCK'
                              : hud.targetNav.transferWindowOpen
                              ? '● WINDOW OPEN'
                              : hud.targetNav.phaseDeltaDeg !== null
                              ? `Δ ${Math.round(hud.targetNav.phaseDeltaDeg)}°`
                              : 'LOCKED'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span>
                            {hud.targetNav.targetStationId
                              ? `Dock < ${hud.docking.maxDockSpeedKmS.toFixed(2)} km/s`
                              : hud.targetNav.phaseAngleDeg !== null &&
                                hud.targetNav.idealPhaseAngleDeg !== null
                              ? `Phase ${Math.round(hud.targetNav.phaseAngleDeg)}° (Ideal ${Math.round(
                                  hud.targetNav.idealPhaseAngleDeg
                                )}°)`
                              : `Target ${hud.targetNav.targetName}`}
                          </span>
                          {hud.targetNav.closestApproachKm !== null &&
                            !hud.targetNav.targetStationId && (
                              <span className="text-amber-300">
                                CA {formatKmCompact(hud.targetNav.closestApproachKm)}
                              </span>
                            )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Detailed Orbital Elements */}
                  <div className="space-y-1.5 border-t border-slate-800/80 pt-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Orbital Parameters ({hud.orbit.primaryName})
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[11px] bg-[#07090E]/85 border border-slate-800 rounded p-2">
                      <div>
                        <div className="text-[9px] text-slate-500">Apoapsis (Ap)</div>
                        <div className="text-sky-300 font-semibold">
                          {formatKmCompact(hud.orbit.apoapsisKm)} km
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-500">Periapsis (Pe)</div>
                        <div className="text-amber-300 font-semibold">
                          {formatKmCompact(hud.orbit.periapsisKm)} km
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-500">Time to Ap</div>
                        <div className="text-slate-200">
                          {formatCountdown(hud.orbit.timeToApoapsisSec)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-500">Time to Pe</div>
                        <div className="text-slate-200">
                          {formatCountdown(hud.orbit.timeToPeriapsisSec)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-500">Orbit Ref Spd</div>
                        <div className="text-slate-200">{hud.orbit.vCircular.toFixed(2)} km/s</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-500">Horiz Speed</div>
                        <div className="text-slate-200">{hud.horizontalSpeed.toFixed(2)} km/s</div>
                      </div>
                    </div>

                    {/* Aero / Max-Q */}
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 pt-1">
                      <span>
                        Aero Q {hud.dynamicPressureQ.toFixed(2)} · AoA {hud.aoaDeg}°
                      </span>
                      <span>
                        Air {hud.attitude.atmosphereBand} ({hud.attitude.atmospherePct}%)
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* MISSION APP: Daily/Career Brief, Milestones, Boats Safe, Sponsor */}
              {activeEdgeApp === 'MISSION' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-slate-100">
                      {hud.mode === 'DAILY'
                        ? `Daily Flight #${mission.missionNumber}: ${mission.title}`
                        : hud.mode === 'CAREER' && activeContract
                        ? `Contract ${String(activeContract.order).padStart(2, '0')}: ${activeContract.title}`
                        : 'Sandbox · Full Solar System'}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">
                      {hud.mode === 'DAILY' ? (
                        <>
                          Attempt {Math.min(hud.attemptNumber, maxDailyAttempts)}/{maxDailyAttempts} ·
                          Standard Kit
                          {dailyAttemptsUsed >= maxDailyAttempts && (
                            <span className="block text-amber-300 mt-0.5">
                              Official attempts complete (practice mode)
                            </span>
                          )}
                        </>
                      ) : hud.mode === 'CAREER' && activeContract ? (
                        <>
                          {activeContract.objectives.map((o) => o.label).join(' · ')}
                          {activeKit && activeKit.id !== 'STANDARD'
                            ? ` · Kit: ${activeKit.shortName}`
                            : ''}
                        </>
                      ) : (
                        <>Full Solar System · Kit: {activeKit?.name ?? 'Standard'}</>
                      )}
                    </div>
                    {hud.mode === 'DAILY' && mission.easterEgg && (
                      <button
                        type="button"
                        onClick={() => setActiveEdgeApp('SIGNAL')}
                        className="mt-1.5 w-full py-1.5 text-[11px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/45 rounded transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>
                          {hud.easterEgg.discovered
                            ? 'View Discovered Relic'
                            : `Open Signal Intel (${hud.easterEgg.cluesDecodedCount}/3 Tips)`}
                        </span>
                      </button>
                    )}
                    {hud.mode === 'CAREER' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveEdgeApp('NONE');
                          onOpenCareer();
                        }}
                        className="mt-1.5 w-full py-1 text-[11px] font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 rounded transition-colors"
                      >
                        Open Career Contracts &amp; Hangar
                      </button>
                    )}
                  </div>

                  {/* Live Milestones */}
                  <div className="space-y-1.5 border-t border-slate-800/80 pt-2.5">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      <span>Milestones</span>
                      <span>
                        Boats {hud.boatsAlive}/{hud.totalBoats}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                      <div
                        className={`px-2 py-1 rounded border ${
                          hud.milestones.reachedOrbit
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        {hud.milestones.reachedOrbit ? '✓' : '○'} Orbit
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          hud.milestones.reachedMoonSoi
                            ? 'bg-violet-950/50 border-violet-500/40 text-violet-300'
                            : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        {hud.milestones.reachedMoonSoi ? '✓' : '○'} Moon SOI
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          hud.milestones.landedMoon
                            ? 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300'
                            : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        {hud.milestones.landedMoon ? '✓' : '○'} Touchdown
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          hud.milestones.splashedDown
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        {hud.milestones.splashedDown ? '✓' : '○'} Splashdown
                      </div>
                    </div>
                  </div>

                  {/* Quiet Sponsor Link */}
                  <div className="border-t border-slate-800/80 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEdgeApp('NONE');
                        onOpenSponsorModal();
                      }}
                      className="w-full px-2.5 py-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 rounded text-[11px] font-medium text-slate-300 hover:text-cyan-200 transition-colors"
                    >
                      Your Ad on Rocket &amp; Boats · Contact Us
                    </button>
                  </div>
                </div>
              )}

              {/* CONTROLS APP: Clean Keyboard Legend & Commander Quote */}
              {activeEdgeApp === 'CONTROLS' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-mono">
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">↑ / ↓</span>
                      <span>Engine / Cut</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">← / →</span>
                      <span>Rotate Ship</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">A / D</span>
                      <span>Pro / Retro</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">W / T</span>
                      <span>Radial / Tgt</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">Space</span>
                      <span>Stage</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">L / P</span>
                      <span>Legs / Chutes</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">C / V / M</span>
                      <span>Cameras</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">, / . / S</span>
                      <span>Time Warp</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-cyan-300">H</span>
                      <span>Zen HUD</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span className="text-rose-300">⌫ / R</span>
                      <span>Abort / Reset</span>
                    </div>
                  </div>
                  <div className="border-t border-slate-800/80 pt-2.5 text-[11px] italic text-slate-400 leading-snug">
                    {hud.quote}
                  </div>
                </div>
              )}
            </aside>
          )}

          {/* Slim 46px KSP App Launcher Rail */}
          <nav
            aria-label="Flight instruments rail"
            className="pointer-events-auto w-[46px] bg-[#0B0E17]/88 border border-slate-800 rounded-md p-1 flex flex-col gap-1"
          >
            {hud.mode === 'DAILY' && mission.easterEgg && (
              <button
                type="button"
                onClick={() => toggleEdgeApp('SIGNAL')}
                className={`relative w-full py-1.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                  activeEdgeApp === 'SIGNAL'
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : hud.easterEgg.discovered
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/45'
                    : hasUnconvincedInRange
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/70 font-semibold'
                    : 'text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15'
                }`}
                title="Alien Informants & Daily Relic Intel"
              >
                <Radio className="w-3.5 h-3.5" />
                <span className="text-[9px] font-mono tabular-nums leading-none">
                  {hud.easterEgg.discovered
                    ? '✦ OK'
                    : hasUnconvincedInRange
                    ? 'HAIL'
                    : `${hud.easterEgg.cluesDecodedCount}/3`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleEdgeApp('NAV')}
              className={`relative w-full py-1.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                activeEdgeApp === 'NAV'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
              }`}
              title="Target Lock, Transfer Window & Orbital Parameters"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono leading-none">Nav</span>
              {navHasHighlight && activeEdgeApp !== 'NAV' && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleEdgeApp('MISSION')}
              className={`w-full py-1.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                activeEdgeApp === 'MISSION'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
              }`}
              title="Mission Brief, Milestones & Boats Safety"
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono leading-none">Goal</span>
            </button>

            <button
              type="button"
              onClick={onOpenFuelNetwork}
              className="w-full py-1.5 rounded flex flex-col items-center gap-0.5 text-emerald-300/90 hover:text-emerald-200 hover:bg-emerald-500/15 transition-colors"
              title={`Research & Refuel Station Network (${hud.activeStationsCount}/7 active · ${researchPoints} RP)`}
            >
              <Fuel className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono tabular-nums leading-none">
                {hud.mode === 'DAILY' ? `${researchPoints}R` : `${hud.activeStationsCount}/7`}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleGhosts}
              className={`w-full py-1.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                showGhosts && ghostCount > 0
                  ? 'bg-violet-500/25 text-violet-200 border border-violet-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
              }`}
              title="Toggle league and daily ghost trajectories"
            >
              <Ghost className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono tabular-nums leading-none">{ghostCount}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleEdgeApp('CONTROLS')}
              className={`w-full py-1.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                activeEdgeApp === 'CONTROLS'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
              }`}
              title="Flight Controls & Commander Notes"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono leading-none">Keys</span>
            </button>
          </nav>
        </div>
      )}

      {/* =====================================================================
          BOTTOM-CENTER: KSP-STYLE FLIGHT COCKPIT CLUSTER
         ===================================================================== */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[96vw]">
        {/* Contextual Daily Anomaly Signal Bar (Only when Clue 3 Radar active, near relic, or discovered) */}
        {hud.mode === 'DAILY' &&
          hud.easterEgg.active &&
          (hud.easterEgg.discovered || hud.easterEgg.distanceKm !== null) && (
            <div className="pointer-events-auto w-[348px] bg-[#0B0E17]/92 border border-amber-500/50 rounded-md px-3 py-1.5 space-y-1">
              {hud.easterEgg.discovered ? (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-amber-200 truncate">
                    ✦ FOUND: {hud.easterEgg.artifactName}
                  </span>
                  {hud.hasLaunched && !hud.hasLandedEarth && !hud.isExploding && (
                    <button
                      type="button"
                      onClick={onFinishFlight}
                      className="px-2 py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold rounded text-[10px] whitespace-nowrap shrink-0"
                    >
                      Score Now
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                    <span className="text-amber-300 font-semibold flex items-center gap-1">
                      <span>◈</span>
                      <span>{hud.easterEgg.codename}</span>
                    </span>
                    <span className="text-slate-200">
                      SIGNAL {hud.easterEgg.signalStrengthPct}% ·{' '}
                      {formatKmCompact(hud.easterEgg.distanceKm ?? 0)} km
                    </span>
                  </div>
                  <div className="h-1 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-150"
                      style={{ width: `${Math.max(4, hud.easterEgg.signalStrengthPct)}%` }}
                    />
                  </div>
                </>
              )}
            </div>
          )}

        {/* Contextual Thermal Heat Shield Load Bar (Only when heating begins) */}
        {hud.heatLoadPct > 3 && (
          <div className="pointer-events-auto w-[340px] bg-[#0B0E17]/92 border border-amber-500/50 rounded-md px-3 py-1 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="flex items-center gap-1 text-amber-300 font-semibold">
                <Flame className="w-3 h-3" />
                HEAT SHIELD {Math.round(hud.heatLoadPct)}%
              </span>
              <span
                className={
                  hud.heatShieldAligned
                    ? 'text-emerald-400'
                    : 'text-rose-400 font-semibold'
                }
              >
                {hud.heatShieldAligned ? '✓ SHIELD OK' : '▲ TURN RETRO [D]'}
              </span>
            </div>
            <div className="h-1.5 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
              <div
                className={
                  hud.heatLoadPct >= 70
                    ? 'h-full bg-rose-500'
                    : hud.heatLoadPct >= 35
                    ? 'h-full bg-amber-400'
                    : 'h-full bg-orange-400'
                }
                style={{ width: `${Math.min(100, hud.heatLoadPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Contextual Subtle Ascent / Gravity-Turn Cue (Quiet single line, only when no red alert) */}
        {hud.ascentCue && hud.cockpitAlerts.length === 0 && !zenHud && (
          <div className="pointer-events-auto bg-[#0B0E17]/84 border border-slate-800 rounded px-2.5 py-0.5 font-mono tabular-nums text-[10px] flex items-center gap-2">
            <span
              className={
                hud.ascentCue.tone === 'critical'
                  ? 'text-rose-400 font-semibold'
                  : hud.ascentCue.tone === 'warning'
                  ? 'text-amber-300 font-medium'
                  : 'text-cyan-300'
              }
            >
              {hud.ascentCue.label}
            </span>
            <span className="text-slate-500">
              {hud.dynamicPressureQ >= 0.24
                ? `AoA ${hud.aoaDeg}°`
                : Math.abs(hud.crosswindShear) >= 0.22
                ? `Wind ${hud.crosswindShear > 0 ? '→' : '←'}`
                : hud.recommendedPitchDeg !== null
                ? `Pitch ${hud.lunarTiltDeg}°`
                : `Q ${hud.dynamicPressureQ.toFixed(1)}`}
            </span>
          </div>
        )}

        {/* Main Cockpit Row: Core KSP Cluster + Contextual Landing/Touchdown Side Wing */}
        <div className="flex items-end gap-2">
          {/* CORE KSP COCKPIT HOUSING */}
          <div
            className={`pointer-events-auto rounded-lg border px-3 py-2 flex items-center gap-3 transition-colors ${
              zenHud
                ? 'bg-[#0B0E17]/74 border-slate-800/75'
                : 'bg-[#0B0E17]/92 border-slate-800'
            }`}
          >
            {/* LEFT WING: Interactive Vertical Throttle Gauge + SAS Vector Matrix */}
            <div className="flex items-center gap-2.5">
              {/* Interactive Vertical Throttle Gauge */}
              <div className="flex flex-col items-center gap-1 w-9">
                <span className="font-mono tabular-nums text-[10px] text-amber-300 font-semibold leading-none">
                  {Math.round(hud.throttle * 100)}%
                </span>
                <div
                  ref={throttleTrackRef}
                  role="slider"
                  aria-label="Engine throttle"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(hud.throttle * 100)}
                  tabIndex={0}
                  onPointerDown={(e) => {
                    draggingThrottleRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updateThrottleFromPointer(e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (!draggingThrottleRef.current) return;
                    updateThrottleFromPointer(e.clientY);
                  }}
                  onPointerUp={(e) => {
                    draggingThrottleRef.current = false;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  title="Drag or click to adjust Engine Throttle (or hold ↑ / ↓)"
                  className="relative w-4 h-[86px] bg-slate-950 border border-slate-700 rounded-sm overflow-hidden cursor-ns-resize touch-none"
                >
                  {/* Fill */}
                  <div
                    className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-orange-500 to-amber-300 transition-[height] duration-75"
                    style={{ height: `${Math.round(hud.throttle * 100)}%` }}
                  />
                  {/* Tick Marks */}
                  <span className="absolute left-0 right-0 top-1/4 h-px bg-slate-800/80 pointer-events-none" />
                  <span className="absolute left-0 right-0 top-1/2 h-px bg-slate-700/90 pointer-events-none" />
                  <span className="absolute left-0 right-0 top-3/4 h-px bg-slate-800/80 pointer-events-none" />
                </div>
                <span
                  className={`font-mono tabular-nums text-[9px] leading-none ${
                    hud.twr >= 1 ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                  title="Thrust-to-Weight Ratio (must exceed 1.00 to climb against gravity)"
                >
                  {hud.twr.toFixed(1)}x
                </span>
              </div>

              {/* SAS Vector Matrix */}
              <div className="flex flex-col gap-1 w-[86px]">
                <div className="text-[9px] font-mono uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>SAS</span>
                  <span className={hud.sasMode !== 'FREE' ? 'text-cyan-400' : 'text-slate-600'}>
                    {hud.sasMode === 'FREE' ? 'MAN' : 'LOCK'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {SAS_OPTIONS.map((opt) => {
                    const active = hud.sasMode === opt.id;
                    const isWide = opt.id === 'FREE';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.tip}
                        onClick={() => onSetSas(opt.id)}
                        className={`${
                          isWide ? 'col-span-2' : ''
                        } px-1.5 py-1 text-[10px] font-mono rounded border transition-colors whitespace-nowrap flex items-center justify-between ${
                          active
                            ? opt.id === 'RETROGRADE'
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                              : opt.id === 'TARGET'
                              ? 'bg-violet-400 text-slate-950 border-violet-300 font-semibold'
                              : 'bg-cyan-400 text-slate-950 border-cyan-300 font-semibold'
                            : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-slate-100 hover:border-slate-700'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {opt.keyHint && (
                          <span className="text-[9px] opacity-75">{opt.keyHint}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* CENTERPIECE: Speed Readout + 2D Attitude Compass + Ap/Pe Micro-Strip */}
            <div className="flex flex-col items-center gap-1 px-1 border-x border-slate-800/80">
              {/* Velocity Header */}
              <div className="w-[126px] flex flex-col items-center">
                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-[9px] uppercase tracking-wider text-slate-500">SPD</span>
                  <span className="text-sm font-bold text-slate-100 leading-none">
                    {hud.orbit.speed.toFixed(2)}
                  </span>
                  <span className="text-[9px] text-slate-400">km/s</span>
                </div>
                <div
                  className="mt-1 h-1 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800"
                  title={`Orbital velocity ratio (circular ref: ${hud.orbit.vCircular.toFixed(2)} km/s)`}
                >
                  <div
                    className={`h-full transition-all duration-100 ${speedBarColor}`}
                    style={{ width: `${speedBarPct}%` }}
                  />
                </div>
              </div>

              {/* 2D Attitude Compass (KSP Navball) */}
              <AttitudeCompass attitude={hud.attitude} sasMode={hud.sasMode} size={100} />

              {/* Compact Ap / Pe Micro-Strip */}
              <div className="flex items-center gap-2 font-mono tabular-nums text-[10px] text-slate-400 leading-none">
                <span title="Apoapsis (highest orbital point)">
                  <span className="text-sky-400">Ap</span> {formatKmCompact(hud.orbit.apoapsisKm)}
                </span>
                <span className="text-slate-700">·</span>
                <span title="Periapsis (lowest orbital point)">
                  <span className="text-amber-400">Pe</span> {formatKmCompact(hud.orbit.periapsisKm)}
                </span>
              </div>
            </div>

            {/* RIGHT WING: 3-Stage Fuel Stack, Δv & Ship Controls */}
            <div className="flex flex-col justify-between gap-2 w-[184px]">
              {/* 3-Stage Fuel Gauges + Δv */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                  <span className="text-slate-400">
                    {STAGE_CONFIGS[hud.currentStage].shortName}
                  </span>
                  <span
                    className="text-slate-200 font-medium"
                    title={`Remaining Δv per stage: ${hud.stageDeltaV.map((v) => v.toFixed(1)).join(' / ')} km/s`}
                  >
                    Δv {hud.totalDeltaV.toFixed(1)} · {Math.round(hud.totalFuelPct)}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {STAGE_CONFIGS.map((cfg) => {
                    const isSpent = hud.currentStage > cfg.id;
                    const isCurrent = hud.currentStage === cfg.id;
                    const frac = isSpent
                      ? 0
                      : hud.stageMaxFuels[cfg.id] > 0
                      ? (hud.stageFuels[cfg.id] / hud.stageMaxFuels[cfg.id]) * 100
                      : 0;
                    return (
                      <div key={cfg.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[9px] font-mono text-slate-500">
                          <span className={isCurrent ? 'text-cyan-300 font-semibold' : ''}>
                            S{cfg.id + 1}
                          </span>
                          <span className="tabular-nums">{Math.round(frac)}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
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
              </div>

              {/* Stage + Guarded Abort Row */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={hud.currentStage >= 2 || hud.hasLandedEarth}
                  onClick={onStage}
                  title="Decouple current stage early [Space]"
                  className="flex-1 px-2 py-1 text-[11px] font-medium text-slate-100 bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 border border-slate-700/80 rounded flex items-center justify-between transition-colors whitespace-nowrap"
                >
                  <span className="flex items-center gap-1">
                    <Layers className="w-3 h-3 text-cyan-400" />
                    Stage
                  </span>
                  <span className="font-mono text-[9px] text-slate-400">SPC</span>
                </button>

                {hud.lesArmed && !hud.lesActive && (
                  <button
                    type="button"
                    onClick={onAbort}
                    title="Emergency Launch Escape System (LES) [Backspace]"
                    className="px-2 py-1 text-[11px] font-semibold text-rose-200 bg-rose-950/85 hover:bg-rose-900 border border-rose-500/65 rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    <AlertTriangle className="w-3 h-3 text-rose-400" />
                    <span>LES</span>
                  </button>
                )}

                {hud.lesActive && (
                  <span className="px-2 py-1 text-[10px] font-mono font-semibold text-amber-200 bg-amber-950/85 border border-amber-400/70 rounded whitespace-nowrap shrink-0">
                    ▲ LES
                  </span>
                )}
              </div>

              {/* Compact Ship Actions: Legs, Chutes, Score, Reset */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onToggleLegs}
                  title="Toggle Landing Legs [L]"
                  className={`flex-1 px-1.5 py-1 text-[10px] font-medium rounded border flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    hud.landingLegsDeployed
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                      : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Flag className="w-3 h-3" />
                  <span>{hud.landingLegsDeployed ? 'Legs ✓' : 'Legs'}</span>
                </button>

                <button
                  type="button"
                  disabled={!canDeployChutes}
                  onClick={onDeployChutes}
                  title="Deploy Parachutes [P]"
                  className={`flex-1 px-1.5 py-1 text-[10px] font-medium rounded border flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    canDeployChutes
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold hover:bg-amber-300'
                      : 'bg-slate-900/70 text-slate-500 border-slate-800/80 disabled:opacity-45'
                  }`}
                >
                  <Umbrella className="w-3 h-3" />
                  <span>Chute</span>
                </button>

                {hud.hasLaunched && !hud.hasLandedEarth && !hud.isExploding && (
                  <button
                    type="button"
                    onClick={onFinishFlight}
                    title="End and score your flight now"
                    className="px-2 py-1 text-[10px] font-medium text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    Score
                  </button>
                )}

                <button
                  type="button"
                  onClick={onResetFlight}
                  title="Reset to Launchpad [R]"
                  className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 rounded transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* CONTEXTUAL LANDING RADAR WING (Only during planetary/lunar descent!) */}
          {hud.lunarRadarActive && (
            <div className="pointer-events-auto w-[196px] bg-[#0B0E17]/92 border border-violet-500/45 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setLandingGuideMinimized((v) => !v)}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-left hover:bg-slate-800/50 transition-colors"
              >
                <span className="text-[11px] font-semibold text-violet-200">
                  {hud.landingTargetName} Radar
                </span>
                <span className="flex items-center gap-1 text-[10px] font-mono tabular-nums text-slate-400">
                  <span
                    className={
                      hud.orbit.speed < safeSpd &&
                      hud.lunarTiltDeg < safeTilt &&
                      hud.landingLegsDeployed
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }
                  >
                    {hud.orbit.speed < safeSpd &&
                    hud.lunarTiltDeg < safeTilt &&
                    hud.landingLegsDeployed
                      ? 'SAFE'
                      : `${hud.orbit.speed.toFixed(2)}`}
                  </span>
                  {landingGuideMinimized ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {!landingGuideMinimized && (
                <div className="px-2.5 pb-2 space-y-1.5 border-t border-slate-800/80 pt-1.5">
                  <div
                    className={`font-mono text-[10px] font-semibold leading-tight ${
                      hud.orbit.speed < safeSpd &&
                      hud.lunarTiltDeg < safeTilt &&
                      hud.landingLegsDeployed
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {hud.orbit.speed >= safeSpd
                      ? '▲ Brake [D] + Burn [↑]'
                      : !hud.landingLegsDeployed
                      ? '▲ Extend Legs [L]'
                      : hud.lunarTiltDeg >= safeTilt
                      ? '▲ Stand Level [W]'
                      : '✓ Safe to Touch Down'}
                  </div>

                  <div className="grid grid-cols-2 gap-1 font-mono tabular-nums bg-[#07090E]/90 border border-slate-800 rounded p-1.5 text-[10px]">
                    <div>
                      <span className="text-[9px] text-slate-500 block">Spd &lt;{safeSpd.toFixed(2)}</span>
                      <span
                        className={`font-semibold ${
                          hud.orbit.speed < safeSpd ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {hud.orbit.speed.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-500 block">Tilt &lt;{safeTilt}°</span>
                      <span
                        className={`font-semibold ${
                          hud.lunarTiltDeg < safeTilt ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {hud.lunarTiltDeg}°
                      </span>
                    </div>
                  </div>

                  {/* Quick Slow-Mo Speed Row */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { label: '0.25x', idx: SLOW_MO_QUARTER_INDEX, val: 0.25 },
                        { label: '0.5x', idx: SLOW_MO_HALF_INDEX, val: 0.5 },
                        { label: '1x', idx: NORMAL_WARP_INDEX, val: 1 },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => onSetTimeWarp(opt.idx)}
                        className={`py-0.5 text-[10px] font-mono rounded transition-colors ${
                          hud.timeWarp === opt.val
                            ? opt.val < 1
                              ? 'bg-violet-400 text-slate-950 font-semibold'
                              : 'bg-cyan-500 text-slate-950 font-semibold'
                            : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CONTEXTUAL TOUCHDOWN WING (Only when landed on a world!) */}
          {hud.landedBodyName && (
            <div className="pointer-events-auto w-[196px] bg-[#0B0E17]/94 border border-emerald-500/55 rounded-lg p-2.5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-300">
                ✓ Landed on {hud.landedBodyName}
              </div>
              <div className="text-[10px] text-slate-400 leading-snug">
                Flag planted! Hold [↑] to lift off, or score your flight now.
              </div>
              <button
                type="button"
                onClick={onFinishFlight}
                className="w-full py-1.5 text-xs font-semibold bg-emerald-400 text-slate-950 rounded hover:bg-emerald-300 transition-colors"
              >
                Score Mission
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
