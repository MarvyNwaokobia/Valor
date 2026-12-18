import { describe, it, expect } from 'vitest'
import { CAMPAIGN, ZONE_THEMES, themeForMission } from '@/engine/fps/campaign'
import { WINTER_ZONE_THEMES } from '@/engine/fps/winter'

const HEX = /^#[0-9a-f]{6}$/i

describe('winter zone themes', () => {
  it('cover exactly the same zones as the normal themes', () => {
    expect(Object.keys(WINTER_ZONE_THEMES).sort()).toEqual(Object.keys(ZONE_THEMES).sort())
  })

  it('are well formed (valid colours, fog nearer than far, sane light levels)', () => {
    for (const [zone, t] of Object.entries(WINTER_ZONE_THEMES)) {
      for (const c of [t.bg, t.fog[0], t.hemi[0], t.hemi[1], t.sun.color, t.fill.color, t.practical, t.floorTint, t.wallTint, t.sky.top, t.sky.bottom]) {
        expect(c, `${zone} colour ${c}`).toMatch(HEX)
      }
      expect(t.fog[1], zone).toBeLessThan(t.fog[2])
      expect(t.sun.intensity, zone).toBeGreaterThan(0)
      expect(t.ambient, zone).toBeGreaterThan(0)
    }
  })

  it('keep the fog about as close as the originals so enemies hold their contrast', () => {
    for (const zone of Object.keys(ZONE_THEMES)) {
      const normal = ZONE_THEMES[zone].fog
      const winter = WINTER_ZONE_THEMES[zone].fog
      expect(winter[2]).toBeGreaterThan(normal[2] * 0.85)
      expect(winter[2]).toBeLessThan(normal[2] * 1.15)
    }
  })
})

describe('themeForMission winter switch', () => {
  const firstAsh = CAMPAIGN.find(m => m.zone === 'ASHFALL')!

  it('defaults to the normal theme (unchanged behaviour)', () => {
    expect(themeForMission(firstAsh)).toEqual(ZONE_THEMES.ASHFALL)
    expect(themeForMission(firstAsh, false)).toEqual(ZONE_THEMES.ASHFALL)
  })

  it('returns the winter anchor for the first op of a zone', () => {
    expect(themeForMission(firstAsh, true)).toEqual(WINTER_ZONE_THEMES.ASHFALL)
  })

  it('still dims later ops within a winter zone, like the normal themes', () => {
    const last = CAMPAIGN.filter(m => m.zone === 'ASHFALL').at(-1)!
    const w = themeForMission(last, true)
    expect(w.sun.intensity).toBeLessThan(WINTER_ZONE_THEMES.ASHFALL.sun.intensity)
  })

  it('has a winter theme for every campaign op', () => {
    for (const m of CAMPAIGN) expect(themeForMission(m, true)).toBeDefined()
  })
})
