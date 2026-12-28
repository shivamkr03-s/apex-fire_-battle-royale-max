import type {ObstacleBox} from './types';

export function canVaultObstacle(
  x: number,
  z: number,
  yaw: number,
  obstacles: ObstacleBox[],
  isGrounded: boolean,
): { canVault: boolean; targetX: number; targetY: number; targetZ: number } {
  if (!isGrounded) return { canVault: false, targetX: x, targetY: 0, targetZ: z };
  const probeDist = 1.05;
  const px = x + Math.sin(yaw) * probeDist;
  const pz = z + Math.cos(yaw) * probeDist;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (ob.hp !== undefined && ob.hp <= 0) continue;
    if (ob.maxY < 0.45 || ob.maxY > 1.85) continue;
    if (px >= ob.minX - 0.35 && px <= ob.maxX + 0.35 && pz >= ob.minZ - 0.35 && pz <= ob.maxZ + 0.35) {
      // Hop smoothly across thin walls/cover or onto crate top
      const thicknessX = ob.maxX - ob.minX;
      const thicknessZ = ob.maxZ - ob.minZ;
      const hopOver = Math.min(thicknessX, thicknessZ) <= 1.6;
      const clearDist = hopOver ? Math.min(thicknessX, thicknessZ) + 1.15 : 1.15;
      return {
        canVault: true,
        targetX: x + Math.sin(yaw) * clearDist,
        targetY: hopOver ? 0 : ob.maxY,
        targetZ: z + Math.cos(yaw) * clearDist,
      };
    }
  }
  return { canVault: false, targetX: x, targetY: 0, targetZ: z };
}


export function resolveCircleObstacleCollision(
  x: number,
  z: number,
  radius: number,
  obstacles: ObstacleBox[],
  arenaRadius: number,
  actorY: number = 0,
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if ((ob.hp !== undefined && ob.hp <= 0) || actorY >= ob.maxY - 0.15 || (ob.minY ?? 0) >= actorY + 1.76) continue;

    const closestX = Math.max(ob.minX, Math.min(nx, ob.maxX));
    const closestZ = Math.max(ob.minZ, Math.min(nz, ob.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Inside box: push out via nearest edge
        const leftPen = Math.abs(nx - ob.minX);
        const rightPen = Math.abs(ob.maxX - nx);
        const topPen = Math.abs(nz - ob.minZ);
        const botPen = Math.abs(ob.maxZ - nz);
        const m = Math.min(leftPen, rightPen, topPen, botPen);
        if (m === leftPen) nx = ob.minX - radius;
        else if (m === rightPen) nx = ob.maxX + radius;
        else if (m === topPen) nz = ob.minZ - radius;
        else nz = ob.maxZ + radius;
      }
    }
  }

  // Keep inside arena bounds
  const rSq = nx * nx + nz * nz;
  const maxR = Math.max(4, arenaRadius - radius);
  if (rSq > maxR * maxR) {
    const r = Math.sqrt(rSq);
    nx = (nx / r) * maxR;
    nz = (nz / r) * maxR;
  }

  return { x: nx, z: nz };
}
