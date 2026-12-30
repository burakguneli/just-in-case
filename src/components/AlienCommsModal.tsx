import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AlienShipClass,
  CelestialBodyId,
  DailyAlienShipSpec,
  DailyEasterEggSpec,
} from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';

export interface AlienChatMessage {
  id: string;
  role: 'pilot' | 'alien';
  text: string;
  moodDelta?: number;
  reactionTag?: string;
  solvedPersonalRequest?: boolean;
}

export interface AlienChatSessionState {
  messages: AlienChatMessage[];
  mood: number;
  moodLabel: string;
  turnsUsed: number;
  convinced: boolean;
  requestSolved?: boolean;
  cooldownUntilMs: number | null;
}

interface AlienCommsModalProps {
  ship: DailyAlienShipSpec;
  nextShip: DailyAlienShipSpec | null;
  easterEgg: DailyEasterEggSpec;
  session: AlienChatSessionState;
  distanceKm: number;
  newlyMetInCodex?: boolean;
  onUpdateSession: (slot: 0 | 1 | 2, next: AlienChatSessionState) => void;
  onConvinced: (slot: 0 | 1 | 2, requestSolved: boolean) => void;
  onRequestSolved?: (slot: 0 | 1 | 2) => void;
  onMoodAudio: (delta: number, convinced: boolean) => void;
  onLockBodyTarget: (bodyId: CelestialBodyId) => void;
  onLockAlienTarget: (slot: 0 | 1 | 2) => void;
  onClose: () => void;
}

const MAX_TURNS = 4;
const COOLDOWN_SECONDS = 15;

