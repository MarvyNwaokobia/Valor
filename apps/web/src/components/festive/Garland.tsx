import type { CSSProperties } from 'react'

const COLORS = ['red', 'gold', 'green', 'ice'] as const

// One swag is a quadratic dip from (0,2) with control (80,34) to (160,2); it
// bottoms out at y=18. Bulbs hang at fixed t along it. y(t) = 2 + 64t(1-t).
const SWAG_W = 160
const BULB_T = [0.1, 0.3, 0.5, 0.7, 0.9]

function pt(t: number) {
  return { x: SWAG_W * t, y: 2 + 64 * t * (1 - t) }
}

function Swag({ index }: { index: number }) {
  return (
    <svg width={SWAG_W} height="34" viewBox={`0 0 ${SWAG_W} 34`} style={{ flex: '0 0 auto', display: 'block' }} aria-hidden>
      <path d="M0 2 Q80 34 160 2" fill="none" stroke="#1f7a43" strokeWidth="1.6" strokeLinecap="round" />
      {BULB_T.map((t, i) => {
        const { x, y } = pt(t)
        const color = COLORS[(index * 5 + i) % COLORS.length]
        const delay = (((index * 5 + i) * 0.41) % 3).toFixed(2)
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <rect x="-1.6" y="0" width="3.2" height="3" rx="0.6" fill="#1f2937" />
            <ellipse cx="0" cy="6.4" rx="3.1" ry="4.2" className={`festive-light festive-light-${color}`} style={{ animationDelay: `${delay}s` }} />
            <ellipse cx="-0.9" cy="5" rx="0.9" ry="1.4" fill="rgba(255,255,255,0.55)" />
          </g>
        )
      })}
    </svg>
  )
}

/**
 * A string of twinkling lights. Position it with className/style: inside the
 * navbar it hangs off the bottom edge, on the landing page it hangs from the
 * top of the screen. Parent must be `relative` or `fixed`-positioned context.
 */
export default function Garland({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      aria-hidden
      className={className}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        height: 34,
        overflow: 'hidden',
        display: 'flex',
        pointerEvents: 'none',
        ...style,
      }}
    >
      {Array.from({ length: 18 }, (_, i) => (
        <Swag key={i} index={i} />
      ))}
    </div>
  )
}
