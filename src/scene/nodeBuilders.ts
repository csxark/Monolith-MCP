import * as THREE from 'three';
import type { McpNode, McpNodeKind } from '../core/types';
import type { McpMaterialLibrary } from './materials';
import { createNodeLabelTexture } from './textures';

export interface ExplodedPart {
  object: THREE.Object3D;
  baseY: number;
  offsetY: number;
  partGroup?: string;
}

export interface NodeVisualHandle {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  labelMesh: THREE.Mesh;
  labelMaterial: THREE.MeshBasicMaterial;
  selectionRing: THREE.Mesh;
  explodedParts: ExplodedPart[];
  updateStatus: (opts: { selected: boolean; error: boolean; disabled: boolean; title: string; subtitle: string; maxAniso: number }) => void;
  dispose: () => void;
}

function roundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const cr = Math.min(r, hw * 0.45, hd * 0.45);
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  s.lineTo(hw, hd - cr);
  s.quadraticCurveTo(hw, hd, hw - cr, hd);
  s.lineTo(-hw + cr, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  s.lineTo(-hw, -hd + cr);
  s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return s;
}

function makeBeveledBlock(w: number, h: number, d: number, r: number, bevel = 0.035): THREE.BufferGeometry {
  const shape = roundedRectShape(w, d, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildCompositeGeometry(
  kind: McpNodeKind,
  mats: McpMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): { body: THREE.Group; explodedParts: ExplodedPart[]; portHeight: number; labelOffsetZ: number; shadowScale: number } {
  const body = new THREE.Group();
  const explodedParts: ExplodedPart[] = [];
  const track = (obj: THREE.Object3D, offsetY: number, partGroup?: ExplodedPart['partGroup']) => {
    explodedParts.push({ object: obj, baseY: obj.position.y, offsetY, partGroup });
  };

  // Shared plinth slab helper
  const addPlinth = (w: number, d: number, h = 0.14) => {
    const slab = new THREE.Mesh(registerGeo(makeBeveledBlock(w, h, d, 0.12, 0.025)), mats.beigeStone);
    body.add(slab);
    track(slab, 0);
    return h + 0.05;
  };

  if (kind === 'host') {
    const topY = addPlinth(1.38, 1.38, 0.14);

    // Primary stepped obsidian tower
    const tower = new THREE.Mesh(registerGeo(makeBeveledBlock(0.96, 1.55, 0.88, 0.1, 0.03)), mats.obsidian);
    tower.position.y = topY;
    body.add(tower);
    track(tower, 0.25, 'tower');

    // Secondary front alabaster bezel plate
    const bezel = new THREE.Mesh(registerGeo(makeBeveledBlock(0.76, 1.18, 0.12, 0.06, 0.02)), mats.alabaster);
    bezel.position.set(0, topY + 0.24, 0.43);
    body.add(bezel);
    track(bezel, 0.48, 'bezel');

    // Recessed dark visor & optical glass
    const visorBack = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.56, 0.46, 0.04)), mats.charcoalMetal);
    visorBack.position.set(0, topY + 0.96, 0.51);
    body.add(visorBack);
    track(visorBack, 0.62, 'visor');

    const visorGlass = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.52, 0.42, 0.03)), mats.opticalGlass);
    visorGlass.position.set(0, topY + 0.96, 0.54);
    visorGlass.renderOrder = 2;
    body.add(visorGlass);
    track(visorGlass, 0.78, 'visor');

    // Horizontal intake louver bars on lower bezel
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.52, 0.04, 0.045)), mats.graphite);
      fin.position.set(0, topY + 0.38 + i * 0.095, 0.51);
      body.add(fin);
      track(fin, 0.48, 'bezel');
    }

    // Crown brass rail & cap plate
    const crown = new THREE.Mesh(registerGeo(makeBeveledBlock(1.02, 0.09, 0.94, 0.1, 0.02)), mats.charcoalMetal);
    crown.position.y = topY + 1.61;
    body.add(crown);
    track(crown, 0.95, 'crown');

    const brassTrim = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 16)), mats.warmBrass);
    brassTrim.rotation.z = Math.PI / 2;
    brassTrim.position.set(0, topY + 1.78, 0);
    body.add(brassTrim);
    track(brassTrim, 1.25, 'brassRail');

    return { body, explodedParts, portHeight: 0.78, labelOffsetZ: 1.05, shadowScale: 1.85 };
  }

  if (kind === 'router') {
    const topY = addPlinth(1.62, 1.62, 0.15);

    // Lower beveled alabaster collar
    const baseRing = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.68, 0.76, 0.18, 28)), mats.alabaster);
    baseRing.position.y = topY + 0.09;
    body.add(baseRing);
    track(baseRing, 0.2, 'collar');

    // Central satin obsidian switching drum
    const core = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.88, 32)), mats.obsidian);
    core.position.y = topY + 0.62;
    body.add(core);
    track(core, 0.52, 'core');

    // Three precision brass switching rings
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.49, 0.032, 12, 36)), mats.warmBrass);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = topY + 0.34 + i * 0.28;
      body.add(ring);
      track(ring, 0.45 + i * 0.24, 'rings');
    }

    // Radial conduit port bosses (6) — stay with the core drum as one piece
    const portGeo = registerGeo(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 12));
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const boss = new THREE.Mesh(portGeo, mats.charcoalMetal);
      boss.rotation.z = Math.PI / 2;
      boss.rotation.y = -angle;
      boss.position.set(Math.cos(angle) * 0.5, topY + 0.48, Math.sin(angle) * 0.5);
      body.add(boss);
      track(boss, 0.52, 'core');
    }

    // Top cover plate
    const cap = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 32)), mats.alabaster);
    cap.position.y = topY + 1.11;
    body.add(cap);
    track(cap, 1.05, 'cap');

    // Top optical lens
    const glassCap = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.09, 24)), mats.opticalGlass);
    glassCap.position.y = topY + 1.2;
    glassCap.renderOrder = 2;
    body.add(glassCap);
    track(glassCap, 1.32, 'lens');

    return { body, explodedParts, portHeight: 0.68, labelOffsetZ: 1.18, shadowScale: 2.15 };
  }

  if (kind === 'tool') {
    const topY = addPlinth(1.48, 1.12, 0.13);

    // Outer charcoal rack frame
    const chassis = new THREE.Mesh(registerGeo(makeBeveledBlock(1.26, 0.96, 0.84, 0.08, 0.03)), mats.charcoalMetal);
    chassis.position.y = topY;
    body.add(chassis);
    track(chassis, 0.2, 'chassis');

    // 4 stacked alabaster hot-swap tool blades
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(registerGeo(makeBeveledBlock(1.06, 0.13, 0.72, 0.04, 0.015)), i % 2 === 0 ? mats.alabaster : mats.beigeStone);
      blade.position.set(0, topY + 0.11 + i * 0.21, 0.09);
      body.add(blade);
      track(blade, 0.35 + i * 0.22, `blade${i}`);

      // Tiny recessed brass handle per blade
      const handle = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.24, 0.03, 0.05)), mats.warmBrass);
      handle.position.set(0.28, topY + 0.19 + i * 0.21, 0.48);
      body.add(handle);
      track(handle, 0.35 + i * 0.22, `blade${i}`);

      // Minimal obsidian slot bar
      const slot = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.32, 0.035, 0.03)), mats.obsidian);
      slot.position.set(-0.22, topY + 0.19 + i * 0.21, 0.47);
      body.add(slot);
      track(slot, 0.35 + i * 0.22, `blade${i}`);
    }

    // Top handle arch bars
    const handleGeo = registerGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 12));
    for (const side of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(handleGeo, mats.warmBrass);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side, topY + 1.11, 0);
      body.add(rail);
      track(rail, 1.18, 'rails');
    }

    return { body, explodedParts, portHeight: 0.62, labelOffsetZ: 0.96, shadowScale: 1.9 };
  }

  if (kind === 'resource') {
    const topY = addPlinth(1.32, 1.32, 0.14);

    // Lathe ceramic silo profile
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.48, 0.08),
      new THREE.Vector2(0.48, 1.05),
      new THREE.Vector2(0.42, 1.18),
      new THREE.Vector2(0.28, 1.24),
      new THREE.Vector2(0.01, 1.26),
    ];
    const silo = new THREE.Mesh(registerGeo(new THREE.LatheGeometry(pts, 28)), mats.alabaster);
    silo.position.y = topY;
    body.add(silo);
    track(silo, 0.35, 'silo');

    // Stacked obsidian compression bands
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.505, 0.505, 0.085, 28)), mats.obsidian);
      band.position.y = topY + 0.25 + i * 0.31;
      body.add(band);
      track(band, 0.28 + i * 0.26, `band${i}`);
    }

    // Recessed vertical glass sight window
    const slit = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.11, 0.72, 0.08)), mats.opticalGlass);
    slit.position.set(0, topY + 0.56, 0.47);
    slit.renderOrder = 2;
    body.add(slit);
    track(slit, 0.56, 'slit');

    // Top brass pressure cap
    const cap = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.19, 0.22, 0.09, 20)), mats.warmBrass);
    cap.position.y = topY + 1.28;
    body.add(cap);
    track(cap, 1.05, 'cap');

    return { body, explodedParts, portHeight: 0.65, labelOffsetZ: 1.02, shadowScale: 1.75 };
  }

  if (kind === 'prompt') {
    const topY = addPlinth(1.28, 1.2, 0.14);

    // Obsidian lectern base spine
    const spine = new THREE.Mesh(registerGeo(makeBeveledBlock(0.92, 0.72, 0.66, 0.06, 0.025)), mats.obsidian);
    spine.position.set(0, topY, -0.06);
    body.add(spine);
    track(spine, 0.22, 'spine');

    // Stepped angled ivory index plates representing prompt templates
    for (let i = 0; i < 3; i++) {
      const card = new THREE.Mesh(registerGeo(makeBeveledBlock(0.84, 0.06, 0.62, 0.04, 0.015)), i === 2 ? mats.alabaster : mats.beigeStone);
      card.position.set(0, topY + 0.78 + i * 0.16, -0.02 + i * 0.07);
      card.rotation.x = 0.22;
      body.add(card);
      track(card, 0.5 + i * 0.28, `card${i}`);
    }

    // Brass binding clasp bar
    const clasp = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.94, 0.06, 0.08)), mats.warmBrass);
    clasp.position.set(0, topY + 0.74, 0.28);
    body.add(clasp);
    track(clasp, 0.72, 'clasp');

    return { body, explodedParts, portHeight: 0.58, labelOffsetZ: 0.98, shadowScale: 1.7 };
  }

  if (kind === 'transport') {
    const topY = addPlinth(1.42, 1.1, 0.14);

    // Dual architectural gateway pillars
    for (const side of [-0.42, 0.42]) {
      const pillar = new THREE.Mesh(registerGeo(makeBeveledBlock(0.26, 1.12, 0.62, 0.05, 0.02)), mats.obsidian);
      pillar.position.set(side, topY, 0);
      body.add(pillar);
      track(pillar, 0.28, 'pillars');

      const collar = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.32, 0.08, 0.68)), mats.warmBrass);
      collar.position.set(side, topY + 0.52, 0);
      body.add(collar);
      track(collar, 0.52, 'collars');
    }

    // Overhead alabaster lintel bridge
    const lintel = new THREE.Mesh(registerGeo(makeBeveledBlock(1.22, 0.22, 0.72, 0.06, 0.025)), mats.alabaster);
    lintel.position.y = topY + 1.16;
    body.add(lintel);
    track(lintel, 0.92, 'lintel');

    // Central translucent framing pane
    const pane = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.54, 0.96, 0.07)), mats.opticalGlass);
    pane.position.set(0, topY + 0.58, 0);
    pane.renderOrder = 2;
    body.add(pane);
    track(pane, 0.65, 'pane');

    return { body, explodedParts, portHeight: 0.66, labelOffsetZ: 0.96, shadowScale: 1.85 };
  }

  if (kind === 'guardrail') {
    const topY = addPlinth(1.36, 1.36, 0.14);

    // Octagonal alabaster ceramic shield pylon
    const pylon = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.46, 0.54, 1.18, 8)), mats.alabaster);
    pylon.position.y = topY + 0.59;
    body.add(pylon);
    track(pylon, 0.34, 'pylon');

    // Precision black horizontal baffle collars
    const baffleNames = ['baffleBot', 'baffleTop'];
    [0.22, 0.96].forEach((hOff, idx) => {
      const baffle = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 8)), mats.obsidian);
      baffle.position.y = topY + hOff;
      body.add(baffle);
      track(baffle, hOff + 0.12, baffleNames[idx]);
    });

    // Central dark policy ring and brass sensor lens
    const ring = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.51, 0.036, 12, 24)), mats.warmBrass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + 0.59;
    body.add(ring);
    track(ring, 0.62, 'ring');

    const cap = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.28, 0.44, 0.16, 8)), mats.charcoalMetal);
    cap.position.y = topY + 1.26;
    body.add(cap);
    track(cap, 1.12, 'cap');

    return { body, explodedParts, portHeight: 0.66, labelOffsetZ: 1.04, shadowScale: 1.82 };
  }

  if (kind === 'auth') {
    const topY = addPlinth(1.36, 1.36, 0.14);

    // Obsidian twin-key vault chassis
    const vault = new THREE.Mesh(registerGeo(makeBeveledBlock(0.92, 1.08, 0.82, 0.09, 0.03)), mats.obsidian);
    vault.position.y = topY;
    body.add(vault);
    track(vault, 0.25);

    // Alabaster fluted lock cylinder protruding cleanly on front
    const lockDrum = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.24, 16)), mats.alabaster);
    lockDrum.rotation.x = Math.PI / 2;
    lockDrum.position.set(0, topY + 0.56, 0.44);
    body.add(lockDrum);
    track(lockDrum, 0.5);

    // Precision brass keyway bezel ring
    const bezelRing = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.32, 0.038, 12, 28)), mats.warmBrass);
    bezelRing.position.set(0, topY + 0.56, 0.54);
    body.add(bezelRing);
    track(bezelRing, 0.62);

    // Vertical dark key slot
    const keySlot = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.07, 0.28, 0.08)), mats.obsidian);
    keySlot.position.set(0, topY + 0.56, 0.55);
    body.add(keySlot);
    track(keySlot, 0.68);

    // Twin vertical brass security stanchions
    for (const side of [-0.34, 0.34]) {
      const bolt = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.24, 12)), mats.warmBrass);
      bolt.position.set(side, topY + 0.64, -0.2);
      body.add(bolt);
      track(bolt, 0.82);
    }

    // Stepped alabaster cap plate
    const cap = new THREE.Mesh(registerGeo(makeBeveledBlock(0.76, 0.14, 0.68, 0.06, 0.02)), mats.alabaster);
    cap.position.y = topY + 1.15;
    body.add(cap);
    track(cap, 1.05);

    return { body, explodedParts, portHeight: 0.66, labelOffsetZ: 1.05, shadowScale: 1.85 };
  }

  if (kind === 'registry') {
    const topY = addPlinth(1.62, 1.18, 0.14);

    // Wide architectural catalog cabinet frame
    const shell = new THREE.Mesh(registerGeo(makeBeveledBlock(1.42, 0.96, 0.84, 0.07, 0.03)), mats.charcoalMetal);
    shell.position.y = topY;
    body.add(shell);
    track(shell, 0.2);

    // 3x2 recessed ivory catalog index drawers with tiny brass pulls
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const dx = -0.4 + col * 0.4;
        const dy = topY + 0.22 + row * 0.38;
        const drawer = new THREE.Mesh(registerGeo(makeBeveledBlock(0.32, 0.26, 0.12, 0.03, 0.015)), row === 0 ? mats.alabaster : mats.beigeStone);
        drawer.position.set(dx, dy, 0.42);
        body.add(drawer);
        track(drawer, 0.35 + row * 0.22);

        const pull = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.11, 0.03, 0.05)), mats.warmBrass);
        pull.position.set(dx, dy + 0.14, 0.5);
        body.add(pull);
        track(pull, 0.35 + row * 0.22);
      }
    }

    // Stepped alabaster cornice top & index rail
    const cornice = new THREE.Mesh(registerGeo(makeBeveledBlock(1.5, 0.11, 0.92, 0.06, 0.02)), mats.alabaster);
    cornice.position.y = topY + 1.03;
    body.add(cornice);
    track(cornice, 0.92);

    const rail = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.18, 0.05, 0.06)), mats.warmBrass);
    rail.position.set(0, topY + 1.2, 0);
    body.add(rail);
    track(rail, 1.18);

    return { body, explodedParts, portHeight: 0.64, labelOffsetZ: 1.0, shadowScale: 2.05 };
  }

  if (kind === 'memory') {
    const topY = addPlinth(1.44, 1.44, 0.14);

    // Central brass manifold ring on plinth
    const ring = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.46, 0.045, 12, 32)), mats.warmBrass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + 0.12;
    body.add(ring);
    track(ring, 0.18);

    // Tri-column hexagonal knowledge/vector cluster
    const colHeights = [1.26, 0.92, 1.08];
    const colMats = [mats.alabaster, mats.obsidian, mats.beigeStone];
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 - Math.PI / 6;
      const cx = Math.cos(angle) * 0.28;
      const cz = Math.sin(angle) * 0.28;
      const h = colHeights[i];
      const prism = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.2, 0.2, h, 6)), colMats[i]);
      prism.position.set(cx, topY + h / 2 + 0.06, cz);
      body.add(prism);
      track(prism, 0.34 + i * 0.2);

      // Crown cap ring per node column
      const capNode = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.11, 0)), i === 1 ? mats.warmBrass : mats.charcoalMetal);
      capNode.position.set(cx, topY + h + 0.2, cz);
      body.add(capNode);
      track(capNode, 0.72 + i * 0.22);
    }

    // Horizontal lattice strut ring joining columns
    const midCollar = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.32, 0.025, 10, 24)), mats.obsidian);
    midCollar.rotation.x = Math.PI / 2;
    midCollar.position.y = topY + 0.72;
    body.add(midCollar);
    track(midCollar, 0.65);

    return { body, explodedParts, portHeight: 0.68, labelOffsetZ: 1.08, shadowScale: 1.9 };
  }

  if (kind === 'sampling') {
    const topY = addPlinth(1.38, 1.38, 0.14);

    // Weighted obsidian pedestal base
    const base = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.42, 0.5, 0.26, 24)), mats.obsidian);
    base.position.y = topY + 0.13;
    body.add(base);
    track(base, 0.2);

    // Standing vertical feedback loop torus (bi-directional sampling)
    const loop = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.54, 0.085, 16, 40)), mats.alabaster);
    loop.position.y = topY + 0.84;
    body.add(loop);
    track(loop, 0.52);

    // Orthogonal brass harmonic ring
    const orthoRing = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.56, 0.028, 10, 36)), mats.warmBrass);
    orthoRing.rotation.y = Math.PI / 2;
    orthoRing.position.y = topY + 0.84;
    body.add(orthoRing);
    track(orthoRing, 0.74);

    // Suspended central optical core prism
    const core = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.23, 0)), mats.opticalGlass);
    core.position.y = topY + 0.84;
    core.renderOrder = 2;
    body.add(core);
    track(core, 0.85);

    const innerDot = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.11, 0)), mats.obsidian);
    innerDot.position.y = topY + 0.84;
    body.add(innerDot);
    track(innerDot, 0.85);

    return { body, explodedParts, portHeight: 0.72, labelOffsetZ: 1.06, shadowScale: 1.85 };
  }

  if (kind === 'roots') {
    const topY = addPlinth(1.48, 1.48, 0.14);

    // Recessed obsidian inner workspace deck
    const deck = new THREE.Mesh(registerGeo(makeBeveledBlock(1.06, 0.12, 1.06, 0.06, 0.02)), mats.obsidian);
    deck.position.y = topY;
    body.add(deck);
    track(deck, 0.18);

    // Four precision corner brass boundary stakes
    const stakeGeo = registerGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.84, 12));
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.46, 0.46]) {
        const stake = new THREE.Mesh(stakeGeo, mats.warmBrass);
        stake.position.set(sx, topY + 0.56, sz);
        body.add(stake);
        track(stake, 0.48);
      }
    }

    // Elevated alabaster perimeter rail frame
    const beamH = topY + 0.96;
    const fbGeo = registerGeo(new THREE.BoxGeometry(1.02, 0.08, 0.09));
    const lrGeo = registerGeo(new THREE.BoxGeometry(0.09, 0.08, 1.02));
    for (const sz of [-0.46, 0.46]) {
      const b = new THREE.Mesh(fbGeo, mats.alabaster);
      b.position.set(0, beamH, sz);
      body.add(b);
      track(b, 0.82);
    }
    for (const sx of [-0.46, 0.46]) {
      const b = new THREE.Mesh(lrGeo, mats.alabaster);
      b.position.set(sx, beamH, 0);
      body.add(b);
      track(b, 0.82);
    }

    // Central stacked workspace folder slab
    const folder = new THREE.Mesh(registerGeo(makeBeveledBlock(0.56, 0.34, 0.48, 0.04, 0.015)), mats.beigeStone);
    folder.position.y = topY + 0.18;
    body.add(folder);
    track(folder, 0.34);

    return { body, explodedParts, portHeight: 0.58, labelOffsetZ: 1.1, shadowScale: 1.95 };
  }

  if (kind === 'elicitation') {
    const topY = addPlinth(1.42, 1.24, 0.14);

    // Matte black checkpoint base desk
    const desk = new THREE.Mesh(registerGeo(makeBeveledBlock(1.16, 0.58, 0.72, 0.07, 0.025)), mats.obsidian);
    desk.position.y = topY;
    body.add(desk);
    track(desk, 0.22);

    // Flanking vertical charcoal frame posts anchoring lintel and glass pane to desk
    const postGeo = registerGeo(new THREE.BoxGeometry(0.09, 0.86, 0.14));
    for (const side of [-0.52, 0.52]) {
      const post = new THREE.Mesh(postGeo, mats.charcoalMetal);
      post.position.set(side, topY + 1.03, -0.06);
      body.add(post);
      track(post, 0.78);

      const collar = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.13, 0.07, 0.18)), mats.warmBrass);
      collar.position.set(side, topY + 0.65, -0.06);
      body.add(collar);
      track(collar, 0.55);
    }

    // Central vertical smoked glass human-in-the-loop divider pane
    const pane = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.96, 0.78, 0.07)), mats.opticalGlass);
    pane.position.set(0, topY + 1.02, -0.06);
    pane.renderOrder = 2;
    body.add(pane);
    track(pane, 0.78);

    // Angled alabaster operator podium plate
    const podium = new THREE.Mesh(registerGeo(makeBeveledBlock(0.76, 0.09, 0.42, 0.04, 0.015)), mats.alabaster);
    podium.position.set(0, topY + 0.64, 0.24);
    podium.rotation.x = 0.24;
    body.add(podium);
    track(podium, 0.5);

    // Precision brass confirmation bar
    const lever = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.46, 0.07, 0.09)), mats.warmBrass);
    lever.position.set(0, topY + 0.74, 0.28);
    body.add(lever);
    track(lever, 0.62);

    // Top lintel frame bar spanning cleanly across vertical posts
    const topBar = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.18, 0.1, 0.18)), mats.charcoalMetal);
    topBar.position.set(0, topY + 1.48, -0.06);
    body.add(topBar);
    track(topBar, 1.08);

    return { body, explodedParts, portHeight: 0.62, labelOffsetZ: 1.0, shadowScale: 1.9 };
  }

  // eval probe (MCP Inspector & Eval)
  const topY = addPlinth(1.36, 1.36, 0.14);

  // Three angled satin tripod struts
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.1, 1.08, 0.1)), mats.charcoalMetal);
    strut.position.set(Math.cos(angle) * 0.34, topY + 0.52, Math.sin(angle) * 0.34);
    strut.rotation.z = Math.cos(angle) * 0.22;
    strut.rotation.x = -Math.sin(angle) * 0.22;
    body.add(strut);
    track(strut, 0.22, 'struts');
  }

  // Central plumb bob column
  const plumb = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.06, 0.09, 1.16, 16)), mats.alabaster);
  plumb.position.y = topY + 0.62;
  body.add(plumb);
  track(plumb, 0.45, 'plumb');

  // Horizontal precision brass reticle ring
  const reticle = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.46, 0.032, 12, 36)), mats.warmBrass);
  reticle.rotation.x = Math.PI / 2;
  reticle.position.y = topY + 1.2;
  body.add(reticle);
  track(reticle, 0.92, 'reticle');

  // Obsidian top calibration disc
  const disc = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 24)), mats.obsidian);
  disc.position.y = topY + 1.22;
  body.add(disc);
  track(disc, 1.18, 'disc');

  return { body, explodedParts, portHeight: 0.72, labelOffsetZ: 1.04, shadowScale: 1.8 };
}

