'use client'

import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Crosshair, Coins, Layers, ChevronDown } from 'lucide-react'
import { CLASS_DEFINITIONS } from '@/lib/classes'
import SignInModal from '@/components/ui/SignInModal'
import { useFestive, festiveGreeting } from '@/lib/festive'
import Garland from '@/components/festive/Garland'
import FestiveToggle from '@/components/festive/FestiveToggle'
import { ChristmasTree, GiftBox, Icicles, SantaHat, SnowDrift, Snowflake } from '@/components/festive/FestiveArt'

// ── Assets ────────────────────────────────────────────────────────────────────

// Generated shooter key art, which is what 17bd2ab was waiting for. That commit
// deliberately restored the pre-pivot fantasy art - a Viking, a knight, a rogue -
// because the honest alternative at the time (portraits baked from the shipped
// GLBs) had every operator holding a flat mid-grey untextured rifle, which reads
// at card size and falls apart blown up to hero height.
//
// `hero` is a single frame of three operators breaching at golden hour. The class
// images are per-class operator art, matched to the models players actually get in
// duels and onboarding, and are the same files Layout/HomePage/onboarding already
// point at - so those surfaces picked up the new art without a code change.
const IMG = {
  hero:       '/art/hero-breach.webp',
  heroMobile: '/art/hero-breach-mobile.webp',
  berserker:  '/characters/classes/berserker.webp',
  sentinel:   '/characters/classes/sentinel.webp',
  phantom:    '/characters/classes/phantom.webp',
}

// ── Embers ────────────────────────────────────────────────────────────────────

function useEmbers(n = 18) {
  return useMemo(() =>
    Array.from({ length: n }, (_, i) => ({
      id:       i,
      left:     2 + ((i * 3.8) % 26),
      delay:    (i * 0.52) % 10,
      duration: 3.2 + ((i * 0.7) % 5),
      size:     0.9 + (i % 4) * 0.5,
      drift:    Math.sin(i * 1.2) * 28,
      color:    ['rgba(255,200,50,0.95)', 'rgba(239,68,68,0.85)', 'rgba(255,140,30,0.78)', 'rgba(180,60,0,0.7)'][i % 4],
    }))
  , [])
}

// ── Data ──────────────────────────────────────────────────────────────────────

// Descriptions here are load-bearing: they are the only promise a player has read
// before they sign in. Two rules, learned the hard way from the copy this replaced
// (see docs/LANDING_REWRITE.md §B):
//   1. Never describe a mechanic the engine doesn't run. The old "Fight" line sold
//      dodge timing from the deleted stat-duel, and the FPS has no such thing.
//   2. Never state a G$ FIGURE here, and never imply payment for something that
//      isn't paid. Rewards are first-clear + rank-up bounties, not per-victory, and
//      the rate has changed more than once. State the mechanism; let the app show
//      the amount.
const FEATURES = [
  { Icon: Crosshair, label: 'Breach', color: '#ef4444', desc: 'Fifteen operations across three theatres, cleared room by room in first person. A room wakes the moment you step into it, so a bad breach is a bad fight.' },
  { Icon: Coins,  label: 'Earn',   color: '#eab308', desc: 'Clear an operation for the first time and it pays G$ on Celo. Rank up and it pays again. Withdraw to your own wallet whenever you want.' },
  { Icon: Layers, label: 'Arm',    color: '#8b5cf6', desc: 'Ten weapon tiers, every one of them on-chain. Ashfall Carbine, Warden\'s Repeater, Rift Lance, Seraph, Ember Halo.' },
] as const

const HOW_IT_WORKS = [
  { num: '01', color: '#ef4444', title: 'Prove You\'re Human',     desc: 'Connect via GoodDollar — the universal basic income protocol. One account per verified human. No bots.' },
  { num: '02', color: '#3b82f6', title: 'Take the First Compound', desc: 'Ashfall is five operations. Breach, clear, extract. Your rifle is issued; better ones you earn or buy.' },
  { num: '03', color: '#8b5cf6', title: 'Climb Iron to Diamond',   desc: 'Seven ranks, then prestige. First clears and rank-ups pay G$ on Celo. Go quiet for three days and the ladder takes it back.' },
] as const

