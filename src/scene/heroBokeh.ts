import * as THREE from 'three';

interface BokehSpec {
  /** Normalized offset relative to visible wall width (-0.52..0.52) */
  nx: number;
  /** Normalized vertical offset relative to visible wall height (-0.42..0.46) */
  ny: number;
  /** Relative diameter as fraction of visible wall height */
  sizeFrac: number;
  color: number;
  opacity: number;
  /** Subtle z-depth behind the wall plane (deeper = smaller parallax drift) */
  depthOffset: number;
}

/**
 * Curated asymmetric background bokeh points of light matching the single warm
 * upper-left studio key light. Stronger and warmer on the upper left, fading into
 * faint quiet specks on the shadowed right. Strictly behind the wall type and product.
 */
const BOKEH_SPECS: BokehSpec[] = [
  // Upper-left warm key side
  { nx: -0.44, ny: 0.36, sizeFrac: 0.24, color: 0xffd19d, opacity: 0.20, depthOffset: 2.2 },
  { nx: -0.36, ny: 0.26, sizeFrac: 0.12, color: 0xffd7a8, opacity: 0.22, depthOffset: 1.8 },
  { nx: -0.49, ny: 0.12, sizeFrac: 0.30, color: 0xc99a5b, opacity: 0.13, depthOffset: 3.1 },
  { nx: -0.28, ny: 0.38, sizeFrac: 0.16, color: 0xe6bb84, opacity: 0.15, depthOffset: 2.5 },
  { nx: -0.38, ny: -0.02, sizeFrac: 0.09, color: 0xffcfa0, opacity: 0.17, depthOffset: 1.6 },
  { nx: -0.20, ny: 0.22, sizeFrac: 0.08, color: 0xe8c08d, opacity: 0.12, depthOffset: 2.0 },
  { nx: -0.46, ny: -0.18, sizeFrac: 0.18, color: 0xb98c53, opacity: 0.09, depthOffset: 2.9 },

  // Quiet center background transition
  { nx: -0.04, ny: 0.34, sizeFrac: 0.20, color: 0xc99a5b, opacity: 0.10, depthOffset: 3.2 },
  { nx: 0.08, ny: 0.14, sizeFrac: 0.075, color: 0xd9b07a, opacity: 0.09, depthOffset: 1.9 },
  { nx: -0.12, ny: -0.22, sizeFrac: 0.14, color: 0xa67e4d, opacity: 0.07, depthOffset: 2.8 },

  // Right shadowed side (faint deep-amber falloff — never bright, never neon)
  { nx: 0.28, ny: 0.30, sizeFrac: 0.15, color: 0x8f6e47, opacity: 0.07, depthOffset: 2.6 },
  { nx: 0.42, ny: 0.16, sizeFrac: 0.22, color: 0x73593a, opacity: 0.06, depthOffset: 3.3 },
  { nx: 0.36, ny: -0.14, sizeFrac: 0.10, color: 0x695136, opacity: 0.05, depthOffset: 2.1 },
];

/**
 * Generates one reusable pre-blurred optical aperture disc texture on an offscreen
 * canvas. Avoids live GPU/CSS blur filters completely for silky 60fps rendering.
 */
function createPreblurredBokehTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.56, 'rgba(255, 255, 255, 0.34)');
    grad.addColorStop(0.80, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface HeroBokehHandle {
  group: THREE.Group;
  layout: (visibleWidth: number, visibleHeight: number, centerY: number) => void;
  setOpacityScale: (scale: number) => void;
  dispose: () => void;
}

export function createHeroBokehLayer(): HeroBokehHandle {
  const group = new THREE.Group();
  const texture = createPreblurredBokehTexture();
  const materials: THREE.SpriteMaterial[] = [];
  const sprites: Array<{ sprite: THREE.Sprite; spec: BokehSpec }> = [];

  for (const spec of BOKEH_SPECS) {
    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: spec.color,
      transparent: true,
      opacity: spec.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const sprite = new THREE.Sprite(mat);
    group.add(sprite);
    materials.push(mat);
    sprites.push({ sprite, spec });
  }

  return {
    group,
    layout: (visibleWidth: number, visibleHeight: number, centerY: number) => {
      for (const { sprite, spec } of sprites) {
        const s = Math.max(0.8, visibleHeight * spec.sizeFrac);
        sprite.position.set(
          spec.nx * visibleWidth,
          centerY + spec.ny * visibleHeight,
          -spec.depthOffset,
        );
        sprite.scale.set(s, s, 1);
      }
    },
    setOpacityScale: (scale: number) => {
      const s = Math.max(0, Math.min(1, scale));
      for (let i = 0; i < sprites.length; i++) {
        materials[i].opacity = sprites[i].spec.opacity * s;
      }
    },
    dispose: () => {
      for (const m of materials) m.dispose();
      texture.dispose();
    },
  };
}
