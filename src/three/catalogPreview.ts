import * as THREE from 'three';
import { CATALOG_ITEMS } from '../data/catalog';
import { buildBuiltinPartMesh, releaseBuiltin } from './buildPartMesh';

let thumbnails: Record<string,string> | undefined;

export function renderCatalog() {
  if (thumbnails) return thumbnails;
  const images: Record<string,string> = {};
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(260,180);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff2dc,2.3);
  sun.position.set(3,6,5);
  scene.add(sun,new THREE.HemisphereLight(0xffffff,0xe7ddd0,1.8));
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,100);
  camera.position.set(10,8,16);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  for (const item of CATALOG_ITEMS) {
    const mesh = buildBuiltinPartMesh({
      id:item.type, type:item.type, name:item.label, material:item.defaultMaterial,
      position:{x:0,y:0,z:0}, size:item.defaultSize, rotationY:0
    },[]);
    const box = new THREE.Box3().setFromObject(mesh);
    mesh.position.sub(box.getCenter(new THREE.Vector3()));
    const size = box.applyMatrix4(camera.matrixWorldInverse).getSize(new THREE.Vector3());
    const half = Math.max(size.x*180/260,size.y)*.56;
    camera.top = half;
    camera.bottom = -half;
    camera.right = half*260/180;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    scene.add(mesh);
    renderer.render(scene,camera);
    images[item.type] = renderer.domElement.toDataURL();
    scene.remove(mesh);
    releaseBuiltin(mesh);
  }
  renderer.dispose();
  thumbnails = images;
  return images;
}
