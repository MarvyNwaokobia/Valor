'use client'

import { useSyncExternalStore } from 'react'

/**
 * Winter / Christmas theme switch. Purely visual: nothing in here touches
 * rewards, items, the economy or the API.
 *
 * WHEN IT IS ON
 * -------------
 * Automatically from 1 December through 6 January (local time), so the theme
 * retires itself and never needs an emergency revert in February. Overrides:
 *
 *   NEXT_PUBLIC_FESTIVE = on | off | auto   (build-time; default auto)
 *   ?festive=0   player opts out; remembered in localStorage
 *   ?festive=1   clears that opt-out, and previews the theme outside the
 *                window for this browser session only (so QA can see it in
 *                February without it ever sticking)
 *
 * Players can also flip it with the snowflake button in the navbar.
 *
 * SSR: every hook here reports `false` on the server and during hydration,
 * then flips on the client, so the server HTML never disagrees with the first
 * client render.
 */

const OPT_OUT_KEY = 'valor.festive.off'
const PREVIEW_KEY = 'valor.festive.preview'

type Mode = 'on' | 'off' | 'auto'

function envMode(): Mode {
  const v = process.env.NEXT_PUBLIC_FESTIVE
  return v === 'on' || v === 'off' ? v : 'auto'
}

/** 1 Dec through 6 Jan, inclusive. */
export function inFestiveWindow(d: Date = new Date()): boolean {
  const month = d.getMonth()
  return month === 11 || (month === 0 && d.getDate() <= 6)
}

function readStorage(kind: 'local' | 'session', key: string): string | null {
  try {
    return (kind === 'local' ? window.localStorage : window.sessionStorage).getItem(key)
  } catch {
    return null
  }
}

function writeStorage(kind: 'local' | 'session', key: string, value: string | null) {
  try {
    const s = kind === 'local' ? window.localStorage : window.sessionStorage
    if (value === null) s.removeItem(key)
    else s.setItem(key, value)
  } catch {
    /* private mode: the toggle just won't persist */
  }
}

/** Is the festive season live at all (before the player's own opt-out)? */
export function festiveSeasonActive(now: Date = new Date()): boolean {
  const mode = envMode()
  if (mode === 'off') return false
  if (mode === 'on') return true
  if (typeof window !== 'undefined' && readStorage('session', PREVIEW_KEY) === '1') return true
  return inFestiveWindow(now)
}

export function festiveOptedOut(): boolean {
  return typeof window !== 'undefined' && readStorage('local', OPT_OUT_KEY) === '1'
}

/** Season live AND the player has not switched it off. */
export function festiveEnabled(): boolean {
  return festiveSeasonActive() && !festiveOptedOut()
}

// ── tiny external store so every component re-renders together ──────────────

const listeners = new Set<() => void>()
const notify = () => listeners.forEach(l => l())

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === OPT_OUT_KEY) cb()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function setFestiveOptOut(off: boolean) {
  writeStorage('local', OPT_OUT_KEY, off ? '1' : null)
  notify()
}

/** Apply ?festive=0|1 from the current URL. Call once on app start. */
export function applyFestiveUrlOverride() {
  if (typeof window === 'undefined') return
  const v = new URLSearchParams(window.location.search).get('festive')
  if (v === '0') {
    writeStorage('local', OPT_OUT_KEY, '1')
  } else if (v === '1') {
    writeStorage('local', OPT_OUT_KEY, null)
    writeStorage('session', PREVIEW_KEY, '1')
  } else {
    return
  }
  notify()
}

/** True when the winter theme should render for this player right now. */
export function useFestive(): boolean {
  return useSyncExternalStore(subscribe, festiveEnabled, () => false)
}

/** True during the season, even if this player opted out (to show the toggle). */
export function useFestiveSeason(): boolean {
  return useSyncExternalStore(subscribe, festiveSeasonActive, () => false)
}

// ── countdown ───────────────────────────────────────────────────────────────

/** A short greeting that tracks the calendar. Never a reward, just words. */
export function festiveGreeting(now: Date = new Date()): { headline: string; sub: string } {
  const month = now.getMonth()
  const day = now.getDate()

  if (month === 11 && day === 25) return { headline: 'Merry Christmas', sub: 'Peace on the battlefield' }
  if (month === 11 && day === 24) return { headline: 'Christmas Eve', sub: 'One sleep to go' }
  if (month === 11 && day === 31) return { headline: 'New Year’s Eve', sub: 'Last stand of the year' }
  if (month === 0 && day === 1) return { headline: 'Happy New Year', sub: 'A fresh campaign starts today' }
  if (month === 11 && day < 24) {
    const n = 25 - day
    return { headline: `${n} days to Christmas`, sub: 'Winter Ops are live' }
  }
  return { headline: 'Season’s Greetings', sub: 'Winter Ops are live' }
}
