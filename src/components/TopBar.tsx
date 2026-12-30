import type { UserProfileDoc } from '../types/game';

export type ActivePanel = 'NONE' | 'CAREER' | 'MISSION' | 'LEAGUES' | 'LOG';

interface TopBarProps {
  activePanel: ActivePanel;
  onSelectPanel: (panel: ActivePanel) => void;
  pilotProfile: UserProfileDoc | null;
  authLoading: boolean;
  onSignIn: () => void;
  onOpenProfile: () => void;
}

export function TopBar({
  activePanel,
  onSelectPanel,
  pilotProfile,
  authLoading,
  onSignIn,
  onOpenProfile,
}: TopBarProps) {
  const navItems: { id: ActivePanel; label: string; mobileLabel: string }[] = [
    { id: 'NONE', label: 'Flight Deck', mobileLabel: 'Play' },
    { id: 'CAREER', label: 'Career', mobileLabel: 'Career' },
    { id: 'MISSION', label: 'Daily', mobileLabel: 'Daily' },
    { id: 'LEAGUES', label: 'Leagues', mobileLabel: 'Leagues' },
    { id: 'LOG', label: 'Log', mobileLabel: 'Log' },
  ];

  return (
    <header className="h-12 [@media(max-height:520px)]:h-10 w-full bg-[#0B0E17]/95 border-b border-slate-800/90 px-2 min-[400px]:px-3 sm:px-6 px-safe flex items-center justify-between gap-1.5 min-[400px]:gap-2.5 sm:gap-8 z-30 shrink-0">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectPanel('NONE')}
        className="font-display text-[13px] min-[400px]:text-sm sm:text-lg font-bold tracking-tight text-slate-100 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px] flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
      >
        Just In Case
      </button>

      {/* Zone 2: Clean single-line text nav links */}
      <nav aria-label="Primary navigation" className="flex items-center gap-2 min-[400px]:gap-3 sm:gap-7 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const isActive = activePanel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPanel(activePanel === item.id && item.id !== 'NONE' ? 'NONE' : item.id)}
              className={`relative min-h-[44px] [@media(max-height:520px)]:min-h-[40px] px-0.5 flex items-center text-[11px] min-[400px]:text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <span className="sm:hidden">{item.mobileLabel}</span>
              <span className="hidden sm:inline">{item.label}</span>
              {isActive && (
                <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-cyan-400" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="shrink-0">
        {pilotProfile ? (
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[34px] px-2 min-[400px]:px-2.5 sm:px-3.5 py-1 text-[11px] min-[400px]:text-xs font-medium text-slate-100 bg-slate-800/90 border border-slate-700 rounded-md hover:border-cyan-400/60 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 max-w-[78px] min-[400px]:max-w-[96px] sm:max-w-[160px] truncate"
          >
            {pilotProfile.callsign}
          </button>
        ) : (
          <button
            type="button"
            disabled={authLoading}
            onClick={onSignIn}
            className="min-h-[34px] px-2 min-[400px]:px-2.5 sm:px-4 py-1 text-[11px] min-[400px]:text-xs font-semibold text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {authLoading ? '...' : 'Sign In'}
          </button>
        )}
      </div>
    </header>
  );
}
