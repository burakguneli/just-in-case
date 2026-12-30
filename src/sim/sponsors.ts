export type SponsorLogoDisplayMode = 'logo_and_name' | 'logo_only';

export interface SponsorConfig {
  isPlaceholder: boolean;
  brandName: string;
  tagline: string;
  accentColor: string;
  contactEmail: string;
  logoUrl: string | null;
  logoDisplayMode: SponsorLogoDisplayMode;
}

export interface SponsorPlacementSpec {
  id: string;
  title: string;
  surface: string;
  spec: string;
  visibility: string;
}

export interface SponsorLogoAsset {
  url: string;
  img: HTMLImageElement | null;
  status: 'loading' | 'loaded' | 'error';
}

const SPONSOR_PREVIEW_KEY = 'jic_sponsor_preview_v1';
const MAX_LOGO_URL_LENGTH = 280_000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

export function sanitizeSponsorLogoUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_LOGO_URL_LENGTH) return null;

  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const envSponsorTitle = String(import.meta.env?.VITE_SPONSOR_TITLE || '').trim();
const envSponsorBody = String(import.meta.env?.VITE_SPONSOR_BODY || '').trim();
const envSponsorEmail = String(import.meta.env?.VITE_SPONSOR_EMAIL || '').trim();
const envSponsorLogoUrl = sanitizeSponsorLogoUrl(
  String(import.meta.env?.VITE_SPONSOR_LOGO_URL || '')
);
const envSponsorLogoMode: SponsorLogoDisplayMode =
  String(import.meta.env?.VITE_SPONSOR_LOGO_MODE || '').trim() === 'logo_only'
    ? 'logo_only'
    : 'logo_and_name';

/**
 * Edit DEFAULT_SPONSOR (or set VITE_SPONSOR_TITLE / VITE_SPONSOR_BODY / VITE_SPONSOR_EMAIL / VITE_SPONSOR_LOGO_URL)
 * once you sign a real sponsor — every rocket top banner, boat sign, gantry board, UI card, and planet flag updates automatically.
 */
export const DEFAULT_SPONSOR: SponsorConfig = {
  isPlaceholder: !envSponsorTitle && !envSponsorLogoUrl,
  brandName: envSponsorTitle || 'YOUR AD HERE',
  tagline: envSponsorBody || 'Click to Sponsor',
  accentColor: '#38BDF8',
  contactEmail: envSponsorEmail || 'burak.guneli@gmail.com',
  logoUrl: envSponsorLogoUrl,
  logoDisplayMode: envSponsorLogoMode,
};

export const SPONSOR_ACCENT_SWATCHES = [
  { label: 'Orbital Cyan', hex: '#38BDF8' },
  { label: 'Launch Amber', hex: '#F59E0B' },
  { label: 'Mission Emerald', hex: '#10B981' },
  { label: 'Booster Coral', hex: '#F43F5E' },
  { label: 'Solar Violet', hex: '#A78BFA' },
] as const;

export const SPONSOR_PLACEMENTS: SponsorPlacementSpec[] = [
  {
    id: 'gantry',
    title: 'Launchpad Gantry Billboard',
    surface: 'Steel launch tower directly beside the rocket',
    spec: 'Transparent PNG/SVG · 3:1 wide or 1:1 mark',
    visibility: 'Pre-launch & pad camera',
  },
  {
    id: 'boats',
    title: 'Cheering Spectator Boats (×5)',
    surface: 'Waving cheer placards along the launch shoreline',
    spec: 'Transparent PNG/SVG · Logo only or Logo + Name',
    visibility: 'Pad, liftoff & splashdown',
  },
  {
    id: 'rocket',
    title: 'Rocket Top Pennant & Core Stripe',
    surface: 'Fluttering nose pennant + booster livery band',
    spec: 'Wide logo or crisp emblem + accent hex',
    visibility: 'Pad through 650 km climb',
  },
  {
    id: 'recovery',
    title: 'Recovery Carrier & Planet Flags',
    surface: 'Ocean splashdown ship & Moon/Mars landing flags',
    spec: 'Auto-adapted emblem & brand accent color',
    visibility: 'Landing & recovery milestones',
  },
  {
    id: 'ui',
    title: 'Briefing & Debrief Sponsor Cards',
    surface: 'Mission briefing drawer & post-flight score screen',
    spec: 'Logo + headline + tagline + click-through link',
    visibility: 'Every flight briefing & debrief',
  },
];

