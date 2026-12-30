import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** Spacecraft parachute canopy with shroud lines and capsule */
export function ChuteIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Canopy dome */}
      <path d="M3.5 11.5C3.5 6.5 7.3 3.5 12 3.5C16.7 3.5 20.5 6.5 20.5 11.5Z" />
      {/* Canopy ribs */}
      <path d="M12 3.5V11.5" strokeWidth={1.4} />
      <path d="M8.5 4.4L7.5 11.5" strokeWidth={1.35} />
      <path d="M15.5 4.4L16.5 11.5" strokeWidth={1.35} />
      {/* Shroud lines */}
      <path d="M5.2 11.5L10.3 17.5" strokeWidth={1.45} />
      <path d="M12 11.5V17.5" strokeWidth={1.45} />
      <path d="M18.8 11.5L13.7 17.5" strokeWidth={1.45} />
      {/* Reentry capsule */}
      <path d="M9.6 17.5H14.4L15.4 20.8H8.6L9.6 17.5Z" fill="currentColor" fillOpacity={0.22} />
    </svg>
  );
}

/** Two-stage rocket separating with split markers */
export function StageSepIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Upper stage lifting away */}
      <path
        d="M12 2.5L15.2 6.8V10H8.8V6.8L12 2.5Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      {/* Separation seam sparks & split indicator */}
      <path d="M4 12.5H7" strokeWidth={1.6} />
      <path d="M17 12.5H20" strokeWidth={1.6} />
      <path d="M10.2 12L12 13.8L13.8 12" strokeWidth={1.6} />
      {/* Lower booster detaching */}
      <rect x="8.8" y="15.4" width="6.4" height="5.6" rx="0.8" />
      <path d="M8.8 18.2L6.2 21H8.8" />
      <path d="M15.2 18.2L17.8 21H15.2" />
    </svg>
  );
}

/** Spacecraft with twin side RCS thruster plumes and reverse braking arrow */
export function RcsRetroIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Spacecraft capsule */}
      <path
        d="M12 3L15.2 6.5V12H8.8V6.5L12 3Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      {/* Left RCS thruster puffs */}
      <path d="M6.4 7.4L3.8 6.2" strokeWidth={1.55} />
      <path d="M6.2 9.4H3.2" strokeWidth={1.55} />
      <path d="M6.4 11.4L3.8 12.6" strokeWidth={1.55} />
      {/* Right RCS thruster puffs */}
      <path d="M17.6 7.4L20.2 6.2" strokeWidth={1.55} />
      <path d="M17.8 9.4H20.8" strokeWidth={1.55} />
      <path d="M17.6 11.4L20.2 12.6" strokeWidth={1.55} />
      {/* Reverse / fine braking vector arrow */}
      <path d="M12 14.2V21" />
      <path d="M9.2 18.2L12 21L14.8 18.2" />
    </svg>
  );
}

/** Lunar/planetary lander with splayed landing legs and footpads */
export function LandingLegsIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Lander descent module */}
      <path
        d="M8.5 5.5H15.5L16.5 11.5H7.5L8.5 5.5Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      {/* Engine bell */}
      <path d="M10.4 11.5L9.8 14H14.2L13.6 11.5" strokeWidth={1.5} />
      {/* Splayed legs */}
      <path d="M8.2 11.5L4.5 19" />
      <path d="M15.8 11.5L19.5 19" />
      {/* Footpads */}
      <path d="M2.5 19H6.5" />
      <path d="M17.5 19H21.5" />
    </svg>
  );
}
