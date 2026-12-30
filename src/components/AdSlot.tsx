import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ExternalLink, Megaphone, X } from 'lucide-react';
import type { SponsorConfig } from '../sim/sponsors';

export type AdPlacement = 'hud' | 'debrief' | 'briefing';

interface AdSlotProps {
  placement: AdPlacement;
  dismissible?: boolean;
  className?: string;
  sponsor?: SponsorConfig;
  onOpenSponsorModal?: () => void;
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const HUD_DISMISS_STORAGE_KEY = 'jic_ad_hud_dismissed_v1';
const ADSENSE_SCRIPT_ID = 'jic-adsense-script';

function isSafeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getAdSenseSlot(placement: AdPlacement): string {
  const env = import.meta.env;
  const specific =
    placement === 'hud'
      ? env.VITE_ADSENSE_SLOT_HUD
      : placement === 'debrief'
        ? env.VITE_ADSENSE_SLOT_DEBRIEF
        : env.VITE_ADSENSE_SLOT_BRIEFING;

  return String(specific || env.VITE_ADSENSE_SLOT || '').trim();
}

function ensureAdSenseScript(clientId: string) {
  if (typeof document === 'undefined') return;
  if (document.getElementById(ADSENSE_SCRIPT_ID)) return;

  const script = document.createElement('script');
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

export const AdSlot: React.FC<AdSlotProps> = ({
  placement,
  dismissible = false,
  className = '',
  sponsor,
  onOpenSponsorModal,
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissible || placement !== 'hud') return false;
    try {
      return window.sessionStorage.getItem(HUD_DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const pushedRef = useRef(false);

  const activeLogoUrl = sponsor && !sponsor.isPlaceholder ? sponsor.logoUrl : null;
  useEffect(() => {
    setLogoLoadFailed(false);
  }, [activeLogoUrl]);

  const env = import.meta.env;
  const adSenseClient = String(env.VITE_ADSENSE_CLIENT || '').trim();
  const adSenseSlot = getAdSenseSlot(placement);
  const hasAdSense = Boolean(adSenseClient && adSenseSlot);

  const envSponsorTitle = String(env.VITE_SPONSOR_TITLE || '').trim();
  const envSponsorBody = String(env.VITE_SPONSOR_BODY || '').trim();
  const envSponsorCta = String(env.VITE_SPONSOR_CTA || 'Visit').trim();
  const envSponsorUrl = isSafeHttpUrl(env.VITE_SPONSOR_URL);
  const hasEnvDirectSponsor = Boolean(envSponsorTitle && envSponsorUrl && sponsor?.isPlaceholder !== false);

  useEffect(() => {
    if (dismissed || !hasAdSense || pushedRef.current) return;
    ensureAdSenseScript(adSenseClient);
    pushedRef.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ad blockers or preview sandboxes may block adsbygoogle gracefully.
    }
  }, [dismissed, hasAdSense, adSenseClient]);

  if (dismissed) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    if (placement === 'hud') {
      try {
        window.sessionStorage.setItem(HUD_DISMISS_STORAGE_KEY, '1');
      } catch {
        // Ignore storage restrictions.
      }
    }
  };

  const isHud = placement === 'hud';
  const showCustomPreview = Boolean(sponsor && !sponsor.isPlaceholder);
  const hasVisibleLogo = Boolean(activeLogoUrl && !logoLoadFailed);
  const accentHex = sponsor?.accentColor || '#38BDF8';

  const baseContainerClass = isHud
    ? 'pointer-events-auto w-[360px] bg-[#0B101D]/92 backdrop-blur-md border border-slate-700/90 rounded-lg shadow-xl'
    : 'w-full bg-[#0E1422] border border-slate-700/85 rounded-lg';

  if (hasAdSense) {
    return (
      <aside aria-label="Sponsored placement" className={`${baseContainerClass} px-4 py-3 ${className}`}>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Sponsored
          </span>
          {dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Hide sponsored slot for this session"
              className="text-slate-500 hover:text-slate-300 transition-colors p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className={isHud ? 'min-h-[60px] overflow-hidden' : 'min-h-[72px] overflow-hidden'}>
          <ins
            className={`adsbygoogle block w-full ${isHud ? 'h-[60px]' : 'min-h-[72px]'}`}
            data-ad-client={adSenseClient}
            data-ad-slot={adSenseSlot}
            data-ad-format={isHud ? 'horizontal' : 'auto'}
            data-full-width-responsive={isHud ? 'false' : 'true'}
          />
        </div>
      </aside>
    );
  }

  if (hasEnvDirectSponsor && envSponsorUrl) {
    return (
      <aside aria-label="Sponsored placement" className={`${baseContainerClass} px-4 py-3.5 ${className}`}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Official Launch Sponsor
          </span>
          {dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Hide sponsored slot"
              className="text-slate-500 hover:text-slate-300 transition-colors p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between gap-3.5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-100 truncate">{envSponsorTitle}</div>
            {envSponsorBody && (
              <p className="text-xs text-slate-400 leading-snug line-clamp-2 mt-0.5">
                {envSponsorBody}
              </p>
            )}
          </div>
          <a
            href={envSponsorUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-slate-950/80 hover:bg-slate-800 text-xs font-medium text-slate-100 transition-colors"
          >
            <span>{envSponsorCta}</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      </aside>
    );
  }

  // Interactive Sponsor / Contact Us Card — clicking anywhere opens the Sponsorship & Logo Preview Modal
  const interactiveCardClasses = onOpenSponsorModal
    ? 'group w-full text-left cursor-pointer hover:border-cyan-400/75 hover:bg-[#131C30] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-colors'
    : 'w-full text-left';

  const cardInner = (
    <div className="px-4 py-3.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
          {showCustomPreview ? 'Live Sponsor Preview' : 'In-World Sponsorship Spot Open'}
        </span>
        <span className="text-[11px] font-mono text-cyan-300 group-hover:text-cyan-200 inline-flex items-center gap-1 transition-colors">
          <span>{showCustomPreview ? 'Edit Logo & Specs' : 'How to Advertise'}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </div>

      {showCustomPreview && sponsor ? (
        sponsor.logoDisplayMode === 'logo_only' && hasVisibleLogo && activeLogoUrl ? (
          <div className="flex items-center justify-between gap-3">
            <div className="h-12 max-w-[240px] px-3.5 py-1.5 rounded-md bg-slate-50/95 border border-slate-200/30 flex items-center justify-center overflow-hidden">
              <img
                src={activeLogoUrl}
                alt={sponsor.brandName}
                onError={() => setLogoLoadFailed(true)}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="text-right min-w-0">
              <div className="text-xs font-medium text-slate-200 truncate">
                {sponsor.tagline}
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                Logo-only mode active
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3.5">
            {hasVisibleLogo && activeLogoUrl ? (
              <div className="w-12 h-12 shrink-0 rounded-md bg-slate-50/95 border border-slate-200/30 p-1.5 flex items-center justify-center overflow-hidden">
                <img
                  src={activeLogoUrl}
                  alt={sponsor.brandName}
                  onError={() => setLogoLoadFailed(true)}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div
                className="w-11 h-11 shrink-0 rounded-md border border-slate-700/80 flex items-center justify-center font-display text-sm font-bold text-slate-950"
                style={{ backgroundColor: accentHex }}
              >
                {sponsor.brandName.trim().slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-100 truncate">
                {sponsor.brandName}
              </div>
              <p className="text-xs text-slate-300 leading-snug line-clamp-2 mt-0.5">
                {sponsor.tagline}
              </p>
            </div>
          </div>
        )
      ) : (
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 shrink-0 rounded-md bg-cyan-500/12 border border-cyan-500/40 flex items-center justify-center text-cyan-300 group-hover:bg-cyan-500/20 transition-colors">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-100 leading-tight">
              Your Logo Can Fly Here — Contact Us
            </div>
            <p className="text-xs text-slate-300 leading-snug mt-1">
              Put your company logo on the launch gantry, cheering boats, rocket pennant &amp; briefing cards. Click to preview live.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <aside aria-label="Sponsored placement" className={`${className}`}>
      {onOpenSponsorModal ? (
        <button
          type="button"
          onClick={onOpenSponsorModal}
          className={`${baseContainerClass} ${interactiveCardClasses} relative block`}
        >
          {cardInner}
        </button>
      ) : (
        <div className={`${baseContainerClass} ${interactiveCardClasses}`}>{cardInner}</div>
      )}
    </aside>
  );
};
