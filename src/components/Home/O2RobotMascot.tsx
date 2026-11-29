import type { AQICategory } from '../../types/aqi';

interface O2RobotMascotProps {
  category: AQICategory | 'Unavailable';
}

export function O2RobotMascot({ category }: O2RobotMascotProps) {
  const isAlert =
    category === 'Poor' || category === 'Very Poor' || category === 'Severe';
  const isModerate = category === 'Moderate';
  const isGood = category === 'Good' || category === 'Satisfactory';

  const glowColor = isAlert
    ? 'rgba(248, 113, 113, 0.35)'
    : isModerate
      ? 'rgba(251, 191, 36, 0.3)'
      : 'rgba(34, 211, 238, 0.38)';

  const eyeColor = isAlert ? '#38BDF8' : isModerate ? '#22D3EE' : '#2DD4BF';

  return (
    <div
      className="relative flex h-36 w-36 shrink-0 items-center justify-center sm:h-40 sm:w-40"
      aria-hidden="true"
    >
      {/* Ambient radial glow */}
      <div
        className="absolute inset-2 rounded-full blur-2xl transition-colors duration-500"
        style={{ background: glowColor }}
      />

      {/* Alert triangle badge for Poor / Very Poor / Severe */}
      {isAlert && (
        <div className="absolute -top-1 right-1 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/50 bg-rose-500/20 shadow-[0_0_20px_rgba(244,63,94,0.45)] backdrop-blur-sm">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-rose-400" fill="none">
            <path
              d="M12 3.5L21 19.5H3L12 3.5Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M12 9.5V13.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="16.8" r="1" fill="currentColor" />
          </svg>
        </div>
      )}

      {/* 3D-shaded O2 Robot SVG */}
      <svg
        viewBox="0 0 180 180"
        className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)]"
        fill="none"
      >
        <defs>
          <linearGradient id="o2-bot-shell" x1="40" y1="22" x2="140" y2="155" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id="o2-bot-visor" x1="50" y1="45" x2="130" y2="102" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <linearGradient id="o2-bot-cyan" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
        </defs>

        {/* Antenna */}
        <path d="M54 38L44 22" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
        <circle cx="42" cy="20" r="5" fill="#22D3EE" />

        {/* Side Headphones / Earpieces */}
        <rect x="30" y="56" width="16" height="34" rx="8" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
        <rect x="134" y="56" width="16" height="34" rx="8" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />

        {/* Head Shell */}
        <rect
          x="42"
          y="32"
          width="96"
          height="74"
          rx="32"
          fill="url(#o2-bot-shell)"
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Dark Glass Visor */}
        <rect
          x="52"
          y="44"
          width="76"
          height="50"
          rx="20"
          fill="url(#o2-bot-visor)"
          stroke="#1E293B"
          strokeWidth="2"
        />

        {/* Expressions based on live AQI category */}
        {isAlert ? (
          <>
            {/* Concerned eyebrows */}
            <path d="M64 59L74 55" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M116 59L106 55" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round" />
            {/* Eyes */}
            <ellipse cx="72" cy="67" rx="7" ry="6" fill={eyeColor} />
            <ellipse cx="108" cy="67" rx="7" ry="6" fill={eyeColor} />
            {/* Worried mouth */}
            <path
              d="M82 82C86 77 94 77 98 82"
              stroke={eyeColor}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        ) : isModerate ? (
          <>
            <ellipse cx="72" cy="66" rx="7" ry="6.5" fill={eyeColor} />
            <ellipse cx="108" cy="66" rx="7" ry="6.5" fill={eyeColor} />
            <path d="M82 80H98" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
          </>
        ) : isGood ? (
          <>
            <ellipse cx="72" cy="65" rx="7.5" ry="7" fill={eyeColor} />
            <ellipse cx="108" cy="65" rx="7.5" ry="7" fill={eyeColor} />
            <path
              d="M80 78C85 84 95 84 100 78"
              stroke={eyeColor}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Scanning neutral visor */}
            <rect x="65" y="64" width="14" height="5" rx="2.5" fill={eyeColor} />
            <rect x="101" y="64" width="14" height="5" rx="2.5" fill={eyeColor} />
            <path d="M84 80H96" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}

        {/* Body Torso */}
        <rect
          x="56"
          y="108"
          width="68"
          height="52"
          rx="22"
          fill="url(#o2-bot-shell)"
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Chest O2 Badge */}
        <rect
          x="72"
          y="119"
          width="36"
          height="24"
          rx="10"
          fill="#061423"
          stroke="url(#o2-bot-cyan)"
          strokeWidth="2"
        />
        <text
          x="90"
          y="135"
          textAnchor="middle"
          fill="#38BDF8"
          fontSize="12"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          O₂
        </text>

        {/* Left Arm (raised caution hand when Poor/Severe, relaxed wave otherwise) */}
        {isAlert ? (
          <g>
            <path d="M56 124L34 110" stroke="#334155" strokeWidth="9" strokeLinecap="round" />
            <circle cx="29" cy="103" r="11" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M25 99V106M29 97V106M33 99V106" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : (
          <path d="M56 124L42 140" stroke="#334155" strokeWidth="9" strokeLinecap="round" />
        )}

        {/* Right Arm */}
        <path d="M124 124L138 140" stroke="#334155" strokeWidth="9" strokeLinecap="round" />
      </svg>
    </div>
  );
}
