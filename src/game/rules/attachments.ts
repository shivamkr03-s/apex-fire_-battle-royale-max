import type {AttachmentKind,AttachmentDef} from './types';

export const ATTACHMENTS: Record<AttachmentKind, AttachmentDef> = {
  scope_2x: {
    id: 'scope_2x',
    name: '2x Tactical Scope',
    slot: 'scope',
    rarity: 'rare',
    magBonus: 0,
    spreadMult: 0.9,
    adsFov: 33,
  },
  scope_4x: {
    id: 'scope_4x',
    name: '4x Precision Scope',
    slot: 'scope',
    rarity: 'epic',
    magBonus: 0,
    spreadMult: 0.82,
    adsFov: 23,
  },
  ext_mag: {
    id: 'ext_mag',
    name: 'Extended Magazine',
    slot: 'mag',
    rarity: 'rare',
    magBonus: 12,
    spreadMult: 1.0,
    adsFov: 40,
  },
  foregrip: {
    id: 'foregrip',
    name: 'Angled Foregrip',
    slot: 'grip',
    rarity: 'epic',
    magBonus: 0,
    spreadMult: 0.72,
    adsFov: 40,
  },
};
