import * as THREE from 'three';
import { ComponentModelMap, HousePart } from '../types/model';
import { createSimpleMaterial, getPartMaterial } from './textures';
import {
  ensureCustomModelLoaded,
  instantiateCustomModel,
} from './splineModelCache';

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(
    Math.max(0.02, w),
    Math.max(0.02, h),
    Math.max(0.02, d)
  );
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent: THREE.Group,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  radialSegments = 24
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(
    Math.max(0.01, rTop),
    Math.max(0.01, rBot),
    Math.max(0.02, h),
    radialSegments
  );
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildGableRoof(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  mainMat: THREE.Material,
  clippingPlanes: THREE.Plane[],
  isCorrugated: boolean
) {
  const halfD = d / 2;
  const slopeLen = Math.sqrt(halfD * halfD + h * h);
  const angle = Math.atan2(h, halfD);
  const thickness = 0.08;

  // Front & back sloped panels
  const frontPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w, thickness, slopeLen + 0.16),
    mainMat
  );
  frontPanel.position.set(0, h / 2, halfD / 2);
  frontPanel.rotation.x = angle;
  frontPanel.castShadow = true;
  frontPanel.receiveShadow = true;
  group.add(frontPanel);

  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w, thickness, slopeLen + 0.16),
    mainMat
  );
  backPanel.position.set(0, h / 2, -halfD / 2);
  backPanel.rotation.x = -angle;
  backPanel.castShadow = true;
  backPanel.receiveShadow = true;
  group.add(backPanel);

  // Sculpted ridge cap (bờ nóc tròn + gờ)
  const ridgeMat = createSimpleMaterial(isCorrugated ? '#1e3a8a' : '#8a2514', {
    roughness: 0.48,
    clippingPlanes,
  });
  const ridgeCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, w + 0.12, 16),
    ridgeMat
  );
  ridgeCyl.rotation.z = Math.PI / 2;
  ridgeCyl.position.set(0, h + 0.06, 0);
  ridgeCyl.castShadow = true;
  group.add(ridgeCyl);

  // Under-eave wooden rafters (ui mái / đòn tay lộ thiên)
  const rafterMat = createSimpleMaterial('#5a341e', {
    roughness: 0.72,
    clippingPlanes,
  });
  const rafterCount = Math.max(4, Math.floor(w / 0.85));
  for (let i = 0; i <= rafterCount; i++) {
    const rx = -w / 2 + 0.15 + (i / rafterCount) * (w - 0.3);
    const rF = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.07, slopeLen + 0.04),
      rafterMat
    );
    rF.position.set(rx, h / 2 - 0.06, halfD / 2);
    rF.rotation.x = angle;
    group.add(rF);

    const rB = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.07, slopeLen + 0.04),
      rafterMat
    );
    rB.position.set(rx, h / 2 - 0.06, -halfD / 2);
    rB.rotation.x = -angle;
    group.add(rB);
  }

  if (isCorrugated) {
    const ribCount = Math.max(6, Math.floor(w / 0.35));
    for (let i = 0; i <= ribCount; i++) {
      const rx = -w / 2 + 0.1 + (i / ribCount) * (w - 0.2);
      const ribF = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.03, slopeLen + 0.14),
        mainMat
      );
      ribF.position.set(rx, h / 2 + 0.035, halfD / 2);
      ribF.rotation.x = angle;
      group.add(ribF);

      const ribB = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.03, slopeLen + 0.14),
        mainMat
      );
      ribB.position.set(rx, h / 2 + 0.035, -halfD / 2);
      ribB.rotation.x = -angle;
      group.add(ribB);
    }
  } else {
    // Overlapping barrel tiles share one draw call across both pitches.
    const cols = THREE.MathUtils.clamp(Math.round(w / .19), 2, 120);
    const rows = THREE.MathUtils.clamp(Math.round(slopeLen / .29), 2, 60);
    const pitch = w / cols;
    const course = slopeLen / rows;
    const tile = new THREE.CylinderGeometry(.39*pitch,.46*pitch,course*1.12,8,1,false,-Math.PI/2,Math.PI);
    tile.rotateX(-Math.PI/2);
    const clay = createSimpleMaterial('#ffffff', {roughness:.84, clippingPlanes});
    const tiles = new THREE.InstancedMesh(tile, clay, 2*rows*cols);
    const base = new THREE.Color((mainMat as THREE.MeshStandardMaterial).userData.baseColor);
    let index = 0;
    for (const side of [-1,1]) {
      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0,h,0);
      pitchGroup.rotation.x = side*angle;
      group.add(pitchGroup);
      for (const sign of [-1,1]) {
        addBox(pitchGroup,.13,.22,slopeLen+.18,sign*w/2,0,side*slopeLen/2,rafterMat);
        addBox(pitchGroup,.15,.045,slopeLen+.2,sign*w/2,.115,side*slopeLen/2,ridgeMat);
      }
      addBox(pitchGroup,w,.16,.12,0,-.085,side*slopeLen,rafterMat);
      for (let row=0; row<rows; row++) {
        for (let col=0; col<cols; col++) {
          const matrix = new THREE.Matrix4().makeRotationX(side*angle);
          matrix.multiply(new THREE.Matrix4().makeTranslation((col+.5)*pitch-w/2,.047,side*(row+.5)*course));
          matrix.elements[13] += h;
          tiles.setMatrixAt(index,matrix);
          tiles.setColorAt(index,base.clone().multiplyScalar(.78+.32*((index*37%101)/100)));
          index++;
        }
      }
      const x = side*(w/2-.145);
      for(let j=-6;j<=6;j++) {
        const height = h*(1-Math.abs(j)/7)*.9;
        addBox(group,.06,height,.065,x,height/2,j*halfD/7,rafterMat);
      }
      addBox(group,.12,.14,d,x,.05,0,rafterMat);
      addCylinder(group,.064,.12,.27,side*w/2,h+.12,0,ridgeMat);
    }
    tiles.receiveShadow = tiles.castShadow = true;
    group.add(tiles);

    // Gable end triangles (hồi mái)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfD + 0.15, 0);
    gableShape.lineTo(halfD - 0.15, 0);
    gableShape.lineTo(0, h - 0.05);
    gableShape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 0.08,
      bevelEnabled: false,
    });
    const gableMat = createSimpleMaterial('#7c4a2d', {
      roughness: 0.75,
      clippingPlanes,
    });
    const leftGable = new THREE.Mesh(extrudeGeo, gableMat);
    leftGable.rotation.y = Math.PI / 2;
    leftGable.position.set(-w / 2 + 0.16, 0, 0);
    leftGable.castShadow = true;
    group.add(leftGable);

    const rightGable = new THREE.Mesh(extrudeGeo, gableMat);
    rightGable.rotation.y = Math.PI / 2;
    rightGable.position.set(w / 2 - 0.24, 0, 0);
    rightGable.castShadow = true;
    group.add(rightGable);
  }
}

