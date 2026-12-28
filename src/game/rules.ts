/** Stable facade for the existing fictional game simulation. Domain modules
 * own their existing logic; the public functions and serialized data are unchanged. */
export type * from './rules/types.ts';
export {ATTACHMENTS} from './rules/attachments.ts';
export {calculateWeaponDamage,applyWeaponAttachmentStats} from './rules/combat.ts';
export {createBackpack,addLootToBackpack,consumeBackpackItem,applyHealingItem} from './rules/inventory.ts';
export {createInitialSafeZone,stepSafeZone,isInsideSafeZone,generatePlanePath,getPlanePositionAt} from './rules/battleRoyale.ts';
export {canVaultObstacle,resolveCircleObstacleCollision} from './rules/movement.ts';
export {evaluateRoundOutcome} from './rules/rounds.ts';
export {canPurchaseItem,getEvoUpgradeCost,upgradeEvoWeapon,getRankTierName,calculateMatchRewards} from './rules/progression.ts';
