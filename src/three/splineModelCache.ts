import * as THREE from 'three';
import SplineLoader from '@splinetool/loader';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
const splineLoader = new SplineLoader();
const gltfLoader = new GLTFLoader();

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

  if (cfg.sourceType === 'idb') {
    const buf = await loadModelBuffer(cfg.source);
    if (!buf) {
      throw new Error('Không tìm thấy file model đã lưu trong bộ nhớ trình duyệt.');
    }
    if (cfg.format === 'splinecode') {
      root = await splineLoader.parse(buf);
    } else {
      const gltf = await gltfLoader.parseAsync(buf, '');
      root = gltf.scene;
    }
  } else {
    if (cfg.format === 'splinecode') {
      root = await new Promise<THREE.Object3D>((resolve, reject) => {
        splineLoader.load(
          cfg.source,
          (scene) => resolve(scene),
          undefined,
          (err) => reject(err)
        );
      });
    } else {
      const gltf = await gltfLoader.loadAsync(cfg.source);
      root = gltf.scene;
    }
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
