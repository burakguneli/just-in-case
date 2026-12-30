import { useId } from 'react';
import type { CharacterOriginType, CharacterPortraitSpec } from '../types/game';

export type PortraitMoodTier = 'grumpy' | 'skeptical' | 'intrigued' | 'delighted';

export function getPortraitMoodTier(mood: number, convinced: boolean): PortraitMoodTier {
  if (convinced || mood >= 80) return 'delighted';
  if (mood >= 55) return 'intrigued';
  if (mood >= 30) return 'skeptical';
  return 'grumpy';
}

interface CharacterPortraitProps {
  portrait: CharacterPortraitSpec;
  originType: CharacterOriginType;
  accentColor: string;
  mood: number;
  convinced?: boolean;
  requestSolved?: boolean;
  locked?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-24 h-24',
};

export function CharacterPortrait({
  portrait,
  originType,
  accentColor,
  mood,
  convinced = false,
  requestSolved = false,
  locked = false,
  size = 'md',
  className = '',
  label,
}: CharacterPortraitProps) {
  const uid = useId().replace(/:/g, '');
  const moodTier = getPortraitMoodTier(mood, convinced);
  const sizeClass = SIZE_CLASSES[size];

  if (locked) {
    return (
      <svg
        viewBox="0 0 120 120"
        className={`${sizeClass} shrink-0 rounded-md border border-slate-800 bg-[#070B13] select-none ${className}`}
        role="img"
        aria-label={label ?? 'Unidentified space traveler silhouette'}
      >
        <defs>
          <radialGradient id={`lockGlow_${uid}`} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#1E293B" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#070B13" stopOpacity="1" />
          </radialGradient>
        </defs>
        <rect width="120" height="120" fill={`url(#lockGlow_${uid})`} />
        <g stroke="#1E293B" strokeWidth="0.8" opacity="0.55">
          <line x1="0" y1="30" x2="120" y2="30" />
          <line x1="0" y1="60" x2="120" y2="60" />
          <line x1="0" y1="90" x2="120" y2="90" />
          <circle cx="60" cy="56" r="36" fill="none" strokeDasharray="3 4" />
        </g>
        {/* Mysterious silhouette */}
        <path
          d="M24 120 C26 94 40 86 60 86 C80 86 94 94 96 120 Z"
          fill="#0F172A"
          stroke="#334155"
          strokeWidth="1.2"
        />
        <ellipse
          cx="60"
          cy="54"
          rx="23"
          ry="26"
          fill="#0F172A"
          stroke="#334155"
          strokeWidth="1.2"
        />
        <text
          x="60"
          y="63"
          textAnchor="middle"
          fill="#475569"
          fontSize="26"
          fontWeight="700"
          fontFamily="monospace"
        >
          ?
        </text>
      </svg>
    );
  }

  const {
    skinColor,
    skinShadow,
    hairColor,
    eyeColor,
    suitColor,
    trimColor,
    headShape,
    headgear,
    eyeStyle,
    facialHair = 'none',
    collarStyle,
    freckles,
    cheekGlow,
    bindi,
  } = portrait;

  const isDelighted = moodTier === 'delighted';
  const isGrumpy = moodTier === 'grumpy';
  const isSkeptical = moodTier === 'skeptical';
  const pupilShiftX = isSkeptical ? 1.8 : 0;
  const pupilShiftY = isGrumpy ? 0.6 : isDelighted ? -0.8 : 0;

  return (
    <svg
      viewBox="0 0 120 120"
      className={`${sizeClass} shrink-0 rounded-md border bg-[#070B14] select-none transition-colors duration-300 ${
        isDelighted ? 'border-emerald-400/70' : 'border-slate-700/80'
      } ${className}`}
      role="img"
      aria-label={label ?? 'Character portrait'}
    >
      <defs>
        <radialGradient id={`bg_${uid}`} cx="50%" cy="42%" r="60%">
          <stop
            offset="0%"
            stopColor={isDelighted ? '#34D399' : accentColor}
            stopOpacity={isDelighted ? '0.32' : '0.20'}
          />
          <stop offset="100%" stopColor="#070B14" stopOpacity="1" />
        </radialGradient>
        <clipPath id={`frame_${uid}`}>
          <rect x="0" y="0" width="120" height="120" rx="6" />
        </clipPath>
      </defs>

      <g clipPath={`url(#frame_${uid})`}>
        {/* Cockpit Screen Backdrop */}
        <rect width="120" height="120" fill={`url(#bg_${uid})`} />

        {/* Subtle telemetry reticle lines */}
        <g stroke={accentColor} strokeOpacity="0.14" strokeWidth="0.8">
          <line x1="0" y1="24" x2="120" y2="24" />
          <line x1="0" y1="48" x2="120" y2="48" />
          <line x1="0" y1="72" x2="120" y2="72" />
          <line x1="0" y1="96" x2="120" y2="96" />
        </g>

        {/* Back Hair / Halo Layer */}
        {headgear === 'wavy_long' && (
          <path
            d="M27 52 C22 72 25 94 34 102 L86 102 C95 94 98 72 93 52 C90 32 76 22 60 22 C44 22 30 32 27 52 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'braids_twin' && (
          <g fill={hairColor}>
            <ellipse cx="33" cy="72" rx="6" ry="18" />
            <ellipse cx="87" cy="72" rx="6" ry="18" />
            <circle cx="33" cy="91" r="4.5" />
            <circle cx="87" cy="91" r="4.5" />
            <rect x="29" y="85" width="8" height="2.6" rx="1" fill={trimColor} />
            <rect x="83" y="85" width="8" height="2.6" rx="1" fill={trimColor} />
          </g>
        )}
        {headgear === 'sleek_bob' && (
          <path
            d="M31 46 C28 62 29 79 35 84 L85 84 C91 79 92 62 89 46 C86 29 74 23 60 23 C46 23 34 29 31 46 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'ponytail' && (
          <g fill={hairColor}>
            <path d="M82 40 C98 46 102 68 94 88 C88 86 84 74 82 58 Z" />
            <rect x="81" y="42" width="5" height="7" rx="2" fill={trimColor} />
          </g>
        )}
        {headgear === 'headscarf' && (
          <path
            d="M28 52 C24 72 28 96 42 106 L78 106 C92 96 96 72 92 52 C88 26 76 19 60 19 C44 19 32 26 28 52 Z"
            fill={suitColor}
            stroke={trimColor}
            strokeWidth="1.6"
          />
        )}
        {headgear === 'brass_halo' && (
          <g fill="none" stroke={trimColor} strokeWidth="2.2" opacity="0.88">
            <circle cx="60" cy="54" r="36" strokeDasharray="8 4" />
            <circle cx="60" cy="54" r="31" strokeWidth="1" opacity="0.6" />
            <circle cx="60" cy="18" r="3" fill={trimColor} />
            <circle cx="96" cy="54" r="2.5" fill={trimColor} />
            <circle cx="24" cy="54" r="2.5" fill={trimColor} />
          </g>
        )}
        {headgear === 'tentacle_fringe' && (
          <g fill={hairColor}>
            <path d="M32 62 C22 72 20 88 28 96 C32 90 34 80 38 72 Z" />
            <path d="M88 62 C98 72 100 88 92 96 C88 90 86 80 82 72 Z" />
          </g>
        )}

        {/* Shoulders & Suit Collar */}
        <path
          d="M18 122 C20 96 36 88 60 88 C84 88 100 96 102 122 Z"
          fill={suitColor}
          stroke={trimColor}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {collarStyle === 'chef_jacket' && (
          <g>
            <path d="M44 90 L60 105 L76 90 L78 122 L42 122 Z" fill="#F8FAFC" />
            <path d="M48 92 L60 103 L72 92" fill="none" stroke={trimColor} strokeWidth="2.4" />
            <circle cx="53" cy="110" r="1.8" fill="#1E293B" />
            <circle cx="67" cy="110" r="1.8" fill="#1E293B" />
            <circle cx="53" cy="117" r="1.8" fill="#1E293B" />
            <circle cx="67" cy="117" r="1.8" fill="#1E293B" />
          </g>
        )}
        {collarStyle === 'scarf' && (
          <g>
            <path
              d="M36 92 Q60 108 84 92 L80 106 Q60 116 40 106 Z"
              fill={trimColor}
              fillOpacity="0.88"
            />
            <path d="M42 98 Q60 108 78 98" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.2" />
          </g>
        )}
        {collarStyle === 'parka' && (
          <path
            d="M33 94 Q60 110 87 94 Q88 105 82 108 Q60 116 38 108 Q32 105 33 94 Z"
            fill="#E2E8F0"
            fillOpacity="0.9"
          />
        )}
        {collarStyle === 'woven' && (
          <g>
            <path d="M36 94 L60 109 L84 94" fill="none" stroke={trimColor} strokeWidth="4" />
            <path d="M40 100 L60 114 L80 100" fill="none" stroke="#F8FAFC" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 3" />
          </g>
        )}
        {collarStyle === 'brass_rig' && (
          <g>
            <path d="M34 94 Q60 112 86 94" fill="none" stroke={trimColor} strokeWidth="4.5" />
            <circle cx="42" cy="100" r="1.6" fill="#0F172A" />
            <circle cx="60" cy="104" r="1.6" fill="#0F172A" />
            <circle cx="78" cy="100" r="1.6" fill="#0F172A" />
          </g>
        )}
        {collarStyle === 'crystal_mantle' && (
          <polygon
            points="30,96 46,90 60,104 74,90 90,96 82,110 60,116 38,110"
            fill={trimColor}
            fillOpacity="0.32"
            stroke={trimColor}
            strokeWidth="1.3"
          />
        )}
        {collarStyle === 'flight_suit' && (
          <g>
            <path d="M42 90 L60 106 L78 90" fill="none" stroke={trimColor} strokeWidth="2.4" />
            <rect x="74" y="106" width="12" height="5" rx="1" fill={trimColor} fillOpacity="0.75" />
          </g>
        )}

        {/* Neck */}
        <rect x="52" y="79" width="16" height="15" rx="6" fill={skinShadow} />

        {/* Ears (Humans) or Side Fins (Aliens) */}
        {originType === 'HUMAN' ? (
          <g fill={skinShadow}>
            <ellipse cx="35" cy="59" rx="4.2" ry="6.5" />
            <ellipse cx="85" cy="59" rx="4.2" ry="6.5" />
          </g>
        ) : headShape === 'mantis' || headShape === 'crested' ? (
          <g fill={skinShadow}>
            <polygon points="35,56 26,50 32,64" />
            <polygon points="85,56 94,50 88,64" />
          </g>
        ) : null}

        {/* Head Base Shape */}
        {headShape === 'oval' && (
          <ellipse cx="60" cy="57" rx="24" ry="27" fill={skinColor} stroke={skinShadow} strokeWidth="1.2" />
        )}
        {headShape === 'round' && (
          <ellipse cx="60" cy="58" rx="26" ry="25" fill={skinColor} stroke={skinShadow} strokeWidth="1.2" />
        )}
        {headShape === 'square' && (
          <rect x="35" y="31" width="50" height="53" rx="16" fill={skinColor} stroke={skinShadow} strokeWidth="1.2" />
        )}
        {headShape === 'heart' && (
          <path
            d="M36 52 C36 35 46 30 60 30 C74 30 84 35 84 52 C84 68 72 82 60 85 C48 82 36 68 36 52 Z"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.2"
          />
        )}
        {headShape === 'bulbous' && (
          <path
            d="M32 50 C31 32 43 24 60 24 C77 24 89 32 88 50 C87 68 75 83 60 84 C45 83 33 68 32 50 Z"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.3"
          />
        )}
        {headShape === 'crystal' && (
          <polygon
            points="60,26 84,42 80,72 60,85 40,72 36,42"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.4"
          />
        )}
        {headShape === 'horned' && (
          <path
            d="M34 48 C34 34 45 29 60 29 C75 29 86 34 86 48 L84 72 C82 81 72 85 60 85 C48 85 38 81 36 72 Z"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.4"
          />
        )}
        {headShape === 'mantis' && (
          <path
            d="M34 45 C36 31 48 28 60 28 C72 28 84 31 86 45 L75 76 C71 83 66 86 60 86 C54 86 49 83 45 76 Z"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.3"
          />
        )}
        {headShape === 'helm_brass' && (
          <g>
            <rect x="35" y="29" width="50" height="55" rx="14" fill={skinColor} stroke={skinShadow} strokeWidth="2" />
            <line x1="60" y1="29" x2="60" y2="39" stroke={skinShadow} strokeWidth="1.5" />
            <circle cx="40" cy="36" r="1.4" fill={skinShadow} />
            <circle cx="80" cy="36" r="1.4" fill={skinShadow} />
          </g>
        )}
        {headShape === 'crested' && (
          <path
            d="M36 52 C36 35 46 28 60 27 C74 28 84 35 84 52 C84 69 73 82 60 85 C47 82 36 69 36 52 Z"
            fill={skinColor}
            stroke={skinShadow}
            strokeWidth="1.3"
          />
        )}

        {/* Subtle Chin Shadow */}
        <path
          d="M44 76 Q60 84 76 76"
          fill="none"
          stroke={skinShadow}
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Freckles / Cheek Glow / Bindi */}
        {freckles && (
          <g fill="#B45309" opacity="0.5">
            <circle cx="44" cy="64" r="0.9" />
            <circle cx="47" cy="66" r="0.9" />
            <circle cx="42" cy="67" r="0.8" />
            <circle cx="76" cy="64" r="0.9" />
            <circle cx="73" cy="66" r="0.9" />
            <circle cx="78" cy="67" r="0.8" />
          </g>
        )}
        {(cheekGlow || isDelighted) && (
          <g fill={originType === 'HUMAN' ? '#FB7185' : trimColor} opacity={isDelighted ? 0.34 : 0.22}>
            <ellipse cx="44" cy="65" rx="5.5" ry="3" />
            <ellipse cx="76" cy="65" rx="5.5" ry="3" />
          </g>
        )}
        {bindi && <circle cx="60" cy="48" r="2" fill="#EF4444" stroke="#FBBF24" strokeWidth="0.6" />}

        {/* Nose */}
        {originType === 'HUMAN' ? (
          <path
            d="M60 55 L58.5 64 Q60 66 62 64"
            fill="none"
            stroke={skinShadow}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ) : headShape !== 'helm_brass' ? (
          <g fill={skinShadow} opacity="0.7">
            <circle cx="57.5" cy="63" r="1.2" />
            <circle cx="62.5" cy="63" r="1.2" />
          </g>
        ) : null}

        {/* EYES LAYER (Mood-Reactive!) */}
        {eyeStyle === 'cyclops' ? (
          <g>
            <circle cx="60" cy="54" r="12" fill="#0F172A" stroke={trimColor} strokeWidth="2.2" />
            <circle
              cx={60 + pupilShiftX}
              cy={54 + pupilShiftY}
              r={isDelighted ? 6.5 : isGrumpy ? 4.5 : 5.5}
              fill={eyeColor}
            />
            <circle cx={58 + pupilShiftX} cy={51 + pupilShiftY} r="2" fill="#FFFFFF" />
            {isGrumpy && (
              <path d="M47 46 L73 50" stroke={skinShadow} strokeWidth="3.5" strokeLinecap="round" />
            )}
          </g>
        ) : eyeStyle === 'visor_hud' ? (
          <g>
            <rect x="39" y="48" width="42" height="12" rx="4" fill="#020617" stroke={trimColor} strokeWidth="1.6" />
            {isDelighted ? (
              <g stroke="#34D399" strokeWidth="2.2" fill="none" strokeLinecap="round">
                <path d="M46 55 Q50 50 54 55" />
                <path d="M66 55 Q70 50 74 55" />
              </g>
            ) : isGrumpy ? (
              <g stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round">
                <line x1="46" y1="52" x2="54" y2="55" />
                <line x1="74" y1="52" x2="66" y2="55" />
              </g>
            ) : (
              <g fill={trimColor}>
                <rect x={47 + pupilShiftX} y="52" width="7" height="3.5" rx="1" />
                <rect x={66 + pupilShiftX} y="52" width="7" height="3.5" rx="1" />
              </g>
            )}
          </g>
        ) : eyeStyle === 'quad_eye' ? (
          <g>
            {[
              [48, 51, 3.8],
              [72, 51, 3.8],
              [52, 60, 2.8],
              [68, 60, 2.8],
            ].map(([cx, cy, r], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r={r + 1.2} fill="#0F172A" stroke={trimColor} strokeWidth="1" />
                <circle cx={cx + pupilShiftX * 0.6} cy={cy + pupilShiftY * 0.6} r={r * 0.72} fill={eyeColor} />
                <circle cx={cx - 0.8} cy={cy - 0.8} r="1" fill="#FFFFFF" />
              </g>
            ))}
          </g>
        ) : eyeStyle === 'tri_eye' ? (
          <g>
            {[
              [47, 56, 4.4],
              [73, 56, 4.4],
              [60, 44, 3.8],
            ].map(([cx, cy, r], idx) => (
              <g key={idx}>
                <ellipse cx={cx} cy={cy} rx={r} ry={isGrumpy ? r * 0.65 : r} fill="#FFFFFF" />
                <circle cx={cx + pupilShiftX} cy={cy + pupilShiftY} r={r * 0.55} fill="#0F172A" />
                <circle cx={cx + pupilShiftX - 1} cy={cy + pupilShiftY - 1} r="1.2" fill="#FFFFFF" />
              </g>
            ))}
          </g>
        ) : eyeStyle === 'slit_glow' ? (
          <g>
            <ellipse cx="48" cy="55" rx="6.2" ry={isGrumpy ? 2.6 : 4.2} fill={eyeColor} />
            <ellipse cx="72" cy="55" rx="6.2" ry={isGrumpy ? 2.6 : 4.2} fill={eyeColor} />
            <ellipse cx={48 + pupilShiftX} cy={55 + pupilShiftY} rx="1.6" ry="3.2" fill="#0F172A" />
            <ellipse cx={72 + pupilShiftX} cy={55 + pupilShiftY} rx="1.6" ry="3.2" fill="#0F172A" />
          </g>
        ) : eyeStyle === 'wide_alien' ? (
          <g>
            <ellipse cx="47" cy="55" rx="6.8" ry={isGrumpy ? 4.4 : 6.4} fill={eyeColor} />
            <ellipse cx="73" cy="55" rx="6.8" ry={isGrumpy ? 4.4 : 6.4} fill={eyeColor} />
            <circle cx={45.5 + pupilShiftX} cy={52.5 + pupilShiftY} r="2.1" fill="#FFFFFF" />
            <circle cx={71.5 + pupilShiftX} cy={52.5 + pupilShiftY} r="2.1" fill="#FFFFFF" />
            {isDelighted && (
              <>
                <circle cx="49" cy="57" r="1.1" fill="#FFFFFF" opacity="0.8" />
                <circle cx="75" cy="57" r="1.1" fill="#FFFFFF" opacity="0.8" />
              </>
            )}
          </g>
        ) : (
          /* Standard Human / Glasses / Goggles Eyes */
          <g>
            {isDelighted ? (
              <g fill="none" stroke="#1E1B18" strokeWidth="2.4" strokeLinecap="round">
                <path d="M43 56 Q48.5 50 54 56" />
                <path d="M66 56 Q71.5 50 77 56" />
              </g>
            ) : (
              <g>
                <ellipse cx="48.5" cy="56" rx="5.2" ry={isGrumpy ? 3.2 : 4.2} fill="#FFFFFF" />
                <ellipse cx="71.5" cy="56" rx="5.2" ry={isGrumpy ? 3.2 : 4.2} fill="#FFFFFF" />
                <circle cx={48.5 + pupilShiftX} cy={56 + pupilShiftY} r="2.8" fill={eyeColor} />
                <circle cx={71.5 + pupilShiftX} cy={56 + pupilShiftY} r="2.8" fill={eyeColor} />
                <circle cx={47.5 + pupilShiftX} cy={54.8 + pupilShiftY} r="1" fill="#FFFFFF" />
                <circle cx={70.5 + pupilShiftX} cy={54.8 + pupilShiftY} r="1" fill="#FFFFFF" />
                {isGrumpy && (
                  <>
                    <path d="M42.5 52.5 L54.5 54.5" stroke={skinColor} strokeWidth="2.4" />
                    <path d="M77.5 52.5 L65.5 54.5" stroke={skinColor} strokeWidth="2.4" />
                  </>
                )}
              </g>
            )}
            {eyeStyle === 'glasses' && (
              <g fill="none" stroke="#E2E8F0" strokeWidth="1.5">
                <rect x="41.5" y="50.5" width="14" height="10.5" rx="3" fill="#38BDF8" fillOpacity="0.12" />
                <rect x="64.5" y="50.5" width="14" height="10.5" rx="3" fill="#38BDF8" fillOpacity="0.12" />
                <line x1="55.5" y1="55" x2="64.5" y2="55" />
              </g>
            )}
            {eyeStyle === 'goggles' && (
              <g>
                <circle cx="48.5" cy="55.5" r="7.5" fill={trimColor} fillOpacity="0.22" stroke="#CBD5E1" strokeWidth="2" />
                <circle cx="71.5" cy="55.5" r="7.5" fill={trimColor} fillOpacity="0.22" stroke="#CBD5E1" strokeWidth="2" />
                <line x1="56" y1="55.5" x2="64" y2="55.5" stroke="#CBD5E1" strokeWidth="2" />
              </g>
            )}
          </g>
        )}

        {/* EYEBROWS (Mood-Reactive!) */}
        {eyeStyle !== 'cyclops' && eyeStyle !== 'visor_hud' && (
          <g
            fill="none"
            stroke={originType === 'HUMAN' ? hairColor : skinShadow}
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            {isGrumpy && (
              <>
                <path d="M42 47 L54 51" />
                <path d="M78 47 L66 51" />
              </>
            )}
            {isSkeptical && (
              <>
                <path d="M42 49 L54 49.5" />
                <path d="M66 49 Q72 44 78 47.5" />
              </>
            )}
            {moodTier === 'intrigued' && (
              <>
                <path d="M42 48 Q48 45.5 54 47.5" />
                <path d="M66 47.5 Q72 45.5 78 48" />
              </>
            )}
            {isDelighted && (
              <>
                <path d="M42 47 Q48 43.5 54 46.5" />
                <path d="M66 46.5 Q72 43.5 78 47" />
              </>
            )}
          </g>
        )}

        {/* FACIAL HAIR (Below Nose, Behind/Around Mouth) */}
        {facialHair === 'full_beard' && (
          <path
            d="M38 64 C38 80 48 89 60 89 C72 89 82 80 82 64 C78 69 72 70 60 70 C48 70 42 69 38 64 Z"
            fill={hairColor}
            opacity="0.92"
          />
        )}
        {facialHair === 'neat_beard' && (
          <path
            d="M41 68 C42 80 50 86 60 86 C70 86 78 80 79 68 C74 73 68 74 60 74 C52 74 46 73 41 68 Z"
            fill={hairColor}
            opacity="0.88"
          />
        )}
        {facialHair === 'goatee' && (
          <path
            d="M52 75 C53 83 56 86 60 86 C64 86 67 83 68 75 Z"
            fill={hairColor}
            opacity="0.88"
          />
        )}

        {/* MOUTH (Mood-Reactive!) */}
        {headShape === 'helm_brass' ? (
          <g>
            <rect x="48" y="69" width="24" height="7" rx="3" fill="#0F172A" stroke={trimColor} strokeWidth="1" />
            <path
              d={
                isDelighted
                  ? 'M51 72.5 Q55 69.5 60 72.5 T69 72.5'
                  : isGrumpy
                  ? 'M51 74 L55 71 L60 74 L65 71 L69 74'
                  : 'M51 72.5 L69 72.5'
              }
              fill="none"
              stroke={isDelighted ? '#34D399' : isGrumpy ? '#F43F5E' : trimColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        ) : isDelighted ? (
          <g>
            <path
              d="M49 71 Q60 82 71 71 Z"
              fill={originType === 'HUMAN' ? '#7F1D1D' : '#0F172A'}
              stroke="#1E1B18"
              strokeWidth="1.3"
            />
            <path d="M51 72 Q60 74 69 72" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ) : moodTier === 'intrigued' ? (
          <path
            d="M51 73 Q60 78.5 69 72.5"
            fill="none"
            stroke="#1E1B18"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : isSkeptical ? (
          <path
            d="M51 74.5 Q60 74.5 69 71.5"
            fill="none"
            stroke="#1E1B18"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M50 76.5 Q60 70.5 70 76.5"
            fill="none"
            stroke="#1E1B18"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {/* Mustache sits cleanly above mouth */}
        {facialHair === 'mustache' && (
          <path
            d="M47 71 C51 66 57 67 60 69.5 C63 67 69 66 73 71 C69 72.5 63 72 60 70.8 C57 72 51 72.5 47 71 Z"
            fill={hairColor}
          />
        )}

        {/* FRONT HAIR & HEADGEAR LAYER */}
        {headgear === 'chef_toque' && (
          <g>
            {/* Dark side hair tufts */}
            <path d="M34 45 C34 36 44 34 60 34 C76 34 86 36 86 45 C80 41 72 39 60 39 C48 39 40 41 34 45 Z" fill={hairColor} />
            {/* Chef Toque */}
            <path
              d="M36 37 C30 24 38 14 48 16 C52 10 68 10 72 16 C82 14 90 24 84 37 Z"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="1.2"
            />
            <rect x="37" y="34" width="46" height="6" rx="1.5" fill="#FFFFFF" stroke={trimColor} strokeWidth="1.2" />
          </g>
        )}
        {headgear === 'wavy_long' && (
          <path
            d="M34 49 C35 31 46 25 60 25 C74 25 85 31 86 49 C78 39 70 36 60 38 C50 35 42 39 34 49 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'headband' && (
          <g>
            <path
              d="M35 44 C36 29 46 24 60 24 C74 24 84 29 85 44 Z"
              fill={hairColor}
            />
            <rect x="35" y="36" width="50" height="6.5" rx="2" fill="#F8FAFC" stroke={trimColor} strokeWidth="1.2" />
            <circle cx="60" cy="39.2" r="2.2" fill="#EF4444" />
          </g>
        )}
        {headgear === 'bun_high' && (
          <g fill={hairColor}>
            <circle cx="60" cy="20" r="10" />
            <path d="M35 47 C36 31 46 26 60 26 C74 26 84 31 85 47 C78 39 70 37 60 37 C50 37 42 39 35 47 Z" />
          </g>
        )}
        {headgear === 'short_curly' && (
          <g fill={hairColor}>
            <circle cx="42" cy="35" r="7" />
            <circle cx="51" cy="31" r="7.5" />
            <circle cx="60" cy="29" r="8" />
            <circle cx="69" cy="31" r="7.5" />
            <circle cx="78" cy="35" r="7" />
          </g>
        )}
        {headgear === 'braids_twin' && (
          <path
            d="M35 48 C36 31 46 25 60 25 C74 25 84 31 85 48 C77 39 69 37 60 35 C51 37 43 39 35 48 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'sleek_bob' && (
          <path
            d="M34 48 C35 30 46 25 60 25 C74 25 85 30 86 48 C76 38 66 37 56 37 C46 37 40 41 34 48 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'short_swept' && (
          <path
            d="M34 47 C35 30 46 24 62 24 C76 24 85 31 86 47 C79 38 70 36 58 37 C46 38 40 40 34 47 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'beret' && (
          <g>
            <path d="M35 48 C37 36 46 33 60 33 C74 33 83 36 85 48 C77 41 69 39 60 39 C51 39 43 41 35 48 Z" fill={hairColor} />
            <path
              d="M30 37 C28 24 44 17 64 18 C82 19 91 27 86 38 C76 34 45 34 30 37 Z"
              fill={trimColor}
              stroke="#1E1B4B"
              strokeWidth="1.2"
            />
            <line x1="60" y1="18" x2="62" y2="14" stroke={trimColor} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {headgear === 'headwrap' && (
          <g>
            <path
              d="M31 44 C31 24 44 17 60 17 C76 17 89 24 89 44 C78 38 69 37 60 37 C51 37 42 38 31 44 Z"
              fill={trimColor}
              stroke={suitColor}
              strokeWidth="1.4"
            />
            <path d="M35 33 Q60 25 85 33" fill="none" stroke={suitColor} strokeWidth="2.2" />
            <path d="M40 25 Q60 34 80 25" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.4" />
          </g>
        )}
        {headgear === 'sailor_cap' && (
          <g>
            <path d="M33 36 C33 24 45 19 60 19 C75 19 87 24 87 36 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="34" y="34" width="52" height="5.5" rx="1" fill="#0C4A6E" />
            <path d="M36 39.5 Q60 44 84 39.5" fill="#0F172A" />
            <circle cx="60" cy="28" r="2.6" fill="#FBBF24" />
          </g>
        )}
        {headgear === 'knit_beanie' && (
          <g>
            <path d="M34 49 C35 38 45 36 60 36 C75 36 85 38 86 49" fill={hairColor} />
            <path d="M33 41 C34 22 46 16 60 16 C74 16 86 22 87 41 Z" fill={suitColor} stroke={trimColor} strokeWidth="1.3" />
            <rect x="32" y="35" width="56" height="8" rx="3" fill={trimColor} fillOpacity="0.85" />
          </g>
        )}
        {headgear === 'headscarf' && (
          <path
            d="M32 49 C34 31 46 25 60 25 C74 25 86 31 88 49 C78 39 69 37 60 37 C51 37 42 39 32 49 Z"
            fill={suitColor}
            stroke={trimColor}
            strokeWidth="1.4"
          />
        )}
        {headgear === 'messy_wave' && (
          <path
            d="M34 47 C32 32 42 22 57 23 C65 20 79 24 85 34 C88 40 86 46 84 48 C77 38 69 36 60 38 C50 35 42 40 34 47 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'toque_pom' && (
          <g>
            <circle cx="60" cy="14" r="6" fill="#F8FAFC" />
            <path d="M33 41 C34 23 46 17 60 17 C74 17 86 23 87 41 Z" fill={suitColor} stroke="#FCA5A5" strokeWidth="1.2" />
            <rect x="32" y="35" width="56" height="7.5" rx="3" fill="#F8FAFC" />
          </g>
        )}
        {headgear === 'ponytail' && (
          <path
            d="M35 48 C36 31 46 25 60 25 C74 25 84 31 85 48 C78 38 70 36 60 36 C50 36 42 38 35 48 Z"
            fill={hairColor}
          />
        )}
        {headgear === 'antennae_twin' && (
          <g stroke={hairColor} strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M48 31 Q42 16 34 15" />
            <path d="M72 31 Q78 16 86 15" />
            <circle cx="34" cy="15" r="3" fill={trimColor} stroke="none" />
            <circle cx="86" cy="15" r="3" fill={trimColor} stroke="none" />
          </g>
        )}
        {headgear === 'antennae_orb' && (
          <g stroke={hairColor} strokeWidth="2.2" fill="none" strokeLinecap="round">
            <path d="M51 26 Q48 14 42 13" />
            <path d="M69 26 Q72 14 78 13" />
            <circle cx="42" cy="13" r="4" fill="#FEF08A" stroke={trimColor} strokeWidth="1.2" />
            <circle cx="78" cy="13" r="4" fill="#FEF08A" stroke={trimColor} strokeWidth="1.2" />
          </g>
        )}
        {headgear === 'crystal_crown' && (
          <g fill={trimColor} stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="0.9">
            <polygon points="44,33 48,15 54,30" />
            <polygon points="54,29 60,11 66,29" />
            <polygon points="66,30 72,15 76,33" />
          </g>
        )}
        {headgear === 'spore_cap' && (
          <g>
            <path
              d="M22 41 C24 18 40 11 60 11 C80 11 96 18 98 41 C84 34 36 34 22 41 Z"
              fill={hairColor}
              stroke={trimColor}
              strokeWidth="1.5"
            />
            <circle cx="43" cy="24" r="3.4" fill="#FEF08A" opacity="0.88" />
            <circle cx="62" cy="19" r="4.2" fill="#FEF08A" opacity="0.92" />
            <circle cx="78" cy="26" r="2.8" fill="#FEF08A" opacity="0.85" />
          </g>
        )}
        {headgear === 'horns_curved' && (
          <g fill={hairColor} stroke={trimColor} strokeWidth="1.1">
            <path d="M39 36 C26 30 22 18 30 13 C31 20 35 25 45 29 Z" />
            <path d="M81 36 C94 30 98 18 90 13 C89 20 85 25 75 29 Z" />
          </g>
        )}
        {headgear === 'ice_antlers' && (
          <g stroke={hairColor} strokeWidth="2.6" fill="none" strokeLinecap="round">
            <path d="M45 31 L36 16 L28 14 M36 16 L39 10" />
            <path d="M75 31 L84 16 L92 14 M84 16 L81 10" />
          </g>
        )}
        {headgear === 'feather_crest' && (
          <g fill={hairColor}>
            <path d="M53 28 L46 12 L57 24 Z" />
            <path d="M57 27 L60 9 L64 27 Z" fill={trimColor} />
            <path d="M63 28 L74 12 L67 24 Z" />
          </g>
        )}
        {headgear === 'visor_band' && (
          <rect x="35" y="33" width="50" height="5.5" rx="2" fill={trimColor} fillOpacity="0.85" />
        )}

        {/* Mood Accent FX (Grumpy Steam or Delighted Sparkles) */}
        {isGrumpy && (
          <g stroke="#FB7185" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
            <line x1="96" y1="20" x2="102" y2="14" />
            <line x1="101" y1="25" x2="108" y2="23" />
          </g>
        )}
        {(isDelighted || requestSolved) && (
          <g fill={requestSolved ? '#FDE047' : '#34D399'}>
            <path d="M100 14 L101.8 18.2 L106 20 L101.8 21.8 L100 26 L98.2 21.8 L94 20 L98.2 18.2 Z" />
            <circle cx="19" cy="22" r="1.8" opacity="0.8" />
          </g>
        )}

        {/* Subtle Corner Telemetry Brackets */}
        <g stroke={isDelighted ? '#34D399' : accentColor} strokeOpacity="0.55" strokeWidth="1.4" fill="none">
          <polyline points="4,12 4,4 12,4" />
          <polyline points="108,4 116,4 116,12" />
          <polyline points="4,108 4,116 12,116" />
          <polyline points="108,116 116,116 116,108" />
        </g>
      </g>
    </svg>
  );
}
