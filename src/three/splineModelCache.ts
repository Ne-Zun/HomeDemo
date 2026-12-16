import * as THREE from 'three';
import { CustomModelConfig, HousePart } from '../types/model';
import { loadModelBuffer } from '../utils/idbModels';
import { getPartMaterial } from './textures';

interface CachedEntry {
  status: 'loading' | 'ready' | 'error';
  prototype?: THREE.Object3D;
  error?: string;
  promise?: Promise<THREE.Object3D>;
}

const cache = new Map<string, CachedEntry>();


function getCacheKey(cfg: CustomModelConfig): string {
  return `${cfg.sourceType}:${cfg.format}:${cfg.source}`;
}

function removeCamerasAndLights(root: THREE.Object3D) {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (
      (obj as THREE.Camera).isCamera ||
      (obj as THREE.Light).isLight
    ) {
      toRemove.push(obj);
    }
  });
  toRemove.forEach((o) => o.parent?.remove(o));
}

async function fetchAndParseModel(cfg: CustomModelConfig): Promise<THREE.Object3D> {
  let root: THREE.Object3D;

  const buffer = cfg.sourceType === 'idb' ? await loadModelBuffer(cfg.source) : null;
  if (cfg.sourceType === 'idb' && !buffer) {
    throw new Error('Không tìm thấy file model đã lưu trong bộ nhớ trình duyệt.');
  }
  if (cfg.format === 'splinecode') {
    const { default: SplineLoader } = await import('@splinetool/loader');
    const loader = new SplineLoader();
    root = buffer ? await loader.parse(buffer)
      : await new Promise<THREE.Object3D>((resolve,reject) => {
          loader.load(cfg.source, resolve, undefined, reject);
        });
  } else {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const gltf = buffer ? await loader.parseAsync(buffer, '') : await loader.loadAsync(cfg.source);
    root = gltf.scene;
  }

  removeCamerasAndLights(root);

  // Normalize prototype to unit-friendly bounding info
  const wrapper = new THREE.Group();
  wrapper.add(root);
  return wrapper;
}

export function ensureCustomModelLoaded(
  cfg: CustomModelConfig,
  onReady: () => void,
  onError?: (err: string) => void
): THREE.Object3D | null {
  const key = getCacheKey(cfg);
  const existing = cache.get(key);

  if (existing?.status === 'ready' && existing.prototype) {
    return existing.prototype;
  }

  if (existing?.status === 'loading') {
    return null;
  }

  if (existing?.status === 'error') {
    return null;
  }

  const entry: CachedEntry = { status: 'loading' };
  entry.promise = fetchAndParseModel(cfg)
    .then((proto) => {
      entry.status = 'ready';
      entry.prototype = proto;
      onReady();
      return proto;
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : 'Lỗi tải model Spline';
      entry.status = 'error';
      entry.error = msg;
      onError?.(msg);
      throw err;
    });

  cache.set(key, entry);
  return null;
}

export function invalidateCustomModelCache(cfg: CustomModelConfig) {
  cache.delete(getCacheKey(cfg));
}

export function getCustomModelStatus(cfg: CustomModelConfig): {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error?: string;
} {
  const entry = cache.get(getCacheKey(cfg));
  if (!entry) return { status: 'idle' };
  return { status: entry.status, error: entry.error };
}

/**
 * Clones a loaded Spline/GLB prototype and scales + aligns it cleanly
 * so its bottom center sits at (0, 0, 0) and fits part.size (X, Y, Z).
 */
export function instantiateCustomModel(
  prototype: THREE.Object3D,
  part: HousePart,
  cfg: CustomModelConfig,
  clippingPlanes: THREE.Plane[]
): THREE.Group {
  const clone = prototype.clone(true);

  // Compute raw bounding box of prototype
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Avoid division by zero for flat planes/lines
  const sx = size.x > 0.0001 ? part.size.x / size.x : 1;
  const sy = size.y > 0.0001 ? part.size.y / size.y : 1;
  const sz = size.z > 0.0001 ? part.size.z / size.z : 1;

  // Center X/Z at 0 and sit bottom Y at 0 before scaling
  clone.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
  clone.scale.set(sx, sy, sz);

  const overrideMat = cfg.keepOriginalMaterial
    ? null
    : getPartMaterial(part.material, clippingPlanes);

  clone.traverse((obj) => {
    obj.userData.partId = part.id;
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (overrideMat) {
        mesh.material = overrideMat;
      } else {
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        const clonedMats = mats.map((m) => {
          const cm = m.clone();
          cm.clippingPlanes = clippingPlanes;
          cm.clipShadows = true;
          return cm;
        });
        mesh.material = Array.isArray(mesh.material)
          ? clonedMats
          : clonedMats[0];
      }
    }
  });

  const group = new THREE.Group();
  group.add(clone);
  group.userData.partId = part.id;
  group.position.set(part.position.x, part.position.y, part.position.z);
  group.rotation.y = THREE.MathUtils.degToRad(part.rotationY);
  return group;
}
