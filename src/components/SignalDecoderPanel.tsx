import { CheckCircle2, Crosshair, Lock, MessageSquare, Radio, Sparkles } from 'lucide-react';
import type {
  AlienCommsTelemetry,
  CelestialBodyId,
  DailyClueProgress,
  DailyMission,
  EasterEggTelemetry,
} from '../types/game';
import { getDecodedCluesCount } from '../sim/easterEggs';

interface SignalDecoderPanelProps {
  mission: DailyMission;
  clueProgress: DailyClueProgress;
  easterEgg: EasterEggTelemetry;
  alienComms: AlienCommsTelemetry;
  onLockBodyTarget: (bodyId: CelestialBodyId) => void;
  onLockAlienTarget: (slot: 0 | 1 | 2) => void;
  onHailAlien: (slot: 0 | 1 | 2) => void;
  onFinishFlight?: () => void;
  hasLaunched?: boolean;
}

export function SignalDecoderPanel({
  mission,
  clueProgress,
  easterEgg,
  alienComms,
  onLockBodyTarget,
  onLockAlienTarget,
  onHailAlien,
  onFinishFlight,
  hasLaunched = false,
}: SignalDecoderPanelProps) {
  const spec = mission.easterEgg;
  const ships = mission.alienShips;

  if (!spec || !ships) {
    return (
      <div className="text-xs text-slate-400">
        No encrypted daily signal detected for this mode.
      </div>
    );
  }

  const decodedCount = getDecodedCluesCount(clueProgress.decodedClues);
  const projectedIntelBonus = [250, 190, 130, 75][decodedCount] ?? 75;
  const altBandLow = Math.max(250, Math.round((spec.orbitAltitudeKm - 180) / 50) * 50);
  const altBandHigh = Math.round((spec.orbitAltitudeKm + 180) / 50) * 50;

  return (
    <div className="space-y-3">
      {/* Signal Header & Intel Mastery Readout */}
      <div className="bg-[#07090E] border border-slate-800 rounded-md p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>{spec.codename}</span>
          </span>
          <span className="font-mono tabular-nums text-[10px] text-slate-300">
            Tips {decodedCount}/3
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-800/80">
          <div>
            <div className="text-[10px] font-mono text-slate-400">Intel Mastery</div>
            <div className="text-xs font-mono tabular-nums font-semibold text-emerald-400">
              +{projectedIntelBonus} pts
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-mono text-slate-400">Daily Propellant</div>
            <div className="text-xs font-mono tabular-nums font-semibold text-amber-300">
              1.06x Tight Burn
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          Fly into comms range of grumpy alien vessels and convince them in chat to unlock tips—or skip them to save Δv and keep a higher Intel Mastery score.
        </p>
      </div>

      {/* Discovery Celebration Card */}
      {easterEgg.discovered && (
        <div className="bg-amber-950/35 border border-amber-500/55 rounded-md p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>✦ {spec.artifactName}</span>
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed">{spec.lore}</p>
          {hasLaunched && onFinishFlight && (
            <button
              type="button"
              onClick={onFinishFlight}
              className="w-full min-h-[40px] px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded transition-colors whitespace-nowrap"
            >
              Lock Daily Score Now
            </button>
          )}
        </div>
      )}

      {/* 3-Stop Grumpy Alien Informant Chain */}
      <div className="space-y-2">
        {ships.map((ship) => {
          const live = alienComms.ships.find((s) => s.slot === ship.slot);
          const isConvinced = clueProgress.decodedClues[ship.slot];
          const isRevealed =
            clueProgress.revealedStops[ship.slot] || Boolean(live?.locationRevealed);
          const inCommsRange = Boolean(live?.inCommsRange);
          const isTargeted = alienComms.targetedSlot === ship.slot;

          return (
            <div
              key={ship.slot}
              className={`rounded-md border transition-colors ${
                inCommsRange && !isConvinced
                  ? 'bg-[#07110E] border-emerald-400/70'
                  : isConvinced
                  ? 'bg-[#07090E] border-amber-500/40'
                  : isRevealed
                  ? 'bg-[#07090E] border-slate-700'
                  : 'bg-[#07090E]/55 border-slate-800/80 opacity-80'
              }`}
            >
              {/* Informant Header */}
              <div className="p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 min-w-0">
                    {isConvinced ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : isRevealed ? (
                      <Radio
                        className={`w-3.5 h-3.5 shrink-0 ${
                          inCommsRange ? 'text-emerald-400 animate-pulse' : 'text-teal-300'
                        }`}
                      />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="font-mono text-slate-400">{ship.tipNumber}.</span>
                    <span className="truncate">{ship.tipTitle}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono tabular-nums shrink-0 ${
                      isConvinced
                        ? 'text-emerald-300'
                        : inCommsRange
                        ? 'text-emerald-300 font-semibold'
                        : isRevealed
                        ? 'text-teal-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {isConvinced
                      ? 'Convinced'
                      : inCommsRange
                      ? 'IN RANGE'
                      : isRevealed
                      ? ship.bodyName
                      : 'Unlocated'}
                  </span>
                </div>

                {isRevealed ? (
                  <div className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
                    <span className="truncate">
                      {ship.captainName} · {ship.shipName}
                    </span>
                    {live && (
                      <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                        {live.distanceKm.toLocaleString()} km
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Convince Informant 0{ship.slot} to learn this vessel’s orbital sector—or discover them in deep space.
                  </p>
                )}
              </div>

              {/* Unlocked Intel Readout */}
              {isConvinced && (
                <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/80 space-y-2">
                  {ship.slot === 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono text-slate-400">Host World</div>
                        <div className="text-sm font-semibold text-amber-300">{spec.bodyName}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLockBodyTarget(spec.bodyId)}
                        className="min-h-[36px] px-3 py-1.5 text-[11px] font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/45 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Crosshair className="w-3.5 h-3.5 shrink-0" />
                        <span>Lock {spec.bodyName}</span>
                      </button>
                    </div>
                  )}

                  {ship.slot === 1 && (
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-mono text-slate-400">Orbital Band</div>
                      <div className="text-xs font-semibold text-amber-300 font-mono tabular-nums">
                        {altBandLow.toLocaleString()} – {altBandHigh.toLocaleString()} km
                      </div>
                      <div className="text-[11px] text-slate-300">{spec.orbitZoneLabel}</div>
                    </div>
                  )}

                  {ship.slot === 2 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-amber-300 font-semibold">◈ Radar Ping Active</span>
                        <span className="text-slate-200">
                          {easterEgg.discovered
                            ? 'Scanned'
                            : `${easterEgg.signalStrengthPct}% · ${
                                easterEgg.distanceKm !== null
                                  ? `${easterEgg.distanceKm.toLocaleString()} km`
                                  : 'Tracking'
                              }`}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-amber-400 transition-transform duration-150 origin-left"
                          style={{
                            transform: `scaleX(${Math.max(0.04, easterEgg.signalStrengthPct / 100)})`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Follow the golden ◈ beacon on your Attitude Compass into {spec.bodyName}’s orbit.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Row for Revealed Unconvinced Informant */}
              {!isConvinced && isRevealed && (
                <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-800/80 space-y-2">
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {ship.grumpyQuirk}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLockAlienTarget(ship.slot)}
                      className={`flex-1 min-h-[36px] px-2.5 py-1.5 text-[11px] font-medium rounded border flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        isTargeted
                          ? 'bg-teal-500/20 text-teal-200 border-teal-400/60'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      <Crosshair className="w-3.5 h-3.5 shrink-0" />
                      <span>{isTargeted ? `Locked · ${ship.bodyName}` : `Track (${ship.bodyName})`}</span>
                    </button>

                    {inCommsRange ? (
                      <button
                        type="button"
                        onClick={() => onHailAlien(ship.slot)}
                        className="flex-1 min-h-[36px] px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>Hail Captain</span>
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-500 shrink-0 tabular-nums">
                        &le; {ship.commsRadiusKm.toLocaleString()} km
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
