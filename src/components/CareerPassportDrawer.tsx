import { useEffect, useState } from 'react';
import {
  Check,
  Compass,
  Crosshair,
  FlaskConical,
  Fuel,
  Lock,
  Rocket,
  Shield,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  CelestialBodyId,
  FlightKitId,
  FlightMode,
  FuelStationId,
  ResearchTechId,
  UserProgression,
} from '../types/game';
import {
  CAREER_CONTRACTS,
  FLIGHT_KITS,
  PASSPORT_WORLDS,
  countCodexStats,
  countPassportStamps,
  getPilotRank,
  isKitUnlocked,
} from '../sim/careerProgression';
import {
  FUEL_STATIONS,
  RESEARCH_TECHS,
  canUnlockStation,
  canUnlockTech,
} from '../sim/fuelStations';
import { ALIEN_PERSONAS } from '../sim/alienPersonas';
import { CharacterPortrait } from './CharacterPortrait';

export type CareerDrawerTab = 'CONTRACTS' | 'FUEL_NETWORK' | 'PASSPORT' | 'CODEX';
type CodexFilter = 'ALL' | 'HUMAN' | 'ALIEN' | 'MET';

interface CareerPassportDrawerProps {
  progression: UserProgression;
  mode: FlightMode;
  activeContractId: string | null;
  activeKitId: FlightKitId;
  targetBodyId: CelestialBodyId | null;
  targetStationId: FuelStationId | null;
  initialTab?: CareerDrawerTab;
  onStartContract: (contractId: string) => void;
  onSelectKit: (kitId: FlightKitId) => void;
  onSelectTarget: (bodyId: CelestialBodyId) => void;
  onSelectStationTarget: (stationId: FuelStationId) => void;
  onUnlockStation: (stationId: FuelStationId) => void;
  onUnlockTech: (techId: ResearchTechId) => void;
  onStartSandbox: () => void;
  onClose: () => void;
}