export function createNodeVisual(
  node: McpNode,
  mats: McpMaterialLibrary,
  maxAniso: number,
  showLabel: boolean,
): NodeVisualHandle {
  const group = new THREE.Group();
  group.name = `mcp-node-${node.id}`;
  group.position.set(node.position.x, 0, node.position.z);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  const { body, explodedParts, portHeight, labelOffsetZ, shadowScale } = buildCompositeGeometry(node.kind, mats, registerGeo);
  enableShadows(body, true, true);
  group.add(body);
  group.userData.portHeight = portHeight;
  group.userData.nodeId = node.id;

  // Soft contact shadow disc
  const shadowGeo = registerGeo(new THREE.PlaneGeometry(shadowScale, shadowScale));
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadow);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.014;
  group.add(shadowMesh);

  // Selection / status base ring
  const ringGeo = registerGeo(new THREE.RingGeometry(shadowScale * 0.44, shadowScale * 0.5, 48));
  const selectionRing = new THREE.Mesh(ringGeo, mats.selectionRing);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.022;
  selectionRing.visible = false;
  group.add(selectionRing);

  // Diegetic architectural floor nameplate
  const labelTex = createNodeLabelTexture(node.name, node.subtitle, maxAniso, { disabled: !node.enabled });
  const labelMaterial = new THREE.MeshBasicMaterial({
    map: labelTex,
    transparent: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const labelGeo = registerGeo(new THREE.PlaneGeometry(1.56, 0.34));
  const labelMesh = new THREE.Mesh(labelGeo, labelMaterial);
  labelMesh.rotation.x = -Math.PI / 2.6;
  labelMesh.position.set(0, 0.14, labelOffsetZ);
  labelMesh.visible = showLabel;
  group.add(labelMesh);

  // Invisible raycast proxy box on layer 1 for clean, fast picking and dragging
  const proxyGeo = registerGeo(new THREE.BoxGeometry(1.55, 1.9, 1.55));
  const hitProxy = new THREE.Mesh(proxyGeo, mats.proxyHidden);
  hitProxy.position.y = 0.95;
  hitProxy.layers.set(1);
  hitProxy.userData.nodeId = node.id;
  group.add(hitProxy);

  let lastKey = `${node.name}|${node.subtitle}|0|0|${node.enabled ? 1 : 0}`;

  const updateStatus: NodeVisualHandle['updateStatus'] = ({ selected, error, disabled, title, subtitle, maxAniso: aniso }) => {
    selectionRing.visible = selected || error;
    selectionRing.material = error ? mats.errorRing : mats.selectionRing;

    body.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (!mesh.userData.originalMaterial) {
          mesh.userData.originalMaterial = mesh.material;
        }
        mesh.material = disabled ? mats.disabledMat : mesh.userData.originalMaterial;
      }
    });

    const nextKey = `${title}|${subtitle}|${selected ? 1 : 0}|${error ? 1 : 0}|${disabled ? 1 : 0}`;
    if (nextKey !== lastKey) {
      lastKey = nextKey;
      const oldMap = labelMaterial.map;
      labelMaterial.map = createNodeLabelTexture(title, subtitle, aniso, { selected, error, disabled });
      labelMaterial.needsUpdate = true;
      oldMap?.dispose();
    }
  };

  return {
    group,
    hitProxy,
    labelMesh,
    labelMaterial,
    selectionRing,
    explodedParts,
    updateStatus,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      labelMaterial.map?.dispose();
      labelMaterial.dispose();
    },
  };
}
