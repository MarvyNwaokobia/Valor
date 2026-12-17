'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import { Trophy } from 'lucide-react'
import type { Player } from '@/types'
import type { FpsEvent } from '@/engine/fps'
import { CLASS_DEFINITIONS } from '@/lib/classes'
import type { CharacterClass } from '@/lib/classes'
import { controlFor, HOW_TO_PLAY_SUMMARY } from '@/lib/controls'
import { retryImport } from '@/lib/retryImport'

const ValorScene = dynamic(
  () => retryImport(() => import('@/engine/scene/ValorScene')).then((m) => m.ValorScene),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-cyan-400 animate-spin" />
      </div>
    ),
  },
)

type StepId = 'move' | 'aim' | 'fire' | 'reload' | 'crouch' | 'grenade' | 'eliminate'

interface StepDef {
  id: StepId
  title: string
  instruction: (isTouch: boolean) => string
}

// Order teaches the loop in the sequence you'd actually use it: get moving, aim,
// fire, reload, take cover, throw a grenade, then put it all together on a real
// target. Each step advances itself the moment the player actually does the
// thing — see handleTick/handleSimEvent below — never on a click.
const STEPS: StepDef[] = [
  { id: 'move',      title: 'MOVE',        instruction: (t) => `Walk around with ${controlFor('Move', t)}.` },
  { id: 'aim',       title: 'AIM',         instruction: (t) => `Aim down sights with ${controlFor('Aim down sights', t)}.` },
  { id: 'fire',      title: 'FIRE',        instruction: (t) => `Fire your weapon with ${controlFor('Fire', t)}.` },
  { id: 'reload',    title: 'RELOAD',      instruction: (t) => `Reload with ${controlFor('Reload', t)}.` },
  { id: 'crouch',    title: 'TAKE COVER',  instruction: (t) => `Crouch with ${controlFor('Crouch', t)}.` },
  { id: 'grenade',   title: 'GRENADE',     instruction: (t) => `Throw a grenade with ${controlFor('Grenade', t)}.` },
  { id: 'eliminate', title: 'FINISH IT',   instruction: () => 'Take the last dummy down — however you like.' },
]

interface Props {
  player: Player
  onComplete: () => void
}

