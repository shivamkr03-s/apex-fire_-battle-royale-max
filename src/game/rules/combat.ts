import type {WeaponDef} from '../catalog/types';
import type {EquippedAttachments} from './types';
import {ATTACHMENTS} from './attachments.ts';

export function calculateWeaponDamage(
  weapon: WeaponDef,
  distanceMeters: number,
  isHeadshot: boolean,
  vestLevel: number,
  helmetLevel: number,
  evoLevel: number = 1,
): number {
  const effectiveEvo = weapon.isEvo ? Math.max(1, Math.min(weapon.maxEvoLevel, evoLevel)) : 1;
  const evoBonus = 1 + (effectiveEvo - 1) * 0.03; // up to +18% at Lv.7

  // Distance falloff beyond 45% of max range, clamped to 52% min damage
  const falloffStart = weapon.range * 0.45;
  let distFactor = 1;
  if (distanceMeters > falloffStart) {
    const t = Math.min(1, (distanceMeters - falloffStart) / Math.max(1, weapon.range - falloffStart));
    distFactor = 1 - t * 0.48;
  }

  let raw = weapon.damage * evoBonus * distFactor;
  if (isHeadshot) {
    raw *= weapon.headshotMult;
  }

  // Armor mitigation reduced by weapon armor penetration
  const armorLevel = isHeadshot ? helmetLevel : vestLevel;
  const baseMitigation = armorLevel === 1 ? 0.18 : armorLevel === 2 ? 0.3 : armorLevel === 3 ? 0.42 : armorLevel >= 4 ? 0.52 : 0;
  const effectiveMitigation = baseMitigation * (1 - weapon.armorPen);
  const finalDmg = Math.max(1, Math.round(raw * (1 - effectiveMitigation)));
  return finalDmg;
}

export function applyWeaponAttachmentStats(
  weapon: WeaponDef,
  attachments: EquippedAttachments | undefined,
): { magSize: number; spread: number; adsFov: number } {
  let magSize = weapon.magSize;
  let spread = weapon.spread;
  let adsFov = weapon.category === 'sniper' ? 24 : weapon.category === 'marksman' ? 30 : 40;

  if (!attachments) return { magSize, spread, adsFov };
  if (attachments.mag) {
    const def = ATTACHMENTS[attachments.mag];
    if (def) magSize += def.magBonus;
  }
  if (attachments.grip) {
    const def = ATTACHMENTS[attachments.grip];
    if (def) spread *= def.spreadMult;
  }
  if (attachments.scope) {
    const def = ATTACHMENTS[attachments.scope];
    if (def) {
      spread *= def.spreadMult;
      adsFov = Math.min(adsFov, def.adsFov);
    }
  }
  return { magSize, spread, adsFov };
}
