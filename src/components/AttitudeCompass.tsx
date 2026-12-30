import { useId } from 'react';
import type { AttitudeTelemetry, SasMode } from '../types/game';

interface AttitudeCompassProps {
  attitude: AttitudeTelemetry;
  sasMode: SasMode;
  size?: number;
}

const CX = 60;
const CY = 60;
const R_DISC = 40;
const R_RIM = 48;

function polarToXY(angleRad: number, radius: number): { x: number; y: number } {
  return {
    x: CX + Math.cos(angleRad) * radius,
    y: CY + Math.sin(angleRad) * radius,
  };
}

function toDialAngle(worldAngleRad: number, rocketAngleRad: number): number {
  return worldAngleRad - rocketAngleRad - Math.PI / 2;
}

export function AttitudeCompass({ attitude, sasMode, size = 108 }: AttitudeCompassProps) {
  const uid = useId();
  const clipId = `nav-clip-${uid}`;
  const skyGradId = `nav-sky-${uid}`;
  const gndGradId = `nav-gnd-${uid}`;
  const sheenId = `nav-sheen-${uid}`;

  const {
    rocketAngleRad,
    localUpAngleRad,
    progradeAngleRad,
    targetAngleRad,
    recommendedPitchAngleRad,
    anomalyAngleRad,
  } = attitude;

  // Horizon disc rotation: when rocketAngleRad === localUpAngleRad (upright on pad),
  // sky occupies upper semicircle and ground occupies lower semicircle (0 deg).
  const horizonDeg = ((localUpAngleRad - rocketAngleRad) * 180) / Math.PI;

  const progradeDial =
    progradeAngleRad !== null ? toDialAngle(progradeAngleRad, rocketAngleRad) : null;
  const retrogradeDial =
    progradeAngleRad !== null ? toDialAngle(progradeAngleRad + Math.PI, rocketAngleRad) : null;
  const targetDial =
    targetAngleRad !== null ? toDialAngle(targetAngleRad, rocketAngleRad) : null;
  const ascentDial =
    recommendedPitchAngleRad !== null
      ? toDialAngle(recommendedPitchAngleRad, rocketAngleRad)
      : null;
  const anomalyDial =
    anomalyAngleRad !== null ? toDialAngle(anomalyAngleRad, rocketAngleRad) : null;

  const proPos = progradeDial !== null ? polarToXY(progradeDial, R_RIM) : null;
  const retroPos = retrogradeDial !== null ? polarToXY(retrogradeDial, R_RIM) : null;
  const targetPos = targetDial !== null ? polarToXY(targetDial, R_RIM) : null;
  const ascentPos = ascentDial !== null ? polarToXY(ascentDial, R_RIM) : null;
  const anomalyPos = anomalyDial !== null ? polarToXY(anomalyDial, R_RIM) : null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="2D Orbital Attitude Compass"
      className="shrink-0 select-none block"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={CX} cy={CY} r={R_DISC} />
        </clipPath>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16467A" />
          <stop offset="100%" stopColor="#0C2442" />
        </linearGradient>
        <linearGradient id={gndGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4B2C19" />
          <stop offset="100%" stopColor="#26150C" />
        </linearGradient>
        <radialGradient id={sheenId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop offset="65%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
        </radialGradient>
      </defs>

      {/* Outer Instrument Bezel */}
      <circle cx={CX} cy={CY} r={58} fill="#080B12" stroke="#1E293B" strokeWidth="1.5" />
      <circle cx={CX} cy={CY} r={R_DISC + 1} fill="none" stroke="#334155" strokeWidth="1" />

      {/* Subtle Bezel Ticks (every 30 deg) */}
      {Array.from({ length: 12 }).map((_, idx) => {
        const deg = idx * 30;
        const rad = (deg * Math.PI) / 180;
        const isCardinal = deg % 90 === 0;
        const p1 = polarToXY(rad, R_DISC + 2);
        const p2 = polarToXY(rad, isCardinal ? R_DISC + 6.5 : R_DISC + 4.5);
        return (
          <line
            key={deg}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={isCardinal ? '#64748B' : '#334155'}
            strokeWidth={isCardinal ? 1.2 : 0.9}
          />
        );
      })}

      {/* Rotating Artificial Horizon Disc */}
      <g clipPath={`url(#${clipId})`}>
        <g transform={`rotate(${horizonDeg} ${CX} ${CY})`}>
          {/* Sky Upper Half */}
          <rect x={CX - R_DISC - 4} y={CY - R_DISC - 4} width={(R_DISC + 4) * 2} height={R_DISC + 4} fill={`url(#${skyGradId})`} />
          {/* Terrain Lower Half */}
          <rect x={CX - R_DISC - 4} y={CY} width={(R_DISC + 4) * 2} height={R_DISC + 4} fill={`url(#${gndGradId})`} />

          {/* Pitch Ladder Reference Lines */}
          <line x1={CX - 14} y1={CY - 14} x2={CX + 14} y2={CY - 14} stroke="#93C5FD" strokeOpacity="0.35" strokeWidth="0.9" />
          <line x1={CX - 9} y1={CY - 27} x2={CX + 9} y2={CY - 27} stroke="#93C5FD" strokeOpacity="0.35" strokeWidth="0.9" />
          <circle cx={CX} cy={CY - 35} r="1.5" fill="#93C5FD" fillOpacity="0.7" />

          <line x1={CX - 14} y1={CY + 14} x2={CX + 14} y2={CY + 14} stroke="#FDBA74" strokeOpacity="0.32" strokeWidth="0.9" />
          <line x1={CX - 9} y1={CY + 27} x2={CX + 9} y2={CY + 27} stroke="#FDBA74" strokeOpacity="0.32" strokeWidth="0.9" />
          <circle cx={CX} cy={CY + 35} r="1.5" fill="#FDBA74" fillOpacity="0.55" />

          {/* Vertical Zenith-Nadir Hairline */}
          <line x1={CX} y1={CY - R_DISC} x2={CX} y2={CY + R_DISC} stroke="#E2E8F0" strokeOpacity="0.18" strokeWidth="0.8" />

          {/* Crisp Artificial Horizon Line */}
          <line x1={CX - R_DISC - 4} y1={CY} x2={CX + R_DISC + 4} y2={CY} stroke="#E2E8F0" strokeWidth="1.4" />
        </g>

        {/* Glass Shading Vignette */}
        <circle cx={CX} cy={CY} r={R_DISC} fill={`url(#${sheenId})`} />
      </g>

      {/* Recommended Gravity-Turn Ascent Pitch Cue (Cyan Ghost Chevron) */}
      {ascentPos && ascentDial !== null && (
        <g
          transform={`translate(${ascentPos.x} ${ascentPos.y}) rotate(${(ascentDial * 180) / Math.PI + 90})`}
        >
          <polygon
            points="0,-5 -4.2,3.5 0,1.5 4.2,3.5"
            fill="none"
            stroke="#22D3EE"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Target Bearing Marker (Violet Diamond) */}
      {targetPos && (
        <g transform={`translate(${targetPos.x} ${targetPos.y})`}>
          <polygon
            points="0,-4.6 4.6,0 0,4.6 -4.6,0"
            fill={sasMode === 'TARGET' ? '#C084FC' : '#0B0E17'}
            stroke="#C084FC"
            strokeWidth="1.4"
          />
        </g>
      )}

      {/* Daily Hidden Anomaly Radar Beacon (Golden Amber Diamond) */}
      {anomalyPos && (
        <g transform={`translate(${anomalyPos.x} ${anomalyPos.y})`}>
          <polygon
            points="0,-5.4 4.6,0 0,5.4 -4.6,0"
            fill="#F59E0B"
            stroke="#FEF08A"
            strokeWidth="1.2"
          />
          <circle cx={0} cy={0} r={1.3} fill="#080B12" />
        </g>
      )}

      {/* Retrograde Vector Marker (Amber Crossed Circle) */}
      {retroPos && (
        <g transform={`translate(${retroPos.x} ${retroPos.y})`}>
          <circle
            cx={0}
            cy={0}
            r={4.5}
            fill={sasMode === 'RETROGRADE' ? '#451A03' : '#0B0E17'}
            stroke="#FBBF24"
            strokeWidth="1.4"
          />
          <line x1={-2.8} y1={-2.8} x2={2.8} y2={2.8} stroke="#FBBF24" strokeWidth="1.2" />
          <line x1={2.8} y1={-2.8} x2={-2.8} y2={2.8} stroke="#FBBF24" strokeWidth="1.2" />
          <line x1={0} y1={-4.5} x2={0} y2={-6.8} stroke="#FBBF24" strokeWidth="1.2" />
          <line x1={-4.5} y1={0} x2={-6.8} y2={0} stroke="#FBBF24" strokeWidth="1.2" />
          <line x1={4.5} y1={0} x2={6.8} y2={0} stroke="#FBBF24" strokeWidth="1.2" />
        </g>
      )}

      {/* Prograde Vector Marker (Emerald Circle + Wings) */}
      {proPos && (
        <g transform={`translate(${proPos.x} ${proPos.y})`}>
          <circle
            cx={0}
            cy={0}
            r={4.5}
            fill={sasMode === 'PROGRADE' ? '#064E3B' : '#0B0E17'}
            stroke="#34D399"
            strokeWidth="1.5"
          />
          <circle cx={0} cy={0} r={1.2} fill="#34D399" />
          <line x1={0} y1={-4.5} x2={0} y2={-7} stroke="#34D399" strokeWidth="1.3" />
          <line x1={-4.5} y1={0} x2={-7} y2={0} stroke="#34D399" strokeWidth="1.3" />
          <line x1={4.5} y1={0} x2={7} y2={0} stroke="#34D399" strokeWidth="1.3" />
        </g>
      )}

      {/* Fixed Spacecraft Nose Reticle at 12 o'clock */}
      <polygon
        points={`${CX},16 ${CX - 4.8},7.5 ${CX + 4.8},7.5`}
        fill="#FB923C"
        stroke="#080B12"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Fixed Center Wings Reference */}
      <g stroke="#FB923C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M ${CX - 14} ${CY} L ${CX - 5} ${CY} L ${CX} ${CY + 4.5} L ${CX + 5} ${CY} L ${CX + 14} ${CY}`} />
      </g>
      <circle cx={CX} cy={CY} r="1.4" fill="#FB923C" />
    </svg>
  );
}
