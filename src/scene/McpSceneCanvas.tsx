import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { ActivePacket, CameraPresetId, InteractionMode, McpLink, McpNode, McpNodeKind } from '../core/types';
import { clampPlaygroundCoord } from '../core/mcpEngine';
import { createMcpMaterialLibrary } from './materials';
import { createNodeVisual, type NodeVisualHandle } from './nodeBuilders';
import { createPlinthColorTexture } from './textures';

export interface DragPayload {
  kind: McpNodeKind;
  variantIndex?: number;
}

export interface McpSceneCanvasProps {
  nodes: McpNode[];
  links: McpLink[];
  selectedNodeId?: string | null;
  selectedNodeIds?: string[];
  focusNodeId?: string | null;
  linkStates?: Record<string, 'healthy' | 'warning' | 'error' | 'inactive'>;
  highlightedPath?: string[];
  errorNodeIds?: string[];
  activePackets?: ActivePacket[];
  cameraPreset: CameraPresetId;
  cameraTrigger?: number;
  explodedFactor?: number;
  interactionMode?: InteractionMode;
  connectSourceId?: string | null;
  showLabels?: boolean;
  isLandingHero?: boolean;
  onSelectNode?: (nodeId: string | null, additive?: boolean) => void;
  onMoveNode?: (nodeId: string, pos: { x: number; z: number }) => void;
  onConnectNode?: (targetNodeId: string) => void;
  onDropComponent?: (payload: DragPayload, pos: { x: number; z: number }) => void;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [12.4, 10.6, 16.6], target: [0.3, 0.35, 0.25] },
  front: { pos: [0.2, 4.4, 15.8], target: [0.2, 0.8, 0] },
  top: { pos: [0.2, 19.0, 0.4], target: [0.2, 0, 0] },
  detail: { pos: [4.8, 3.8, 5.4], target: [0.5, 0.75, -0.3] },
  focus: { pos: [4.2, 3.6, 4.8], target: [0, 0.7, 0] },
};

const LANDING_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [7.6, 6.9, 14.8], target: [-2.4, 0.55, 0.2] },
  front: { pos: [-1.5, 4.0, 14.2], target: [-1.5, 0.8, 0] },
  top: { pos: [-1.2, 17.5, 0.6], target: [-1.2, 0, 0] },
  detail: { pos: [3.2, 3.0, 4.6], target: [0.0, 0.85, 0] },
  focus: { pos: [3.2, 3.0, 4.6], target: [0.0, 0.85, 0] },
};

