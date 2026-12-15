import { CatalogItem, HousePart, Vec3 } from '../types/model';

export function snapValue(val: number, step: number): number {
  if (step <= 0) return Math.round(val * 100) / 100;
  return Math.round(val / step) * step;
}

/**
 * Compute smart drop position when adding/dropping a component at (worldX, worldZ).
 * Automatically rests floors/columns/furniture on top of existing floors,
 * and rests beams/trusses/roofs on top of columns/walls!
 */
export function computeSmartDropPosition(
  item: CatalogItem,
  worldX: number,
  worldZ: number,
  existingParts: HousePart[],
  gridStep: number
): Vec3 {
  const x = snapValue(worldX, gridStep);
  const z = snapValue(worldZ, gridStep);

  // Check floors under (x, z)
  let floorTopY = 0;
  for (const p of existingParts) {
    if (p.type === 'floor') {
      const halfX = p.size.x / 2 + 0.2;
      const halfZ = p.size.z / 2 + 0.2;
      if (
        Math.abs(x - p.position.x) <= halfX &&
        Math.abs(z - p.position.z) <= halfZ
      ) {
        floorTopY = Math.max(floorTopY, p.position.y + p.size.y);
      }
    }
  }

  // If placing a roof, beam, or truss, snap Y to top of supporting columns/walls if any exist
  if (item.isRoof || item.type === 'beam' || item.type === 'truss') {
    let supportTopY = 0;
    for (const p of existingParts) {
      if (
        p.type === 'column_round' ||
        p.type === 'column_square' ||
        p.type === 'wall_plank'
      ) {
        supportTopY = Math.max(supportTopY, p.position.y + p.size.y);
      }
    }
    if (item.isRoof) {
      // Also check trusses if any
      for (const p of existingParts) {
        if (p.type === 'truss' || p.type === 'beam') {
          // Roof sits at the eave level (top of columns/beams)
          if (p.type === 'beam') {
            supportTopY = Math.max(supportTopY, p.position.y + p.size.y);
          }
        }
      }
    }
    if (supportTopY > 0.2) {
      return { x, y: Math.round(supportTopY * 100) / 100, z };
    }
  }

  // Windows default to waist height above floor
  if (item.type === 'window') {
    return { x, y: Math.round((floorTopY + 0.9) * 100) / 100, z };
  }

  return { x, y: Math.round(floorTopY * 100) / 100, z };
}

/**
 * Magnetic alignment snap while dragging an existing part in X/Z:
 * snaps to grid AND softly aligns with nearby columns/walls centers.
 */
export function snapDragXZ(
  targetX: number,
  targetZ: number,
  movingId: string,
  parts: HousePart[],
  gridStep: number
): { x: number; z: number } {
  let x = snapValue(targetX, gridStep);
  let z = snapValue(targetZ, gridStep);

  const magneticThreshold = 0.22;
  let bestDx = magneticThreshold;
  let bestDz = magneticThreshold;

  for (const p of parts) {
    if (p.id === movingId) continue;
    if (
      p.type === 'column_round' ||
      p.type === 'column_square' ||
      p.type === 'wall_plank' ||
      p.type === 'beam'
    ) {
      const dx = Math.abs(targetX - p.position.x);
      if (dx < bestDx) {
        bestDx = dx;
        x = p.position.x;
      }
      const dz = Math.abs(targetZ - p.position.z);
      if (dz < bestDz) {
        bestDz = dz;
        z = p.position.z;
      }
    }
  }

  return {
    x: Math.round(x * 100) / 100,
    z: Math.round(z * 100) / 100,
  };
}