export function CareerPassportDrawer({
  progression,
  mode,
  activeContractId,
  activeKitId,
  targetBodyId,
  targetStationId,
  initialTab = 'CONTRACTS',
  onStartContract,
  onSelectKit,
  onSelectTarget,
  onSelectStationTarget,
  onUnlockStation,
  onUnlockTech,
  onStartSandbox,
  onClose,
}: CareerPassportDrawerProps) {
  const [tab, setTab] = useState<CareerDrawerTab>(initialTab);
  const [codexFilter, setCodexFilter] = useState<CodexFilter>('ALL');
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const earnedStamps = countPassportStamps(progression.passport);
  const rank = getPilotRank(progression);
  const completedCount = progression.completedContractIds.length;
  const deployedCount = progression.unlockedStationIds.length;
  const codexStats = countCodexStats(progression.codex ?? {});
  const humanCount = ALIEN_PERSONAS.filter((p) => p.originType === 'HUMAN').length;
  const alienCount = ALIEN_PERSONAS.length - humanCount;

  const filteredPersonas = ALIEN_PERSONAS.filter((persona) => {
    if (codexFilter === 'HUMAN') return persona.originType === 'HUMAN';
    if (codexFilter === 'ALIEN') return persona.originType === 'ALIEN';
    if (codexFilter === 'MET') return Boolean(progression.codex?.[persona.id]);
    return true;
  });

  const selectedPersona = selectedPersonaId
    ? ALIEN_PERSONAS.find((p) => p.id === selectedPersonaId) ?? null
    : null;
  const selectedCodexEntry = selectedPersona ? progression.codex?.[selectedPersona.id] ?? null : null;

  return (
    <aside className="absolute inset-y-0 right-0 z-30 w-full max-w-[492px] bg-[#0B0E17]/96 border-l border-slate-800 flex flex-col">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-400 font-mono tabular-nums truncate">
            {rank.title} · <span className="text-emerald-300 font-semibold">{progression.researchPoints.toLocaleString()} RP</span> · {codexStats.met}/{codexStats.total} Crew
          </div>
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-100 mt-0.5 truncate">
            Career, Passport &amp; Crew Codex
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 transition-colors shrink-0"
          aria-label="Close career drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 4-Tab Bar (stacks icon cleanly above label on narrow phones, horizontal on sm+) */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-[#0F1422] shrink-0">
        <button
          type="button"
          onClick={() => setTab('CONTRACTS')}
          className={`min-h-[48px] sm:min-h-[42px] px-1 py-1 sm:py-0 text-[10px] sm:text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 border-b-2 transition-colors whitespace-nowrap ${
            tab === 'CONTRACTS'
              ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Rocket className="w-3.5 h-3.5 shrink-0" />
          <span className="flex items-center gap-0.5">
            <span>Contracts</span>
            <span className="font-mono text-[9px] sm:text-[10px] opacity-80">{completedCount}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('FUEL_NETWORK')}
          className={`min-h-[48px] sm:min-h-[42px] px-1 py-1 sm:py-0 text-[10px] sm:text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 border-b-2 transition-colors whitespace-nowrap ${
            tab === 'FUEL_NETWORK'
              ? 'border-emerald-400 text-emerald-200 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Fuel className="w-3.5 h-3.5 shrink-0" />
          <span className="flex items-center gap-0.5">
            <span>Fuel Net</span>
            <span className="font-mono text-[9px] sm:text-[10px] opacity-80">{deployedCount}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('PASSPORT')}
          className={`min-h-[48px] sm:min-h-[42px] px-1 py-1 sm:py-0 text-[10px] sm:text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 border-b-2 transition-colors whitespace-nowrap ${
            tab === 'PASSPORT'
              ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span className="flex items-center gap-0.5">
            <span>Passport</span>
            <span className="font-mono text-[9px] sm:text-[10px] opacity-80">{earnedStamps}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('CODEX')}
          className={`min-h-[48px] sm:min-h-[42px] px-1 py-1 sm:py-0 text-[10px] sm:text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 border-b-2 transition-colors whitespace-nowrap ${
            tab === 'CODEX'
              ? 'border-amber-400 text-amber-200 bg-amber-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span className="flex items-center gap-0.5">
            <span>Codex</span>
            <span className="font-mono text-[9px] sm:text-[10px] opacity-80">
              {codexStats.met}/{codexStats.total}
            </span>
          </span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 sm:space-y-5">
        {/* Pilot Rank & Research Points Progress Strip */}
        <div className="bg-[#111827]/80 border border-slate-800 rounded-md p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-100">{rank.title}</span>
            <span className="font-mono tabular-nums text-emerald-300 font-semibold flex items-center gap-1">
              <FlaskConical className="w-3.5 h-3.5" />
              {progression.researchPoints.toLocaleString()} RP
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${rank.progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
            <span>Lifetime Research: {progression.totalResearchEarned.toLocaleString()} RP</span>
            <span>
              Kit: {mode === 'DAILY' ? 'Standard (Daily)' : FLIGHT_KITS.find((k) => k.id === activeKitId)?.shortName}
            </span>
          </div>
        </div>

        {tab === 'FUEL_NETWORK' ? (
          <>
            {/* Research Lab Explainer */}
            <div className="bg-[#0F172A]/80 border border-emerald-500/30 rounded-md p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-200 flex items-center justify-between">
                <span>Solar System Refuel Network</span>
                <span className="font-mono text-[11px] text-slate-400">Career &amp; Sandbox</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Every flight earns Research Points (RP) from altitude telemetry, orbits, landings, and contracts. Invest RP to deploy orbital docking depots and surface fuel pads outward from Earth. Daily Leagues remain station-free for fair ranking.
              </p>
            </div>

            {/* 7 Expandable Fuel Stations */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5 text-emerald-400" />
                  Fuel Depots &amp; Surface Outposts
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {deployedCount}/{FUEL_STATIONS.length} Active
                </span>
              </div>
              <div className="space-y-2.5">
                {FUEL_STATIONS.map((station) => {
                  const deployed = progression.unlockedStationIds.includes(station.id);
                  const check = canUnlockStation(station.id, progression);
                  const isLockedTarget = targetStationId === station.id;

                  return (
                    <div
                      key={station.id}
                      className={`rounded-md border p-3.5 space-y-2 ${
                        deployed
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : check.ok
                          ? 'bg-[#111827]/85 border-cyan-500/40'
                          : 'bg-[#0D111C]/75 border-slate-800/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wide text-slate-400">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: station.accentColor }}
                            />
                            <span>
                              {station.bodyId} · {station.kind === 'ORBITAL' ? `Orbit ${station.orbitAltitudeKm?.toLocaleString()} km` : 'Surface Pad'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-100 mt-0.5 flex items-center gap-1.5">
                            {deployed && <span className="text-emerald-400 font-mono">✓</span>}
                            <span>{station.name}</span>
                          </div>
                        </div>

                        {deployed ? (
                          mode !== 'DAILY' ? (
                            <button
                              type="button"
                              onClick={() => onSelectStationTarget(station.id)}
                              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded border flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                isLockedTarget
                                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                  : 'bg-slate-800 text-emerald-200 border-emerald-500/40 hover:bg-slate-700'
                              }`}
                            >
                              <Crosshair className="w-3 h-3" />
                              {isLockedTarget ? 'Locked' : 'Lock Nav'}
                            </button>
                          ) : (
                            <span className="px-2 py-1 text-[10px] font-mono font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 rounded whitespace-nowrap shrink-0">
                              DEPLOYED
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!check.ok}
                            onClick={() => onUnlockStation(station.id)}
                            className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded border whitespace-nowrap shrink-0 transition-colors ${
                              check.ok
                                ? 'bg-emerald-400 text-slate-950 border-emerald-300 hover:bg-emerald-300'
                                : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                            }`}
                          >
                            Deploy · {station.costRp} RP
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {station.description}
                      </p>

                      {!deployed && check.reason && (
                        <div className="text-[10px] font-mono text-amber-300/85 flex items-center gap-1">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>{check.reason}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3 Network Hardware Upgrades */}
            <section className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                  Docking &amp; Transfer Tech
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {progression.unlockedTechIds.length}/{RESEARCH_TECHS.length} Researched
                </span>
              </div>

              <div className="space-y-2">
                {RESEARCH_TECHS.map((tech) => {
                  const owned = progression.unlockedTechIds.includes(tech.id);
                  const check = canUnlockTech(tech.id, progression);

                  return (
                    <div
                      key={tech.id}
                      className={`rounded-md border p-3 space-y-1.5 ${
                        owned
                          ? 'bg-cyan-950/20 border-cyan-500/40'
                          : check.ok
                          ? 'bg-[#111827]/85 border-slate-700'
                          : 'bg-[#0D111C]/75 border-slate-800/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                            {owned && <Check className="w-3.5 h-3.5 text-cyan-300" />}
                            <span>{tech.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-cyan-300/90 mt-0.5">
                            {tech.effectBadge}
                          </div>
                        </div>

                        {owned ? (
                          <span className="px-2 py-1 text-[10px] font-mono font-semibold text-cyan-300 bg-cyan-500/15 border border-cyan-500/35 rounded whitespace-nowrap shrink-0">
                            ACTIVE
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!check.ok}
                            onClick={() => onUnlockTech(tech.id)}
                            className={`px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded border whitespace-nowrap shrink-0 transition-colors ${
                              check.ok
                                ? 'bg-cyan-400 text-slate-950 border-cyan-300 hover:bg-cyan-300'
                                : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                            }`}
                          >
                            Research · {tech.costRp} RP
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {tech.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : tab === 'CONTRACTS' ? (
          <>
            {/* Flight Kits Section */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  Flight Kits (Career &amp; Sandbox)
                </h3>
                <span className="text-[11px] text-slate-400">Daily uses Standard</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {FLIGHT_KITS.map((kit) => {
                  const unlocked = isKitUnlocked(kit.id, progression);
                  const selected = progression.activeKitId === kit.id;
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectKit(kit.id)}
                      className={`text-left p-3 rounded-md border transition-colors ${
                        selected
                          ? 'bg-cyan-500/15 border-cyan-400/70'
                          : unlocked
                          ? 'bg-[#111827]/70 border-slate-800 hover:border-slate-600'
                          : 'bg-[#0D111C]/70 border-slate-800/60 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                          {unlocked ? (
                            selected ? (
                              <Check className="w-3.5 h-3.5 text-cyan-300" />
                            ) : (
                              <span className="font-mono text-slate-500">○</span>
                            )
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                          )}
                          {kit.name}
                        </span>
                        <span className="text-[11px] font-mono text-cyan-300">
                          {selected ? 'EQUIPPED' : unlocked ? 'READY' : kit.unlockRequirement}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{kit.description}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 10 Progressive Career Contracts */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">Mission Ladder</h3>
                <span className="text-[11px] text-slate-400">+75 RP grant on first completion</span>
              </div>
              <div className="space-y-2.5">
                {CAREER_CONTRACTS.map((contract) => {
                  const done = progression.completedContractIds.includes(contract.id);
                  const isActive = mode === 'CAREER' && activeContractId === contract.id;
                  return (
                    <div
                      key={contract.id}
                      className={`rounded-md border p-3.5 space-y-2.5 ${
                        isActive
                          ? 'bg-cyan-500/10 border-cyan-400/70'
                          : done
                          ? 'bg-emerald-950/20 border-emerald-500/30'
                          : 'bg-[#111827]/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400">
                            CONTRACT {String(contract.order).padStart(2, '0')} · {contract.subtitle}
                          </div>
                          <div className="text-sm font-semibold text-slate-100 mt-0.5 flex items-center gap-1.5">
                            {done && <span className="text-emerald-400 font-mono">✓</span>}
                            {contract.title}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartContract(contract.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                              : 'bg-slate-800 text-cyan-200 border border-slate-700 hover:border-cyan-400/60 hover:bg-slate-700'
                          }`}
                        >
                          {isActive ? 'Relaunch' : done ? 'Refly' : 'Launch'}
                        </button>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{contract.briefing}</p>

                      <div className="space-y-1 pt-1 border-t border-slate-800/70">
                        {contract.objectives.map((obj) => (
                          <div key={obj.id} className="flex items-center gap-2 text-[11px] text-slate-300">
                            <span className={`font-mono ${done ? 'text-emerald-400' : 'text-slate-500'}`}>
                              {done ? '✓' : '○'}
                            </span>
                            <span>{obj.label}</span>
                          </div>
                        ))}
                      </div>

                      {contract.unlockLabel && (
                        <div className="text-[11px] font-mono text-amber-300/90">
                          Unlock: {contract.unlockLabel}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : tab === 'PASSPORT' ? (
          /* Planet Passport Grid */
          <section className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Stamps &amp; discovery RP earned across Daily, Career &amp; Sandbox</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {PASSPORT_WORLDS.map((world) => {
                const stamp = progression.passport[world.id] ?? {
                  flyby: false,
                  orbit: false,
                  landed: false,
                  flagged: false,
                };
                const isTarget = !targetStationId && targetBodyId === world.id;
                return (
                  <div
                    key={world.id}
                    className="bg-[#111827]/75 border border-slate-800 rounded-md p-3 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: world.accent }}
                        />
                        <div>
                          <div className="text-sm font-semibold text-slate-100">{world.name}</div>
                          <div className="text-[11px] text-slate-400">{world.subtitle}</div>
                        </div>
                      </div>
                      {world.id !== 'earth' && (
                        <button
                          type="button"
                          onClick={() => onSelectTarget(world.id)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded border flex items-center gap-1 transition-colors ${
                            isTarget
                              ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
                          }`}
                        >
                          <Crosshair className="w-3 h-3" />
                          {isTarget ? 'Locked' : 'Lock Target'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono">
                      <div
                        className={`px-2 py-1 rounded border text-center ${
                          stamp.flyby
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500'
                        }`}
                      >
                        {stamp.flyby ? '✓' : '○'} Flyby
                      </div>
                      <div
                        className={`px-2 py-1 rounded border text-center ${
                          stamp.orbit
                            ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500'
                        }`}
                      >
                        {stamp.orbit ? '✓' : '○'} Orbit
                      </div>
                      <div
                        className={`px-2 py-1 rounded border text-center ${
                          !world.landable
                            ? 'bg-slate-900/30 border-slate-800/40 text-slate-600'
                            : stamp.landed
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500'
                        }`}
                      >
                        {!world.landable ? '—' : stamp.landed ? '✓ Land' : '○ Land'}
                      </div>
                      <div
                        className={`px-2 py-1 rounded border text-center ${
                          !world.landable
                            ? 'bg-slate-900/30 border-slate-800/40 text-slate-600'
                            : stamp.flagged
                            ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500'
                        }`}
                      >
                        {!world.landable ? '—' : stamp.flagged ? '✓ Flag' : '○ Flag'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          /* Crew Codex Tab (36 Space Travelers) */
          <section className="space-y-4">
            {/* Collection Progress Summary */}
            <div className="bg-[#0F172A]/85 border border-amber-500/30 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Deep-Space Crew Codex
                </span>
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {codexStats.met}/{codexStats.total} Met
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${Math.round((codexStats.met / codexStats.total) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                <span>{codexStats.convinced} Won Over</span>
                <span>{codexStats.requestsSolved} Personal Requests Solved</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Hail captains orbiting the Solar System during Daily expeditions to record their portraits, origins, and shipboard requests here.
              </p>
            </div>

            {/* Segmented Filter Controls */}
            <div className="grid grid-cols-2 min-[420px]:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${ALIEN_PERSONAS.length})` },
                  { id: 'HUMAN', label: `Humans (${humanCount})` },
                  { id: 'ALIEN', label: `Aliens (${alienCount})` },
                  { id: 'MET', label: `Met (${codexStats.met})` },
                ] as { id: CodexFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCodexFilter(item.id)}
                  className={`min-h-[40px] sm:min-h-[34px] px-2 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap ${
                    codexFilter === item.id
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 font-semibold'
                      : 'bg-[#111827]/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Inline Selected Met Character Dossier */}
            {selectedPersona && selectedCodexEntry && (
              <div className="bg-[#111827] border border-cyan-500/45 rounded-md p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CharacterPortrait
                      portrait={selectedPersona.portrait}
                      originType={selectedPersona.originType}
                      accentColor={selectedPersona.accentColor}
                      mood={selectedCodexEntry.convinced ? 95 : 55}
                      convinced={selectedCodexEntry.convinced}
                      requestSolved={selectedCodexEntry.requestSolved}
                      size="lg"
                      label={`Codex portrait of ${selectedPersona.captainName}`}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                        [{selectedPersona.callsign}] · {selectedPersona.originType === 'HUMAN' ? 'Human' : 'Alien'}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                        {selectedPersona.captainName}
                      </h3>
                      <div className="text-[11px] text-cyan-300">
                        {selectedPersona.originLabel}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {selectedPersona.shipName} · {selectedPersona.speciesTitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPersonaId(null)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 shrink-0"
                    aria-label="Close character dossier"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{selectedPersona.bio}</p>

                <div className="bg-[#0B0F19] border border-slate-800 rounded p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-amber-300 font-semibold">
                      Personal Request · {selectedPersona.personalRequest.topic}
                    </span>
                    <span
                      className={
                        selectedCodexEntry.requestSolved ? 'text-emerald-300' : 'text-slate-500'
                      }
                    >
                      {selectedCodexEntry.requestSolved ? '★ Solved' : '○ Open'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {selectedPersona.personalRequest.hintLabel}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 pt-1 border-t border-slate-800/80">
                  <span>
                    Status: {selectedCodexEntry.convinced ? '✓ Won Over' : '● Met on Radio'} · Hailed{' '}
                    {selectedCodexEntry.timesMet}×
                  </span>
                  <span>First Met: {selectedCodexEntry.firstMetDate}</span>
                </div>
              </div>
            )}

            {/* 3-Column Roster Grid */}
            {filteredPersonas.length === 0 ? (
              <div className="bg-[#111827]/60 border border-slate-800 rounded-md p-6 text-center space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">No travelers met yet</div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Fly a Daily Mission and hail the orbiting captain near Earth or Moon to record your first entry.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 min-[400px]:grid-cols-3 gap-2">
                {filteredPersonas.map((persona) => {
                  const entry = progression.codex?.[persona.id];
                  const isMet = Boolean(entry);
                  const isSelected = selectedPersonaId === persona.id;

                  return (
                    <button
                      key={persona.id}
                      type="button"
                      disabled={!isMet}
                      onClick={() => setSelectedPersonaId(isSelected ? null : persona.id)}
                      className={`p-2 rounded-md border flex flex-col items-center text-center gap-1.5 transition-colors ${
                        !isMet
                          ? 'bg-[#0B0F19]/60 border-slate-800/70 opacity-75 cursor-default'
                          : isSelected
                          ? 'bg-cyan-500/15 border-cyan-400/75'
                          : entry.convinced
                          ? 'bg-emerald-950/20 border-emerald-500/35 hover:border-emerald-400/70'
                          : 'bg-[#111827]/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="relative">
                        <CharacterPortrait
                          portrait={persona.portrait}
                          originType={persona.originType}
                          accentColor={persona.accentColor}
                          mood={entry?.convinced ? 95 : 55}
                          convinced={Boolean(entry?.convinced)}
                          requestSolved={Boolean(entry?.requestSolved)}
                          locked={!isMet}
                          size="sm"
                          label={isMet ? persona.captainName : 'Unidentified traveler'}
                        />
                        {isMet && entry.requestSolved && (
                          <span
                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center"
                            title="Personal request solved"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="w-full min-w-0">
                        <div className="text-[11px] font-semibold text-slate-100 truncate">
                          {isMet ? persona.captainName : 'Unknown Signal'}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {isMet
                            ? persona.originLabel
                            : `${persona.originType === 'HUMAN' ? 'Human' : 'Alien'} · ???`}
                        </div>
                        {isMet && (
                          <div className="text-[9px] font-mono mt-0.5 text-emerald-300/90 truncate">
                            {entry.convinced ? '✓ Won Over' : '● Met'}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 pb-safe border-t border-slate-800 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onStartSandbox}
          className="flex-1 min-h-[44px] py-2.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
        >
          Free Flight Sandbox (With Stations &amp; Kit)
        </button>
      </div>
    </aside>
  );
}
