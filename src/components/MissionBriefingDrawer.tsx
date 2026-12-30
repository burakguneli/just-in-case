import { Radio, X } from 'lucide-react';
import type { DailyMission, FlightMode } from '../types/game';
import type { SponsorConfig } from '../sim/sponsors';
import { ATMO_HEIGHT } from '../sim/solarSystem';
import { AdSlot } from './AdSlot';

interface MissionBriefingDrawerProps {
  mission: DailyMission;
  mode: FlightMode;
  dailyAttemptsUsed: number;
  maxDailyAttempts: number;
  bestDailyScoreToday: number | null;
  cluesDecodedCount?: number;
  eggDiscovered?: boolean;
  sponsor?: SponsorConfig;
  onOpenSignalDecoder?: () => void;
  onStartDaily: () => void;
  onStartSandbox: () => void;
  onOpenSponsorModal?: () => void;
  onClose: () => void;
}

export function MissionBriefingDrawer({
  mission,
  mode,
  dailyAttemptsUsed,
  maxDailyAttempts,
  bestDailyScoreToday,
  cluesDecodedCount = 0,
  eggDiscovered = false,
  sponsor,
  onOpenSignalDecoder,
  onStartDaily,
  onStartSandbox,
  onOpenSponsorModal,
  onClose,
}: MissionBriefingDrawerProps) {
  return (
    <aside className="absolute inset-y-0 right-0 z-30 w-full max-w-[440px] bg-[#0B0E17]/96 border-l border-slate-800 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-400 font-mono">
            Daily Flight #{mission.missionNumber} · {mission.dateKey} UTC
          </div>
          <h2 className="font-display text-lg font-bold text-slate-100 mt-0.5">
            {mission.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 transition-colors"
          aria-label="Close briefing"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Briefing Prose */}
        <div className="space-y-2">
          <p className="text-sm text-slate-200 leading-relaxed">{mission.briefing}</p>
          <p className="text-xs text-slate-400 italic leading-relaxed">
            Flight Director Note: {mission.hadfieldTip}
          </p>
        </div>

        {/* Daily Conditions Grid */}
        <div className="grid grid-cols-3 gap-2.5 border-y border-slate-800/90 py-4">
          <div>
            <div className="text-[11px] text-slate-400">Deep-Space Fuel</div>
            <div className="font-mono tabular-nums text-sm font-semibold text-slate-100 mt-0.5">
              {Math.round(mission.fuelMultiplier * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Intel Tips</div>
            <div className="font-mono tabular-nums text-sm font-semibold text-amber-300 mt-0.5">
              {eggDiscovered ? '✦ Found' : `${cluesDecodedCount} / 3`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Today&apos;s Best</div>
            <div className="font-mono tabular-nums text-sm font-semibold text-cyan-300 mt-0.5">
              {bestDailyScoreToday !== null ? `${bestDailyScoreToday} pts` : '—'}
            </div>
          </div>
        </div>

        {/* Grumpy Alien Informant Chain Callout */}
        {mission.easterEgg && (
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                3 Roaming Alien Informants
              </span>
              <span className="font-mono text-[10px] text-emerald-300/90">
                {cluesDecodedCount}/3 Tips Extracted
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Three famously grumpy alien captains are drifting across the Solar System holding today&apos;s relic coordinates (<strong className="text-slate-100">Body → Altitude → Live Radar</strong>). Fly into comms range of{' '}
              <strong className="text-emerald-200">
                {mission.alienShips?.[0]?.captainName ?? 'Informant 01'}
              </strong>{' '}
              near <strong className="text-slate-100">{mission.alienShips?.[0]?.bodyName ?? 'Earth'}</strong>, charm them in live chat, and follow the chain — or hunt blind for the full +250 Intel Mastery bonus.
            </p>
            {onOpenSignalDecoder && (
              <button
                type="button"
                onClick={onOpenSignalDecoder}
                className="w-full min-h-[40px] py-1.5 text-xs font-semibold bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-md transition-colors flex items-center justify-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Open Alien Comms</span>
              </button>
            )}
          </div>
        )}

        {/* Scoring Rubric */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">Daily Scoring (1,000 pts max)</h3>
            <span className="text-[11px] font-mono text-slate-400">
              Attempts: {Math.min(dailyAttemptsUsed, maxDailyAttempts)}/{maxDailyAttempts}
            </span>
          </div>
          <div className="space-y-2">
            {mission.objectives.map((obj) => (
              <div
                key={obj.id}
                className="flex items-center justify-between text-xs bg-[#111827]/70 border border-slate-800/80 rounded-md px-3 py-2"
              >
                <span className="text-slate-300">{obj.label}</span>
                <span className="font-mono tabular-nums text-cyan-300">{obj.points} pts</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Your best score across 3 official attempts counts for today&apos;s Global Board and your Private Leagues (finding the relic on Attempt 1 earns a +25 first-try bonus).
          </p>
        </div>

        {/* Plain-English Flight Guide for New Pilots */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-200">How Rocket Flight Works (No Jargon)</h3>
          <div className="space-y-2 text-xs text-slate-300 leading-relaxed bg-[#111827]/70 border border-slate-800/80 rounded-lg p-3.5">
            <p>
              <strong className="text-slate-100">3 Rocket Parts (Stages):</strong> Your rocket starts heavy with{' '}
              <span className="text-cyan-300">Side Boosters</span>, a <span className="text-cyan-300">Main Tank</span>, and a{' '}
              <span className="text-cyan-300">Moon Lander</span>. Empty tanks separate automatically to shed dead weight, or press <span className="font-mono text-amber-300">Space</span> to decouple early.
            </p>
            <p>
              <strong className="text-slate-100">Periapsis (Pe) &amp; Apoapsis (Ap):</strong>{' '}
              <span className="text-amber-300">Periapsis (Pe)</span> is the lowest point of your orbit and{' '}
              <span className="text-sky-300">Apoapsis (Ap)</span> is the highest point. You are safely in Earth orbit once your Periapsis stays above the blue atmosphere ring ({ATMO_HEIGHT.toLocaleString()}+ km).
            </p>
            <p>
              <strong className="text-slate-100">Auto-Steer &amp; Solar System:</strong> Press <span className="font-mono text-cyan-300">A</span> (Forward) to raise Apoapsis, <span className="font-mono text-amber-300">D</span> (Brake) to lower Periapsis or land, <span className="font-mono text-cyan-300">W</span> (Level) to stand upright, and <span className="font-mono text-amber-300">M</span> to explore the Sun and all 8 planets.
            </p>
          </div>
        </div>

        {/* Mobile Touch Controls Summary */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-200">Touch Controls (Phone &amp; Tablet)</h3>
          <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-300 bg-[#111827]/70 border border-slate-800/80 rounded-lg p-3">
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Left Thumb</span>
              <span className="text-right">Steer ← / → &amp; SAS (Pro / Ret / Lvl / Tgt)</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Right Thumb</span>
              <span className="text-right">Tap IGNITE / ENG ON toggle, slide Throttle, tap Stage / Legs / Chutes</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Time Warp</span>
              <span className="text-right">One-tap − / 1x / + Time Warp &amp; Slow-Mo right on screen</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Space Canvas</span>
              <span className="text-right">Pinch to zoom · Drag to pan · Works in Portrait &amp; Landscape</span>
            </div>
          </div>
        </div>

        {/* Flight Controls Manual */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-200">Keyboard Controls</h3>
          <div className="grid grid-cols-1 gap-1.5 text-xs font-mono text-slate-300">
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Fire Main Engine / Reverse RCS</span>
              <span>↑ / ↓</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Turn Rocket Left / Right</span>
              <span>← / →</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Engine Power Up / Down / Full / Off</span>
              <span>Shift / Ctrl / Z / X</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Auto-Steer Forward / Brake / Level</span>
              <span>A / D / W</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Drop Stage Early / Moon Legs / Chutes</span>
              <span>Space / L / P</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Slow-Mo (0.5x / 0.25x) / Fast-Forward</span>
              <span>S / , .</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-400">Solar System Map / Focus Ship / Reset</span>
              <span>M / C / R</span>
            </div>
          </div>
        </div>

        {/* Non-blocking Sponsored Placement */}
        <AdSlot placement="briefing" sponsor={sponsor} onOpenSponsorModal={onOpenSponsorModal} />

        {/* Attribution */}
        <p className="text-xs text-slate-400 italic leading-relaxed">
          Inspired by Chris Hadfield&apos;s &ldquo;An Astronaut&apos;s Guide to Life on Earth&rdquo; — simulating orbital mechanics, staging, and lunar return, just in case.
        </p>
      </div>

      {/* Footer Actions */}
      <div className="p-4 pb-safe border-t border-slate-800 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onStartDaily}
          className={`flex-1 min-h-[44px] py-2.5 text-xs font-semibold rounded-md transition-colors ${
            mode === 'DAILY'
              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
              : 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/30'
          }`}
        >
          Launch Daily Flight
        </button>
        <button
          type="button"
          onClick={onStartSandbox}
          className="px-4 min-h-[44px] py-2.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
        >
          Sandbox Mode
        </button>
      </div>
    </aside>
  );
}