const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _packetPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const McpSceneCanvas: React.FC<McpSceneCanvasProps> = ({
  nodes,
  links,
  selectedNodeId = null,
  selectedNodeIds = [],
  focusNodeId = null,
  linkStates = {},
  highlightedPath = [],
  errorNodeIds = [],
  activePackets = [],
  cameraPreset,
  cameraTrigger = 0,
  explodedFactor = 0,
  interactionMode = 'select',
  connectSourceId = null,
  showLabels = true,
  isLandingHero = false,
  onSelectNode,
  onMoveNode,
  onConnectNode,
  onDropComponent,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest props & callbacks in refs so the single WebGL lifecycle never tears down
  const propsRef = useRef({
    nodes,
    links,
    selectedNodeId,
    selectedNodeIds,
    focusNodeId,
    linkStates,
    highlightedPath,
    errorNodeIds,
    activePackets,
    cameraPreset,
    explodedFactor,
    interactionMode,
    connectSourceId,
    showLabels,
    isLandingHero,
    onSelectNode,
    onMoveNode,
    onConnectNode,
    onDropComponent,
  });
  propsRef.current = {
    nodes,
    links,
    selectedNodeId,
    selectedNodeIds,
    focusNodeId,
    linkStates,
    highlightedPath,
    errorNodeIds,
    activePackets,
    cameraPreset,
    explodedFactor,
    interactionMode,
    connectSourceId,
    showLabels,
    isLandingHero,
    onSelectNode,
    onMoveNode,
    onConnectNode,
    onDropComponent,
  };

  const apiRef = useRef<{
    syncScene: () => void;
    triggerCameraPreset: (preset: CameraPresetId) => void;
    updateDropReticle: (pos: { x: number; z: number } | null) => void;
    projectDrop: (clientX: number, clientY: number) => { x: number; z: number } | null;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    _raycaster.layers.set(1);

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D MCP server topology canvas');

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = '#E9E1D3';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 24, 58);

    // Zero-dependency studio PBR reflections (balanced intensity to preserve sculptural shadow contrast)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 120);
    const presetMap = propsRef.current.isLandingHero ? LANDING_PRESETS : CAMERA_PRESETS;
    const initialCam = presetMap[propsRef.current.cameraPreset];
    camera.position.set(...initialCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.12;
    controls.target.set(...initialCam.target);
    controls.autoRotate = false;
    controls.update();

    // Balanced 3-point warm/cool architectural studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf3f6fb, 0xb9aa92, 0.58);
    hemiLight.position.set(0, 24, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.25);
    keyLight.position.set(11, 16, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    const d = 10;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce4f0, 0.58);
    rimLight.position.set(-10, 9, -11);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff7ec, 1.8, 12, 5);
      softbox.position.set(-7, 9, 8);
      softbox.lookAt(0, 0.8, 0);
      scene.add(softbox);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createMcpMaterialLibrary(isSoftwareGl);

    // Wide seamless horizon floor below the architectural plinth
    const infiniteFloorGeo = new THREE.PlaneGeometry(140, 140);
    const infiniteFloorMat = new THREE.MeshStandardMaterial({
      color: 0xe6decb,
      roughness: 0.96,
      metalness: 0.0,
    });
    const infiniteFloor = new THREE.Mesh(infiniteFloorGeo, infiniteFloorMat);
    infiniteFloor.rotation.x = -Math.PI / 2;
    infiniteFloor.position.y = -0.34;
    infiniteFloor.receiveShadow = true;
    scene.add(infiniteFloor);

    // Architectural stepped travertine-beige drafting plinth
    const plinthTex = createPlinthColorTexture(maxAniso);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plinthTex,
      roughness: 0.9,
      metalness: 0.0,
    });
    const plinthGeo = new THREE.BoxGeometry(16.4, 0.34, 16.4);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.17;
    plinth.receiveShadow = true;
    scene.add(plinth);

    // Thin black recessed perimeter shadow border around plinth
    const borderFrameGeo = new THREE.BoxGeometry(16.64, 0.08, 16.64);
    const borderFrame = new THREE.Mesh(borderFrameGeo, mats.obsidian);
    borderFrame.position.y = -0.31;
    scene.add(borderFrame);

    // Drop target reticle (shown while dragging a component from shelf)
    const reticleGeo = new THREE.RingGeometry(0.62, 0.78, 36);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0x111110,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const dropReticle = new THREE.Mesh(reticleGeo, reticleMat);
    dropReticle.rotation.x = -Math.PI / 2;
    dropReticle.position.y = 0.025;
    dropReticle.visible = false;
    scene.add(dropReticle);

    // Layer groups
    const nodesGroup = new THREE.Group();
    const linksGroup = new THREE.Group();
    const packetsGroup = new THREE.Group();
    scene.add(nodesGroup);
    scene.add(linksGroup);
    scene.add(packetsGroup);

    const nodeHandles = new Map<string, NodeVisualHandle>();
    const linkMeshes: Array<{ mesh: THREE.Mesh; geo: THREE.TubeGeometry; curve: THREE.QuadraticBezierCurve3; sourceId: string; targetId: string }> = [];
    const packetPool: THREE.Mesh[] = [];
    const packetGeo = new THREE.OctahedronGeometry(0.145, 0);

    // Transition & render scheduling state
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTickMs = performance.now();
    let currentExploded = propsRef.current.explodedFactor;
    let cameraGoal: { pos: [number, number, number]; target: [number, number, number] } | null = null;
    let draggingNodeId: string | null = null;
    let dragMoved = false;
    let pointerDownPos = { x: 0, y: 0 };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function buildCurve(sourceId: string, targetId: string): THREE.QuadraticBezierCurve3 | null {
      const a = nodeHandles.get(sourceId);
      const b = nodeHandles.get(targetId);
      if (!a || !b) return null;
      const hA = (a.group.userData.portHeight as number) ?? 0.65;
      const hB = (b.group.userData.portHeight as number) ?? 0.65;
      _pA.set(a.group.position.x, hA, a.group.position.z);
      _pB.set(b.group.position.x, hB, b.group.position.z);
      const dist = _pA.distanceTo(_pB);
      _mid.copy(_pA).add(_pB).multiplyScalar(0.5);
      _mid.y = Math.min(2.2, 0.32 + dist * 0.14);
      return new THREE.QuadraticBezierCurve3(_pA.clone(), _mid.clone(), _pB.clone());
    }

    function rebuildLinks() {
      for (const item of linkMeshes) {
        linksGroup.remove(item.mesh);
        item.geo.dispose();
      }
      linkMeshes.length = 0;

      const { links: currentLinks, highlightedPath: hiPath } = propsRef.current;
      const activePairs = new Set<string>();
      for (let i = 0; i < hiPath.length - 1; i++) {
        activePairs.add(`${hiPath[i]}->${hiPath[i + 1]}`);
        activePairs.add(`${hiPath[i + 1]}->${hiPath[i]}`);
      }

      for (const link of currentLinks) {
        if (!link.enabled) continue;
        const curve = buildCurve(link.sourceId, link.targetId);
        if (!curve) continue;
        const isHighlighted = activePairs.has(`${link.sourceId}->${link.targetId}`);
        const lState = propsRef.current.linkStates[link.id];
        const radius = isHighlighted ? 0.055 : link.breakpoint ? 0.048 : 0.032;
        const geo = new THREE.TubeGeometry(curve, 22, radius, 8, false);
        const mat =
          lState === 'error'
            ? mats.conduitError
            : isHighlighted
              ? mats.conduitActive
              : mats.conduitIdle;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        linksGroup.add(mesh);
        linkMeshes.push({ mesh, geo, curve, sourceId: link.sourceId, targetId: link.targetId });
      }
    }

    function syncScene() {
      const {
        nodes: currentNodes,
        selectedNodeId: selId,
        selectedNodeIds: selIds,
        errorNodeIds: errIds,
        connectSourceId: connSrc,
        showLabels: labelsVisible,
      } = propsRef.current;

      const selectedSet = new Set(selIds);
      if (selId) selectedSet.add(selId);

      const nextIds = new Set(currentNodes.map((n) => n.id));
      for (const [id, handle] of nodeHandles.entries()) {
        if (!nextIds.has(id)) {
          nodesGroup.remove(handle.group);
          handle.dispose();
          nodeHandles.delete(id);
        }
      }

      const errorSet = new Set(errIds);
      for (const node of currentNodes) {
        let handle = nodeHandles.get(node.id);
        if (!handle) {
          handle = createNodeVisual(node, mats, maxAniso, labelsVisible);
          nodesGroup.add(handle.group);
          nodeHandles.set(node.id, handle);
        }
        if (draggingNodeId !== node.id) {
          handle.group.position.set(node.position.x, 0, node.position.z);
        }
        handle.labelMesh.visible = labelsVisible;
        handle.updateStatus({
          selected: selectedSet.has(node.id) || node.id === connSrc,
          error: errorSet.has(node.id),
          disabled: !node.enabled,
          title: node.name,
          subtitle: node.subtitle,
          maxAniso,
        });
      }

      rebuildLinks();
      requestRender();
    }

    function updatePackets(nowMs: number): boolean {
      const active = propsRef.current.activePackets;
      let hasRunning = false;

      // Hide all pooled packets initially
      for (const p of packetPool) p.visible = false;

      let poolIdx = 0;
      for (const packet of active) {
        const elapsed = nowMs - packet.startedAt;
        const progress = elapsed / Math.max(400, packet.durationMs);
        if (progress < 0 || progress > 1 || packet.path.length < 2) continue;

        hasRunning = true;
        // Round trip: 0..0.5 forward, 0.5..1 return
        const tripT = packet.roundTrip ? (progress <= 0.5 ? progress * 2 : (1 - progress) * 2) : progress;
        const segCount = packet.path.length - 1;
        const scaled = tripT * segCount;
        const segIdx = Math.min(segCount - 1, Math.floor(scaled));
        const localT = scaled - segIdx;

        const fromId = packet.path[segIdx];
        const toId = packet.path[segIdx + 1];
        const curve = buildCurve(fromId, toId);
        if (!curve) continue;
        curve.getPoint(localT, _packetPos);

        let mesh = packetPool[poolIdx];
        if (!mesh) {
          mesh = new THREE.Mesh(packetGeo, mats.packetOk);
          packetsGroup.add(mesh);
          packetPool.push(mesh);
        }
        poolIdx += 1;
        mesh.visible = true;
        mesh.position.copy(_packetPos);
        mesh.material = packet.status === 'error' ? mats.packetError : mats.packetOk;
        mesh.rotation.y = elapsed * 0.005;
        mesh.rotation.x = elapsed * 0.003;
      }

      return hasRunning;
    }

    function tickFrame() {
      if (disposed) return;
      renderDirty = false;
      const nowMs = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTickMs) / 1000));
      lastTickMs = nowMs;

      let needsMore = false;

      // Smooth exponential camera preset transition
      if (cameraGoal) {
        _targetPos.set(...cameraGoal.pos);
        _targetLook.set(...cameraGoal.target);
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_targetPos, alpha);
        controls.target.lerp(_targetLook, alpha);
        if (camera.position.distanceTo(_targetPos) < 0.04 && controls.target.distanceTo(_targetLook) < 0.04) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          cameraGoal = null;
        } else {
          needsMore = true;
        }
      }

      // Smooth exploded-view hardware layer separation
      const targetExploded = propsRef.current.explodedFactor;
      if (Math.abs(currentExploded - targetExploded) > 0.002) {
        currentExploded = THREE.MathUtils.damp(currentExploded, targetExploded, 8, dt);
        if (Math.abs(currentExploded - targetExploded) <= 0.002) {
          currentExploded = targetExploded;
        } else {
          needsMore = true;
        }
        for (const handle of nodeHandles.values()) {
          for (const part of handle.explodedParts) {
            part.object.position.y = part.baseY + part.offsetY * currentExploded;
          }
        }
      }

      const hasPackets = updatePackets(nowMs);
      if (hasPackets) needsMore = true;

      controls.update();
      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (disposed) return;
        if (renderDirty || needsMore) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(finish);
      } else {
        finish();
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(tickFrame);
    }

    // Cancel camera glide as soon as user interacts
    const onControlStart = () => {
      cameraGoal = null;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycast helpers
    function updateNdc(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    function pickNodeId(clientX: number, clientY: number): string | null {
      updateNdc(clientX, clientY);
      _raycaster.setFromCamera(_ndc, camera);
      const proxies: THREE.Object3D[] = [];
      for (const h of nodeHandles.values()) proxies.push(h.hitProxy);
      const hits = _raycaster.intersectObjects(proxies, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.nodeId as string) ?? null;
    }

    function projectToGround(clientX: number, clientY: number): { x: number; z: number } | null {
      updateNdc(clientX, clientY);
      _raycaster.setFromCamera(_ndc, camera);
      const hit = _raycaster.ray.intersectPlane(_groundPlane, _hitPoint);
      if (!hit) return null;
      return {
        x: clampPlaygroundCoord(_hitPoint.x, 7),
        z: clampPlaygroundCoord(_hitPoint.z, 7),
      };
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || propsRef.current.isLandingHero) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      dragMoved = false;
      const hitId = pickNodeId(e.clientX, e.clientY);
      if (hitId && propsRef.current.interactionMode === 'select' && propsRef.current.onMoveNode) {
        draggingNodeId = hitId;
        controls.enabled = false;
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingNodeId) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 4) dragMoved = true;
      if (!dragMoved) return;
      const pos = projectToGround(e.clientX, e.clientY);
      const handle = nodeHandles.get(draggingNodeId);
      if (pos && handle) {
        handle.group.position.set(pos.x, 0, pos.z);
        rebuildLinks();
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (propsRef.current.isLandingHero) return;

      if (draggingNodeId) {
        const finishedId = draggingNodeId;
        const wasDragged = dragMoved;
        const handle = nodeHandles.get(finishedId);
        draggingNodeId = null;
        controls.enabled = true;
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
        if (wasDragged && handle) {
          propsRef.current.onMoveNode?.(finishedId, {
            x: handle.group.position.x,
            z: handle.group.position.z,
          });
        } else {
          propsRef.current.onSelectNode?.(finishedId, e.shiftKey);
        }
        requestRender();
        return;
      }

      // Click without drag
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const hitId = pickNodeId(e.clientX, e.clientY);
      if (propsRef.current.interactionMode === 'connect' && hitId) {
        propsRef.current.onConnectNode?.(hitId);
      } else {
        propsRef.current.onSelectNode?.(hitId, e.shiftKey);
      }
    };

    const onResize = () => {
      if (disposed || !mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);

    apiRef.current = {
      syncScene,
      triggerCameraPreset: (preset: CameraPresetId) => {
        const map = propsRef.current.isLandingHero ? LANDING_PRESETS : CAMERA_PRESETS;
        let targetPreset = map[preset];
        if (preset === 'focus' && propsRef.current.focusNodeId) {
          const targetNode = propsRef.current.nodes.find((n) => n.id === propsRef.current.focusNodeId);
          if (targetNode) {
            targetPreset = {
              pos: [targetNode.position.x + 3.6, 3.3, targetNode.position.z + 4.4],
              target: [targetNode.position.x, 0.7, targetNode.position.z],
            };
          }
        }
        const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (isSoftwareGl || prefersReduced) {
          camera.position.set(...targetPreset.pos);
          controls.target.set(...targetPreset.target);
          cameraGoal = null;
          controls.update();
          requestRender();
        } else {
          cameraGoal = { pos: targetPreset.pos, target: targetPreset.target };
          requestRender();
        }
      },
      updateDropReticle: (pos) => {
        if (!pos) {
          dropReticle.visible = false;
        } else {
          dropReticle.visible = true;
          dropReticle.position.set(pos.x, 0.028, pos.z);
        }
        requestRender();
      },
      projectDrop: projectToGround,
      requestRender,
    };

    // Initial build & warm-up
    syncScene();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      for (const h of nodeHandles.values()) h.dispose();
      nodeHandles.clear();
      for (const item of linkMeshes) item.geo.dispose();
      linkMeshes.length = 0;
      packetGeo.dispose();
      infiniteFloorGeo.dispose();
      infiniteFloorMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      plinthTex.dispose();
      borderFrameGeo.dispose();
      reticleGeo.dispose();
      reticleMat.dispose();
      mats.dispose();
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      apiRef.current = null;
    };
  }, []);

  // Sync topology, highlights, labels, and exploded factor
  useEffect(() => {
    apiRef.current?.syncScene();
  }, [nodes, links, selectedNodeId, selectedNodeIds, linkStates, highlightedPath, errorNodeIds, connectSourceId, showLabels, explodedFactor]);

  // Trigger packet animations when new packets arrive
  useEffect(() => {
    if (activePackets.length > 0) {
      apiRef.current?.requestRender();
    }
  }, [activePackets]);

  // Trigger camera preset glides
  useEffect(() => {
    if (cameraTrigger === 0) return;
    apiRef.current?.triggerCameraPreset(cameraPreset);
  }, [cameraPreset, cameraTrigger]);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!onDropComponent) return;
    if (e.dataTransfer.types.includes('application/x-monolith-mcp')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      const pos = apiRef.current?.projectDrop(e.clientX, e.clientY);
      apiRef.current?.updateDropReticle(pos ?? null);
    }
  };

  const handleDragLeave = () => {
    apiRef.current?.updateDropReticle(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    apiRef.current?.updateDropReticle(null);
    if (!onDropComponent) return;
    const raw = e.dataTransfer.getData('application/x-monolith-mcp');
    if (!raw) return;
    e.preventDefault();
    try {
      const payload = JSON.parse(raw) as DragPayload;
      const pos = apiRef.current?.projectDrop(e.clientX, e.clientY) ?? { x: 0, z: 2 };
      onDropComponent(payload, pos);
    } catch {
      // Ignore invalid drag payload
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#F1EBE0]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="mcp-3d-viewport"
    >
      <div ref={mountRef} className="h-full w-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F1EBE0] p-8 text-center">
          <div className="max-w-md border border-[#D9CFC0] bg-[#FAF7F2] p-6">
            <h3 className="text-lg font-semibold text-[#111110]">3D Viewport Unavailable</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5C574F]">
              WebGL context could not be initialized in this browser environment. All topology editing, evals,
              telemetry inspection, and configuration exports remain active in the workspace panels.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
