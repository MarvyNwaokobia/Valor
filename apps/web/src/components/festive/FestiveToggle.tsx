'use client'

import { setFestiveOptOut, useFestive, useFestiveSeason } from '@/lib/festive'
import { Snowflake } from './FestiveArt'
import { useRef } from 'react'
import SnowOffConfirm, { useSnowOffConfirm } from './SnowOffConfirm'

/**
 * Snowflake button that turns the winter theme off (after a confirmation, so a
 * stray tap does nothing) and back on (one tap) for this browser. Not rendered at all outside the season. Players who find the
 * motion distracting must always have a way out.
 */
export default function FestiveToggle({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const season = useFestiveSeason()
  const on = useFestive()
  const confirm = useSnowOffConfirm()
  const anchor = useRef<HTMLDivElement>(null)
  if (!season) return null

  return (
    <div ref={anchor} className="relative">
    <button
      type="button"
      onClick={() => (on ? confirm.toggle() : setFestiveOptOut(false))}
      className={className ?? 'flex items-center justify-center w-8 h-8 rounded transition-opacity hover:opacity-100'}
      title={on ? 'Turn winter theme off' : 'Turn winter theme on'}
      aria-label={on ? 'Turn winter theme off' : 'Turn winter theme on'}
      aria-pressed={on}
      aria-expanded={on ? confirm.open : undefined}
      style={{
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: on ? '#bae6fd' : '#64748b',
        opacity: on ? 0.85 : 0.5,
        ...style,
      }}
    >
      <Snowflake size={17} />
    </button>
    {on && confirm.open && <SnowOffConfirm onClose={confirm.close} anchor={anchor} />}
    </div>
  )
}
