import type {MatchSummaryInput} from './types';

export function canPurchaseItem(
  cash: number,
  price: number,
  ownedCount: number = 0,
  maxCount: number = 1,
): { allowed: boolean; reason?: string } {
  if (ownedCount >= maxCount) {
    return { allowed: false, reason: 'Maximum stack reached' };
  }
  if (cash < price) {
    return { allowed: false, reason: 'Insufficient CS Cash' };
  }
  return { allowed: true };
}

export function getEvoUpgradeCost(currentLevel: number): number {
  if (currentLevel >= 7) return 0;
  return currentLevel * 350;
}

export function upgradeEvoWeapon(
  currentLevel: number,
  maxLevel: number,
  diamonds: number,
): { success: boolean; nextLevel: number; nextDiamonds: number; cost: number; reason?: string } {
  if (currentLevel >= maxLevel) {
    return { success: false, nextLevel: currentLevel, nextDiamonds: diamonds, cost: 0, reason: 'Already MAX Level' };
  }
  const cost = getEvoUpgradeCost(currentLevel);
  if (diamonds < cost) {
    return { success: false, nextLevel: currentLevel, nextDiamonds: diamonds, cost, reason: 'Insufficient Diamonds' };
  }
  return {
    success: true,
    nextLevel: currentLevel + 1,
    nextDiamonds: diamonds - cost,
    cost,
  };
}

export function getRankTierName(points: number): string {
  if (points >= 4800) return 'Grandmaster';
  if (points >= 3200) return 'Heroic';
  if (points >= 2100) return 'Diamond IV';
  if (points >= 1500) return 'Platinum II';
  return 'Gold III';
}

export function calculateMatchRewards(input: MatchSummaryInput, currentRankPoints: number): {
  xpGained: number;
  goldGained: number;
  rankDelta: number;
  newRankPoints: number;
  newRankTier: string;
} {
  const xpGained = Math.round(120 + input.kills * 45 + input.damage * 0.08 + (input.won ? 180 : 50));
  const goldGained = Math.round(150 + input.kills * 60 + input.headshots * 30 + (input.won ? 250 : 60));
  const rankDelta = input.won
    ? Math.min(48, 22 + input.kills * 3 + Math.floor(input.damage / 500))
    : Math.max(-22, -16 + input.kills * 3);
  const newRankPoints = Math.max(0, currentRankPoints + rankDelta);
  return {
    xpGained,
    goldGained,
    rankDelta,
    newRankPoints,
    newRankTier: getRankTierName(newRankPoints),
  };
}
