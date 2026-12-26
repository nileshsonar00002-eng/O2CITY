import { useEffect, useState } from 'react';
import type { O2AgentMascotState, O2AgentViseme } from '../../services/o2AgentService';

interface O2AgentMascotProps {
  state: O2AgentMascotState;
  /** Real-time audio amplitude in [0, 1] for lip-sync mouth movement. */
  speechLevel?: number;
  /** Optional viseme hook for future phoneme-level lip synchronization. */
  viseme?: O2AgentViseme;
}

export function O2AgentMascot({
  state,
  speechLevel = 0,
  viseme = 'rest',
}: O2AgentMascotProps) {
  const [isBlinking, setIsBlinking] = useState(false);

  // Smooth periodic blinking
  useEffect(() => {
    let blinkTimer: number | undefined;
    let resetTimer: number | undefined;

    const scheduleBlink = () => {
      const delay = 2800 + Math.floor(Math.random() * 2200);
      blinkTimer = window.setTimeout(() => {
        setIsBlinking(true);
        resetTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (blinkTimer) window.clearTimeout(blinkTimer);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, []);

  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';
  const isWarning = state === 'warning';
  const isHappy = state === 'happy';

  const clampedLevel = Math.min(1, Math.max(0, speechLevel));
  const mouthOpenHeight =
    isSpeaking
      ? viseme === 'wide'
        ? 14
        : viseme === 'round'
          ? 12
          : 4 + clampedLevel * 12
      : 0;

  const auraGradient = isWarning
    ? 'radial-gradient(circle, rgba(248,113,113,0.34) 0%, rgba(56,189,248,0.14) 55%, transparent 75%)'
    : isListening
      ? 'radial-gradient(circle, rgba(34,211,238,0.46) 0%, rgba(59,130,246,0.22) 55%, transparent 75%)'
      : isHappy
        ? 'radial-gradient(circle, rgba(45,212,191,0.40) 0%, rgba(56,189,248,0.18) 55%, transparent 75%)'
        : 'radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(37,99,235,0.16) 55%, transparent 75%)';

  const accentColor = isWarning ? '#F87171' : isHappy ? '#2DD4BF' : '#38BDF8';
  const eyeGlow = isWarning ? '#FCA5A5' : '#67E8F9';

  const pupilOffsetX = isThinking ? 3.5 : isListening ? 0 : 0;
  const pupilOffsetY = isThinking ? -2.5 : isListening ? -0.5 : 0;

  return (
    <div
      className="relative flex h-56 w-56 items-center justify-center select-none sm:h-64 sm:w-64"
      role="img"
      aria-label={`O2 Agent mascot (${state})`}
    >
      {/* Ambient aura */}
      <div
        className={`absolute inset-0 rounded-full blur-2xl transition-all duration-500 ${
          isListening ? 'scale-110 opacity-100' : isSpeaking ? 'scale-105 opacity-95' : 'opacity-85'
        }`}
        style={{ background: auraGradient }}
      />

      {/* Listening pulse ring */}
      {isListening && (
        <div
          className="absolute inset-3 animate-ping rounded-full border-2 border-cyan-400/45 motion-reduce:hidden"
          aria-hidden="true"
        />
      )}

      {/* Thinking rotating orbit ring */}
      {isThinking && (
        <div
          className="absolute inset-2 animate-spin rounded-full border border-dashed border-sky-400/50 motion-reduce:hidden"
          style={{ animationDuration: '6s' }}
          aria-hidden="true"
        />
      )}

      {/* Circular O2 Mascot */}
      <svg
        viewBox="0 0 220 220"
        className={`relative z-10 h-full w-full drop-shadow-[0_20px_35px_rgba(2,6,23,0.65)] transition-transform duration-500 ${
          isListening ? 'scale-[1.03]' : isThinking ? '-translate-y-0.5' : ''
        }`}
        fill="none"
      >
        <defs>
          <radialGradient id="o2-agent-shell" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#94A3B8" />
          </radialGradient>
          <linearGradient id="o2-agent-visor" x1="45" y1="60" x2="175" y2="155" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <linearGradient id="o2-agent-ring" x1="20" y1="20" x2="200" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>

        {/* Subtle outer orbital ring */}
        <circle
          cx="110"
          cy="112"
          r="94"
          stroke="url(#o2-agent-ring)"
          strokeOpacity="0.45"
          strokeWidth="2"
        />

        {/* Side acoustic ear pods */}
        <rect
          x="18"
          y="92"
          width="16"
          height="40"
          rx="8"
          fill="#0F172A"
          stroke={accentColor}
          strokeWidth="2.5"
        />
        <rect
          x="186"
          y="92"
          width="16"
          height="40"
          rx="8"
          fill="#0F172A"
          stroke={accentColor}
          strokeWidth="2.5"
        />

        {/* Circular 3D head shell */}
        <circle
          cx="110"
          cy="112"
          r="82"
          fill="url(#o2-agent-shell)"
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Top O2 crest */}
        <rect
          x="88"
          y="20"
          width="44"
          height="22"
          rx="11"
          fill="#0B192E"
          stroke={accentColor}
          strokeWidth="2"
        />
        <text
          x="110"
          y="35"
          textAnchor="middle"
          fill="#E0F2FE"
          fontSize="11.5"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          O₂
        </text>

        {/* Dark glass visor */}
        <rect
          x="46"
          y="64"
          width="128"
          height="92"
          rx="42"
          fill="url(#o2-agent-visor)"
          stroke="#1E293B"
          strokeWidth="2.5"
        />
        {/* Subtle visor specular highlight */}
        <path
          d="M68 75C85 69 135 69 152 75"
          stroke="#38BDF8"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Expressive Eyes */}
        {isBlinking ? (
          <>
            <path d="M70 102H94" stroke={eyeGlow} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M126 102H150" stroke={eyeGlow} strokeWidth="3.5" strokeLinecap="round" />
          </>
        ) : isHappy ? (
          <>
            {/* Happy curved eyes */}
            <path
              d="M71 104C76 95 88 95 93 104"
              stroke={eyeGlow}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M127 104C132 95 144 95 149 104"
              stroke={eyeGlow}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {isWarning && (
              <>
                <path d="M70 87L92 92" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
                <path d="M150 87L128 92" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
              </>
            )}
            <ellipse
              cx={82 + pupilOffsetX}
              cy={101 + pupilOffsetY}
              rx={isListening ? 10.5 : 9.5}
              ry={isListening ? 11.5 : 10.5}
              fill={accentColor}
            />
            <ellipse
              cx={138 + pupilOffsetX}
              cy={101 + pupilOffsetY}
              rx={isListening ? 10.5 : 9.5}
              ry={isListening ? 11.5 : 10.5}
              fill={accentColor}
            />
            {/* Eye catchlights */}
            <circle cx={79 + pupilOffsetX} cy={97 + pupilOffsetY} r="3" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx={135 + pupilOffsetX} cy={97 + pupilOffsetY} r="3" fill="#FFFFFF" fillOpacity="0.85" />
          </>
        )}

        {/* Animated Mouth */}
        {isSpeaking ? (
          <rect
            x="92"
            y={131 - mouthOpenHeight / 2}
            width="36"
            height={Math.max(5, mouthOpenHeight)}
            rx={Math.max(2.5, mouthOpenHeight / 2)}
            fill={eyeGlow}
          />
        ) : isThinking ? (
          <g>
            <circle cx="98" cy="131" r="2.8" fill={eyeGlow} />
            <circle cx="110" cy="131" r="2.8" fill={eyeGlow} fillOpacity="0.7" />
            <circle cx="122" cy="131" r="2.8" fill={eyeGlow} fillOpacity="0.45" />
          </g>
        ) : isWarning ? (
          <path
            d="M94 134C101 127 119 127 126 134"
            stroke={accentColor}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : isHappy ? (
          <path
            d="M92 128C100 138 120 138 128 128"
            stroke={eyeGlow}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : isListening ? (
          <ellipse cx="110" cy="131" rx="7" ry="4.5" stroke={eyeGlow} strokeWidth="2.8" />
        ) : (
          <path
            d="M96 131C104 136 116 136 124 131"
            stroke={eyeGlow}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}