export function getBoatSignCopy(
  sponsor: SponsorConfig,
  boatIndex: number
): { line1: string; line2: string } {
  if (!sponsor.isPlaceholder) {
    const cleanBrand = sponsor.brandName.trim().slice(0, 18).toUpperCase() || 'SPONSOR';
    const cleanTag = sponsor.tagline.trim().slice(0, 22) || 'Official Launch Partner';
    return { line1: cleanBrand, line2: cleanTag };
  }

  const placeholderSigns: { line1: string; line2: string }[] = [
    { line1: 'YOUR AD HERE', line2: 'CLICK TO SPONSOR' },
    { line1: 'SPONSOR THIS LAUNCH', line2: 'CLICK FOR DETAILS' },
    { line1: 'FLY YOUR LOGO', line2: 'CONTACT US' },
    { line1: 'YOUR BRAND ON BOATS', line2: 'CLICK TO PREVIEW' },
    { line1: 'ADVERTISE HERE', line2: 'CONTACT US' },
  ];
  return placeholderSigns[boatIndex % placeholderSigns.length];
}

// Cached HTMLImageElement loader for zero-overhead 60fps canvas rendering
const logoAssetCache = new Map<string, SponsorLogoAsset>();

export function getSponsorLogoAsset(rawUrl: string | null | undefined): SponsorLogoAsset | null {
  const url = sanitizeSponsorLogoUrl(rawUrl);
  if (!url) return null;

  const existing = logoAssetCache.get(url);
  if (existing) return existing;

  const asset: SponsorLogoAsset = {
    url,
    img: null,
    status: 'loading',
  };
  logoAssetCache.set(url, asset);

  if (typeof Image === 'undefined') {
    asset.status = 'error';
    return asset;
  }

  const loadImage = (useCors: boolean) => {
    const img = new Image();
    if (useCors && !url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        asset.img = img;
        asset.status = 'loaded';
      } else {
        asset.status = 'error';
      }
    };
    img.onerror = () => {
      // Retry once without CORS for external logo URLs that disallow anonymous CORS headers
      if (useCors && !url.startsWith('data:')) {
        loadImage(false);
      } else {
        asset.img = null;
        asset.status = 'error';
      }
    };
    img.src = url;
  };

  loadImage(true);
  return asset;
}

/**
 * Resize and encode an uploaded company logo image into a compact PNG/WebP data URL
 * (max 256px longest side) so it stays razor-sharp on canvas billboards and fits safely in localStorage.
 */
export async function processUploadedLogoFile(file: File): Promise<string> {
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    throw new Error('Please upload a PNG, SVG, JPG, WebP, or GIF logo file.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Logo file must be under 5 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });

  // Load into an Image and scale onto a bounded offscreen canvas to preserve crisp alpha transparency
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => {
      if (el.naturalWidth > 0 && el.naturalHeight > 0) {
        resolve(el);
      } else {
        reject(new Error('That image appears to be empty or corrupted.'));
      }
    };
    el.onerror = () => reject(new Error('Browser could not decode that logo file.'));
    el.src = rawDataUrl;
  });

  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let output = canvas.toDataURL('image/png');
  if (output.length > 95_000) {
    const webp = canvas.toDataURL('image/webp', 0.88);
    if (webp.startsWith('data:image/webp') && webp.length < output.length) {
      output = webp;
    }
  }

  const sanitized = sanitizeSponsorLogoUrl(output);
  if (!sanitized) {
    throw new Error('Processed logo exceeded browser storage limits. Try a smaller image.');
  }
  return sanitized;
}

export function loadSponsorPreview(): SponsorConfig {
  try {
    const raw = localStorage.getItem(SPONSOR_PREVIEW_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SponsorConfig>;
      const logoUrl = sanitizeSponsorLogoUrl(parsed?.logoUrl);
      const hasBrand = typeof parsed?.brandName === 'string' && parsed.brandName.trim().length > 0;
      if (parsed && (hasBrand || logoUrl)) {
        return {
          isPlaceholder: Boolean(parsed.isPlaceholder),
          brandName: hasBrand ? parsed.brandName!.slice(0, 22) : 'SPONSOR',
          tagline:
            typeof parsed.tagline === 'string'
              ? parsed.tagline.slice(0, 26)
              : DEFAULT_SPONSOR.tagline,
          accentColor:
            typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor)
              ? parsed.accentColor
              : DEFAULT_SPONSOR.accentColor,
          contactEmail: DEFAULT_SPONSOR.contactEmail,
          logoUrl,
          logoDisplayMode:
            parsed.logoDisplayMode === 'logo_only' ? 'logo_only' : 'logo_and_name',
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_SPONSOR;
}

export function saveSponsorPreview(config: SponsorConfig): void {
  try {
    if (config.isPlaceholder) {
      localStorage.removeItem(SPONSOR_PREVIEW_KEY);
    } else {
      localStorage.setItem(SPONSOR_PREVIEW_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage write errors
  }
}
