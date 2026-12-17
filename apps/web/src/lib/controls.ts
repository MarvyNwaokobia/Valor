// The one source of truth for "how do I actually play this" — shared by the
// in-fight pause menu (ValorScene's SettingsPanel) and the Help Center so the
// two never drift out of sync with each other, or with FpsSim's real bindings.

/** Desktop key legend, in roughly the order a new player reaches for each one. */
export const DESKTOP_CONTROLS: readonly [string, string][] = [
  ['Move', 'WASD'],
  ['Look', 'Mouse'],
  ['Fire', 'Click / Space'],
  ['Aim down sights', 'Hold Shift / Right-click'],
  ['Crouch', 'C'],
  ['Lean left / right', 'Q / E'],
  ['Jump', 'Z'],
  ['Reload', 'R'],
  ['Fire mode', 'B'],
  ['Swap weapon', 'X'],
  ['Weapon slots', '1 / 2'],
  ['Grenade', 'G'],
  ['Armor plate', 'H'],
  ['Night vision', 'N'],
  ['Flashlight', 'F'],
  ['Laser', 'L'],
  ['Optic / scope', 'O'],
  ['Target lock', 'T'],
  ['Camera view', 'V'],
  ['Pause menu', 'Esc / M'],
];

/** Touch legend: on-screen buttons, not keys. */
export const TOUCH_CONTROLS: readonly [string, string][] = [
  ['Move', 'Left joystick'],
  ['Look / aim', 'Drag anywhere'],
  ['Fire', 'Crosshair button'],
  ['Target lock', 'TARGET button'],
  ['Aim down sights', 'ADS button (tap to toggle)'],
  ['Crouch', 'CROUCH button (toggle)'],
  ['Jump', 'JUMP button'],
  ['Reload', 'RELOAD button'],
  ['Fire mode', 'mode button'],
  ['Grenade', 'GRENADE button'],
  ['Pause menu', 'top-left button'],
];

/** The loop, for anyone who wants the one-line version before the key legend. */
export const HOW_TO_PLAY_SUMMARY =
  'Breach the room, drop every enemy inside it, then push to the next doorway. ' +
  'Reload before you round a corner empty, and grab plates/grenades off the floor when you see them.';

/** Look up a single binding by action name, from whichever legend matches the
 *  device — so a one-off instruction (e.g. the onboarding walkthrough) can quote
 *  the real binding without copying it and drifting out of sync. */
export function controlFor(action: string, isTouch: boolean): string {
  const rows = isTouch ? TOUCH_CONTROLS : DESKTOP_CONTROLS;
  return rows.find(([a]) => a === action)?.[1] ?? '';
}
