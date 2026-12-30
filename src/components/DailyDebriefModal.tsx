import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Compass,
  Copy,
  FlaskConical,
  Fuel,
  Ghost,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { FlightSummary, UserProfileDoc } from '../types/game';
import { buildShareCardText } from '../sim/dailyMission';
import type { SponsorConfig } from '../sim/sponsors';
import { AdSlot } from './AdSlot';

interface DailyDebriefModalProps {
  summary: FlightSummary;
  pilotProfile: UserProfileDoc | null;
  activeLeagueName?: string;
  maxDailyAttempts: number;
  researchPointsTotal: number;
  submitting: boolean;
  submittedToCloud: boolean;
  sponsor?: SponsorConfig;
  onCopyShare: () => void;
  onFlyAgain: () => void;
  onOpenLeagues: () => void;
  onOpenCareer?: () => void;
  onOpenFuelNetwork?: () => void;
  onOpenSponsorModal?: () => void;
  onSignInAndSave: () => void;
  onClose: () => void;
}

export function DailyDebriefModal({
  summary,
  pilotProfile,
  activeLeagueName,
  maxDailyAttempts,
  researchPointsTotal,
  submitting,
  submittedToCloud,
  sponsor,
  onCopyShare,
  onFlyAgain,
  onOpenLeagues,
  onOpenCareer,
  onOpenFuelNetwork,
  onOpenSponsorModal,
  onSignInAndSave,
  onClose,
}: DailyDebriefModalProps) {
  const [copied, setCopied] = useState(false);
  const shareText = buildShareCardText(summary, activeLeagueName);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      onCopyShare();
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const outcomeColor = summary.eggDiscovered
    ? 'text-amber-300'
    : summary.crewAbortedSafely
    ? 'text-emerald-400'
    : summary.careerContractCompleted
    ? 'text-emerald-400'
    : summary.score.outcome === 'COMPLETE'
    ? 'text-emerald-400'
    : summary.score.outcome === 'CRASHED'
    ? 'text-rose-400'
    : 'text-amber-400';

  const outcomeLabel = summary.eggDiscovered
    ? `✦ Hidden Relic Discovered (${summary.cluesDecoded ?? 0}/3 Tips)`
    : summary.crewAbortedSafely
    ? '✓ Crew Saved (LES Abort Splashdown)'
    : summary.mode === 'CAREER'
    ? summary.careerContractCompleted
      ? '✓ Career Contract Complete'
      : summary.score.outcome === 'CRASHED'
      ? '✖ Vehicle Lost'
      : 'Contract Attempt Logged'
    : summary.score.outcome === 'COMPLETE'
    ? '✓ Mission Complete'
    : summary.score.outcome === 'CRASHED'
    ? '✖ Vehicle Lost'
    : '● Signal Unlocated · Flight Recorded';

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col bg-[#0F1420] border border-slate-800 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <div className="text-xs text-slate-400 font-mono">
              {summary.mode === 'CAREER' ? (
                <>
                  <span>Career Contract</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>{summary.missionDate}</span>
                </>
              ) : (
                <>
                  <span>Flight #{summary.missionNumber}</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>{summary.missionDate}</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>
                    {summary.mode === 'DAILY'
                      ? `Attempt ${summary.attemptNumber}/${maxDailyAttempts}`
                      : 'Sandbox'}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100 mt-0.5">
              {summary.missionTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 transition-colors"
            aria-label="Close debrief"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto pb-safe">
          {/* Score Hero */}
          <div className="flex items-end justify-between border-b border-slate-800/80 pb-4">
            <div>
              <div className={`text-xs font-semibold ${outcomeColor}`}>{outcomeLabel}</div>
              <div className="font-mono tabular-nums text-4xl font-bold text-slate-50 mt-1">
                {summary.score.total}
                <span className="text-base font-normal text-slate-400 ml-1.5">/ 1,000</span>
              </div>
            </div>
            <div className="text-right text-xs font-mono tabular-nums text-slate-400 space-y-0.5">
              <div>Fuel Left · {Math.round(summary.fuelRemainingPct)}%</div>
              <div>Peak Alt · {summary.maxAltitudeKm.toLocaleString()} km</div>
              <div>
                Peak Heat · {Math.round(summary.peakHeatLoadPct ?? 0)}% · Boats {summary.boatsSafe}/11
              </div>
              {Boolean(summary.refuelsCompleted && summary.refuelsCompleted > 0) && (
                <div className="text-emerald-300">
                  Station Pit-Stops · {summary.refuelsCompleted}
                </div>
              )}
            </div>
          </div>

          {/* Discovered Hidden Relic Lore Card */}
          {summary.eggDiscovered && summary.discoveredArtifactName && (
            <div className="bg-amber-950/35 border border-amber-500/55 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-200">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>✦ {summary.discoveredArtifactName}</span>
                </span>
                <span className="font-mono text-[10px] text-amber-300/90">
                  {summary.cluesDecoded ?? 0}/3 Tips Used
                </span>
              </div>
              {summary.discoveredArtifactLore && (
                <p className="text-xs text-slate-200 leading-relaxed">
                  {summary.discoveredArtifactLore}
                </p>
              )}
            </div>
          )}

          {/* Flight Recorder Crash Diagnosis */}
          {summary.crashDiagnosis && (
            <div className="bg-rose-950/35 border border-rose-500/45 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Flight Recorder Diagnosis: {summary.crashDiagnosis.title}</span>
              </div>
              <div className="font-mono tabular-nums text-[11px] text-rose-200/90 bg-[#0B0E17]/70 border border-rose-500/25 rounded px-2.5 py-1.5">
                {summary.crashDiagnosis.telemetryDetail}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                <strong className="text-cyan-300">Next-Flight Fix:</strong> {summary.crashDiagnosis.tip}
              </p>
              {summary.crashDiagnosis.wasAscentFailure && (
                <p className="text-[11px] text-amber-300/90 font-mono">
                  Tip: Press Backspace (or Abort LES) during an ascent emergency to pull the crew capsule clear.
                </p>
              )}
            </div>
          )}

          {/* Crew Saved Celebration */}
          {summary.crewAbortedSafely && (
            <div className="bg-emerald-950/35 border border-emerald-500/45 rounded-lg p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-200 leading-relaxed">
                Launch Escape System fired cleanly, pulled the capsule away from the booster, and brought the crew home under triple parachutes.
              </div>
            </div>
          )}

          {/* Score Breakdown */}
          <div className="space-y-2">
            {summary.score.summaryLines.map((line) => (
              <div key={line.label} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{line.label}</span>
                <span className="font-mono tabular-nums text-slate-100">
                  {line.points}
                  <span className="text-slate-500"> / {line.max}</span>
                </span>
              </div>
            ))}
          </div>

          {/* Research Points Earned Card */}
          {summary.researchEarned && summary.researchEarned.totalRp > 0 && (
            <div className="bg-emerald-950/25 border border-emerald-500/35 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <FlaskConical className="w-4 h-4 shrink-0" />
                  <span>Research Earned: +{summary.researchEarned.totalRp} RP</span>
                </div>
                <div className="font-mono tabular-nums text-[11px] text-slate-300">
                  Bank: <span className="text-emerald-300 font-semibold">{researchPointsTotal.toLocaleString()} RP</span>
                </div>
              </div>
              <div className="space-y-1">
                {summary.researchEarned.lines.map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-slate-300">{item.label}</span>
                    <span className="text-emerald-300">+{item.rp} RP</span>
                  </div>
                ))}
              </div>
              {onOpenFuelNetwork && (
                <button
                  type="button"
                  onClick={onOpenFuelNetwork}
                  className="w-full mt-1 min-h-[44px] py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Fuel className="w-3.5 h-3.5" />
                  <span>Open Research &amp; Fuel Station Network</span>
                </button>
              )}
            </div>
          )}

          {/* Cloud Sync Banner */}
          {summary.mode === 'DAILY' && (
            <div className="bg-[#0B0E17] border border-slate-800 rounded-lg px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              {pilotProfile ? (
                <div className="text-xs text-slate-300">
                  {submitting
                    ? 'Uploading telemetry & ghost path to your leagues...'
                    : submittedToCloud
                    ? `Score & ghost synced to Global Board and your leagues · Streak: ${pilotProfile.streak}d`
                    : 'Flight complete.'}
                </div>
              ) : (
                <>
                  <div className="text-xs text-slate-300">
                    Sign in with Google to save your score, track streaks, and race friends in leagues.
                  </div>
                  <button
                    type="button"
                    onClick={onSignInAndSave}
                    className="min-h-[44px] px-3.5 py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded hover:bg-cyan-300 whitespace-nowrap shrink-0"
                  >
                    Sign In &amp; Save
                  </button>
                </>
              )}
            </div>
          )}

          {/* Share Card Preview */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 font-mono text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed">
            {shareText}
          </div>

          {/* Non-blocking Sponsored Placement */}
          <AdSlot placement="debrief" sponsor={sponsor} onOpenSponsorModal={onOpenSponsorModal} />

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-safe">
            <button
              type="button"
              onClick={handleCopy}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md hover:bg-cyan-300 transition-colors flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied Share Card' : 'Copy Share Card'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {summary.mode === 'CAREER' && onOpenCareer ? (
                <button
                  type="button"
                  onClick={onOpenCareer}
                  className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors flex items-center justify-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Career &amp; Passport</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLeagues}
                  className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors flex items-center justify-center gap-1.5"
                >
                  {pilotProfile ? (
                    <Ghost className="w-3.5 h-3.5 text-violet-300" />
                  ) : (
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>Leagues &amp; Ghosts</span>
                </button>
              )}

              <button
                type="button"
                onClick={onFlyAgain}
                className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-800 border border-slate-700 hover:border-cyan-400/60 rounded-md transition-colors flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {summary.mode === 'DAILY' && summary.attemptNumber < maxDailyAttempts
                    ? `Fly Attempt ${summary.attemptNumber + 1}/${maxDailyAttempts}`
                    : 'Fly Again'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
