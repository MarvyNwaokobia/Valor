import { useId } from 'react'
import type { CSSProperties } from 'react'

/**
 * Hand-drawn SVG pieces for the winter theme. All decoration, no behaviour.
 * Everything is aria-hidden and pointer-events none so it can never block a tap.
 */

const base: CSSProperties = { pointerEvents: 'none', userSelect: 'none' }

/** Unique per instance: a duplicated gradient id breaks when the first copy is display:none. */
function useUid(): string {
  return useId().replace(/[^a-zA-Z0-9]/g, '')
}

// ── Santa hat ───────────────────────────────────────────────────────────────

export function SantaHat({ className, style }: { className?: string; style?: CSSProperties }) {
  const u = useUid()
  return (
    <svg viewBox="0 0 120 100" className={className} style={{ ...base, ...style }} aria-hidden>
      <defs>
        <linearGradient id={`${u}red`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ef4444" />
          <stop offset="0.55" stopColor="#dc2626" />
          <stop offset="1" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id={`${u}fur`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dbe7f3" />
        </linearGradient>
      </defs>
      {/* body, drooping over to the right */}
      <path
        d="M14 82 C 14 44 44 12 80 18 C 99 22 111 38 106 58 C 103 68 101 76 101 82 Z"
        fill={`url(#${u}red)`}
      />
      {/* fold shadow */}
      <path d="M60 24 C 78 30 90 46 90 80" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="3" strokeLinecap="round" />
      {/* brim */}
      <rect x="4" y="74" width="108" height="24" rx="12" fill={`url(#${u}fur)`} />
      <rect x="4" y="74" width="108" height="24" rx="12" fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="1" />
      {/* pompom */}
      <circle cx="106" cy="58" r="12" fill={`url(#${u}fur)`} />
      <circle cx="106" cy="58" r="12" fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="1" />
    </svg>
  )
}

// ── Gift box ────────────────────────────────────────────────────────────────

const GIFT_SCHEMES = {
  red:   { box: '#dc2626', lid: '#ef4444', ribbon: '#fde047', ribbonDark: '#ca8a04' },
  green: { box: '#15803d', lid: '#22c55e', ribbon: '#fecaca', ribbonDark: '#f87171' },
  gold:  { box: '#b45309', lid: '#eab308', ribbon: '#dc2626', ribbonDark: '#991b1b' },
  ice:   { box: '#2563eb', lid: '#60a5fa', ribbon: '#f8fafc', ribbonDark: '#cbd5e1' },
} as const

export type GiftScheme = keyof typeof GIFT_SCHEMES

export function GiftBox({
  scheme = 'red',
  className,
  style,
}: {
  scheme?: GiftScheme
  className?: string
  style?: CSSProperties
}) {
  const c = GIFT_SCHEMES[scheme]
  const u = useUid()
  return (
    <svg viewBox="0 0 64 64" className={className} style={{ ...base, ...style }} aria-hidden>
      {/* soft ground shadow */}
      <ellipse cx="32" cy="60" rx="24" ry="3" fill="rgba(0,0,0,0.35)" />
      {/* box */}
      <rect x="8" y="28" width="48" height="31" rx="3" fill={c.box} />
      <rect x="8" y="28" width="48" height="31" rx="3" fill={`url(#${u}shade)`} />
      {/* lid */}
      <rect x="5" y="20" width="54" height="11" rx="3" fill={c.lid} />
      {/* ribbon, vertical */}
      <rect x="28" y="20" width="8" height="39" fill={c.ribbon} />
      <rect x="28" y="20" width="3" height="39" fill={c.ribbonDark} opacity="0.35" />
      {/* bow */}
      <path d="M32 20 C 18 3, 6 13, 17 20 C 22 23 28 21 32 20 Z" fill={c.ribbon} />
      <path d="M32 20 C 46 3, 58 13, 47 20 C 42 23 36 21 32 20 Z" fill={c.ribbon} />
      <path d="M32 20 C 22 9, 14 14, 20 19" fill="none" stroke={c.ribbonDark} strokeWidth="1.2" opacity="0.6" />
      <path d="M32 20 C 42 9, 50 14, 44 19" fill="none" stroke={c.ribbonDark} strokeWidth="1.2" opacity="0.6" />
      <circle cx="32" cy="20" r="4" fill={c.ribbon} />
      <circle cx="32" cy="20" r="4" fill="none" stroke={c.ribbonDark} strokeWidth="1" opacity="0.7" />
      <defs>
        <linearGradient id={`${u}shade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="0.6" stopColor="rgba(0,0,0,0)" />
          <stop offset="1" stopColor="rgba(0,0,0,0.28)" />
        </linearGradient>
      </defs>
    </svg>
  )
}

// ── Christmas tree ──────────────────────────────────────────────────────────

const TREE_LIGHTS: { x: number; y: number; c: string }[] = [
  { x: 44, y: 34, c: 'red' }, { x: 56, y: 44, c: 'gold' },
  { x: 38, y: 62, c: 'ice' }, { x: 62, y: 66, c: 'red' }, { x: 50, y: 54, c: 'gold' },
  { x: 28, y: 86, c: 'gold' }, { x: 48, y: 80, c: 'red' }, { x: 70, y: 88, c: 'ice' },
  { x: 20, y: 106, c: 'red' }, { x: 40, y: 100, c: 'ice' }, { x: 62, y: 104, c: 'gold' }, { x: 80, y: 108, c: 'red' },
]

export function ChristmasTree({ className, style }: { className?: string; style?: CSSProperties }) {
  const u = useUid()
  return (
    <svg viewBox="0 0 100 132" className={className} style={{ ...base, ...style }} aria-hidden>
      <defs>
        <linearGradient id={`${u}g1`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#14532d" />
          <stop offset="0.5" stopColor="#16a34a" />
          <stop offset="1" stopColor="#14532d" />
        </linearGradient>
        <linearGradient id={`${u}g2`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#166534" />
          <stop offset="0.5" stopColor="#22c55e" />
          <stop offset="1" stopColor="#166534" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="127" rx="34" ry="3.5" fill="rgba(0,0,0,0.35)" />
      <rect x="42" y="112" width="16" height="14" rx="2" fill="#78350f" />
      {/* tiers, bottom to top */}
      <path d="M50 56 L92 116 L8 116 Z" fill={`url(#${u}g1)`} strokeLinejoin="round" stroke="#14532d" strokeWidth="3" />
      <path d="M50 34 L82 84 L18 84 Z" fill={`url(#${u}g2)`} strokeLinejoin="round" stroke="#15803d" strokeWidth="3" />
      <path d="M50 14 L72 54 L28 54 Z" fill={`url(#${u}g1)`} strokeLinejoin="round" stroke="#14532d" strokeWidth="3" />
      {/* snow resting on each tier */}
      <path d="M50 14 L60 32 C 56 35 52 31 50 34 C 48 31 44 35 40 32 Z" fill="#f8fafc" />
      <path d="M50 34 L63 56 C 58 60 53 55 50 58 C 47 55 42 60 37 56 Z" fill="#f8fafc" opacity="0.95" />
      <path d="M50 56 L72 88 C 66 93 59 87 54 91 C 52 88 48 88 46 91 C 41 87 34 93 28 88 Z" fill="#f8fafc" opacity="0.92" />
      {/* lights */}
      {TREE_LIGHTS.map((l, i) => (
        <circle key={i} cx={l.x} cy={l.y} r="2.8" className={`festive-light festive-light-${l.c}`} style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />
      ))}
      {/* star */}
      <path
        d="M50 -2 L53 6 L62 6.5 L55 12 L57.5 21 L50 16 L42.5 21 L45 12 L38 6.5 L47 6 Z"
        transform="translate(0 2)"
        fill="#fde047"
        stroke="#ca8a04"
        strokeWidth="1"
        className="festive-star"
      />
    </svg>
  )
}

// ── Snow drift (ground) ─────────────────────────────────────────────────────

export function SnowDrift({ className, style }: { className?: string; style?: CSSProperties }) {
  const u = useUid()
  return (
    <svg
      viewBox="0 0 1200 90"
      preserveAspectRatio="none"
      className={className}
      style={{ ...base, ...style }}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${u}back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfdbfe" />
          <stop offset="1" stopColor="#7aa7d8" />
        </linearGradient>
        <linearGradient id={`${u}front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c7dcf2" />
        </linearGradient>
      </defs>
      <path
        d="M0 90 L0 42 C 90 20 190 26 290 40 C 400 56 470 16 600 24 C 720 32 790 58 910 40 C 1020 24 1110 22 1200 44 L1200 90 Z"
        fill={`url(#${u}back)`}
        opacity="0.75"
      />
      <path
        d="M0 90 L0 62 C 70 46 170 50 260 62 C 360 76 440 48 560 54 C 690 60 760 82 880 66 C 990 52 1100 50 1200 66 L1200 90 Z"
        fill={`url(#${u}front)`}
      />
    </svg>
  )
}

// ── Icicles (hang from a top edge) ──────────────────────────────────────────

const ICICLE_PATH = (() => {
  const n = 48
  const w = 1000 / n
  let d = 'M0 0 '
  for (let i = 0; i < n; i++) {
    // deterministic, uneven lengths so it reads as ice, not a saw blade
    const len = 10 + ((i * 53) % 37) + (i % 5 === 0 ? 14 : 0)
    const x0 = i * w
    d += `L${(x0 + w * 0.12).toFixed(1)} 5 Q${(x0 + w * 0.42).toFixed(1)} ${(len * 0.55).toFixed(1)} ${(x0 + w * 0.5).toFixed(1)} ${len} Q${(x0 + w * 0.6).toFixed(1)} ${(len * 0.5).toFixed(1)} ${(x0 + w * 0.88).toFixed(1)} 5 `
  }
  d += 'L1000 0 Z'
  return d
})()

export function Icicles({ className, style }: { className?: string; style?: CSSProperties }) {
  const u = useUid()
  return (
    <svg
      viewBox="0 0 1000 64"
      preserveAspectRatio="none"
      className={className}
      style={{ ...base, ...style }}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${u}ice`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0f2fe" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#93c5fd" stopOpacity="0.55" />
          <stop offset="1" stopColor="#60a5fa" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <path d={ICICLE_PATH} fill={`url(#${u}ice)`} />
    </svg>
  )
}

// ── Snow cap (sits on top of a card) ────────────────────────────────────────

const SNOWCAP_PATH = (() => {
  const n = 14
  const w = 400 / n
  let d = 'M0 0 L0 4 '
  for (let i = 0; i < n; i++) {
    const h = 6 + ((i * 7) % 5)
    d += `Q${(i * w + w / 2).toFixed(1)} ${h + 4} ${((i + 1) * w).toFixed(1)} 4 `
  }
  d += 'L400 0 Z'
  return d
})()

/** Parent must be `relative`. Overhangs the top edge slightly, like real snow. */
export function SnowCap({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 400 16"
      preserveAspectRatio="none"
      className={className}
      aria-hidden
      style={{ position: 'absolute', left: 0, right: 0, top: -1, width: '100%', height: 10, ...base, ...style }}
    >
      <path d={SNOWCAP_PATH} fill="#f8fafc" opacity="0.95" />
    </svg>
  )
}

// ── Snowflake (icon / spinner) ──────────────────────────────────────────────

export function Snowflake({ size = 24, className, style }: { size?: number; className?: string; style?: CSSProperties }) {
  const arms = [0, 60, 120]
  return (
    <svg
      width={size}
      height={size}
      viewBox="-12 -12 24 24"
      className={className}
      style={{ ...base, ...style }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden
    >
      {arms.map(a => (
        <g key={a} transform={`rotate(${a})`}>
          <line x1="0" y1="-10.5" x2="0" y2="10.5" />
          <polyline points="-2.6,-8 0,-5.6 2.6,-8" />
          <polyline points="-2.6,8 0,5.6 2.6,8" />
        </g>
      ))}
    </svg>
  )
}
