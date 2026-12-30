import { useEffect, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import type { FlightRecordDoc, UserProfileDoc } from '../types/game';

const COLOR_SWATCHES = [
  '#06B6D4',
  '#F59E0B',
  '#10B981',
  '#A855F7',
  '#3B82F6',
  '#F43F5E',
  '#14B8A6',
  '#FB923C',
];

interface FlightLogDrawerProps {
  pilotProfile: UserProfileDoc | null;
  personalFlights: FlightRecordDoc[];
  localFlights: {
    missionDate: string;
    missionNumber: number;
    missionTitle: string;
    score: number;
    outcome: string;
    fuelRemainingPct: number;
  }[];
  onUpdateProfile: (callsign: string, avatarColor: string) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function FlightLogDrawer({
  pilotProfile,
  personalFlights,
  localFlights,
  onUpdateProfile,
  onSignIn,
  onSignOut,
  onClose,
}: FlightLogDrawerProps) {
  const [callsign, setCallsign] = useState(pilotProfile?.callsign || '');
  const [color, setColor] = useState(pilotProfile?.avatarColor || '#06B6D4');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    if (pilotProfile) {
      setCallsign(pilotProfile.callsign);
      setColor(pilotProfile.avatarColor);
    }
  }, [pilotProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pilotProfile || callsign.trim().length < 2) return;
    setSaving(true);
    try {
      await onUpdateProfile(callsign.trim(), color);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const historyRows = pilotProfile
    ? personalFlights.map((f) => ({
        date: f.missionDate,
        num: f.missionNumber,
        title: f.missionTitle,
        score: f.score,
        outcome: f.outcome,
        fuel: f.fuelRemainingPct,
      }))
    : localFlights.map((f) => ({
        date: f.missionDate,
        num: f.missionNumber,
        title: f.missionTitle,
        score: f.score,
        outcome: f.outcome,
        fuel: Math.round(f.fuelRemainingPct),
      }));

  return (
    <aside className="absolute inset-y-0 right-0 z-30 w-full max-w-[420px] bg-[#0B0E17]/96 border-l border-slate-800 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-100">Pilot Flight Log</h2>
          <p className="text-xs text-slate-400">
            {pilotProfile ? 'Cloud-synced dossier & streak' : 'Local session record'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 transition-colors"
          aria-label="Close flight log"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-safe space-y-6">
        {pilotProfile ? (
          <>
            {/* Pilot KPIs */}
            <div className="grid grid-cols-3 gap-2.5 border-b border-slate-800 pb-5">
              <div>
                <div className="text-[11px] text-slate-400">Current Streak</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-cyan-300 mt-0.5">
                  {pilotProfile.streak}
                  <span className="text-xs font-normal text-slate-400 ml-1">d</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Best Streak</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-100 mt-0.5">
                  {pilotProfile.bestStreak}
                  <span className="text-xs font-normal text-slate-400 ml-1">d</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Career Score</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-100 mt-0.5">
                  {pilotProfile.totalScore.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Callsign & Ghost Color Editor */}
            <form onSubmit={handleSave} className="space-y-3">
              <div className="text-xs font-semibold text-slate-200">
                Pilot Callsign & Ghost Trail Color
              </div>
              <input
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                maxLength={24}
                minLength={2}
                placeholder="Callsign"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#111827] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    className={`w-8 h-8 sm:w-6 sm:h-6 rounded-full transition-transform ${
                      color === swatch ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch }}
                    aria-label={`Select color ${swatch}`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving || callsign.trim().length < 2}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md hover:bg-cyan-300 disabled:opacity-50 transition-colors"
                >
                  {saving ? 'Saving...' : savedMsg ? 'Saved' : 'Save Callsign'}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-400 hover:text-rose-300 flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-100">Sync Across Devices</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sign in with Google to save your daily flight streak, join private friend leagues, and keep your career flight log.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md hover:bg-cyan-300 transition-colors"
            >
              Sign In with Google
            </button>
          </div>
        )}

        {/* Flight History List */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-200">Recent Daily Flights</div>
          {historyRows.length === 0 ? (
            <p className="text-xs text-slate-400">
              No daily flights recorded yet. Lift off on the Flight Deck to log your first score.
            </p>
          ) : (
            <div className="border border-slate-800 rounded-lg divide-y divide-slate-800/80 overflow-hidden">
              {historyRows.map((row) => (
                <div
                  key={`${row.date}-${row.num}`}
                  className="px-3.5 py-2.5 bg-[#0F1420]/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      #{row.num} · {row.title}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      <span>{row.date}</span>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span>Fuel {row.fuel}%</span>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span>{row.outcome}</span>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-cyan-300 shrink-0">
                    {row.score}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
