import type { ZoneTheme } from './campaign';

/**
 * Winter versions of the zone looks (lighting, fog, sky). Visual only: the same
 * walls, cover, enemies and objectives are played, just under snow.
 *
 * Read with `themeForMission(mission, true)`, which applies the same gentle
 * within-zone dimming it applies to the normal themes.
 *
 * Art direction, per zone, is the SAME time of day as the original so a player
 * who knows the campaign still reads it at a glance:
 *  - ASHFALL         bright overcast day, cold blue-white light, hazy fog
 *  - PROVING GROUND  low sun on snow: pink-gold light, long violet shadows
 *  - THE RIFT        moonlit snow night, with a faint aurora-teal fill
 *  - SURVIVAL        the red-lit kill-house, cooled and frosted
 *
 * Readability: the ground is brightened but NOT blown out (the snow itself is
 * painted by the triplanar shader, with patches of bare ground left showing), and
 * fog stays about as close as before, so enemies keep their contrast against it.
 */
export const WINTER_ZONE_THEMES: Record<string, ZoneTheme> = {
  ASHFALL: {
    bg: '#c3d3e6', fog: ['#d3deea', 28, 84], hemi: ['#d6e4f5', '#8d97a6', 0.95],
    sun: { color: '#f4f7ff', intensity: 2.2 }, fill: { color: '#9db8e0', intensity: 0.55 },
    ambient: 0.62, practical: '#ffd9a8', practicalIntensity: 1.2, floorTint: '#aab2be', wallTint: '#a8acb6',
    sky: { top: '#7599c8', bottom: '#dde7f1' },
  },
  'PROVING GROUND': {
    bg: '#d3a58f', fog: ['#c79c87', 27, 80], hemi: ['#cfc0d2', '#4a4552', 0.8],
    sun: { color: '#ffb88a', intensity: 1.7 }, fill: { color: '#7f95c8', intensity: 0.5 },
    ambient: 0.46, practical: '#ffc59a', practicalIntensity: 1.7, floorTint: '#a09ba6', wallTint: '#98939c',
    sky: { top: '#6577b0', bottom: '#f0b393' },
  },
  'THE RIFT': {
    bg: '#0f1b30', fog: ['#13233f', 17, 56], hemi: ['#7a98c8', '#16203a', 0.52],
    sun: { color: '#a9c0f0', intensity: 1.1 }, fill: { color: '#4fc9b8', intensity: 0.5 },
    ambient: 0.27, practical: '#8fd3ff', practicalIntensity: 2.2, floorTint: '#69708a', wallTint: '#606880',
    sky: { top: '#071022', bottom: '#223c5e' },
  },
  SURVIVAL: {
    bg: '#1a1119', fog: ['#22141c', 19, 58], hemi: ['#8a7284', '#1e131a', 0.58],
    sun: { color: '#ffc9cc', intensity: 1.3 }, fill: { color: '#7f6cb4', intensity: 0.46 },
    ambient: 0.36, practical: '#ff6a62', practicalIntensity: 2.2, floorTint: '#8a8490', wallTint: '#807a86',
    sky: { top: '#1a0e14', bottom: '#3a1c2a' },
  },
};