function AlienShipEmblem({ shipClass, accent }: { shipClass: AlienShipClass; accent: string }) {
  if (shipClass === 'SAUCER') {
    return (
      <svg viewBox="0 0 36 28" className="w-5 h-4 shrink-0" aria-hidden="true">
        <path
          d="M11 13 A7 7 0 0 1 25 13"
          fill={accent}
          fillOpacity="0.28"
          stroke={accent}
          strokeWidth="1.5"
        />
        <ellipse cx="18" cy="15" rx="14" ry="5" fill="#1E293B" stroke={accent} strokeWidth="1.6" />
        <circle cx="11" cy="15" r="1.4" fill="#FDE047" />
        <circle cx="18" cy="16" r="1.4" fill={accent} />
        <circle cx="25" cy="15" r="1.4" fill="#FDE047" />
      </svg>
    );
  }
  if (shipClass === 'CRYSTALLINE') {
    return (
      <svg viewBox="0 0 36 28" className="w-5 h-4 shrink-0" aria-hidden="true">
        <polygon
          points="18,2 27,13 22,25 14,25 9,13"
          fill="#0F172A"
          stroke={accent}
          strokeWidth="1.6"
        />
        <polyline points="9,13 3,19 11,19" fill="none" stroke={accent} strokeWidth="1.4" />
        <polyline points="27,13 33,19 25,19" fill="none" stroke={accent} strokeWidth="1.4" />
        <circle cx="18" cy="13" r="3.2" fill={accent} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 28" className="w-5 h-4 shrink-0" aria-hidden="true">
      <rect x="6" y="8" width="18" height="12" rx="1.5" fill="#334155" stroke={accent} strokeWidth="1.5" />
      <rect x="9" y="10.5" width="5" height="4" fill="#F59E0B" />
      <polyline points="24,11 30,7 33,11" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
      <polyline points="24,17 30,21 33,17" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
      <circle cx="4" cy="14" r="2.2" fill={accent} />
    </svg>
  );
}

function getMoodColorClasses(mood: number, convinced: boolean): {
  bar: string;
  text: string;
} {
  if (convinced || mood >= 80) {
    return { bar: 'bg-emerald-400', text: 'text-emerald-300' };
  }
  if (mood >= 55) {
    return { bar: 'bg-cyan-400', text: 'text-cyan-300' };
  }
  if (mood >= 30) {
    return { bar: 'bg-amber-400', text: 'text-amber-300' };
  }
  return { bar: 'bg-rose-500', text: 'text-rose-300' };
}

export function AlienCommsModal({
  ship,
  nextShip,
  easterEgg,
  session,
  distanceKm,
  newlyMetInCodex = false,
  onUpdateSession,
  onConvinced,
  onRequestSolved,
  onMoodAudio,
  onLockBodyTarget,
  onLockAlienTarget,
  onClose,
}: AlienCommsModalProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedDraft, setLastFailedDraft] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const cooldownLeftSec =
    session.cooldownUntilMs !== null
      ? Math.max(0, Math.ceil((session.cooldownUntilMs - nowMs) / 1000))
      : 0;
  const isCoolingDown = cooldownLeftSec > 0 && !session.convinced;
  const isChannelClosed = !session.convinced && session.turnsUsed >= MAX_TURNS;

  useEffect(() => {
    if (!isCoolingDown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [isCoolingDown]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session.messages.length, sending, session.convinced]);

  useEffect(() => {
    const isCoarseTouch =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    if (!isCoarseTouch && !session.convinced && !isChannelClosed && !sending) {
      inputRef.current?.focus();
    }
  }, [session.convinced, isChannelClosed, sending]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending || session.convinced || session.turnsUsed >= MAX_TURNS) return;

    setSending(true);
    setErrorMsg(null);
    setLastFailedDraft(null);
    setDraft('');

    const turnNumber = session.turnsUsed + 1;
    const pilotMsg: AlienChatMessage = {
      id: `pilot_${Date.now()}_${turnNumber}`,
      role: 'pilot',
      text: trimmed,
    };

    const historyPayload = session.messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const optimisticSession: AlienChatSessionState = {
      ...session,
      messages: [...session.messages, pilotMsg],
    };
    onUpdateSession(ship.slot, optimisticSession);

    try {
      const resp = await fetch('/api/alien-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personaId: ship.personaId,
          message: trimmed,
          currentMood: session.mood,
          turnNumber,
          tipIndex: ship.slot,
          history: historyPayload,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        reply?: string;
        moodDelta?: number;
        nextMood?: number;
        moodLabel?: string;
        convinced?: boolean;
        solvedPersonalRequest?: boolean;
        reactionTag?: string;
      };

      if (!resp.ok || !data.reply) {
        // Roll back optimistic pilot bubble so pilot can retry cleanly without burning a turn
        onUpdateSession(ship.slot, session);
        setErrorMsg(data.error || `Subspace relay error (HTTP ${resp.status}).`);
        setLastFailedDraft(trimmed);
        setDraft(trimmed);
        return;
      }

      const nextMood = typeof data.nextMood === 'number' ? data.nextMood : session.mood;
      const moodDelta = typeof data.moodDelta === 'number' ? data.moodDelta : 0;
      const convinced = Boolean(data.convinced);
      const solvedThisTurn = Boolean(data.solvedPersonalRequest);
      const requestSolved = Boolean(session.requestSolved || solvedThisTurn);
      const moodLabel = data.moodLabel || (convinced ? 'Convinced' : 'Skeptical');

      const alienMsg: AlienChatMessage = {
        id: `alien_${Date.now()}_${turnNumber}`,
        role: 'alien',
        text: data.reply,
        moodDelta,
        reactionTag: data.reactionTag,
        solvedPersonalRequest: solvedThisTurn,
      };

      const exhaustedWithoutWin = !convinced && turnNumber >= MAX_TURNS;
      const updatedSession: AlienChatSessionState = {
        messages: [...optimisticSession.messages, alienMsg],
        mood: nextMood,
        moodLabel,
        turnsUsed: turnNumber,
        convinced,
        requestSolved,
        cooldownUntilMs: exhaustedWithoutWin ? Date.now() + COOLDOWN_SECONDS * 1000 : null,
      };
      if (exhaustedWithoutWin) {
        setNowMs(Date.now());
      }

      onUpdateSession(ship.slot, updatedSession);
      onMoodAudio(moodDelta, convinced);

      if (solvedThisTurn && !convinced) {
        onRequestSolved?.(ship.slot);
      }

      if (convinced) {
        onConvinced(ship.slot, requestSolved);
      }
    } catch (err) {
      onUpdateSession(ship.slot, session);
      setErrorMsg(
        err instanceof Error
          ? `Subspace link interrupted: ${err.message}`
          : 'Subspace link interrupted. Please retry.'
      );
      setLastFailedDraft(trimmed);
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(draft);
  };

  const handleRehail = () => {
    setErrorMsg(null);
    setLastFailedDraft(null);
    onUpdateSession(ship.slot, {
      messages: [
        {
          id: `open_rehail_${Date.now()}`,
          role: 'alien',
          text: `${ship.openingGreeting} (And make it better than last time.)`,
        },
      ],
      mood: ship.initialMood,
      moodLabel: 'Grumpy',
      turnsUsed: 0,
      convinced: false,
      requestSolved: session.requestSolved,
      cooldownUntilMs: null,
    });
  };

  const moodColors = getMoodColorClasses(session.mood, session.convinced);
  const altBandLow = Math.max(250, Math.round((easterEgg.orbitAltitudeKm - 180) / 50) * 50);
  const altBandHigh = Math.round((easterEgg.orbitAltitudeKm + 180) / 50) * 50;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Subspace comms with ${ship.captainName}`}
    >
      <div className="w-full sm:max-w-lg h-[100dvh] sm:h-auto sm:max-h-[90dvh] bg-[#0B0F19] sm:border border-emerald-500/45 sm:rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header: Live Mood-Reactive Portrait + Captain Dossier */}
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 pt-safe bg-[#0F1624] border-b border-slate-800 flex items-start justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
            <div className="sm:hidden shrink-0">
              <CharacterPortrait
                portrait={ship.portrait}
                originType={ship.originType}
                accentColor={ship.accentColor}
                mood={session.mood}
                convinced={session.convinced}
                requestSolved={Boolean(session.requestSolved)}
                size="sm"
                label={`Portrait of ${ship.captainName}`}
              />
            </div>
            <div className="hidden sm:block shrink-0">
              <CharacterPortrait
                portrait={ship.portrait}
                originType={ship.originType}
                accentColor={ship.accentColor}
                mood={session.mood}
                convinced={session.convinced}
                requestSolved={Boolean(session.requestSolved)}
                size="md"
                label={`Portrait of ${ship.captainName}`}
              />
            </div>
            <div className="min-w-0 space-y-0.5 sm:space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  [{ship.callsign}]
                </span>
                <h2 className="text-sm font-semibold text-slate-100 truncate">
                  {ship.captainName}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-300 flex-wrap">
                <AlienShipEmblem shipClass={ship.shipClass} accent={ship.accentColor} />
                <span className="truncate">{ship.shipName}</span>
                <span className="text-slate-600">·</span>
                <span className="text-cyan-300/90">
                  {ship.originType === 'HUMAN' ? 'Human' : 'Alien'} · {ship.originLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 [@media(max-height:460px)]:hidden">
                {ship.speciesTitle} · Orbiting {ship.bodyName} ({distanceKm.toLocaleString()} km)
              </div>
              <div
                className={`text-[11px] leading-snug ${
                  session.requestSolved ? 'text-emerald-300' : 'text-amber-200/95'
                }`}
              >
                {session.requestSolved ? (
                  <span>✓ Request Solved: {ship.personalRequest.topic}</span>
                ) : (
                  <span>
                    Request: <span className="font-medium">{ship.personalRequest.hintLabel}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded transition-colors shrink-0"
            aria-label="Close channel and resume flight"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Mood Meter & Turn Counter */}
        <div className="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-[#080C15] border-b border-slate-800/90 space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-slate-400 uppercase">Mood</span>
              <span className={`font-semibold ${moodColors.text}`}>
                {session.moodLabel.toUpperCase()}
              </span>
              <span className="tabular-nums text-slate-300">{session.mood}/100</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="text-slate-400">
                <span className="hidden min-[390px]:inline">Flight Paused · </span>
                Turn {Math.min(session.turnsUsed + (session.convinced ? 0 : 1), MAX_TURNS)}/{MAX_TURNS}
              </span>
            </div>
          </div>

          {/* Segmented Mood Bar with 80-point Convinced Threshold Marker */}
          <div className="relative h-2 bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${moodColors.bar}`}
              style={{ width: `${Math.max(4, Math.min(100, session.mood))}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-emerald-200/80"
              style={{ left: '80%' }}
              title="Convinced threshold (80/100)"
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
            <span className="truncate">Tip {ship.tipNumber}: {ship.tipTitle}</span>
            {newlyMetInCodex ? (
              <span className="text-cyan-300 flex items-center gap-1 shrink-0">
                <BookOpen className="w-3 h-3 shrink-0" />
                <span>Added to Codex</span>
              </span>
            ) : (
              <span className="shrink-0">80+ unlocks tip</span>
            )}
          </div>
        </div>

        {/* Radio Chat Transcript (flexes smoothly above mobile virtual keyboard) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-4 py-3 space-y-2.5 sm:min-h-[180px] sm:max-h-[42dvh]">
          {session.messages.map((msg) => {
            const isPilot = msg.role === 'pilot';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isPilot ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-md px-3 py-2 text-xs leading-relaxed border ${
                    isPilot
                      ? 'bg-cyan-950/45 border-cyan-500/40 text-cyan-50'
                      : msg.solvedPersonalRequest
                      ? 'bg-emerald-950/35 border-emerald-400/60 text-slate-100'
                      : 'bg-[#111827] border-slate-700/80 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1 font-mono text-[10px]">
                    <span className={isPilot ? 'text-cyan-300' : 'text-emerald-300'}>
                      {isPilot ? '[TX · PILOT]' : `[RX · ${ship.callsign}]`}
                    </span>
                    {!isPilot && typeof msg.moodDelta === 'number' && (
                      <span
                        className={`tabular-nums font-semibold ${
                          msg.moodDelta > 0
                            ? 'text-emerald-300'
                            : msg.moodDelta < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {msg.moodDelta > 0 ? `+${msg.moodDelta}` : msg.moodDelta} MOOD
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  {!isPilot && (msg.solvedPersonalRequest || msg.reactionTag) && (
                    <div className="mt-1.5 pt-1 border-t border-slate-800/80 font-mono text-[10px] flex items-center justify-between gap-2 flex-wrap">
                      {msg.solvedPersonalRequest ? (
                        <span className="text-amber-300 font-semibold">
                          ★ Request Solved · Fast-Track
                        </span>
                      ) : (
                        <span className="text-slate-400">{msg.reactionTag}</span>
                      )}
                      {msg.solvedPersonalRequest && msg.reactionTag && (
                        <span className="text-emerald-300/90">{msg.reactionTag}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300/90 py-1">
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>Awaiting subspace reply from {ship.captainName}...</span>
            </div>
          )}

          {/* Convinced Transmission Reward Box */}
          {session.convinced && (
            <div className="bg-emerald-950/40 border border-emerald-500/55 rounded-md p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Intel Decrypted · Tip {ship.tipNumber}: {ship.tipTitle}</span>
              </div>

              {ship.slot === 0 && (
                <div className="space-y-1">
                  <div className="text-xs text-slate-200">
                    Hidden relic host world:{' '}
                    <span className="font-semibold text-amber-300">{easterEgg.bodyName}</span>
                  </div>
                  {nextShip && (
                    <div className="text-[11px] text-emerald-200/90">
                      Relay received: Informant 02 ({nextShip.captainName}) spotted orbiting{' '}
                      <span className="font-semibold">{nextShip.bodyName}</span>.
                    </div>
                  )}
                </div>
              )}

              {ship.slot === 1 && (
                <div className="space-y-1">
                  <div className="text-xs text-slate-200 font-mono tabular-nums">
                    Altitude Band:{' '}
                    <span className="font-semibold text-amber-300">
                      {altBandLow.toLocaleString()} – {altBandHigh.toLocaleString()} km
                    </span>{' '}
                    ({easterEgg.orbitZoneLabel})
                  </div>
                  {nextShip && (
                    <div className="text-[11px] text-emerald-200/90">
                      Relay received: Informant 03 ({nextShip.captainName}) spotted orbiting{' '}
                      <span className="font-semibold">{nextShip.bodyName}</span>.
                    </div>
                  )}
                </div>
              )}

              {ship.slot === 2 && (
                <div className="flex items-start gap-2 text-xs text-amber-200">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Live Radar Ping online! Follow the golden ◈ beacon on your Attitude Compass into{' '}
                    {easterEgg.bodyName}’s orbit.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {ship.slot === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onLockBodyTarget(easterEgg.bodyId);
                      onClose();
                    }}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded flex items-center gap-1.5 transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Lock {easterEgg.bodyName}</span>
                  </button>
                )}
                {nextShip && (
                  <button
                    type="button"
                    onClick={() => {
                      onLockAlienTarget(nextShip.slot);
                      onClose();
                    }}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 rounded flex items-center gap-1.5 transition-colors"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Track {nextShip.captainName} ({nextShip.bodyName})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded transition-colors"
                >
                  Resume Flight
                </button>
              </div>
            </div>
          )}

          {/* Error Banner (never masks upstream errors) */}
          {errorMsg && (
            <div className="bg-rose-950/45 border border-rose-500/50 rounded-md p-2.5 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 text-xs text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {lastFailedDraft && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(lastFailedDraft)}
                  className="min-h-[38px] px-3 py-1 text-xs font-semibold bg-rose-500/25 hover:bg-rose-500/35 text-rose-100 border border-rose-400/50 rounded shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>

        {/* Footer: Mobile-Keyboard-Safe Input or Cooldown / Resume Controls */}
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 pb-safe bg-[#0F1624] border-t border-slate-800 shrink-0">
          {session.convinced ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-emerald-300 font-mono">
                Channel complete · Tip {ship.tipNumber} stored for today’s Daily
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded transition-colors shrink-0"
              >
                Close &amp; Fly
              </button>
            </div>
          ) : isChannelClosed ? (
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-amber-200">
                {ship.captainName} cut the channel.{' '}
                {isCoolingDown
                  ? `Re-hail available in ${cooldownLeftSec}s.`
                  : 'Try a sharper or funnier angle!'}
              </div>
              <button
                type="button"
                disabled={isCoolingDown}
                onClick={handleRehail}
                className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors shrink-0 ${
                  isCoolingDown
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isCoolingDown ? `Wait ${cooldownLeftSec}s` : 'Re-Hail Captain'}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  maxLength={280}
                  disabled={sending}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Reply to ${ship.captainName}...`}
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-2 bg-[#070A12] border border-slate-700 focus:border-emerald-400 rounded text-base sm:text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || draft.trim().length === 0}
                  className="min-h-[44px] px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden min-[380px]:inline">Transmit</span>
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span className="truncate">Solve their personal request to win them over fast</span>
                <span className="tabular-nums shrink-0 ml-2">{draft.length}/280</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
