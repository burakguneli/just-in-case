import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Image as ImageIcon,
  Link2,
  Mail,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_SPONSOR,
  SPONSOR_ACCENT_SWATCHES,
  SPONSOR_PLACEMENTS,
  getSponsorLogoAsset,
  processUploadedLogoFile,
  sanitizeSponsorLogoUrl,
  type SponsorConfig,
  type SponsorLogoDisplayMode,
} from '../sim/sponsors';

interface SponsorModalProps {
  sponsor: SponsorConfig;
  onUpdateSponsor: (next: SponsorConfig) => void;
  onClose: () => void;
}

export function SponsorModal({
  sponsor,
  onUpdateSponsor,
  onClose,
}: SponsorModalProps) {
  const [brandInput, setBrandInput] = useState(
    sponsor.isPlaceholder ? '' : sponsor.brandName
  );
  const [taglineInput, setTaglineInput] = useState(
    sponsor.isPlaceholder ? '' : sponsor.tagline
  );
  const [accentColor, setAccentColor] = useState(sponsor.accentColor);
  const [logoUrl, setLogoUrl] = useState<string | null>(
    sponsor.isPlaceholder ? null : sponsor.logoUrl
  );
  const [urlFieldValue, setUrlFieldValue] = useState(
    !sponsor.isPlaceholder && sponsor.logoUrl && !sponsor.logoUrl.startsWith('data:')
      ? sponsor.logoUrl
      : ''
  );
  const [logoDisplayMode, setLogoDisplayMode] = useState<SponsorLogoDisplayMode>(
    sponsor.logoDisplayMode
  );
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoImgBroken, setLogoImgBroken] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [appliedFlash, setAppliedFlash] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setLogoImgBroken(false);
    if (logoUrl) {
      getSponsorLogoAsset(logoUrl);
    }
  }, [logoUrl]);

  const handleFileSelect = async (file: File | undefined | null) => {
    if (!file) return;
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const processedDataUrl = await processUploadedLogoFile(file);
      setLogoUrl(processedDataUrl);
      setUrlFieldValue('');
      setLogoImgBroken(false);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Unable to process that logo image.');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleUrlInputChange = (raw: string) => {
    setUrlFieldValue(raw);
    setLogoError(null);
    const trimmed = raw.trim();
    if (!trimmed) {
      if (logoUrl && !logoUrl.startsWith('data:')) {
        setLogoUrl(null);
      }
      return;
    }
    const safe = sanitizeSponsorLogoUrl(trimmed);
    if (!safe) {
      setLogoError('Enter a valid https:// or http:// image URL.');
      return;
    }
    setLogoUrl(safe);
    setLogoImgBroken(false);
  };

  const handleClearLogo = () => {
    setLogoUrl(null);
    setUrlFieldValue('');
    setLogoError(null);
    setLogoImgBroken(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleApplyPreview = () => {
    const cleanBrand = brandInput.trim();
    const safeLogo = sanitizeSponsorLogoUrl(logoUrl);

    if (!cleanBrand && !safeLogo) {
      onUpdateSponsor(DEFAULT_SPONSOR);
      return;
    }

    const nextConfig: SponsorConfig = {
      isPlaceholder: false,
      brandName: (cleanBrand || 'SPONSOR').slice(0, 22),
      tagline: taglineInput.trim().slice(0, 26) || 'Official Launch Partner',
      accentColor,
      contactEmail: sponsor.contactEmail,
      logoUrl: safeLogo,
      logoDisplayMode: safeLogo ? logoDisplayMode : 'logo_and_name',
    };

    if (safeLogo) {
      getSponsorLogoAsset(safeLogo);
    }
    onUpdateSponsor(nextConfig);
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 1800);
  };

  const handleResetDefault = () => {
    setBrandInput('');
    setTaglineInput('');
    setAccentColor(DEFAULT_SPONSOR.accentColor);
    setLogoUrl(null);
    setUrlFieldValue('');
    setLogoDisplayMode('logo_and_name');
    setLogoError(null);
    setLogoImgBroken(false);
    onUpdateSponsor(DEFAULT_SPONSOR);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(sponsor.contactEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const hasValidPreviewLogo = Boolean(logoUrl && !logoImgBroken);
  const previewBrandLabel = (brandInput.trim() || 'YOUR BRAND').toUpperCase();
  const previewTaglineLabel = taglineInput.trim() || 'Official Launch Partner';

  const mailtoSubject = brandInput.trim()
    ? `Just In Case Sponsorship — ${brandInput.trim()}`
    : 'Just In Case — In-World Rocket & Launchpad Sponsorship';
  const mailtoBody = [
    'Hi,',
    '',
    `We'd like to sponsor Just In Case${brandInput.trim() ? ` for ${brandInput.trim()}` : ''}.`,
    `Preferred display style: ${logoDisplayMode === 'logo_only' ? 'Logo Only' : 'Logo + Company Name'}`,
    taglineInput.trim() ? `Tagline: ${taglineInput.trim()}` : null,
    'Preferred dates / campaign length: ',
    'Destination link: ',
    '',
    '(Please attach your transparent PNG or SVG logo file to this email.)',
  ]
    .filter(Boolean)
    .join('\n');

  const steps = [
    {
      num: '01',
      title: 'Preview Your Logo Live',
      detail: 'Upload a logo or paste an image URL below to see it directly on the launch gantry, boats & rocket.',
    },
    {
      num: '02',
      title: 'Every Placement Included',
      detail: 'One sponsorship covers all 5 in-world & UI placements with zero intrusive popups.',
    },
    {
      num: '03',
      title: 'Email Us to Go Live',
      detail: 'Send your transparent PNG/SVG logo, tagline & link to reserve dates for all pilots.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sponsor-modal-title"
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-[#0B0E17] border border-slate-800 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
              In-World Sponsorships · Zero Popup Ads
            </div>
            <h2
              id="sponsor-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-100 mt-0.5"
            >
              Advertise on the Launchpad &amp; Fly Your Logo to Orbit
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sponsorship modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 01 // How It Works */}
          <section className="space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              01 // How to Place an Ad
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className="bg-[#111827]/70 border border-slate-800 rounded-lg p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-300">{step.num}</span>
                    <span className="text-xs font-semibold text-slate-100">{step.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 02 // Live Interactive Pad & Logo Preview */}
          <section className="border-t border-slate-800 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-200 font-semibold">
                  02 // Live Preview — Upload Logo or URL
                </span>
              </div>
              {(!sponsor.isPlaceholder || logoUrl || brandInput) && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="text-[11px] font-mono text-slate-400 hover:text-slate-100 inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset to Default
                </button>
              )}
            </div>

            {/* Real-time Mini Billboard Preview */}
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2.5">
                <span>Live Billboard Preview (Gantry · Boats · Pennant)</span>
                <span>
                  {hasValidPreviewLogo
                    ? logoDisplayMode === 'logo_only'
                      ? 'Mode: Logo Only'
                      : 'Mode: Logo + Name'
                    : 'Mode: Text Banner'}
                </span>
              </div>

              <div
                className="mx-auto max-w-md rounded-lg bg-[#0B0E17] border-2 overflow-hidden shadow-lg"
                style={{ borderColor: accentColor }}
              >
                <div className="h-2 w-full" style={{ backgroundColor: accentColor }} />
                <div className="p-3.5 min-h-[78px] flex items-center justify-center">
                  {hasValidPreviewLogo && logoUrl && logoDisplayMode === 'logo_only' ? (
                    <div className="w-full h-14 px-4 py-2 rounded bg-slate-50/95 flex items-center justify-center overflow-hidden">
                      <img
                        src={logoUrl}
                        alt={previewBrandLabel}
                        onError={() => {
                          setLogoImgBroken(true);
                          setLogoError('Could not load image from that URL. Falling back to text.');
                        }}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : hasValidPreviewLogo && logoUrl ? (
                    <div className="w-full flex items-center gap-3.5">
                      <div className="w-14 h-14 shrink-0 rounded bg-slate-50/95 p-1.5 flex items-center justify-center overflow-hidden">
                        <img
                          src={logoUrl}
                          alt={previewBrandLabel}
                          onError={() => {
                            setLogoImgBroken(true);
                            setLogoError('Could not load image from that URL. Falling back to text.');
                          }}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <div className="font-display text-base font-bold text-slate-50 tracking-wide truncate">
                          {previewBrandLabel}
                        </div>
                        <div
                          className="font-mono text-xs truncate mt-0.5"
                          style={{ color: accentColor }}
                        >
                          {previewTaglineLabel}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
                      <div className="font-display text-base font-bold text-slate-50 tracking-wide">
                        {previewBrandLabel}
                      </div>
                      <div
                        className="font-mono text-xs mt-0.5"
                        style={{ color: accentColor }}
                      >
                        {previewTaglineLabel}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Logo Upload + URL + Display Mode Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* File Upload Dropzone */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-300 block">
                  Upload Company Logo (PNG, SVG, JPG, WebP)
                </span>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    void handleFileSelect(file);
                  }}
                  className={`border border-dashed rounded-lg p-3 flex items-center justify-between gap-3 transition-colors ${
                    isDragOver
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-700 bg-slate-900/60 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-300 shrink-0">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">
                        {uploadingLogo
                          ? 'Optimizing logo...'
                          : logoUrl?.startsWith('data:')
                          ? 'Uploaded logo ready'
                          : 'Drop logo or choose file'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Transparent PNG/SVG · max 5 MB
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors"
                    >
                      Choose File
                    </button>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={handleClearLogo}
                        title="Remove logo"
                        aria-label="Remove logo"
                        className="p-1.5 text-slate-400 hover:text-rose-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                    onChange={(e) => void handleFileSelect(e.target.files?.[0])}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Direct Logo Image URL + Display Mode */}
              <div className="space-y-3">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                    <Link2 className="w-3 h-3 text-slate-400" />
                    Or Paste Logo Image URL
                  </span>
                  <input
                    type="url"
                    value={urlFieldValue}
                    onChange={(e) => handleUrlInputChange(e.target.value)}
                    placeholder="https://company.com/logo.png"
                    className="w-full px-3 py-2 text-xs text-slate-100 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-cyan-400 font-mono"
                  />
                </label>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                    <ImageIcon className="w-3 h-3 text-slate-400" />
                    Logo Display Mode
                  </span>
                  <div className="grid grid-cols-2 border border-slate-700 rounded-md overflow-hidden bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setLogoDisplayMode('logo_and_name')}
                      className={`py-1.5 px-2 text-xs font-medium transition-colors ${
                        logoDisplayMode === 'logo_and_name'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Logo + Name
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoDisplayMode('logo_only')}
                      className={`py-1.5 px-2 text-xs font-medium border-l border-slate-700 transition-colors ${
                        logoDisplayMode === 'logo_only'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Logo Only
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {logoError && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/35 border border-amber-500/40 rounded-md px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{logoError}</span>
              </div>
            )}

            {/* Brand Name & Cheer Tagline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400 block">
                  Company / Brand Name {logoDisplayMode === 'logo_only' && logoUrl ? '(optional in Logo Only mode)' : ''}
                </span>
                <input
                  type="text"
                  maxLength={22}
                  value={brandInput}
                  onChange={(e) => setBrandInput(e.target.value)}
                  placeholder="e.g. Acme Aerospace"
                  className="w-full px-3 py-2 text-xs text-slate-100 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-cyan-400"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400 block">Short Cheer Tagline</span>
                <input
                  type="text"
                  maxLength={26}
                  value={taglineInput}
                  onChange={(e) => setTaglineInput(e.target.value)}
                  placeholder="e.g. Fuel for Orbit"
                  className="w-full px-3 py-2 text-xs text-slate-100 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-cyan-400"
                />
              </label>
            </div>

            {/* Accent Color Swatches & Apply Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-400">ACCENT:</span>
                {SPONSOR_ACCENT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setAccentColor(swatch.hex)}
                    title={swatch.label}
                    aria-label={swatch.label}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      accentColor === swatch.hex
                        ? 'border-white scale-110'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleApplyPreview}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
              >
                {appliedFlash ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Applied Live on Pad</span>
                  </>
                ) : (
                  <span>Apply Live on Pad &amp; Boats</span>
                )}
              </button>
            </div>
          </section>

          {/* 03 // Placement Specifications */}
          <section className="border-t border-slate-800 pt-5 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              03 // Included Placement Specs (All 5 Surfaces)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SPONSOR_PLACEMENTS.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#111827]/70 border border-slate-800/90 rounded-lg p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{item.title}</span>
                    <span className="text-[10px] font-mono text-cyan-300/90 shrink-0">
                      {item.visibility}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{item.surface}</p>
                  <div className="text-[10px] font-mono text-slate-300 pt-0.5">{item.spec}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Direct Email CTA Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-800 bg-[#080B13] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-xs font-semibold text-slate-100">
              Ready to launch your sponsorship for all pilots?
            </div>
            <div className="text-xs font-mono text-slate-400 mt-0.5">
              Send your logo &amp; preferred dates to <span className="text-cyan-300">{sponsor.contactEmail}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied Email' : 'Copy Email'}
            </button>
            <a
              href={`mailto:${sponsor.contactEmail}?subject=${encodeURIComponent(mailtoSubject)}&body=${encodeURIComponent(mailtoBody)}`}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              Email to Sponsor
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