export default function FpsWalkthrough({ player, onComplete }: Props) {
  const def = CLASS_DEFINITIONS[player.character_class as CharacterClass] ?? CLASS_DEFINITIONS.Berserker
  const [phase, setPhase] = useState<'intro' | 'live' | 'done'>('intro')
  const [stepIndex, setStepIndex] = useState(0)
  const [isTouch, setIsTouch] = useState(false)

  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) setIsTouch(true)
  }, [])

  // Read inside callbacks that the frame loop calls directly (not through React
  // state, so a stale closure would otherwise keep checking the step from the
  // render that created it).
  const stepIdRef = useRef<StepId>(STEPS[0].id)
  stepIdRef.current = STEPS[stepIndex]?.id

  // Continuous-input accumulators for steps with no discrete event of their own
  // (move / aim / crouch) — reset on every step change.
  const movingAccum = useRef(0)
  const adsAccum = useRef(0)
  const crouchAccum = useRef(0)
  const lastTickAt = useRef<number | null>(null)
  useEffect(() => {
    movingAccum.current = 0; adsAccum.current = 0; crouchAccum.current = 0; lastTickAt.current = null
  }, [stepIndex])

  const advance = useCallback(() => {
    setStepIndex((i) => {
      const next = i + 1
      if (next >= STEPS.length) { setPhase('done'); return i }
      return next
    })
  }, [])

  const handleTick = useCallback((t: { moving: boolean; crouched: boolean; adsFactor: number; enemiesAlive: number }) => {
    const now = performance.now()
    const dt = lastTickAt.current == null ? 0 : Math.min(0.1, (now - lastTickAt.current) / 1000)
    lastTickAt.current = now
    switch (stepIdRef.current) {
      case 'move':
        if (t.moving) { movingAccum.current += dt; if (movingAccum.current >= 1.2) advance() }
        break
      case 'aim':
        if (t.adsFactor > 0.6) { adsAccum.current += dt; if (adsAccum.current >= 0.5) advance() }
        break
      case 'crouch':
        if (t.crouched) { crouchAccum.current += dt; if (crouchAccum.current >= 0.4) advance() }
        break
      case 'eliminate':
        // Covers a kill landing on THIS step and the (rarer) case where a
        // grenade thrown on the previous step got there first.
        if (t.enemiesAlive <= 0) advance()
        break
    }
  }, [advance])

  const handleSimEvent = useCallback((ev: FpsEvent) => {
    switch (stepIdRef.current) {
      case 'fire':    if (ev.kind === 'fire') advance(); break
      case 'reload':  if (ev.kind === 'reloadStart') advance(); break
      case 'grenade': if (ev.kind === 'grenadeThrow') advance(); break
    }
  }, [advance])

  const skip = useCallback(() => onComplete(), [onComplete])

  // ── INTRO ─────────────────────────────────────────────────────────────────
  if (phase === 'intro') {
    return (
      <div className="fixed inset-0 z-60 flex flex-col items-center justify-center gap-6 px-5" style={{ background: '#04030c' }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse 80% 60% at 50% 50%, ${def.accentColor}14, transparent)` }} />

        <motion.div className="relative z-10 text-center max-w-sm" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <p className="font-display font-bold uppercase text-[10px] tracking-[0.4em] mb-3" style={{ color: 'rgba(234,179,8,0.5)' }}>
            Firing Range
          </p>
          <h2 className="font-display font-black text-white text-3xl tracking-wide mb-2">
            Learn to Fight
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed">{HOW_TO_PLAY_SUMMARY}</p>
          <p className="text-slate-500 text-xs mt-3">
            Static dummies, no waves, no stakes — go at your own pace.
          </p>
        </motion.div>

        <motion.button
          onClick={() => setPhase('live')}
          className="relative z-10 overflow-hidden font-display font-black uppercase px-10 py-4 text-sm tracking-[0.22em]"
          style={{
            background: `linear-gradient(135deg, ${def.accentColor}ee, ${def.accentColor})`,
            color: '#080610',
            clipPath: 'polygon(10px 0%, 100% 0%, calc(100% - 10px) 100%, 0% 100%)',
            boxShadow: `0 0 32px ${def.accentColor}44`,
          }}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        >
          Begin Training
        </motion.button>

        <motion.button
          onClick={skip}
          className="relative z-10 text-slate-600 hover:text-slate-400 text-xs uppercase tracking-widest transition-colors"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
        >
          Skip Training →
        </motion.button>
      </div>
    )
  }

  // ── DONE ──────────────────────────────────────────────────────────────────
  if (phase === 'done') {
    return (
      <div className="fixed inset-0 z-60 flex flex-col items-center justify-center gap-6 px-5" style={{ background: '#04030c' }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(234,179,8,0.10), transparent)' }} />

        <motion.div
          className="relative z-10 flex flex-col items-center gap-4 text-center max-w-sm"
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 180, damping: 14 }}
        >
          <motion.div initial={{ scale: 0, rotate: -15 }} animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 180, damping: 12, delay: 0.1 }}>
            <Trophy size={56} className="text-amber-400" strokeWidth={1.2} />
          </motion.div>
          <h2 className="font-display font-black text-white text-3xl tracking-wider">TRAINING COMPLETE</h2>
          <p className="text-slate-400 text-sm leading-relaxed mt-1">
            The arena awaits. Real warriors. Real stakes. Real G$ on the line.
          </p>
        </motion.div>

        <motion.button
          onClick={onComplete}
          className="relative z-10 overflow-hidden font-display font-black uppercase px-10 py-4 text-sm tracking-[0.22em]"
          style={{
            background: 'linear-gradient(135deg, #fde047, #eab308)',
            color: '#080610',
            clipPath: 'polygon(10px 0%, 100% 0%, calc(100% - 10px) 100%, 0% 100%)',
            boxShadow: '0 0 32px rgba(234,179,8,0.4)',
          }}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        >
          Enter Valor
        </motion.button>
      </div>
    )
  }

  // ── LIVE ──────────────────────────────────────────────────────────────────
  const step = STEPS[stepIndex]
  return (
    <div className="fixed inset-0 z-60" style={{ background: '#000' }}>
      <ValorScene
        tutorial
        supplies={{ plates: 0, grenades: 1 }}
        onSimEvent={handleSimEvent}
        onSimTick={handleTick}
        onExit={skip}
      />

      <div className="absolute inset-x-0 top-0 flex flex-col items-center gap-2 px-5 pointer-events-none"
        style={{ paddingTop: 'max(14px, env(safe-area-inset-top, 14px))' }}>
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <div key={s.id} className="w-1.5 h-1.5 rounded-full transition-colors"
              style={{ background: i < stepIndex ? '#37d0e0' : i === stepIndex ? '#eab308' : 'rgba(255,255,255,0.18)' }} />
          ))}
        </div>
        <motion.div
          key={step.id}
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
          className="rounded-xl px-5 py-3 text-center max-w-xs"
          style={{ background: 'rgba(8,8,14,0.82)', border: '1px solid rgba(234,179,8,0.28)' }}
        >
          <p className="font-display font-black text-[11px] tracking-[0.22em]" style={{ color: '#eab308' }}>{step.title}</p>
          <p className="text-white text-sm mt-1">{step.instruction(isTouch)}</p>
        </motion.div>
      </div>

      <button
        onClick={skip}
        className="absolute z-10 text-slate-500 hover:text-white text-xs uppercase tracking-widest transition-colors pointer-events-auto"
        style={{ bottom: 'max(14px, env(safe-area-inset-bottom, 14px))', left: 16 }}
      >
        Skip Training →
      </button>
    </div>
  )
}
