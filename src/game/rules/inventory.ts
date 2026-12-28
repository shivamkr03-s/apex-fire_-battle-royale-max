import type {BackpackItem,BackpackState} from './types';

export function createBackpack(maxSlots: number = 10): BackpackState {
  return { maxSlots, items: [] };
}

export function addLootToBackpack(
  bp: BackpackState,
  incoming: BackpackItem,
): { next: BackpackState; added: boolean; reason?: string } {
  const items = bp.items.map((it) => ({ ...it }));
  let remaining = incoming.count;

  // Stack into matching existing slots first
  for (const existing of items) {
    if (
      existing.kind === incoming.kind &&
      existing.weaponId === incoming.weaponId &&
      existing.attachmentKind === incoming.attachmentKind &&
      existing.armorLevel === incoming.armorLevel &&
      existing.count < existing.maxStack
    ) {
      const space = existing.maxStack - existing.count;
      const take = Math.min(space, remaining);
      existing.count += take;
      remaining -= take;
      if (remaining <= 0) {
        return { next: { ...bp, items }, added: true };
      }
    }
  }

  // A pickup is atomic. A full pack must leave the whole stack on the ground.
  if (incoming.maxStack <= 0 || incoming.count <= 0 || remaining > (bp.maxSlots-items.length)*incoming.maxStack) {
    return { next:bp, added:false, reason:'Backpack full' };
  }
  let suffix = 0;
  while (remaining > 0) {
    let id = incoming.id;
    while (items.some(item => item.id === id)) id = incoming.id + '_' + ++suffix;
    const count = Math.min(remaining, incoming.maxStack);
    items.push({ ...incoming, id, count });
    remaining -= count;
  }
  return {next:{...bp, items},added:true};
}

export function consumeBackpackItem(
  bp: BackpackState,
  itemId: string,
  amount: number = 1,
): { next: BackpackState; consumed: number } {
  const items: BackpackItem[] = [];
  let consumed = 0;
  for (const it of bp.items) {
    if (it.id === itemId && consumed < amount) {
      const take = Math.min(it.count, amount - consumed);
      consumed += take;
      const left = it.count - take;
      if (left > 0) items.push({ ...it, count: left });
    } else {
      items.push({ ...it });
    }
  }
  return { next: { ...bp, items }, consumed };
}

export function applyHealingItem(
  hp: number,
  maxHp: number,
  kind: 'bandage' | 'medkit',
): { nextHp: number; healed: number } {
  if (hp <= 0 || hp >= maxHp) return { nextHp: hp, healed: 0 };
  if (kind === 'bandage') {
    const cap = Math.round(maxHp * 0.75); // Bandages heal up to 75% HP (150 of 200)
    if (hp >= cap) return { nextHp: hp, healed: 0 };
    const nextHp = Math.min(cap, hp + 22);
    return { nextHp, healed: nextHp - hp };
  }
  const nextHp = Math.min(maxHp, hp + 120);
  return { nextHp, healed: nextHp - hp };
}
