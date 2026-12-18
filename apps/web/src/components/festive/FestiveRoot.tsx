'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { applyFestiveUrlOverride, useFestive } from '@/lib/festive'
import Snowfall from './Snowfall'

/**
 * Screens that run the 3D game, or that are operator tools. Snow on top of a
 * live WebGL scene costs frame time we want to spend on the fight, and the
 * in-game winter look is built into the scene itself, not painted over it.
 */
const QUIET_PREFIXES = ['/fight', '/endless', '/seasonal', '/faceoff', '/onboarding', '/admin', '/dev']

function isQuiet(pathname: string | null): boolean {
  if (!pathname) return false
  return QUIET_PREFIXES.some(p => pathname === p || pathname.startsWith(`${p}/`))
}

/**
 * Mounted once in the root layout. Owns the things that float over every page:
 * the snowfall and a faint winter colour wash (pine green low left, berry red
 * low right, ice up top). Renders nothing outside the festive season.
 */
export default function FestiveRoot() {
  const festive = useFestive()
  const pathname = usePathname()

  useEffect(() => {
    applyFestiveUrlOverride()
  }, [])

  if (!festive || isQuiet(pathname)) return null

  return (
    <>
      <div
        aria-hidden
        className="fixed inset-0 pointer-events-none festive-wash"
        style={{ zIndex: 44 }}
      />
      <Snowfall />
    </>
  )
}
