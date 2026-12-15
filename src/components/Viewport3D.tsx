import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CameraPreset,
  ComponentModelMap,
  ComponentType,
  HousePart,
  SectionState,
} from '../types/model';
import { buildPartMesh } from '../three/buildPartMesh';
import { snapDragXZ } from '../three/snapUtils';

export type RoofMode = 'normal' | 'lifted' | 'hidden';

export interface Viewport3DHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  zoomBy: (factor: number) => void;
  captureSnapshot: () => string | null;
}

interface Viewport3DProps {
  parts: HousePart[];
  componentModels: ComponentModelMap;
  selectedId: string | null;
  roofMode: RoofMode;
  section: SectionState;
  gridStep: number;
  showGrid: boolean;
  presentationMode: boolean;
  onSelectPart: (id: string | null) => void;
  onMovePart: (id: string, x: number, z: number) => void;
  onDropNewPart: (type: ComponentType, worldX: number, worldZ: number) => void;
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(
  (
    {
      parts,
      componentModels,
      selectedId,
      roofMode,
      section,
      gridStep,
      showGrid,
      presentationMode,
      onSelectPart,
      onMovePart,
      onDropNewPart,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isDraggingPart, setIsDraggingPart] = useState(false);
    const [dragOverCanvas, setDragOverCanvas] = useState(false);
    const [modelTick, setModelTick] = useState(0);

    // Keep latest props in refs for event handlers inside useEffect
    const partsRef = useRef(parts);
    partsRef.current = parts;
    const selectedIdRef = useRef(selectedId);
    selectedIdRef.current = selectedId;
    const roofModeRef = useRef(roofMode);
    roofModeRef.current = roofMode;
    const gridStepRef = useRef(gridStep);
    gridStepRef.current = gridStep;
    const showGridRef = useRef(showGrid);
    showGridRef.current = showGrid;
    const presentationRef = useRef(presentationMode);
    presentationRef.current = presentationMode;
    const onSelectRef = useRef(onSelectPart);
    onSelectRef.current = onSelectPart;
    const onMoveRef = useRef(onMovePart);
    onMoveRef.current = onMovePart;
    const onDropNewRef = useRef(onDropNewPart);
    onDropNewRef.current = onDropNewPart;

    // Three.js object refs
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const partsGroupRef = useRef<THREE.Group | null>(null);
    const selectionBoxRef = useRef<THREE.BoxHelper | null>(null);
    const roofGuideGroupRef = useRef<THREE.Group | null>(null);
    const groundMeshRef = useRef<THREE.Mesh | null>(null);
    const gridHelperRef = useRef<THREE.GridHelper | null>(null);
    const slicePlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, -1, 0), 10));
    const sliceGuideMeshRef = useRef<THREE.Mesh | null>(null);
    const activeClippingPlanesRef = useRef<THREE.Plane[]>([]);

    // Camera animation target
    const camAnimRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
    });

    // Compute scene bounding center for nice camera presets
    const getHouseCenterAndRadius = () => {
      const group = partsGroupRef.current;
      if (!group || group.children.length === 0) {
        return { center: new THREE.Vector3(0, 1.5, 0), radius: 7 };
      }
      const box = new THREE.Box3().setFromObject(group);
      if (box.isEmpty()) {
        return { center: new THREE.Vector3(0, 1.5, 0), radius: 7 };
      }
      const center = new THREE.Vector3();
      box.getCenter(center);
      const size = new THREE.Vector3();
      box.getSize(size);
      const radius = Math.max(5.5, size.length() * 0.85);
      return { center, radius };
    };

    useImperativeHandle(ref, () => ({
      setCameraPreset: (preset: CameraPreset) => {
        const { center, radius } = getHouseCenterAndRadius();
        const dist = radius * 1.45;
        let offset = new THREE.Vector3(dist * 0.72, dist * 0.56, dist * 0.78);

        switch (preset) {
          case 'iso':
            offset = new THREE.Vector3(dist * 0.72, dist * 0.56, dist * 0.78);
            break;
          case 'front':
            offset = new THREE.Vector3(0, 0.25, dist * 1.15);
            break;
          case 'back':
            offset = new THREE.Vector3(0, 0.25, -dist * 1.15);
            break;
          case 'left':
            offset = new THREE.Vector3(-dist * 1.15, 0.25, 0);
            break;
          case 'right':
            offset = new THREE.Vector3(dist * 1.15, 0.25, 0);
            break;
          case 'top':
            offset = new THREE.Vector3(0, dist * 1.3, 0.01);
            break;
          case 'bottom':
            offset = new THREE.Vector3(0, -dist * 1.25, 0.01);
            break;
        }

        camAnimRef.current = {
          active: true,
          pos: center.clone().add(offset),
          target: center.clone(),
        };
      },
      zoomBy: (factor: number) => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;
        const dir = camera.position.clone().sub(controls.target);
        const newLen = THREE.MathUtils.clamp(dir.length() * factor, 2.5, 45);
        dir.setLength(newLen);
        camera.position.copy(controls.target).add(dir);
        controls.update();
      },
      captureSnapshot: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    }));

    // Initialize Three.js scene once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#dbeafe');
      scene.fog = new THREE.Fog('#dbeafe', 28, 70);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(
        45,
        container.clientWidth / Math.max(1, container.clientHeight),
        0.1,
        150
      );
      camera.position.set(11.8, 8.8, 13.2);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.localClippingEnabled = true;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxDistance = 48;
      controls.minDistance = 2.2;
      controls.target.set(0, 1.6, 0);
      controlsRef.current = controls;

      // Cancel preset flight if user grabs camera manually
      controls.addEventListener('start', () => {
        camAnimRef.current.active = false;
      });

      // Warm daylight lighting
      const hemiLight = new THREE.HemisphereLight('#ffffff', '#94a3b8', 0.85);
      hemiLight.position.set(0, 20, 0);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight('#fffbeb', 1.35);
      sunLight.position.set(12, 18, 14);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 55;
      const d = 16;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight);

      const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.45);
      fillLight.position.set(-10, 8, -10);
      scene.add(fillLight);

      // Ground plane (yard)
      const groundGeo = new THREE.PlaneGeometry(60, 60);
      const groundMat = new THREE.MeshStandardMaterial({
        color: '#cce3c8',
        roughness: 0.95,
        metalness: 0,
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -0.01;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      groundMeshRef.current = groundMesh;

      // Grid helper (1m major squares, 24m x 24m)
      const grid = new THREE.GridHelper(24, 24, '#64748b', '#94a3b8');
      grid.position.y = 0.002;
      (grid.material as THREE.Material).transparent = true;
      (grid.material as THREE.Material).opacity = 0.45;
      scene.add(grid);
      gridHelperRef.current = grid;

      // Parts group & roof guide lines
      const partsGroup = new THREE.Group();
      scene.add(partsGroup);
      partsGroupRef.current = partsGroup;

      const roofGuideGroup = new THREE.Group();
      scene.add(roofGuideGroup);
      roofGuideGroupRef.current = roofGuideGroup;

      // Visual slice guide plane
      const sliceGuideGeo = new THREE.PlaneGeometry(18, 18);
      const sliceGuideMat = new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sliceGuideMesh = new THREE.Mesh(sliceGuideGeo, sliceGuideMat);
      sliceGuideMesh.visible = false;
      scene.add(sliceGuideMesh);
      sliceGuideMeshRef.current = sliceGuideMesh;

      // Raycasting & direct canvas drag-to-move interaction
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let draggingId: string | null = null;
      let dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      let dragOffset = new THREE.Vector3();
      let pointerDownPos = { x: 0, y: 0 };
      let didMoveDuringDrag = false;

      const updatePointer = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        pointerDownPos = { x: e.clientX, y: e.clientY };
        didMoveDuringDrag = false;

        if (presentationRef.current) return;

        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);

        const hits = raycaster.intersectObjects(partsGroup.children, true);
        if (hits.length > 0) {
          const hitObj = hits[0].object;
          const partId = hitObj.userData.partId as string | undefined;
          if (partId) {
            // If already selected (or start dragging immediately for PowerPoint feel!)
            const part = partsRef.current.find((p) => p.id === partId);
            if (part && !part.locked) {
              if (selectedIdRef.current === partId) {
                draggingId = partId;
                setIsDraggingPart(true);
                controls.enabled = false;
                const yPlane =
                  part.position.y +
                  (part.isRoof && roofModeRef.current === 'lifted' ? 2.6 : 0);
                dragPlane.set(new THREE.Vector3(0, 1, 0), -yPlane);
                const intersectPt = new THREE.Vector3();
                if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
                  dragOffset.set(
                    part.position.x - intersectPt.x,
                    0,
                    part.position.z - intersectPt.z
                  );
                }
              }
            }
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!draggingId) return;
        const distMoved = Math.hypot(
          e.clientX - pointerDownPos.x,
          e.clientY - pointerDownPos.y
        );
        if (distMoved > 3) didMoveDuringDrag = true;

        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const intersectPt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
          const rawX = intersectPt.x + dragOffset.x;
          const rawZ = intersectPt.z + dragOffset.z;
          const snapped = snapDragXZ(
            rawX,
            rawZ,
            draggingId,
            partsRef.current,
            gridStepRef.current
          );
          onMoveRef.current(draggingId, snapped.x, snapped.z);
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (draggingId) {
          draggingId = null;
          setIsDraggingPart(false);
          controls.enabled = true;
          if (didMoveDuringDrag) return;
        }

        const distMoved = Math.hypot(
          e.clientX - pointerDownPos.x,
          e.clientY - pointerDownPos.y
        );
        if (distMoved > 5 || e.button !== 0) return;

        // Click selection
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(partsGroup.children, true);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.partId as string | undefined;
          if (hitId) {
            onSelectRef.current(hitId);
            return;
          }
        }
        onSelectRef.current(null);
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      // Resize observer
      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      // Animation loop
      let rafId = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);

        if (camAnimRef.current.active) {
          camera.position.lerp(camAnimRef.current.pos, 0.14);
          controls.target.lerp(camAnimRef.current.target, 0.14);
          if (
            camera.position.distanceTo(camAnimRef.current.pos) < 0.04 &&
            controls.target.distanceTo(camAnimRef.current.target) < 0.04
          ) {
            camAnimRef.current.active = false;
          }
        }

        controls.update();

        // Hide opaque ground & grid when looking from underneath so bottom view is crystal clear
        const aboveGround = camera.position.y >= -0.05;
        if (groundMeshRef.current) {
          groundMeshRef.current.visible = aboveGround;
        }
        if (gridHelperRef.current) {
          gridHelperRef.current.visible =
            aboveGround && showGridRef.current && !presentationRef.current;
        }

        renderer.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Toggle grid visibility
    useEffect(() => {
      if (gridHelperRef.current) {
        gridHelperRef.current.visible = showGrid && !presentationMode;
      }
    }, [showGrid, presentationMode]);

    // Update clipping planes for cross-section views
    useEffect(() => {
      const planes: THREE.Plane[] = [];
      const plane = slicePlaneRef.current;
      const guide = sliceGuideMeshRef.current;

      if (section.mode === 'none') {
        if (guide) guide.visible = false;
      } else {
        const sign = section.inverted ? 1 : -1;
        if (section.mode === 'horizontal_top') {
          // Value in meters (0.4 .. 6.5)
          plane.normal.set(0, sign, 0);
          plane.constant = section.inverted ? -section.value : section.value;
          if (guide) {
            guide.visible = true;
            guide.rotation.set(-Math.PI / 2, 0, 0);
            guide.position.set(0, section.value, 0);
          }
        } else if (section.mode === 'vertical_x') {
          plane.normal.set(sign, 0, 0);
          plane.constant = section.inverted ? -section.value : section.value;
          if (guide) {
            guide.visible = true;
            guide.rotation.set(0, Math.PI / 2, 0);
            guide.position.set(section.value, 2.5, 0);
          }
        } else if (section.mode === 'vertical_z') {
          plane.normal.set(0, 0, sign);
          plane.constant = section.inverted ? -section.value : section.value;
          if (guide) {
            guide.visible = true;
            guide.rotation.set(0, 0, 0);
            guide.position.set(0, 2.5, section.value);
          }
        }
        planes.push(plane);
      }

      activeClippingPlanesRef.current = planes;
      const partsGroup = partsGroupRef.current;
      if (partsGroup) {
        partsGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            mats.forEach((m) => {
              if (m) {
                m.clippingPlanes = planes;
                m.clipShadows = true;
                m.needsUpdate = true;
              }
            });
          }
        });
      }
    }, [section, parts]);

    // Rebuild 3D meshes whenever parts, selectedId, or roofMode changes
    useEffect(() => {
      const partsGroup = partsGroupRef.current;
      const roofGuideGroup = roofGuideGroupRef.current;
      const scene = sceneRef.current;
      if (!partsGroup || !roofGuideGroup || !scene) return;

      // Clear previous meshes
      while (partsGroup.children.length > 0) {
        const child = partsGroup.children[0];
        partsGroup.remove(child);
      }
      while (roofGuideGroup.children.length > 0) {
        roofGuideGroup.remove(roofGuideGroup.children[0]);
      }
      if (selectionBoxRef.current) {
        scene.remove(selectionBoxRef.current);
        selectionBoxRef.current.dispose();
        selectionBoxRef.current = null;
      }

      const planes = activeClippingPlanesRef.current;

      parts.forEach((part) => {
        if (part.isRoof && roofMode === 'hidden') return;

        const meshGroup = buildPartMesh(part, planes, componentModels, () => {
          setModelTick((t) => t + 1);
        });
        if (part.isRoof && roofMode === 'lifted') {
          meshGroup.position.y += 2.6;

          // Add dashed vertical guide lines at corners so user sees how roof fits
          const lineMat = new THREE.LineDashedMaterial({
            color: '#ea580c',
            dashSize: 0.2,
            gapSize: 0.12,
          });
          const hw = Math.min(2.2, part.size.x * 0.4);
          const hd = Math.min(2.2, part.size.z * 0.4);
          [
            [-hw, -hd],
            [hw, -hd],
            [-hw, hd],
            [hw, hd],
          ].forEach(([cx, cz]) => {
            const pts = [
              new THREE.Vector3(part.position.x + cx, part.position.y, part.position.z + cz),
              new THREE.Vector3(part.position.x + cx, part.position.y + 2.6, part.position.z + cz),
            ];
            const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
            const line = new THREE.Line(lineGeo, lineMat);
            line.computeLineDistances();
            roofGuideGroup.add(line);
          });
        }

        partsGroup.add(meshGroup);

        if (part.id === selectedId && !presentationMode) {
          const boxHelper = new THREE.BoxHelper(meshGroup, '#f59e0b');
          scene.add(boxHelper);
          selectionBoxRef.current = boxHelper;
        }
      });
    }, [parts, componentModels, modelTick, selectedId, roofMode, presentationMode]);

    // Handle HTML5 drag-and-drop from left Shape Palette onto 3D scene
    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      if (e.dataTransfer.types.includes('application/moc3d-type')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragOverCanvas(true);
      }
    };

    const handleDragLeave = () => {
      setDragOverCanvas(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOverCanvas(false);
      const type = e.dataTransfer.getData('application/moc3d-type') as ComponentType;
      if (!type || !rendererRef.current || !cameraRef.current) return;

      const rect = rendererRef.current.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, cameraRef.current);

      // Check intersection with existing floor/parts first, else ground plane y=0
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hitPoint = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        onDropNewPart(type, hitPoint.x, hitPoint.z);
      } else {
        onDropNewPart(type, 0, 0);
      }
    };

    return (
      <div
        ref={containerRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative w-full h-full select-none overflow-hidden ${
          isDraggingPart ? 'cursor-grabbing' : 'cursor-grab'
        } ${dragOverCanvas ? 'ring-4 ring-inset ring-amber-400' : ''}`}
      >
        {dragOverCanvas && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 rounded-full bg-amber-600/95 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
            Thả vào mô hình để lắp ghép khối này
          </div>
        )}
      </div>
    );
  }
);

Viewport3D.displayName = 'Viewport3D';
