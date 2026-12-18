'use client'

import { useEffect, useRef } from 'react'

interface Flake {
  x: number
  y: number
  r: number       // radius in css px
  vy: number      // fall speed, px/s
  sway: number    // horizontal sway amplitude, px/s
  freq: number    // sway frequency
  phase: number
  a: number       // alpha
}

/** One soft white dot, drawn once and stamped for every flake. */
function makeSprite(): HTMLCanvasElement {
  const s = document.createElement('canvas')
  s.width = s.height = 32
  const g = s.getContext('2d')!
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,255,255,0.85)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 32, 32)
  return s
}

/**
 * Falling snow, one fixed canvas. Three depth layers: small/slow/faint at the
 * back, large/fast/bright at the front, so it reads as depth rather than a
 * flat curtain. Sits above the page with pointer-events none.
 *
 * Cost control: density scales with screen area and drops on phones and
 * low-core devices, the DPR is capped, the loop stops while the tab is hidden,
 * and nothing renders at all under prefers-reduced-motion.
 */
export default function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const sprite = makeSprite()
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let w = 0
    let h = 0
    let flakes: Flake[] = []

    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 4
    const make = (spawnAnywhere: boolean): Flake => {
      const depth = Math.random()                      // 0 = far, 1 = near
      return {
        x: Math.random() * w,
        y: spawnAnywhere ? Math.random() * h : -10,
        r: 0.9 + depth * depth * 2.6,
        vy: 22 + depth * 62,
        sway: 6 + Math.random() * 14,
        freq: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        a: 0.35 + depth * 0.55,
      }
    }

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const phone = w < 640
      const density = (w * h) / (phone ? 16000 : 12000) * (lowEnd ? 0.55 : 1)
      const target = Math.max(28, Math.min(150, Math.round(density)))
      while (flakes.length < target) flakes.push(make(true))
      if (flakes.length > target) flakes.length = target
    }
    resize()

    let raf = 0
    let last = performance.now()
    let t = 0
    const wind = 8                                     // constant gentle drift, px/s

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)   // clamp so a stall can't teleport flakes
      last = now
      t += dt
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.y += f.vy * dt
        f.x += (wind + Math.sin(t * f.freq + f.phase) * f.sway) * dt
        if (f.y - f.r > h) Object.assign(f, make(false))
        if (f.x > w + 12) f.x = -12
        else if (f.x < -12) f.x = w + 12
        ctx.globalAlpha = f.a
        ctx.drawImage(sprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2)
      }
      raf = requestAnimationFrame(frame)
    }

    const start = () => {
      cancelAnimationFrame(raf)
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(raf) : start())

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(resize, 150)
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(resizeTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 45 }}
    />
  )
}
