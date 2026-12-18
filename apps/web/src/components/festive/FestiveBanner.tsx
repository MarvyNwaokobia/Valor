'use client'

import { festiveGreeting, setFestiveOptOut, useFestive, useFestiveSeason } from '@/lib/festive'
import { GiftBox, SnowCap, Snowflake } from './FestiveArt'
import { useRef } from 'react'
import SnowOffConfirm, { useSnowOffConfirm } from './SnowOffConfirm'

/**
 * Seasonal greeting strip for the Home screen. Words and pictures only: it
 * links nowhere, grants nothing, and is gone outside the season. Also carries a
 * small "snow off" control so phone players, whose navbar has no room for the
 * snowflake toggle, still have a way to turn the theme off.
 */
export default function FestiveBanner() {
  const festive = useFestive()
  const season = useFestiveSeason()
  const confirm = useSnowOffConfirm()
  const anchor = useRef<HTMLDivElement>(null)
  if (!festive) {
    // Opted out mid-season: phones have no navbar snowflake, so Home keeps a
    // quiet one-tap way back. Desktop has the navbar toggle instead.
    if (!season) return null
    return (
      <button
        type="button"
        onClick={() => setFestiveOptOut(false)}
        className="sm:hidden flex items-center gap-1.5 self-start text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded"
        style={{ color: '#94a3b8', border: '1px solid rgba(148,163,184,0.25)', background: 'transparent' }}
      >
        <Snowflake size={12} />
        Turn winter theme on
      </button>
    )
  }
  const { headline, sub } = festiveGreeting()

  return (
    <div
      className="relative overflow-hidden rounded-xl flex items-center gap-4 pl-5 pr-3 py-3"
      style={{
        background: 'linear-gradient(100deg, rgba(220,38,38,0.20) 0%, rgba(4,3,12,0.92) 45%, rgba(22,163,74,0.20) 100%)',
        border: '1px solid rgba(186,230,253,0.22)',
        boxShadow: '0 0 24px rgba(147,197,253,0.08)',
      }}
    >
      <SnowCap />
      {/* candy-cane edge */}
      <div
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ background: 'repeating-linear-gradient(135deg, #dc2626 0 6px, #f8fafc 6px 12px)' }}
      />
      <div className="flex-1 min-w-0">
        <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] font-bold" style={{ color: '#bae6fd' }}>
          <Snowflake size={12} />
          Winter Ops
        </p>
        <p className="font-display font-black text-white text-base leading-tight mt-0.5">{headline}</p>
        <p className="text-slate-400 text-xs mt-0.5">{sub}</p>
      </div>
      <div className="flex items-end shrink-0 gap-0.5">
        <GiftBox scheme="green" className="festive-bob" style={{ width: 38, height: 'auto' }} />
        <GiftBox scheme="red" className="festive-bob" style={{ width: 46, height: 'auto', animationDelay: '0.6s' }} />
      </div>
      <div ref={anchor} className="sm:hidden relative shrink-0">
        <button
          type="button"
          onClick={confirm.toggle}
          className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded"
          style={{ color: '#94a3b8', border: '1px solid rgba(148,163,184,0.25)', background: 'transparent' }}
          aria-label="Turn winter theme off"
          aria-expanded={confirm.open}
        >
          Snow off
        </button>
        {confirm.open && <SnowOffConfirm onClose={confirm.close} anchor={anchor} />}
      </div>
    </div>
  )
}