const CLASS_IMGS: Record<string, string> = {
  Berserker: IMG.berserker,
  Sentinel:  IMG.sentinel,
  Phantom:   IMG.phantom,
}

const CLASSES = ['Berserker', 'Sentinel', 'Phantom'] as const

// ── Reusable section heading ──────────────────────────────────────────────────

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <motion.div
      className="text-center mb-10 px-1"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.6 }}
    >
      <p className="font-display font-bold uppercase mb-2"
        style={{ fontSize: 10, letterSpacing: '0.48em', color: 'rgba(234,179,8,0.55)' }}>
        {eyebrow}
      </p>
      <h2 className="font-display font-black text-white leading-none mb-3"
        style={{ fontSize: 'clamp(1.9rem, 6vw, 3rem)', letterSpacing: '0.04em' }}>
        {title}
      </h2>
      <p className="text-slate-500 max-w-md mx-auto leading-relaxed" style={{ fontSize: 13 }}>
        {sub}
      </p>
    </motion.div>
  )
}

// ── CTA button (reused in hero + footer) ─────────────────────────────────────

function EnterButton({ onClick, delay = 0 }: { onClick: () => void; delay?: number }) {
  return (
    <motion.button
      onClick={onClick}
      className="relative overflow-hidden font-display font-black uppercase clip-angled w-full"
      style={{
        fontSize:      'clamp(12px,2.4vw,15px)',
        letterSpacing: '0.24em',
        color:         '#080610',
        padding:       'clamp(15px,3vw,19px) 0',
        background:    'linear-gradient(135deg, #fefce8 0%, #fde047 20%, #eab308 55%, #ca8a04 80%, #92400e 100%)',
        boxShadow:     '0 0 36px rgba(234,179,8,0.5), 0 0 72px rgba(234,179,8,0.16), 0 8px 24px rgba(0,0,0,0.95)',
        maxWidth:      380,
      }}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.55, delay }}
      whileHover={{ scale: 1.03, boxShadow: '0 0 56px rgba(234,179,8,0.68), 0 0 100px rgba(234,179,8,0.22), 0 8px 32px rgba(0,0,0,0.95)' }}
      whileTap={{ scale: 0.97 }}
    >
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(108deg, transparent 28%, rgba(255,255,255,0.3) 50%, transparent 72%)' }}
        animate={{ x: ['-140%', '220%'] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'linear', repeatDelay: 3.2 }}
      />
      Enter Valor
    </motion.button>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [showSignIn, setShowSignIn] = useState(false)
  const login = () => setShowSignIn(true)
  const embers    = useEmbers()
  const festive   = useFestive()
  const greeting  = festive ? festiveGreeting() : null

  return (
    <div
      className="fixed inset-0 overflow-y-auto [&::-webkit-scrollbar]:hidden"
      style={{ background: '#04030c', scrollbarWidth: 'none' }}
    >
      <AnimatePresence>
        {showSignIn && <SignInModal onClose={() => setShowSignIn(false)} />}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════════════════
          § 1  HERO
      ═══════════════════════════════════════════════════════════ */}
      <section className="relative flex flex-col" style={{ height: '100svh', minHeight: 600 }}>

        {/* Faction atmosphere */}
        <div className="absolute inset-0 pointer-events-none">
          <div style={{ position:'absolute', inset:0, background:'radial-gradient(ellipse 55% 70% at 8% 90%, rgba(180,28,0,0.5) 0%, transparent 65%)' }} />
          <div style={{ position:'absolute', inset:0, background:`radial-gradient(ellipse 42% 50% at 50% 88%, ${festive ? 'rgba(96,165,250,0.34)' : 'rgba(30,70,200,0.3)'} 0%, transparent 65%)` }} />
          <div style={{ position:'absolute', inset:0, background: festive
            ? 'radial-gradient(ellipse 55% 70% at 92% 90%, rgba(22,163,74,0.5) 0%, transparent 65%)'
            : 'radial-gradient(ellipse 55% 70% at 92% 90%, rgba(90,12,190,0.48) 0%, transparent 65%)' }} />
        </div>

        {/* One full-bleed key art, replacing four separate character cut-outs - Berserker
            left, Sentinel centre, Phantom right, plus a mobile-only variant - that were
            composited to fake a squad. All the tricks they needed are gone: no
            mixBlendMode:'screen' to knock a black JPG background out, no brightness
            lift to pay for that blend, no per-figure edge masks. This asset is opaque and
            carries its own lighting, so object-cover just crops to the centre.

            Desktop and mobile use DIFFERENT crops of the same photo, not the same crop at
            two sizes. The source is a wide 3-operator frame; on a phone's narrow, tall
            viewport object-cover has to crop so much off the sides that it either leaves a
            half-cropped sliver of a flanking operator at the edge, or - depending on the
            exact viewport width - cuts them cleanly but centres oddly. `heroMobile` is a
            dedicated tight portrait crop of just the lead operator, composed on its own
            terms rather than being whatever a wide frame happens to leave after cropping.

            The slow scale-down is the only motion: the frame settles rather than
            slides, so the VALOR logotype animating over it stays the main event. */}
        <motion.img src={IMG.heroMobile} alt="" aria-hidden
          className="absolute inset-0 w-full h-full object-cover object-center md:hidden"
          initial={{ opacity:0, scale:1.06 }} animate={{ opacity:1, scale:1 }}
          transition={{ duration:1.6, ease:[0.16,1,0.3,1] }}
        />
        <motion.img src={IMG.hero} alt="" aria-hidden
          className="absolute inset-0 w-full h-full object-cover object-center hidden md:block"
          initial={{ opacity:0, scale:1.06 }} animate={{ opacity:1, scale:1 }}
          transition={{ duration:1.6, ease:[0.16,1,0.3,1] }}
        />

        {/* Winter grade: cools the golden-hour frame toward ice without touching the art */}
        {festive && (
          <div className="absolute inset-0 pointer-events-none" style={{ background:'linear-gradient(180deg, rgba(100,165,255,0.34) 0%, rgba(100,165,255,0.2) 60%, rgba(140,190,255,0.12) 100%)', mixBlendMode:'color' }} />
        )}

        {/* Gradient overlays */}
        <div className="absolute inset-x-0 top-0 pointer-events-none" style={{ height:'40%', background:'linear-gradient(180deg, rgba(4,3,12,0.97) 0%, rgba(4,3,12,0.65) 50%, transparent 100%)' }} />
        <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ height:'38%', background:'linear-gradient(0deg, rgba(4,3,12,0.98) 0%, rgba(4,3,12,0.75) 55%, transparent 100%)' }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background:'radial-gradient(ellipse 90% 88% at 50% 50%, transparent 40%, rgba(4,3,12,0.65) 100%)' }} />
        <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage:'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.025) 2px, rgba(0,0,0,0.025) 4px)' }} />

        {/* Weather */}
        {!festive && <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage:'repeating-linear-gradient(168deg, transparent 0px, transparent 5px, rgba(160,200,255,0.04) 5px, rgba(160,200,255,0.04) 6px)', backgroundSize:'6px 80px', animation:'rain-fall 0.5s linear infinite' }} />}
        {/* Lightning-flash overlay removed: the new hero photo has its own bright sunburst
            at roughly this same screen position, so the periodic flash stacked on top of it
            and read as a rendering glitch rather than weather. */}

        {/* Embers */}
        {embers.map(e => (
          <motion.div key={e.id} className="absolute rounded-full pointer-events-none"
            style={{ left:`${e.left}%`, bottom:'16%', width:e.size, height:e.size, background:e.color, boxShadow:`0 0 ${e.size*3}px ${e.color}` }}
            animate={{ y:[0,-(560+e.id*18)], x:[0,e.drift], opacity:[0,0.9,0.55,0.15,0] }}
            transition={{ duration:e.duration, delay:e.delay, repeat:Infinity, ease:'easeOut' }}
          />
        ))}

        {/* Winter set dressing: lights, icicles, snow banked along the ground, a tree and gifts */}
        {festive && (
          <>
            <Garland style={{ top:0, zIndex:30 }} />
            <Icicles className="absolute left-0 w-full pointer-events-none" style={{ top:16, height:'clamp(26px,5vh,48px)', zIndex:4, opacity:0.85 }} />
            <FestiveToggle className="absolute z-30 flex items-center justify-center w-9 h-9" style={{ top:34, right:10 }} />
            <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ height:'clamp(120px,22vh,230px)', zIndex:5 }}>
              <SnowDrift className="absolute inset-x-0 w-full" style={{ bottom:-6, height:'clamp(40px,5.5vh,64px)' }} />
              <ChristmasTree className="absolute hidden sm:block" style={{ left:'clamp(10px,4vw,70px)', bottom:'clamp(10px,1.8vh,22px)', width:'clamp(80px,11vw,160px)', height:'auto' }} />
              <div className="absolute hidden sm:flex items-end" style={{ right:'clamp(10px,4vw,70px)', bottom:'clamp(8px,1.6vh,20px)', gap:4 }}>
                <GiftBox scheme="green" style={{ width:'clamp(46px,6vw,88px)', height:'auto' }} />
                <div className="flex flex-col items-center" style={{ gap:0 }}>
                  <GiftBox scheme="gold" style={{ width:'clamp(30px,4vw,58px)', height:'auto', marginBottom:-6 }} />
                  <GiftBox scheme="red" style={{ width:'clamp(52px,7vw,100px)', height:'auto' }} />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Hero content */}
        <div className="relative z-10 h-full flex flex-col items-center justify-between px-5"
          style={{ paddingTop:'clamp(2.5vh,4.5vh,6vh)', paddingBottom:'clamp(3vh,5vh,7vh)' }}>

          {/* VALOR logotype */}
          <div className="flex flex-col items-center gap-1.5">
            <motion.div className="flex items-center gap-2.5"
              initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.7, delay:0.25 }}>
              <div style={{ height:1, width:'clamp(36px,7vw,80px)', background:'linear-gradient(to right, transparent, rgba(234,179,8,0.55))' }} />
              <span className="font-display font-bold uppercase" style={{ fontSize:'clamp(7px,1.3vw,10px)', letterSpacing:'0.5em', color:'rgba(234,179,8,0.5)' }}>One human. One fighter.</span>
              <div style={{ height:1, width:'clamp(36px,7vw,80px)', background:'linear-gradient(to left, transparent, rgba(234,179,8,0.55))' }} />
            </motion.div>

            <div className="font-display font-black leading-none flex select-none"
              style={{ fontSize:'clamp(5rem,19vw,12.5rem)', letterSpacing:'0.05em' }}>
              {'VALOR'.split('').map((ch, i) => (
                <span key={i} className="relative inline-block">
                <motion.span
                  style={{ display:'inline-block', background:'linear-gradient(175deg, #fffbe0 0%, #fde047 18%, #eab308 48%, #b45309 76%, #7c2d12 100%)', backgroundClip:'text', WebkitBackgroundClip:'text', color:'transparent', filter:'drop-shadow(0 0 28px rgba(234,179,8,0.45)) drop-shadow(0 2px 6px rgba(0,0,0,0.9))' }}
                  initial={{ opacity:0, y:-18, rotateX:-35 }} animate={{ opacity:1, y:0, rotateX:0 }}
                  transition={{ duration:0.5, delay:0.52+i*0.08, ease:[0.16,1,0.3,1] }}>
                  {ch}
                </motion.span>
                {festive && i === 4 && (
                  <motion.div className="absolute pointer-events-none"
                    style={{ top:'-0.235em', right:'-0.03em', width:'0.6em', rotate:13, zIndex:2, filter:'drop-shadow(0 3px 5px rgba(0,0,0,0.6))' }}
                    initial={{ opacity:0, y:-24 }} animate={{ opacity:1, y:0 }}
                    transition={{ duration:0.6, delay:1.15, ease:[0.16,1,0.3,1] }}>
                    <SantaHat style={{ width:'100%', height:'auto', display:'block' }} />
                  </motion.div>
                )}
                </span>
              ))}
            </div>
          </div>

          <div className="flex-1" />

          {/* CTA */}
          <motion.div className="flex flex-col items-center gap-3 w-full"
            style={{ maxWidth:'clamp(270px,82vw,380px)' }}
            initial={{ opacity:0, y:14 }} animate={{ opacity:1, y:0 }}
            transition={{ duration:0.6, delay:1.3 }}>

            {greeting && (
              <motion.div className="flex items-center gap-2 rounded-full"
                style={{ padding:'5px 14px', background:'linear-gradient(90deg, rgba(220,38,38,0.22), rgba(22,163,74,0.22))', border:'1px solid rgba(186,230,253,0.28)', boxShadow:'0 0 18px rgba(147,197,253,0.14)' }}
                initial={{ opacity:0, scale:0.9 }} animate={{ opacity:1, scale:1 }} transition={{ delay:1.4, duration:0.4 }}>
                <Snowflake size={12} style={{ color:'#bae6fd' }} />
                <span className="font-display font-black uppercase" style={{ fontSize:'clamp(8px,1.6vw,10px)', letterSpacing:'0.24em', color:'#e0f2fe' }}>
                  {greeting.headline}
                </span>
              </motion.div>
            )}

            <p className="font-display font-bold uppercase"
              style={{ fontSize:'clamp(8px,1.5vw,10px)', letterSpacing:'0.35em', color:'rgba(100,116,139,0.72)' }}>
              One verified human · One account
            </p>

            <div className="flex items-center gap-2">
              {CLASSES.map((name, i) => (
                <motion.span key={name}
                  className="font-display font-black uppercase rounded-full border"
                  style={{ fontSize:9, letterSpacing:'0.16em', padding:'4px 10px', color:CLASS_DEFINITIONS[name].accentColor, borderColor:`${CLASS_DEFINITIONS[name].accentColor}28`, background:`${CLASS_DEFINITIONS[name].accentColor}0e` }}
                  initial={{ opacity:0, scale:0.84 }} animate={{ opacity:1, scale:1 }}
                  transition={{ delay:1.5+i*0.09, duration:0.3 }}>
                  {name}
                </motion.span>
              ))}
            </div>

            <EnterButton onClick={login} />

            <p className="text-center uppercase" style={{ fontSize:8, letterSpacing:'0.36em', color:'rgba(71,85,105,0.6)' }}>
              Powered by GoodDollar · Verified Humans Only
            </p>
          </motion.div>
        </div>

        {/* Scroll hint */}
        <motion.div
          className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 z-20 pointer-events-none"
          initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:2.2, duration:0.8 }}>
          <motion.p
            className="font-display font-bold uppercase"
            style={{ fontSize:7, letterSpacing:'0.44em', color:'rgba(100,116,139,0.45)' }}>
            Discover
          </motion.p>
          <motion.div
            animate={{ y:[0,5,0] }}
            transition={{ duration:1.8, repeat:Infinity, ease:'easeInOut' }}>
            <ChevronDown size={14} style={{ color:'rgba(100,116,139,0.4)' }} />
          </motion.div>
        </motion.div>

      </section>

      {/* ═══════════════════════════════════════════════════════════
          § 2  FIGHT · EARN · OWN
      ═══════════════════════════════════════════════════════════ */}
      <section style={{ padding:'5rem 1.25rem 4.5rem', borderTop:'1px solid rgba(255,255,255,0.04)', position:'relative' }}>
        {festive && <Icicles className="absolute left-0 top-0 w-full" style={{ height:28, opacity:0.5 }} />}
        <div style={{ maxWidth:960, margin:'0 auto' }}>

          <SectionHead
            eyebrow="What is Valor"
            title="Breach. Earn. Arm."
            sub="A first-person tactical shooter built exclusively for verified humans. No bots. No fake accounts. No empty rewards."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FEATURES.map(({ Icon, label, color, desc }, i) => (
              <motion.div key={label}
                className="flex flex-col items-center text-center gap-4 rounded-2xl p-6"
                style={{ background:'rgba(6,5,16,0.9)', border:`1px solid ${color}18` }}
                initial={{ opacity:0, y:24 }}
                whileInView={{ opacity:1, y:0 }}
                viewport={{ once:true, amount:0.3 }}
                transition={{ duration:0.55, delay:i*0.1 }}>

                <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
                  style={{ background:`${color}12`, border:`1px solid ${color}28` }}>
                  <Icon size={26} style={{ color }} strokeWidth={1.7} />
                </div>

                <div>
                  <h3 className="font-display font-black uppercase mb-2"
                    style={{ fontSize:'clamp(1rem,2.4vw,1.15rem)', letterSpacing:'0.08em', color }}>
                    {label}
                  </h3>
                  <p className="text-slate-500 leading-relaxed" style={{ fontSize:13 }}>{desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════
          § 3  CHARACTER SHOWCASE
      ═══════════════════════════════════════════════════════════ */}
      <section style={{ padding:'4.5rem 1.25rem', background:'rgba(255,255,255,0.008)', borderTop:'1px solid rgba(255,255,255,0.04)', position:'relative' }}>
        {festive && <Icicles className="absolute left-0 top-0 w-full" style={{ height:28, opacity:0.5 }} />}
        <div style={{ maxWidth:960, margin:'0 auto' }}>

          <SectionHead
            eyebrow="Three Classes. One Covenant."
            title="Choose Your Fighter"
            sub="Your class decides your duels. Attack and defence feed every PvP damage roll, and each one breaks a fight open a different way. In the campaign, your weapon does the talking."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CLASSES.map((cls, i) => {
              const def = CLASS_DEFINITIONS[cls]
              // Sentinel's card art is a JPG with a black background rather than alpha,
              // so it needs screen blending to drop out. The other two are real PNGs.
              return (
                <motion.div key={cls}
                  className="relative overflow-hidden rounded-2xl flex flex-col"
                  style={{ background:'#060510', border:`1px solid ${def.accentColor}22`, minHeight:430 }}
                  initial={{ opacity:0, y:32 }}
                  whileInView={{ opacity:1, y:0 }}
                  viewport={{ once:true, amount:0.2 }}
                  transition={{ duration:0.6, delay:i*0.12 }}>

                  {/* Portrait */}
                  <div className="relative overflow-hidden" style={{ height:220 }}>
                    <div style={{ position:'absolute', inset:0, background:`radial-gradient(ellipse 90% 90% at 50% 85%, ${def.accentColor}22, transparent 70%)` }} />
                    <img
                      src={CLASS_IMGS[cls]}
                      alt={cls}
                      className="absolute inset-0 w-full h-full object-cover object-top"
                      style={{ filter:`drop-shadow(0 0 24px ${def.accentColor}44)` }}
                    />
                    <div style={{ position:'absolute', bottom:0, left:0, right:0, height:'55%', background:'linear-gradient(0deg, #060510 0%, transparent 100%)' }} />

                    {/* Class badge top-right */}
                    <div className="absolute top-3 right-3 font-display font-black uppercase rounded-lg px-2.5 py-1"
                      style={{ fontSize:9, letterSpacing:'0.18em', background:def.accentColorDim, color:def.accentColor, border:`1px solid ${def.accentColor}30` }}>
                      {cls}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex flex-col gap-3 p-4 flex-1">
                    <div>
                      <h3 className="font-display font-black leading-none mb-0.5"
                        style={{ fontSize:'clamp(1.3rem,3.5vw,1.6rem)', letterSpacing:'0.06em', color:def.accentColor }}>
                        {cls}
                      </h3>
                      <p className="font-display font-bold uppercase"
                        style={{ fontSize:9, letterSpacing:'0.22em', color:'rgba(255,255,255,0.3)' }}>
                        {def.tagline}
                      </p>
                    </div>

                    {/* ATK/DEF only, and no SPD bar.
                        These two are REAL, but only in DUELS, not the campaign. The FPS
                        reads combat/GunStats.ts and never touches a class stat, so this
                        block is scoped by the section's sub-copy above. What backs it is
                        apps/api/src/services/battle.rs: calc_damage_v2(attack, defense, …)
                        takes both on every PvP damage roll, and boosters add stat_boost to
                        them (handlers/battles.rs).
                        SPD is deliberately absent: `speed_stat` is written to the DB at
                        onboarding and then never read for any mechanic anywhere in the API
                        or the client. It was the one bar of the three that measured
                        nothing, so it is the one bar that did not come back. */}
                    <div className="flex flex-col gap-1.5">
                      {[
                        { l:'ATK', v:def.stats.attack,  c:'#ef4444' },
                        { l:'DEF', v:def.stats.defense, c:'#3b82f6' },
                      ].map(({ l, v, c }) => (
                        <div key={l} className="flex items-center gap-2">
                          <span className="font-display font-black w-6 shrink-0"
                            style={{ fontSize:8, letterSpacing:'0.16em', color:c }}>{l}</span>
                          <div className="flex-1 rounded-full overflow-hidden" style={{ height:4, background:'rgba(255,255,255,0.06)' }}>
                            <motion.div
                              className="h-full rounded-full"
                              style={{ background:c }}
                              initial={{ width:0 }}
                              whileInView={{ width:`${(v/20)*100}%` }}
                              viewport={{ once:true }}
                              transition={{ duration:0.8, delay:0.2+i*0.1, ease:'easeOut' }}
                            />
                          </div>
                          <span className="font-black text-white shrink-0" style={{ fontSize:11, width:16, textAlign:'right' }}>{v}</span>
                        </div>
                      ))}
                    </div>

                    {/* Special, full width now that the Weapon panel is gone. The panel
                        used to sit beside this one showing def.weapon — "Dual Battle Axes",
                        "Sword & Tower Shield" — melee gear that exists in no mode of the
                        shipped game and pulled the whole section back toward the fantasy
                        arena. The special is the honest differentiator: every one of these
                        is implemented per class in move_effect() in battle.rs. */}
                    <div className="mt-auto pt-1">
                      <div className="rounded-xl px-3 py-2.5" style={{ background:def.accentColorDim, border:`1px solid ${def.accentColor}22` }}>
                        <p style={{ fontSize:7, letterSpacing:'0.2em', color:'rgba(255,255,255,0.25)' }} className="uppercase font-bold mb-1">Special</p>
                        <p className="font-display font-black mb-0.5" style={{ fontSize:11, color:def.accentColor }}>{def.special}</p>
                        <p className="text-slate-400 leading-snug" style={{ fontSize:10.5 }}>{def.specialDesc}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════
          § 4  HOW IT WORKS
      ═══════════════════════════════════════════════════════════ */}
      <section style={{ padding:'4.5rem 1.25rem', borderTop:'1px solid rgba(255,255,255,0.04)', position:'relative' }}>
        {festive && <Icicles className="absolute left-0 top-0 w-full" style={{ height:28, opacity:0.5 }} />}
        <div style={{ maxWidth:820, margin:'0 auto' }}>

          <SectionHead
            eyebrow="Built on Trust"
            title="Real Humans Only"
            sub="Valor runs on GoodDollar — a blockchain-based universal basic income. Only verified humans play and earn. No bots, ever."
          />

          <div className="flex flex-col md:flex-row gap-8 md:gap-6">
            {HOW_IT_WORKS.map(({ num, color, title, desc }, i) => (
              <motion.div key={num}
                className="flex gap-4 flex-1"
                initial={{ opacity:0, x:-16 }}
                whileInView={{ opacity:1, x:0 }}
                viewport={{ once:true, amount:0.3 }}
                transition={{ duration:0.55, delay:i*0.13 }}>

                {/* Number */}
                <div className="shrink-0 w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{ background:`${color}12`, border:`1px solid ${color}25` }}>
                  <span className="font-display font-black" style={{ fontSize:15, color }}>{num}</span>
                </div>

                <div className="flex flex-col gap-1">
                  <h4 className="font-display font-black text-white" style={{ fontSize:14, letterSpacing:'0.04em' }}>{title}</h4>
                  <p className="text-slate-500 leading-relaxed" style={{ fontSize:12 }}>{desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Trust bar */}
          <motion.div
            className="mt-12 flex flex-wrap items-center justify-center gap-4"
            initial={{ opacity:0, y:12 }}
            whileInView={{ opacity:1, y:0 }}
            viewport={{ once:true }}
            transition={{ duration:0.5, delay:0.3 }}>
            {[
              { label:'GoodDollar', sub:'Identity & Rewards', color:'#22c55e' },
              { label:'Celo',       sub:'Blockchain',         color:'#a3e635' },
            ].map(({ label, sub, color }) => (
              <div key={label}
                className="flex items-center gap-2.5 rounded-xl px-4 py-2.5"
                style={{ background:'rgba(6,5,16,0.9)', border:`1px solid ${color}20` }}>
                <div className="w-2 h-2 rounded-full" style={{ background:color, boxShadow:`0 0 6px ${color}` }} />
                <div>
                  <p className="font-display font-black text-white" style={{ fontSize:11 }}>{label}</p>
                  <p style={{ fontSize:9, color:'rgba(100,116,139,0.6)', letterSpacing:'0.12em' }}>{sub}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════
          § 5  CTA FOOTER
      ═══════════════════════════════════════════════════════════ */}
      <section style={{ padding:'5rem 1.25rem 6rem', borderTop:'1px solid rgba(255,255,255,0.04)', position:'relative', overflow:'hidden' }}>

        {/* Background bloom */}
        <div className="absolute inset-0 pointer-events-none" style={{ background:'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(234,179,8,0.06), transparent 70%)' }} />

        {festive && (
          <>
            <Icicles className="absolute left-0 top-0 w-full" style={{ height:28, opacity:0.5 }} />
            <div className="absolute inset-0 pointer-events-none" style={{ background:'radial-gradient(ellipse 40% 55% at 0% 100%, rgba(22,163,74,0.16), transparent 70%), radial-gradient(ellipse 40% 55% at 100% 100%, rgba(220,38,38,0.14), transparent 70%)' }} />
            <SnowDrift className="absolute inset-x-0 w-full" style={{ bottom:-6, height:64 }} />
            <ChristmasTree className="absolute hidden md:block" style={{ left:'clamp(16px,8vw,130px)', bottom:14, width:'clamp(90px,10vw,140px)', height:'auto' }} />
            <div className="absolute hidden md:flex items-end" style={{ right:'clamp(16px,8vw,130px)', bottom:12, gap:4 }}>
              <GiftBox scheme="ice" style={{ width:64, height:'auto' }} />
              <GiftBox scheme="red" style={{ width:84, height:'auto' }} />
              <GiftBox scheme="gold" style={{ width:52, height:'auto' }} />
            </div>
          </>
        )}

        <motion.div
          className="relative z-10 flex flex-col items-center text-center gap-4"
          style={{ maxWidth:480, margin:'0 auto' }}
          initial={{ opacity:0, y:28 }}
          whileInView={{ opacity:1, y:0 }}
          viewport={{ once:true, amount:0.4 }}
          transition={{ duration:0.7 }}>

          <p className="font-display font-bold uppercase"
            style={{ fontSize:10, letterSpacing:'0.48em', color:'rgba(234,179,8,0.55)' }}>
            Earn Your Honor
          </p>

          <h2 className="font-display font-black text-white leading-tight"
            style={{ fontSize:'clamp(2rem,7vw,3.4rem)', letterSpacing:'0.04em' }}>
            Ashfall Is<br />Still Burning
          </h2>

          <p className="text-slate-500 leading-relaxed" style={{ fontSize:13, maxWidth:340 }}>
            Fifteen operations between you and the man on the radio. One verified human, one account, no bots.
          </p>

          <div className="w-full flex flex-col items-center gap-3 mt-2">
            <EnterButton onClick={login} delay={0.2} />
            <p className="uppercase" style={{ fontSize:8, letterSpacing:'0.36em', color:'rgba(71,85,105,0.55)' }}>
              Free to play · Powered by GoodDollar · Built on Celo
            </p>
          </div>
        </motion.div>

      </section>

    </div>
  )
}
