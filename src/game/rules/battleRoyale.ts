import type {SafeZoneState,PlanePath} from './types';

function pickSubCircleCenter(
  cx: number,
  cz: number,
  currentRadius: number,
  nextRadius: number,
  rng: () => number,
): { x: number; z: number } {
  const maxOffset = Math.max(0, (currentRadius - nextRadius) * 0.78);
  const angle = rng() * Math.PI * 2;
  const dist = rng() * maxOffset;
  return {
    x: cx + Math.cos(angle) * dist,
    z: cz + Math.sin(angle) * dist,
  };
}

export function createInitialSafeZone(initialRadius: number, rng: () => number = Math.random): SafeZoneState {
  const targetRadius = Math.max(10, initialRadius * 0.65);
  const nextCenter = pickSubCircleCenter(0, 0, initialRadius, targetRadius, rng);
  const shrinkDuration = initialRadius>500 ? 66 : 28;
  return {
    phase: 1,
    centerX: 0,
    centerZ: 0,
    startCenterX: 0,
    startCenterZ: 0,
    endCenterX: nextCenter.x,
    endCenterZ: nextCenter.z,
    currentRadius: initialRadius,
    startRadius: initialRadius,
    targetRadius,
    shrinkDuration,
    shrinkElapsed: 0,
    shrinkRate: (initialRadius - targetRadius) / shrinkDuration,
    damagePerSecond: 2,
    waitTimer: initialRadius>500 ? 42 : 16,
    shrinking: false,
  };
}

export function stepSafeZone(
  zone: SafeZoneState,
  dt: number,
  rng: () => number = Math.random,
): SafeZoneState {
  const next = { ...zone };
  if (!next.shrinking) {
    next.waitTimer -= dt;
    if (next.waitTimer <= 0) {
      next.shrinking = true;
      next.waitTimer = 0;
      next.shrinkElapsed = 0;
    }
    return next;
  }

  next.shrinkElapsed = Math.min(next.shrinkDuration, next.shrinkElapsed + dt);
  const alpha = next.shrinkDuration > 0 ? Math.min(1, next.shrinkElapsed / next.shrinkDuration) : 1;
  next.currentRadius = next.startRadius + (next.targetRadius - next.startRadius) * alpha;
  next.centerX = next.startCenterX + (next.endCenterX - next.startCenterX) * alpha;
  next.centerZ = next.startCenterZ + (next.endCenterZ - next.startCenterZ) * alpha;

  if (alpha >= 1) {
    next.shrinking = false;
    next.phase = Math.min(6, next.phase + 1);
    next.startRadius = next.targetRadius;
    next.currentRadius = next.targetRadius;
    next.startCenterX = next.endCenterX;
    next.startCenterZ = next.endCenterZ;
    next.centerX = next.endCenterX;
    next.centerZ = next.endCenterZ;

    const nextTarget = next.phase === 6 ? 0 : Math.max(6, next.startRadius * 0.56);
    const sub = pickSubCircleCenter(next.startCenterX, next.startCenterZ, next.startRadius, nextTarget, rng);
    next.targetRadius = nextTarget;
    next.endCenterX = sub.x;
    next.endCenterZ = sub.z;
    next.shrinkDuration = Math.max(12, 26 - next.phase * 2,(next.startRadius-nextTarget)/5.2);
    next.shrinkElapsed = 0;
    next.shrinkRate = (next.startRadius - next.targetRadius) / next.shrinkDuration;
    next.damagePerSecond = [2, 5, 10, 16, 24, 34][Math.min(5, next.phase - 1)];
    next.waitTimer = Math.max(7, 15 - next.phase * 1.5);
  }
  return next;
}

export function isInsideSafeZone(x: number, z: number, zone: SafeZoneState): boolean {
  const dx = x - zone.centerX;
  const dz = z - zone.centerZ;
  return dx * dx + dz * dz <= zone.currentRadius * zone.currentRadius;
}

export function generatePlanePath(islandRadius: number, rng: () => number = Math.random): PlanePath {
  const angle = rng() * Math.PI * 2;
  const offsetPerp = (rng() - 0.5) * islandRadius * 0.42;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const span = islandRadius * 1.15;

  return {
    startX: -dirX * span + perpX * offsetPerp,
    startZ: -dirZ * span + perpZ * offsetPerp,
    endX: dirX * span + perpX * offsetPerp,
    endZ: dirZ * span + perpZ * offsetPerp,
    altitude: islandRadius>500 ? 205 : 68,
    durationSec: islandRadius>500 ? 36 : 22,
  };
}

export function getPlanePositionAt(path: PlanePath, progress: number): { x: number; y: number; z: number; yaw: number } {
  const t = Math.max(0, Math.min(1, progress));
  const x = path.startX + (path.endX - path.startX) * t;
  const z = path.startZ + (path.endZ - path.startZ) * t;
  const yaw = Math.atan2(path.endX - path.startX, path.endZ - path.startZ);
  return { x, y: path.altitude, z, yaw };
}
