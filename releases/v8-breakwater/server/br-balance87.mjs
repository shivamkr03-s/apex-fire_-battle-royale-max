// Abstract arcade balance for BR only. This does not change equipment classes,
// aiming, geometry, input, cooldowns, or environmental/obstacle damage.
export function brCombatDamage87(value, br) {
  return br && Number.isFinite(value) && value > 0
    ? Math.max(1, Math.round(value * 0.66))
    : value
}
