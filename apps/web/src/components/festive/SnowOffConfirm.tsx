'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { setFestiveOptOut } from '@/lib/festive'

const AUTO_DISMISS_MS = 6000

/**
 * Turning the winter theme off is a one-way door for the session, and it gives
 * the player nothing back, so a stray tap must not do it. The snowflake button
 * and the mobile "Snow off" button both open this confirmation instead of
 * switching the theme off directly. It closes on Escape, an outside tap, or
 * after a few seconds, and only the explicit "Turn off" button opts out.
 */
export function useSnowOffConfirm() {
  const [open, setOpen] = useState(false)
  const toggle = useCallback(() => setOpen(o => !o), [])
  const close = useCallback(() => setOpen(false), [])
  return { open, toggle, close }
}

const WIDTH = 224

/**
 * Rendered in a portal and positioned from the anchor's box, because the Home
 * banner clips its children (overflow-hidden) and the navbar sits in a tight
 * flex row. `anchor` is the wrapper around the button that opened it.
 */
export default function SnowOffConfirm({
  onClose,
  anchor,
}: {
  onClose: () => void
  anchor: React.RefObject<HTMLElement | null>
}) {
  const ref = useRef<HTMLDivElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect()
      if (!r) return
      const left = Math.min(Math.max(8, r.right - WIDTH), window.innerWidth - WIDTH - 8)
      setPos({ top: r.bottom + 8, left })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor])

  useEffect(() => {
    // Focus lands on the safe choice, so Enter or Space cannot opt out by accident.
    keepRef.current?.focus()
    const timer = window.setTimeout(onClose, AUTO_DISMISS_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      // A tap on the opening button is handled by its own toggle.
      if (ref.current && !ref.current.contains(t) && !anchor.current?.contains(t)) onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [onClose, anchor])

  if (!pos || typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={ref}
      role="alertdialog"
      aria-label="Turn off winter theme"
      className="fixed z-[70] rounded-lg p-3 text-left"
      style={{
        top: pos.top,
        left: pos.left,
        width: WIDTH,
        background: 'rgba(8,10,20,0.97)',
        border: '1px solid rgba(186,230,253,0.28)',
        boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
      }}
    >
      <p className="font-display font-bold text-white text-xs leading-snug">Turn off the winter theme?</p>
      <p className="text-slate-400 text-[11px] leading-snug mt-1">
        The snow, lights and gifts go away. You can bring them back any time from the top bar or the Home screen.
      </p>
      <div className="flex gap-2 mt-2.5">
        <button
          ref={keepRef}
          type="button"
          onClick={onClose}
          className="flex-1 text-[11px] font-bold uppercase tracking-wider py-1.5 rounded"
          style={{ background: 'rgba(186,230,253,0.14)', color: '#bae6fd', border: '1px solid rgba(186,230,253,0.35)' }}
        >
          Keep snow
        </button>
        <button
          type="button"
          onClick={() => {
            setFestiveOptOut(true)
            onClose()
          }}
          className="flex-1 text-[11px] font-bold uppercase tracking-wider py-1.5 rounded"
          style={{ background: 'transparent', color: '#94a3b8', border: '1px solid rgba(148,163,184,0.3)' }}
        >
          Turn off
        </button>
      </div>
    </div>,
    document.body,
  )
}
