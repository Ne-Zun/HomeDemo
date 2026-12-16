import * as THREE from 'three';
import { MATERIALS } from '../data/materials';
import { MaterialId } from '../types/model';

const textureCache = new Map<MaterialId, THREE.CanvasTexture>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

function createPatternCanvas(
  baseHex: string,
  pattern: 'floral' | 'wood' | 'steel' | 'concrete' | 'brick' | 'corrugated' | 'tile' | 'polo'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  let seed = 71;
  const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'floral') {
    // One seamless 30 cm tile, including a narrow grout joint.
    ctx.fillStyle = '#aaa699';
    ctx.fillRect(0,0,256,256);
    ctx.fillStyle = '#f5e9ce';
    ctx.fillRect(2,2,252,252);
    ctx.translate(128,128);
    const disk = (x:number,y:number,r:number,color:string) => {
      ctx.beginPath();
      ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    for (let i=0;i<4;i++) {
      disk(126,126,70,baseHex);
      disk(126,126,55,'#f5e9ce');
      disk(126,126,42,'#bc693d');
      disk(126,126,28,baseHex);
      disk(60,60,10,'#ba733a');
      ctx.rotate(Math.PI/2);
    }
    for(let i=0;i<8;i++) {
      ctx.beginPath();
      ctx.moveTo(0,0);
      const length = i%2 ? 68 : 118;
      ctx.bezierCurveTo(-38,-42,-26,-length+15,0,-length);
      ctx.bezierCurveTo(26,-length+15,38,-42,0,0);
      ctx.fillStyle = i%2 ? '#76a79a' : baseHex;
      ctx.fill();
      disk(0,-length*.7,6,'#f5e9ce');
      ctx.rotate(Math.PI/4);
    }
    disk(0,0,29,'#f5e9ce');
    disk(0,0,22,'#c47841');
    disk(0,0,12,baseHex);
  } else if (pattern === 'wood') {
    // Wood grain streaks and plank lines
    for (let i = 0; i < 175; i++) {
      const y = noise() * 256;
      const h = 0.25 + noise() * 1.6;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,230,190,0.07)';
      ctx.fillRect(0, y, 256, h);
    }
    // Subtle knots / waves
    ctx.strokeStyle = 'rgba(30, 12, 4, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const y0 = i * 32 + 10;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(85, y0 + (i % 2 ? 6 : -6), 170, y0 + (i % 2 ? -5 : 5), 256, y0);
      ctx.stroke();
    }
  } else if (pattern === 'steel') {
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, i * 4, 256, 2);
    }
  } else if (pattern === 'concrete') {
    for (let i = 0; i < 900; i++) {
      const x = noise() * 256;
      const y = noise() * 256;
      const r = 1 + noise() * 2;
      ctx.fillStyle = noise() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, r, r);
    }
  } else if (pattern === 'brick') {
    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    ctx.strokeStyle = 'rgba(235, 230, 220, 0.65)';
    ctx.lineWidth = 3;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = r % 2 === 0 ? 0 : cw / 2;
      for (let c = 0; c <= cols; c++) {
        const x = (c * cw + offset) % 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rh);
        ctx.stroke();
      }
    }
  } else if (pattern === 'corrugated') {
    const ribs = 16;
    const rw = 256 / ribs;
    for (let i = 0; i < ribs; i++) {
      const grad = ctx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.22)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(i * rw, 0, rw, 256);
    }
  } else if (pattern === 'tile') {
    const rows = 8;
    const cols = 8;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const grad = ctx.createLinearGradient(x, y, x + cw, y + rh);
        grad.addColorStop(0, 'rgba(255,200,150,0.12)');
        grad.addColorStop(0.5, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw, rh);
      }
      ctx.fillStyle = 'rgba(40,10,5,0.35)';
      ctx.fillRect(0, (r + 1) * rh - 3, 256, 3);
    }
  } else if (pattern === 'polo') {
    const waves = 10;
    const ww = 256 / waves;
    for (let i = 0; i < waves; i++) {
      const grad = ctx.createLinearGradient(i * ww, 0, (i + 1) * ww, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.2)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.15)');
      grad.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = grad;
      ctx.fillRect(i * ww, 0, ww, 256);
    }
    // subtle cement grain
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(noise() * 256, noise() * 256, 2, 2);
    }
  }

  return canvas;
}

export function getMaterialTexture(matId: MaterialId): THREE.CanvasTexture {
  const existing = textureCache.get(matId);
  if (existing) return existing;

  const def = MATERIALS[matId];
  const canvas = createPatternCanvas(def.color, def.pattern);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(matId, tex);
  return tex;
}

export function getPartMaterial(
  matId: MaterialId,
  clippingPlanes: THREE.Plane[]
): THREE.MeshStandardMaterial {
  // Reuse per materialId; update clippingPlanes dynamically via reference
  const key = matId;
  const cached = materialCache.get(key);
  if (cached) {
    cached.clippingPlanes = clippingPlanes;
    return cached;
  }

  const def = MATERIALS[matId];
  const tex = getMaterialTexture(matId);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: def.roughness,
    metalness: def.metalness,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
  mat.userData.baseColor = def.color;
  materialCache.set(key, mat);
  return mat;
}

export function updateAllMaterialsClipping(planes: THREE.Plane[]) {
  materialCache.forEach((mat) => {
    mat.clippingPlanes = planes;
    mat.needsUpdate = true;
  });
}

export function createSimpleMaterial(
  color: string,
  options: {
    roughness?: number;
    metalness?: number;
    transparent?: boolean;
    opacity?: number;
    clippingPlanes?: THREE.Plane[];
  } = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.5,
    metalness: options.metalness ?? 0.05,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: THREE.DoubleSide,
    clippingPlanes: options.clippingPlanes ?? [],
    clipShadows: true,
  });
}