function buildSlopeRoof(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  mainMat: THREE.Material,
  clippingPlanes: THREE.Plane[],
  ribSpacing: number
) {
  const slopeLen = Math.sqrt(d * d + h * h);
  const angle = Math.atan2(h, d);

  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.06, slopeLen),
    mainMat
  );
  sheet.position.set(0, h / 2, 0);
  sheet.rotation.x = angle;
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  group.add(sheet);

  const ribCount = Math.max(4, Math.floor(w / ribSpacing));
  for (let i = 0; i <= ribCount; i++) {
    const rx = -w / 2 + 0.08 + (i / ribCount) * (w - 0.16);
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.035, slopeLen),
      mainMat
    );
    rib.position.set(rx, h / 2 + 0.035, 0);
    rib.rotation.x = angle;
    group.add(rib);
  }

  const purlinMat = createSimpleMaterial('#4b3621', {
    roughness: 0.7,
    clippingPlanes,
  });
  [-0.35, 0, 0.35].forEach((frac) => {
    const pz = frac * d;
    const py = h / 2 - frac * h - 0.06;
    addBox(group, w - 0.1, 0.08, 0.08, 0, Math.max(0.04, py), pz, purlinMat);
  });
}

function buildSculptedToilet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  yOffset: number,
  z: number,
  ceramicMat: THREE.Material,
  chromeMat: THREE.Material
) {
  // Curved toilet bowl using LatheGeometry
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(w * 0.34, 0),
    new THREE.Vector2(w * 0.28, h * 0.24),
    new THREE.Vector2(w * 0.44, h * 0.48),
    new THREE.Vector2(w * 0.46, h * 0.54),
    new THREE.Vector2(w * 0.34, h * 0.54),
    new THREE.Vector2(w * 0.24, h * 0.35),
    new THREE.Vector2(0.01, h * 0.32),
  ];
  const bowlGeo = new THREE.LatheGeometry(pts, 20);
  const bowl = new THREE.Mesh(bowlGeo, ceramicMat);
  bowl.position.set(x, yOffset, z + d * 0.12);
  bowl.scale.set(1, 1, 1.2);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  group.add(bowl);

  // Tank + lid + chrome flush button
  addBox(
    group,
    w * 0.86,
    h * 0.52,
    d * 0.28,
    x,
    yOffset + h * 0.68,
    z - d * 0.28,
    ceramicMat
  );
  addBox(
    group,
    w * 0.92,
    0.04,
    d * 0.32,
    x,
    yOffset + h * 0.96,
    z - d * 0.28,
    ceramicMat
  );
  addCylinder(
    group,
    0.035,
    0.035,
    0.03,
    x,
    yOffset + h * 0.99,
    z - d * 0.28,
    chromeMat,
    12
  );
}

