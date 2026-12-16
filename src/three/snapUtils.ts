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
  if (item.isRoof || item.type === 'beam' || item.type === 'truss' || item.type === 'truss_half') {
    let supportTopY = 0;
    for (const p of existingParts) {
      if (
        p.type === 'column_round' ||
        p.type === 'column_square' ||
        p.type === 'wall_plank' || p.type === 'wall_solid'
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

type Axis = 'x' | 'z';
type Footprint = { x:number; z:number; half:Record<Axis,number>; floor:boolean };
export type Guide = {
  axis: Axis;
  from: number;
  to: number;
  cross: number;
  kind: 'align' | 'gap' | 'equal';
};

function footprint(p:HousePart):Footprint {
  const angle = p.rotationY * Math.PI/180;
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  return {
    x:p.position.x, z:p.position.z, floor:p.type === 'floor',
    half:{ x:(p.size.x*c+p.size.z*s)/2, z:(p.size.z*c+p.size.x*s)/2 }
  };
}

const other = (axis:Axis) => axis === 'x' ? 'z' : 'x';
const axes = ['x','z'] as const;
const edge = (p:Footprint,a:Axis,sign:number) => p[a]+sign*p.half[a];

// Find the first facing edge in each direction, falling back to the floor perimeter.
function neighbors(m:Footprint,refs:Footprint[],a:Axis) {
  const b = other(a);
  return [-1,1].map(sign => {
    let gap = Infinity;
    for (const p of refs) {
      if (Math.abs(p[b]-m[b]) > p.half[b]+m.half[b]+1e-6) continue;
      const inside = p.floor && !m.floor && Math.abs(p[a]-m[a]) <= p.half[a];
      const distance = sign*(edge(p,a,inside ? sign : -sign)-edge(m,a,sign));
      if (distance >= -1e-6) gap = Math.min(gap, Math.max(0,distance));
    }
    return gap;
  });
}

export function layoutGuides(part:HousePart, parts:HousePart[], x:number,z:number,
  grid:number, tolerance:number, snap:boolean, enabled=true) {
  const m = {...footprint(part),x,z};
  const refs = parts.filter(p => p.id !== part.id && (part.type !== 'floor' || p.type === 'floor')
    && (p.type === 'floor' || (part.type === 'beam' && p.type.startsWith('column_')
      && Math.abs(p.position.y + p.size.y - part.position.y) < .25) || (p.position.y < part.position.y+part.size.y-.001
      && p.position.y+p.size.y > part.position.y+.001))).map(footprint);
  const guides: Guide[] = [];
  if (snap) for (const a of axes) {
    const raw = m[a];
    let best = tolerance;
    let value = snapValue(raw,grid);
    const consider = (candidate:number) => {
      const d = Math.abs(candidate-raw);
      if (d < best) {best=d;value=candidate;}
    };
    if (enabled) {
      const [left,right] = neighbors(m,refs,a);
      if (Number.isFinite(left+right)) consider(raw+(right-left)/2);
      for (const p of refs) {
        consider(p[a]);
        for (const sign of [-1,1]) {
          consider(edge(p,a,sign)-sign*m.half[a]);
          if (!p.floor || m.floor) consider(edge(p,a,sign)+sign*m.half[a]);
        }
      }
    }
    m[a] = Math.round(value*1e6)/1e6;
  }
  if (enabled) for (const a of axes) {
    const b = other(a);
    const gaps = neighbors(m,refs,a);
    const equal = Math.abs(gaps[0]-gaps[1]) < .0005;
    gaps.forEach((gap,i) => {
      if (!Number.isFinite(gap)) return;
      const sign = i*2-1;
      const from = edge(m,a,sign);
      guides.push({axis:a,from,to:from+sign*gap,cross:m[b],kind:equal?'equal':'gap'});
    });
    // Collapse collinear matches into a single guide through the entire row.
    for (const sign of [0,-1,1]) {
      const cross = edge(m,a,sign);
      const matches = refs.filter(p => Math.abs(edge(p,a,sign)-cross)<1e-5 ||
        (sign && !p.floor && Math.abs(edge(p,a,-sign)-cross)<1e-5));
      if (!matches.length) continue;
      const row = [m,...matches];
      guides.push({axis:b,cross,kind:'align',
        from:Math.min(...row.map(p=>edge(p,b,-1)))-.25,
        to:Math.max(...row.map(p=>edge(p,b,1)))+.25});
      break;
    }
  }
  return {x:m.x,z:m.z,guides};
}
