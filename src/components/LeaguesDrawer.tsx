import { useState } from 'react';
import { Check, Copy, Ghost, Globe, Plus, RefreshCw, Users, X } from 'lucide-react';
import type {
  DailyMission,
  FlightRecordDoc,
  GhostTrajectory,
  LeagueMemberDoc,
  UserMembershipDoc,
  UserProfileDoc,
} from '../types/game';

interface LeaguesDrawerProps {
  mission: DailyMission;
  pilotProfile: UserProfileDoc | null;
  memberships: UserMembershipDoc[];
  selectedLeagueId: string | null; // null = Global Daily Board
  globalFlights: FlightRecordDoc[];
  leagueMembers: LeagueMemberDoc[];
  leagueTodayFlights: FlightRecordDoc[];
  ghosts: GhostTrajectory[];
  loading: boolean;
  onSelectLeague: (leagueId: string | null) => void;
  onCreateLeague: (name: string, description: string) => Promise<void>;
  onJoinLeague: (code: string) => Promise<void>;
  onRefresh: () => void;
  onToggleGhostVisibility: (ghostId: string) => void;
  onToggleAllGhosts: (visible: boolean) => void;
  onSignIn: () => void;
  onClose: () => void;
}

export function LeaguesDrawer({
  mission,
  pilotProfile,
  memberships,
  selectedLeagueId,
  globalFlights,
  leagueMembers,
  leagueTodayFlights,
  ghosts,
  loading,
  onSelectLeague,
  onCreateLeague,
  onJoinLeague,
  onRefresh,
  onToggleGhostVisibility,
  onToggleAllGhosts,
  onSignIn,
  onClose,
}: LeaguesDrawerProps) {
  const [subTab, setSubTab] = useState<'TODAY' | 'SEASON'>('TODAY');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [leagueName, setLeagueName] = useState('');
  const [leagueDesc, setLeagueDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const selectedMembership = memberships.find((m) => m.leagueId === selectedLeagueId) || null;
  const activeFlights = selectedLeagueId ? leagueTodayFlights : globalFlights;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueName.trim()) return;
    setFormBusy(true);
    setFormError(null);
    try {
      await onCreateLeague(leagueName.trim(), leagueDesc.trim());
      setLeagueName('');
      setLeagueDesc('');
      setShowCreateForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create squadron.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setFormBusy(true);
    setFormError(null);
    try {
      await onJoinLeague(joinCode.trim());
      setJoinCode('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not join squadron.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const ghostMap = new Map(ghosts.map((g) => [g.id, g]));

  return (
    <aside className="absolute inset-y-0 right-0 z-30 w-full max-w-[440px] bg-[#0B0E17]/96 border-l border-slate-800 flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-100">
            Daily Leagues & Ghosts
          </h2>
          <p className="text-xs text-slate-400 font-mono">
            Flight #{mission.missionNumber} · {mission.dateKey} UTC
          </p>
        </div>
        <div className="flex items-center gap-1">
          {pilotProfile && (
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-cyan-300 rounded hover:bg-slate-800 transition-colors"
              aria-label="Refresh standings"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800 transition-colors"
            aria-label="Close leagues panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 pb-safe space-y-5">
        {!pilotProfile ? (
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Join Daily Squadrons
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in with Google to compete on today&apos;s Global Flight Board, create private friend leagues with invite codes, track your daily streak, and overlay friends&apos; ghost trajectories on your orbital map.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md hover:bg-cyan-300 transition-colors"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <>
            {/* Squadron Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Active Board</span>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showCreateForm ? 'Cancel' : 'New League'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectLeague(null);
                    setSubTab('TODAY');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    selectedLeagueId === null
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Global Daily</span>
                </button>

                {memberships.map((m) => (
                  <button
                    key={m.leagueId}
                    type="button"
                    onClick={() => onSelectLeague(m.leagueId)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      selectedLeagueId === m.leagueId
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span className="max-w-[140px] truncate">{m.leagueName}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Create Private League Form */}
            {showCreateForm && (
              <form
                onSubmit={handleCreate}
                className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-200">
                  Create Private Friend League
                </div>
                <input
                  type="text"
                  value={leagueName}
                  onChange={(e) => setLeagueName(e.target.value)}
                  maxLength={40}
                  placeholder="League name (e.g. Berlin Orbital Club)"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#07090E] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  required
                />
                <input
                  type="text"
                  value={leagueDesc}
                  onChange={(e) => setLeagueDesc(e.target.value)}
                  maxLength={140}
                  placeholder="Optional description"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#07090E] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={formBusy || leagueName.trim().length < 2}
                  className="w-full min-h-[44px] py-2 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md hover:bg-cyan-300 disabled:opacity-50 transition-colors"
                >
                  {formBusy ? 'Creating League...' : 'Create League & Generate Code'}
                </button>
              </form>
            )}

            {/* Join by Invite Code */}
            <form onSubmit={handleJoin} className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={12}
                placeholder="Invite code (e.g. ORBI-420)"
                className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-base sm:text-xs font-mono bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={formBusy || joinCode.trim().length < 4}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-slate-800 text-slate-100 border border-slate-700 hover:border-cyan-400/60 rounded-md disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                Join League
              </button>
            </form>

            {formError && (
              <div className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-md px-3 py-2">
                {formError}
              </div>
            )}

            {/* Selected Private League Invite Bar + Tabs */}
            {selectedMembership && (
              <div className="bg-[#111827] border border-slate-800 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">
                      {selectedMembership.leagueName}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Invite Code: <span className="text-cyan-300">{selectedMembership.code}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(selectedMembership.code)}
                    className="min-h-[44px] px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedCode === selectedMembership.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1 bg-[#07090E] p-0.5 rounded border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSubTab('TODAY')}
                    className={`min-h-[40px] py-1.5 text-xs font-medium rounded transition-colors ${
                      subTab === 'TODAY'
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Today&apos;s Flight
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('SEASON')}
                    className={`min-h-[40px] py-1.5 text-xs font-medium rounded transition-colors ${
                      subTab === 'SEASON'
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All-Time Standings
                  </button>
                </div>
              </div>
            )}

            {/* Today's Flights Table + Ghost Toggle */}
            {(!selectedMembership || subTab === 'TODAY') && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">
                    {selectedMembership ? `${selectedMembership.leagueName} — Today` : 'Global Daily Standings'}
                  </span>
                  {ghosts.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onToggleAllGhosts(true)}
                        className="text-violet-300 hover:text-violet-200"
                      >
                        Show all ghosts
                      </button>
                      <span className="text-slate-700">·</span>
                      <button
                        type="button"
                        onClick={() => onToggleAllGhosts(false)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        Hide
                      </button>
                    </div>
                  )}
                </div>

                {activeFlights.length === 0 ? (
                  <div className="bg-[#111827]/70 border border-slate-800 rounded-lg p-5 text-center space-y-1.5">
                    <div className="text-sm font-medium text-slate-200">
                      No flights logged yet today
                    </div>
                    <p className="text-xs text-slate-400">
                      Complete today&apos;s Daily Flight to set the pace and share your ghost path.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800/80">
                    {activeFlights.map((flight, idx) => {
                      const ghostKey = `${flight.leagueId || 'global'}_${flight.missionDate}_${flight.userId}`;
                      const ghost = ghostMap.get(ghostKey);
                      const isSelf = flight.userId === pilotProfile.userId;

                      return (
                        <div
                          key={flight.id || ghostKey}
                          className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                            isSelf ? 'bg-cyan-950/25' : 'bg-[#0F1420]/70'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono tabular-nums text-xs text-slate-500 w-5 text-right shrink-0">
                              {idx + 1}.
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: flight.avatarColor }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {flight.callsign}
                                {isSelf && (
                                  <span className="ml-1.5 font-normal text-cyan-300">(You)</span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                <span>Fuel {flight.fuelRemainingPct}%</span>
                                <span className="mx-1 text-slate-600">·</span>
                                <span>Att {flight.attemptNumber}/3</span>
                                <span className="mx-1 text-slate-600">·</span>
                                <span
                                  className={flight.eggDiscovered ? 'text-amber-300 font-semibold' : ''}
                                >
                                  {flight.eggDiscovered
                                    ? `✦ Found (${flight.cluesDecoded ?? 0}/3)`
                                    : flight.cluesDecoded !== undefined
                                    ? `○ Tips ${flight.cluesDecoded}/3`
                                    : flight.landedMoon
                                    ? 'Moon Landed'
                                    : flight.splashedDown
                                    ? 'Splashdown'
                                    : flight.reachedOrbit
                                    ? 'Orbit'
                                    : 'Suborbital'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="text-right font-mono tabular-nums">
                              <div className="text-sm font-bold text-slate-100">{flight.score}</div>
                            </div>
                            {flight.ghostCoords && flight.ghostCoords.length >= 4 && (
                              <button
                                type="button"
                                onClick={() => onToggleGhostVisibility(ghostKey)}
                                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded border transition-colors ${
                                  ghost?.visible
                                    ? 'bg-violet-500/25 border-violet-400/50 text-violet-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-200'
                                }`}
                                title={ghost?.visible ? 'Hide ghost path on map' : 'Show ghost path on map'}
                              >
                                <Ghost className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Season / All-Time League Standings */}
            {selectedMembership && subTab === 'SEASON' && (
              <div className="space-y-2.5">
                <div className="text-xs font-medium text-slate-300">
                  Cumulative Squadron Table
                </div>
                <div className="border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800/80">
                  {leagueMembers.map((member, idx) => (
                    <div
                      key={member.userId}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                        member.userId === pilotProfile.userId ? 'bg-cyan-950/25' : 'bg-[#0F1420]/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono tabular-nums text-xs text-slate-500 w-5 text-right shrink-0">
                          {idx + 1}.
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: member.avatarColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {member.callsign}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400">
                            <span>{member.flightsCount} flights</span>
                            <span className="mx-1 text-slate-600">·</span>
                            <span>Best {member.bestDailyScore}</span>
                            <span className="mx-1 text-slate-600">·</span>
                            <span>{member.streak}d streak</span>
                          </div>
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-sm font-bold text-slate-100 shrink-0">
                        {member.totalScore.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
