import * as THREE from 'three';

interface GlyphDef {
  advance: number;
  build: () => THREE.Shape[];
}

const STROKE = 0.215;

function sampleSuperellipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  power: number,
  startRad: number,
  endRad: number,
  segments: number,
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startRad + (endRad - startRad) * t;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const x = cx + Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / power) * rx;
    const y = cy + Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / power) * ry;
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
}

function makeShapeFromPoints(points: THREE.Vector2[], holes: THREE.Vector2[][] = []): THREE.Shape {
  const shape = new THREE.Shape(points);
  for (const holePts of holes) {
    const path = new THREE.Path(holePts);
    shape.holes.push(path);
  }
  return shape;
}

const GLYPHS: Record<string, GlyphDef> = {
  M: {
    advance: 0.96,
    build: () => {
      const w = 0.96;
      const stem = STROKE * 0.9;
      const diagTop = STROKE * 1.08;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(diagTop, 1),
        new THREE.Vector2(w / 2, 0.36),
        new THREE.Vector2(w - diagTop, 1),
        new THREE.Vector2(w, 1),
        new THREE.Vector2(w, 0),
        new THREE.Vector2(w - stem, 0),
        new THREE.Vector2(w - stem, 0.62),
        new THREE.Vector2(w / 2 + 0.085, 0.08),
        new THREE.Vector2(w / 2 - 0.085, 0.08),
        new THREE.Vector2(stem, 0.62),
        new THREE.Vector2(stem, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  O: {
    advance: 0.86,
    build: () => {
      const rx = 0.43;
      const ry = 0.51;
      const cy = 0.5;
      const outer = sampleSuperellipse(rx, cy, rx, ry, 2.75, 0, Math.PI * 2, 56);
      const inner = sampleSuperellipse(rx, cy, rx - STROKE * 0.96, ry - STROKE * 0.94, 2.5, Math.PI * 2, 0, 56);
      return [makeShapeFromPoints(outer, [inner])];
    },
  },
  N: {
    advance: 0.80,
    build: () => {
      const w = 0.80;
      const stem = STROKE * 0.9;
      const diag = STROKE * 1.02;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(diag, 1),
        new THREE.Vector2(w - stem, 0.36),
        new THREE.Vector2(w - stem, 1),
        new THREE.Vector2(w, 1),
        new THREE.Vector2(w, 0),
        new THREE.Vector2(w - diag, 0),
        new THREE.Vector2(stem, 0.64),
        new THREE.Vector2(stem, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  L: {
    advance: 0.60,
    build: () => {
      const w = 0.60;
      const h = STROKE * 0.94;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(STROKE, 1),
        new THREE.Vector2(STROKE, h),
        new THREE.Vector2(w, h),
        new THREE.Vector2(w, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  I: {
    advance: 0.23,
    build: () => {
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(0.23, 1),
        new THREE.Vector2(0.23, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  T: {
    advance: 0.72,
    build: () => {
      const w = 0.72;
      const bar = STROKE * 0.94;
      const xL = (w - STROKE) / 2;
      const xR = (w + STROKE) / 2;
      const pts = [
        new THREE.Vector2(xL, 0),
        new THREE.Vector2(xL, 1 - bar),
        new THREE.Vector2(0, 1 - bar),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(w, 1),
        new THREE.Vector2(w, 1 - bar),
        new THREE.Vector2(xR, 1 - bar),
        new THREE.Vector2(xR, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  H: {
    advance: 0.78,
    build: () => {
      const w = 0.78;
      const midTop = 0.5 + STROKE * 0.45;
      const midBot = 0.5 - STROKE * 0.45;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(STROKE, 1),
        new THREE.Vector2(STROKE, midTop),
        new THREE.Vector2(w - STROKE, midTop),
        new THREE.Vector2(w - STROKE, 1),
        new THREE.Vector2(w, 1),
        new THREE.Vector2(w, 0),
        new THREE.Vector2(w - STROKE, 0),
        new THREE.Vector2(w - STROKE, midBot),
        new THREE.Vector2(STROKE, midBot),
        new THREE.Vector2(STROKE, 0),
      ];
      return [makeShapeFromPoints(pts)];
    },
  },
  C: {
    advance: 0.78,
    build: () => {
      const rx = 0.42;
      const ry = 0.51;
      const cx = 0.42;
      const cy = 0.5;
      const open = THREE.MathUtils.degToRad(40);
      const outer = sampleSuperellipse(cx, cy, rx, ry, 2.7, open, Math.PI * 2 - open, 48);
      const inner = sampleSuperellipse(
        cx,
        cy,
        rx - STROKE * 0.96,
        ry - STROKE * 0.94,
        2.45,
        Math.PI * 2 - open,
        open,
        48,
      );
      return [makeShapeFromPoints([...outer, ...inner])];
    },
  },
  P: {
    advance: 0.72,
    build: () => {
      const bowlBottom = 0.36;
      const bowlTop = 1.0;
      const cy = (bowlBottom + bowlTop) / 2;
      const ry = (bowlTop - bowlBottom) / 2;
      const rx = 0.33;
      const cx = 0.39;
      const outerArc = sampleSuperellipse(cx, cy, rx, ry, 2.6, -Math.PI / 2, Math.PI / 2, 32);
      const outerPts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0, 1),
        new THREE.Vector2(cx, 1),
        ...outerArc.reverse(),
        new THREE.Vector2(STROKE, bowlBottom),
        new THREE.Vector2(STROKE, 0),
      ];

      const hBot = bowlBottom + STROKE * 0.80;
      const hTop = bowlTop - STROKE * 0.80;
      const hRy = (hTop - hBot) / 2;
      const hRx = Math.max(0.08, rx - STROKE * 0.90);
      const innerArc = sampleSuperellipse(cx, cy, hRx, hRy, 2.3, -Math.PI / 2, Math.PI / 2, 24);
      const holePts = [
        new THREE.Vector2(STROKE, hBot),
        new THREE.Vector2(STROKE, hTop),
        new THREE.Vector2(cx, hTop),
        ...innerArc.reverse(),
      ];
      // Ensure reverse winding for hole (CW)
      holePts.reverse();
      return [makeShapeFromPoints(outerPts, [holePts])];
    },
  },
};

function buildWordLineGeometries(
  word: string,
  tracking: number,
  spaceWidth: number,
): { meshes: Array<{ geo: THREE.ShapeGeometry; x: number }>; width: number } {
  const meshes: Array<{ geo: THREE.ShapeGeometry; x: number }> = [];
  let cursorX = 0;

  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (ch === ' ') {
      cursorX += spaceWidth;
      continue;
    }
    const def = GLYPHS[ch];
    if (!def) continue;
    const shapes = def.build();
    const geo = new THREE.ShapeGeometry(shapes, 24);
    meshes.push({ geo, x: cursorX });
    cursorX += def.advance + (i < word.length - 1 && word[i + 1] !== ' ' ? tracking : 0);
  }

  return { meshes, width: Math.max(0.001, cursorX) };
}

export interface HeroWordmarkHandle {
  group: THREE.Group;
  width: number;
  height: number;
  setOpacity: (alpha: number) => void;
  dispose: () => void;
}

/**
 * Builds the flat vector architectural wall wordmark ("MONOLITH MCP") directly inside
 * the 3D scene using exact geometric ShapeGeometry outlines so it looks identical on
 * every device and takes its shading strictly from the scene lighting.
 *
 * Local coordinate origin: horizontal center (x = 0), bottom edge (y = 0), wall plane (z = 0).
 */
export function createHeroWordmark(mode: 'single' | 'stacked'): HeroWordmarkHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];

  // Matte stone-ivory relief: no emissive, no glow, no outline, no gradient.
  // Lit directly by the scene's single warm upper-left key light.
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb5,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.FrontSide,
    transparent: true,
    opacity: 1,
    depthWrite: true,
  });

  let totalWidth = 1;
  let totalHeight = 1;

  if (mode === 'single') {
    const tracking = 0.068;
    const spaceWidth = 0.34;
    const line = buildWordLineGeometries('MONOLITH MCP', tracking, spaceWidth);
    const offsetX = -line.width / 2;
    for (const item of line.meshes) {
      const m = new THREE.Mesh(item.geo, mat);
      m.position.set(offsetX + item.x, 0, 0);
      group.add(m);
      geos.push(item.geo);
    }
    totalWidth = line.width;
    totalHeight = 1.02;
  } else {
    const tracking = 0.065;
    const topLine = buildWordLineGeometries('MONOLITH', tracking, 0.32);
    const botLine = buildWordLineGeometries('MCP', tracking, 0.32);
    const lineGap = 0.19;

    const topOffsetX = -topLine.width / 2;
    for (const item of topLine.meshes) {
      const m = new THREE.Mesh(item.geo, mat);
      m.position.set(topOffsetX + item.x, 1.0 + lineGap, 0);
      group.add(m);
      geos.push(item.geo);
    }

    const botOffsetX = -botLine.width / 2;
    for (const item of botLine.meshes) {
      const m = new THREE.Mesh(item.geo, mat);
      m.position.set(botOffsetX + item.x, 0, 0);
      group.add(m);
      geos.push(item.geo);
    }

    totalWidth = Math.max(topLine.width, botLine.width);
    totalHeight = 2.02 + lineGap;
  }

  return {
    group,
    width: totalWidth,
    height: totalHeight,
    setOpacity: (alpha: number) => {
      const clamped = Math.max(0, Math.min(1, alpha));
      mat.opacity = clamped;
      mat.depthWrite = clamped > 0.95;
      group.visible = clamped > 0.005;
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      mat.dispose();
    },
  };
}