import {panels} from './walls';
export function buildBuiltinPartMesh(
  part: HousePart,
  clippingPlanes: THREE.Plane[], sceneParts:HousePart[]=[]
): THREE.Group {
  const group = new THREE.Group();
  const { x: w, y: h, z: d } = part.size;
  const mainMat = getPartMaterial(part.material, clippingPlanes);

  switch (part.type) {
    case 'column_round': {
      const radius = Math.min(w, d) / 2;
      const plinthH = Math.min(0.22, h * 0.14);
      const stoneMat = createSimpleMaterial('#94a3b8', {
        roughness: 0.82,
        clippingPlanes,
      });
      // Two-tiered stone plinth (chân tảng 2 bậc)
      addBox(
        group,
        radius * 2.8,
        plinthH * 0.55,
        radius * 2.8,
        0,
        plinthH * 0.275,
        0,
        stoneMat
      );
      addCylinder(
        group,
        radius * 1.18,
        radius * 1.32,
        plinthH * 0.45,
        0,
        plinthH * 0.775,
        0,
        stoneMat,
        8
      );

      // Decorative base collar + slightly tapered round shaft + top capital collar
      const shaftH = Math.max(0.1, h - plinthH);
      addCylinder(
        group,
        radius * 0.88,
        radius * 1.02,
        shaftH,
        0,
        plinthH + shaftH / 2,
        0,
        mainMat,
        24
      );
      const accentMat = createSimpleMaterial('#3f2212', {
        roughness: 0.6,
        clippingPlanes,
      });
      addCylinder(
        group,
        radius * 1.08,
        radius * 1.08,
        0.05,
        0,
        plinthH + 0.03,
        0,
        accentMat,
        24
      );
      addCylinder(
        group,
        radius * 1.04,
        radius * 0.9,
        0.08,
        0,
        h - 0.04,
        0,
        accentMat,
        24
      );
      break;
    }

    case 'column_square': {
      const plinthH = Math.min(0.18, h * 0.12);
      const stoneMat = createSimpleMaterial('#94a3b8', {
        roughness: 0.84,
        clippingPlanes,
      });
      addBox(group, w * 1.26, plinthH * 0.6, d * 1.26, 0, plinthH * 0.3, 0, stoneMat);
      addBox(
        group,
        w * 1.12,
        plinthH * 0.4,
        d * 1.12,
        0,
        plinthH * 0.8,
        0,
        stoneMat
      );
      addBox(
        group,
        w,
        h - plinthH,
        d,
        0,
        plinthH + (h - plinthH) / 2,
        0,
        mainMat
      );
      addBox(group, w * 1.1, 0.07, d * 1.1, 0, h - 0.035, 0, mainMat);
      break;
    }

    case 'beam': {
      addBox(group, w, h, d, 0, h / 2, 0, mainMat);
      // Decorative end tenon caps (đầu mộng xà)
      const capMat = createSimpleMaterial('#3f2212', {
        roughness: 0.65,
        clippingPlanes,
      });
      addBox(group, 0.06, h * 0.72, d * 0.72, -w / 2 - 0.03, h / 2, 0, capMat);
      addBox(group, 0.06, h * 0.72, d * 0.72, w / 2 + 0.03, h / 2, 0, capMat);
      break;
    }

    case 'truss_half': {
      const t = Math.min(.14, h*.14, w*.12);
      const base = t/2, rise = h-t;
      const span = w-t;
      addBox(group,w,t,d,0,base,0,mainMat);
      addBox(group,t,h,d,span/2,h/2,0,mainMat);
      const chord = addBox(group,Math.hypot(span,rise),t,d,0,h/2,0,mainMat);
      chord.rotation.z = Math.atan2(rise,span);
      addBox(group,t*.8,rise/2,d*.85,0,base+rise/4,0,mainMat);
      const brace = addBox(group,Math.hypot(span,rise)/2,t*.8,d*.85,span/4,base+rise/4,0,mainMat);
      brace.rotation.z = -chord.rotation.z;
      break;
    }

    case 'truss': {
      const thick = Math.min(d, 0.2);
      const barH = Math.min(0.14, h * 0.14);
      addBox(group, w, barH, thick, 0, barH / 2, 0, mainMat);
      addBox(group, barH, h - barH, thick, 0, h / 2, 0, mainMat);

      const halfW = w / 2;
      const rafterLen = Math.sqrt(halfW * halfW + (h - barH / 2) ** 2);
      const angle = Math.atan2(h - barH / 2, halfW);

      const leftRafter = new THREE.Mesh(
        new THREE.BoxGeometry(rafterLen, barH, thick),
        mainMat
      );
      leftRafter.position.set(-halfW / 2, (h + barH / 2) / 2, 0);
      leftRafter.rotation.z = angle;
      leftRafter.castShadow = true;
      group.add(leftRafter);

      const rightRafter = new THREE.Mesh(
        new THREE.BoxGeometry(rafterLen, barH, thick),
        mainMat
      );
      rightRafter.position.set(halfW / 2, (h + barH / 2) / 2, 0);
      rightRafter.rotation.z = -angle;
      rightRafter.castShadow = true;
      group.add(rightRafter);

      const strutLen = rafterLen * 0.42;
      [-1, 1].forEach((dir) => {
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(strutLen, barH * 0.75, thick * 0.85),
          mainMat
        );
        strut.position.set(dir * halfW * 0.25, h * 0.3, 0);
        strut.rotation.z = -dir * angle * 0.85;
        strut.castShadow = true;
        group.add(strut);
      });
      break;
    }

    case 'floor': {
      const floral = part.material === 'floral';
      const slab = addBox(group, w, h, d, 0, h / 2, 0,
        floral ? getPartMaterial('concrete', clippingPlanes) : mainMat);
      if (floral) {
        // BoxGeometry group 2 is the upper face. Keep the slab edges concrete.
        const uv = slab.geometry.getAttribute('uv');
        const top = slab.geometry.groups[2];
        const indices = slab.geometry.getIndex()!;
        const vertices = new Set<number>();
        for(let i=top.start;i<top.start+top.count;i++) vertices.add(indices.getX(i));
        for (const i of vertices) uv.setXY(i,uv.getX(i)*w/.3,uv.getY(i)*d/.3);
        const concrete = getPartMaterial('concrete', clippingPlanes);
        slab.material = [concrete,concrete,mainMat,concrete,concrete,concrete];
      }
      const trimMat = createSimpleMaterial('#64748b', {
        roughness: 0.8,
        clippingPlanes,
      });
      addBox(group, w + 0.04, 0.04, d + 0.04, 0, 0.02, 0, trimMat);
      break;
    }

    case 'stairs': {
      if (h < 0.5) {
        for (let i = 0; i < 3; i++) {
          const depth = d * (3-i)/3;
          addBox(group, w-i*w*.055, h/3, depth, 0, (i+.5)*h/3, (depth-d)/2, mainMat);
        }
        break;
      }
      const steps = Math.max(4, Math.min(14, Math.round(h / 0.2)));
      const stepH = h / steps;
      const stepD = d / steps;
      for (let i = 0; i < steps; i++) {
        const sy = (i + 0.5) * stepH;
        const sz = -d / 2 + (i + 0.5) * stepD;
        addBox(group, w * 0.88, stepH * 0.5, stepD * 1.05, 0, sy, sz, mainMat);
      }
      const len = Math.sqrt(h * h + d * d);
      const ang = Math.atan2(h, d);
      [-w / 2 + 0.04, w / 2 - 0.04].forEach((sx) => {
        const stringer = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.14, len),
          mainMat
        );
        stringer.position.set(sx, h / 2, 0);
        stringer.rotation.x = -ang;
        stringer.castShadow = true;
        group.add(stringer);

        // Handrail along stairs
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.06, len),
          mainMat
        );
        rail.position.set(sx, h / 2 + 0.75, 0);
        rail.rotation.x = -ang;
        rail.castShadow = true;
        group.add(rail);
      });
      break;
    }

    case 'wall_solid': {
      for(const box of panels(part,sceneParts))addBox(group,box.w,box.h,d,box.x,box.y,0,mainMat);
      break;
    }
    case 'wall_plank': {
      addBox(group, w, h, d, 0, h / 2, 0, mainMat);
      const trim = createSimpleMaterial('#59321f', {clippingPlanes});
      for (const y of [.09,.29,.88,.96]) {
        addBox(group,w,.064,d+.055,0,h*y,0,trim);
      }
      const plankMat = createSimpleMaterial('#2a1810', {
        roughness: 0.9,
        transparent: true,
        opacity: 0.28,
        clippingPlanes,
      });
      const count = Math.max(2, Math.floor(w / 0.45));
      for (let i = 1; i < count; i++) {
        const px = -w / 2 + (i / count) * w;
        addBox(group, 0.015, h - 0.04, d + 0.01, px, h / 2, 0, plankMat);
      }
      // Baseboard & top frieze trim
      addBox(group, w, 0.1, d + 0.02, 0, 0.05, 0, mainMat);
      addBox(group, w, 0.08, d + 0.02, 0, h - 0.04, 0, mainMat);
      break;
    }

    case 'wall_half': {
      const railH = Math.min(0.1, h * 0.12);
      addBox(group, w, railH, d, 0, railH / 2, 0, mainMat);
      addBox(group, w, railH, d * 1.25, 0, h - railH / 2, 0, mainMat);
      const postCount = Math.max(3, Math.floor(w / 0.32) + 1);
      for (let i = 0; i < postCount; i++) {
        const px =
          -w / 2 + 0.06 + (i / Math.max(1, postCount - 1)) * (w - 0.12);
        addCylinder(
          group,
          0.032,
          0.038,
          h - railH * 2,
          px,
          h / 2,
          0,
          mainMat,
          10
        );
      }
      break;
    }

    case 'door': {
      const frameT = 0.1;
      const frameMat = createSimpleMaterial('#4a2511', {
        roughness: 0.58,
        clippingPlanes,
      });
      addBox(group, frameT, h, d, -w / 2 + frameT / 2, h / 2, 0, frameMat);
      addBox(group, frameT, h, d, w / 2 - frameT / 2, h / 2, 0, frameMat);
      addBox(group, w + 0.06, frameT, d * 1.1, 0, h - frameT / 2, 0, frameMat);
      // Threshold (ngưỡng cửa)
      addBox(group, w, 0.06, d * 1.1, 0, 0.03, 0, frameMat);

      // Transom bar & upper turned spindles (ô thoáng trên cửa)
      const transomY = h * 0.78;
      addBox(group, w - frameT * 2, 0.07, d * 0.8, 0, transomY, 0, frameMat);
      const spindleCount = Math.max(4, Math.floor(w / 0.16));
      for (let i = 1; i < spindleCount; i++) {
        const sx = -w / 2 + frameT + (i / spindleCount) * (w - frameT * 2);
        addCylinder(
          group,
          0.018,
          0.018,
          h - frameT - transomY,
          sx,
          (h - frameT + transomY) / 2,
          0,
          mainMat,
          8
        );
      }

      // Two sculpted door leaves with recessed panel moldings
      const leafW = (w - frameT * 2 - 0.03) / 2;
      const leafH = transomY - 0.07;
      [-1, 1].forEach((side) => {
        const lx = side * (leafW / 2 + 0.01);
        addBox(group, leafW, leafH, d * 0.5, lx, leafH / 2 + 0.04, 0, mainMat);
        // Raised upper & lower panel trims
        addBox(
          group,
          leafW * 0.68,
          leafH * 0.36,
          d * 0.62,
          lx,
          leafH * 0.72,
          0,
          frameMat
        );
        addBox(
          group,
          leafW * 0.68,
          leafH * 0.36,
          d * 0.62,
          lx,
          leafH * 0.28,
          0,
          frameMat
        );
      });

      const brassMat = createSimpleMaterial('#eab308', {
        roughness: 0.22,
        metalness: 0.88,
        clippingPlanes,
      });
      addCylinder(group, 0.022, 0.022, 0.14, -0.06, h * 0.44, 0, brassMat, 12);
      addCylinder(group, 0.022, 0.022, 0.14, 0.06, h * 0.44, 0, brassMat, 12);
      break;
    }

    case 'window': {
      const frameT = 0.085;
      addBox(group, frameT, h, d, -w / 2 + frameT / 2, h / 2, 0, mainMat);
      addBox(group, frameT, h, d, w / 2 - frameT / 2, h / 2, 0, mainMat);
      addBox(group, w + 0.08, frameT, d * 1.15, 0, h - frameT / 2, 0, mainMat);
      addBox(group, w + 0.1, frameT * 1.1, d * 1.25, 0, frameT / 2, 0, mainMat);

      const glassMat = createSimpleMaterial('#344c4e', {
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.92,
        clippingPlanes,
      });
      addBox(group, w - frameT * 2, h - frameT * 2, 0.02, 0, h / 2, d*.37, glassMat);
        for (const level of [.24,.76]) addBox(group,w,.045,.055,0,h*level,d*.52,mainMat);

      // Turned wooden balusters (con tiện cửa sổ)
      const bars = Math.max(3, Math.floor(w / 0.22));
      for (let i = 1; i < bars; i++) {
        const bx = -w / 2 + (i / bars) * w;
        addCylinder(
          group,
          0.02,
          0.026,
          h - frameT * 2,
          bx,
          h / 2,
          d * .52,
          mainMat,
          10
        );
      }
      break;
    }

    case 'roof_gable_tile': {
      buildGableRoof(group, w, h, d, mainMat, clippingPlanes, false);
      break;
    }

    case 'roof_gable_ton': {
      buildGableRoof(group, w, h, d, mainMat, clippingPlanes, true);
      break;
    }

    case 'roof_slope_ton': {
      buildSlopeRoof(group, w, h, d, mainMat, clippingPlanes, 0.3);
      break;
    }

    case 'roof_polo': {
      buildSlopeRoof(group, w, h, d, mainMat, clippingPlanes, 0.42);
      break;
    }

    case 'roof_flat': {
      addBox(group, w, h * 0.6, d, 0, (h * 0.6) / 2, 0, mainMat);
      const lipH = Math.max(0.08, h * 0.4);
      const lipT = 0.12;
      addBox(group, w, lipH, lipT, 0, h * 0.6 + lipH / 2, d / 2 - lipT / 2, mainMat);
      addBox(group, w, lipH, lipT, 0, h * 0.6 + lipH / 2, -d / 2 + lipT / 2, mainMat);
      addBox(group, lipT, lipH, d, -w / 2 + lipT / 2, h * 0.6 + lipH / 2, 0, mainMat);
      addBox(group, lipT, lipH, d, w / 2 - lipT / 2, h * 0.6 + lipH / 2, 0, mainMat);
      break;
    }

    case 'bed': {
      const legH = h * 0.28;
      const frameH = h * 0.22;
      const lx = w / 2 - 0.06;
      const lz = d / 2 - 0.06;
      [
        [-lx, -lz],
        [lx, -lz],
        [-lx, lz],
        [lx, lz],
      ].forEach(([px, pz]) => {
        addCylinder(group, 0.045, 0.035, legH, px, legH / 2, pz, mainMat, 12);
      });
      addBox(group, w, frameH, d, 0, legH + frameH / 2, 0, mainMat);
      // Curved-top headboard & low footboard
      addBox(group, w, h * 0.85, 0.08, 0, (h * 0.85) / 2, -d / 2 + 0.04, mainMat);
      addCylinder(group, w * 0.5, w * 0.5, 0.08, 0, h * 0.85, -d / 2 + 0.04, mainMat, 20);
      // Rotate cap cylinder into Z arch
      const arch = group.children[group.children.length - 1] as THREE.Mesh;
      arch.rotation.x = Math.PI / 2;
      arch.scale.set(1, 1, 0.22);

      addBox(group, w, h * 0.52, 0.06, 0, (h * 0.52) / 2, d / 2 - 0.03, mainMat);

      const mattressMat = createSimpleMaterial('#f8fafc', {
        roughness: 0.85,
        clippingPlanes,
      });
      addBox(
        group,
        w - 0.1,
        h * 0.24,
        d - 0.16,
        0,
        legH + frameH + h * 0.12,
        0,
        mattressMat
      );
      const blanketMat = createSimpleMaterial('#2563eb', {
        roughness: 0.82,
        clippingPlanes,
      });
      addBox(
        group,
        w - 0.06,
        h * 0.07,
        d * 0.56,
        0,
        legH + frameH + h * 0.25,
        d * 0.16,
        blanketMat
      );
      const pillowMat = createSimpleMaterial('#ffffff', {
        roughness: 0.9,
        clippingPlanes,
      });
      addBox(
        group,
        w * 0.36,
        0.1,
        0.34,
        -w * 0.22,
        legH + frameH + h * 0.28,
        -d / 2 + 0.3,
        pillowMat
      );
      addBox(
        group,
        w * 0.36,
        0.1,
        0.34,
        w * 0.22,
        legH + frameH + h * 0.28,
        -d / 2 + 0.3,
        pillowMat
      );
      break;
    }

    case 'table_set': {
      const tableW = w * 0.72;
      const tableD = d * 0.56;
      const legH = h - 0.07;
      addBox(group, tableW, 0.07, tableD, 0, h - 0.035, 0, mainMat);
      addBox(group, tableW - 0.1, 0.08, tableD - 0.1, 0, h - 0.1, 0, mainMat);
      [
        [-tableW / 2 + 0.09, -tableD / 2 + 0.09],
        [tableW / 2 - 0.09, -tableD / 2 + 0.09],
        [-tableW / 2 + 0.09, tableD / 2 - 0.09],
        [tableW / 2 - 0.09, tableD / 2 - 0.09],
      ].forEach(([px, pz]) => {
        addCylinder(group, 0.042, 0.032, legH, px, legH / 2, pz, mainMat, 12);
      });

      // 4 chairs with proper legs + seat + backrest
      const seatH = h * 0.56;
      const chairConfigs = [
        { cx: -tableW * 0.26, cz: -d / 2 + 0.2, backSign: -1 },
        { cx: tableW * 0.26, cz: -d / 2 + 0.2, backSign: -1 },
        { cx: -tableW * 0.26, cz: d / 2 - 0.2, backSign: 1 },
        { cx: tableW * 0.26, cz: d / 2 - 0.2, backSign: 1 },
      ];
      chairConfigs.forEach(({ cx, cz, backSign }) => {
        addBox(group, 0.38, 0.05, 0.38, cx, seatH, cz, mainMat);
        // 4 chair legs
        [
          [-0.14, -0.14],
          [0.14, -0.14],
          [-0.14, 0.14],
          [0.14, 0.14],
        ].forEach(([ox, oz]) => {
          addCylinder(
            group,
            0.022,
            0.018,
            seatH,
            cx + ox,
            seatH / 2,
            cz + oz,
            mainMat,
            8
          );
        });
        // Backrest posts + top rail
        addBox(
          group,
          0.38,
          h * 0.42,
          0.04,
          cx,
          seatH + (h * 0.42) / 2,
          cz + backSign * 0.17,
          mainMat
        );
      });
      break;
    }

    case 'cabinet': {
      addBox(group, w, h - 0.08, d, 0, (h - 0.08) / 2 + 0.08, 0, mainMat);
      // Top cornice molding & base legs
      addBox(group, w + 0.06, 0.06, d + 0.04, 0, h - 0.03, 0, mainMat);
      addBox(group, w - 0.08, 0.08, d - 0.06, 0, 0.04, 0, mainMat);
      const seamMat = createSimpleMaterial('#2b1708', {
        roughness: 0.9,
        clippingPlanes,
      });
      addBox(group, 0.015, h - 0.2, 0.02, 0, h / 2, d / 2 + 0.005, seamMat);
      const brassMat = createSimpleMaterial('#eab308', {
        roughness: 0.25,
        metalness: 0.85,
        clippingPlanes,
      });
      addCylinder(group, 0.018, 0.018, 0.12, -0.06, h * 0.5, d / 2 + 0.02, brassMat, 10);
      addCylinder(group, 0.018, 0.018, 0.12, 0.06, h * 0.5, d / 2 + 0.02, brassMat, 10);
      break;
    }

    case 'kitchen': {
      addBox(group, w, h - 0.06, d, 0, (h - 0.06) / 2, 0, mainMat);
      const stoneMat = createSimpleMaterial('#334155', {
        roughness: 0.35,
        clippingPlanes,
      });
      addBox(group, w + 0.04, 0.06, d + 0.04, 0, h - 0.03, 0, stoneMat);
      const sinkMat = createSimpleMaterial('#cbd5e1', {
        roughness: 0.2,
        metalness: 0.78,
        clippingPlanes,
      });
      addBox(group, w * 0.28, 0.03, d * 0.65, -w * 0.26, h + 0.005, 0, sinkMat);
      // Chrome faucet
      addCylinder(group, 0.018, 0.02, 0.22, -w * 0.26, h + 0.11, -d * 0.26, sinkMat, 10);
      addBox(group, 0.03, 0.03, 0.14, -w * 0.26, h + 0.21, -d * 0.19, sinkMat);
      // Induction stove + 2 burner rings
      const stoveMat = createSimpleMaterial('#0f172a', {
        roughness: 0.2,
        clippingPlanes,
      });
      addBox(group, w * 0.32, 0.025, d * 0.65, w * 0.24, h + 0.008, 0, stoveMat);
      break;
    }

    case 'wc_box': {
      const tileFloorMat = createSimpleMaterial('#e2e8f0', {
        roughness: 0.4,
        clippingPlanes,
      });
      const wallMat = createSimpleMaterial('#cbd5e1', {
        roughness: 0.6,
        clippingPlanes,
      });
      const ceramicMat = createSimpleMaterial('#ffffff', {
        roughness: 0.16,
        clippingPlanes,
      });
      const chromeMat = createSimpleMaterial('#94a3b8', {
        roughness: 0.2,
        metalness: 0.85,
        clippingPlanes,
      });

      addBox(group, w, 0.06, d, 0, 0.03, 0, tileFloorMat);
      const wallT = 0.08;
      addBox(group, w, h, wallT, 0, h / 2, -d / 2 + wallT / 2, wallMat);
      addBox(group, wallT, h, d, -w / 2 + wallT / 2, h / 2, 0, wallMat);
      addBox(
        group,
        wallT,
        h * 0.55,
        d,
        w / 2 - wallT / 2,
        (h * 0.55) / 2,
        0,
        wallMat
      );

      buildSculptedToilet(
        group,
        0.46,
        0.78,
        0.66,
        -w * 0.22,
        0.06,
        -d * 0.18,
        ceramicMat,
        chromeMat
      );

      // Pedestal sink + mirror
      const sx = w * 0.24;
      addCylinder(group, 0.24, 0.14, 0.16, sx, 0.78, -d / 2 + 0.28, ceramicMat, 18);
      addCylinder(group, 0.08, 0.1, 0.68, sx, 0.38, -d / 2 + 0.26, ceramicMat, 14);
      addBox(group, 0.44, 0.55, 0.03, sx, 1.38, -d / 2 + 0.1, chromeMat);

      // Shower pipe & showerhead
      addCylinder(group, 0.02, 0.02, 1.65, -w / 2 + 0.14, 0.9, d * 0.2, chromeMat, 10);
      addCylinder(group, 0.1, 0.04, 0.05, -w / 2 + 0.26, 1.72, d * 0.2, chromeMat, 16);
      break;
    }

    case 'wc_toilet': {
      const ceramicMat = createSimpleMaterial('#ffffff', {
        roughness: 0.15,
        clippingPlanes,
      });
      const chromeMat = createSimpleMaterial('#94a3b8', {
        roughness: 0.2,
        metalness: 0.85,
        clippingPlanes,
      });
      buildSculptedToilet(group, w, h, d, 0, 0, 0, ceramicMat, chromeMat);
      break;
    }

    case 'wc_sink': {
      const ceramicMat = createSimpleMaterial('#ffffff', {
        roughness: 0.15,
        clippingPlanes,
      });
      const mirrorMat = createSimpleMaterial('#93c5fd', {
        roughness: 0.1,
        metalness: 0.6,
        clippingPlanes,
      });
      addCylinder(group, w * 0.16, w * 0.2, h * 0.5, 0, h * 0.25, 0, ceramicMat, 16);
      addCylinder(group, w * 0.5, w * 0.34, h * 0.16, 0, h * 0.56, 0, ceramicMat, 20);
      addBox(group, w * 0.85, h * 0.36, 0.03, 0, h * 0.82, -d / 2 + 0.04, mirrorMat);
      break;
    }
  }

  group.traverse((obj) => {
    obj.userData.partId = part.id;
  });
  group.userData.partId = part.id;
  group.userData.builtin = true;

  group.position.set(part.position.x, part.position.y, part.position.z);
  group.rotation.y = THREE.MathUtils.degToRad(part.rotationY);

  return group;
}

/**
 * Resolves either a per-part Spline/GLB model, a component-type Spline/GLB model,
 * or falls back to the sculpted built-in Three.js model while any remote Spline asset loads.
 */
export function buildPartMesh(
  part: HousePart,
  clippingPlanes: THREE.Plane[],
  componentModels: ComponentModelMap = {},
  onCustomModelReady?: () => void, sceneParts:HousePart[]=[]
): THREE.Group {
  const customCfg = part.customModel ?? componentModels[part.type];
  if (customCfg) {
    const proto = ensureCustomModelLoaded(customCfg, () => {
      onCustomModelReady?.();
    });
    if (proto) {
      return instantiateCustomModel(proto, part, customCfg, clippingPlanes);
    }
  }
  return buildBuiltinPartMesh(part, clippingPlanes,sceneParts);
}

export function releaseBuiltin(group: THREE.Object3D) {
  if (!group.userData.builtin) return;
  group.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry.dispose();
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    for (const mat of [obj.material].flat()) {
      if (!mat.userData.baseColor) mat.dispose();
    }
  });
}
