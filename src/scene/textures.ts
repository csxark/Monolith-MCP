import * as THREE from 'three';

function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a warm travertine-beige architectural drafting plinth albedo texture
 * with subtle stone grain and crisp 0.5 / 1.0 unit grid rules.
 */
export function createPlinthColorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm sandstone-beige architectural travertine base for crisp contrast against white alabaster modules
  ctx.fillStyle = '#D8CEBC';
  ctx.fillRect(0, 0, size, size);

  const rand = createSeededRandom(4207);

  // Subtle horizontal travertine mineral striations
  for (let i = 0; i < 420; i++) {
    const y = rand() * size;
    const h = 1 + rand() * 3.5;
    const alpha = 0.03 + rand() * 0.045;
    ctx.fillStyle = rand() > 0.45 ? `rgba(128, 112, 90, ${alpha})` : `rgba(248, 242, 232, ${alpha * 1.15})`;
    ctx.fillRect(0, y, size, h);
  }

  // Fine stone aggregate flecks
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(98, 84, 65, 0.08)' : 'rgba(250, 246, 238, 0.09)';
    ctx.fillRect(x, y, r, r);
  }

  // Architectural drafting grid (subdivisions)
  const cells = 4;
  const step = size / cells;
  ctx.strokeStyle = 'rgba(17, 17, 16, 0.09)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Primary tile border rule
  ctx.strokeStyle = 'rgba(17, 17, 16, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  // Subtle corner crosshair registration marks
  ctx.fillStyle = 'rgba(17, 17, 16, 0.25)';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillRect(0, 0, 2, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable grayscale bump/roughness texture mimicking brushed anodized aluminum.
 */
export function createBrushedMetalBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(913);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = Math.floor(110 + rand() * 38);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a matte stone/ceramic micro-grain bump map.
 */
export function createCeramicBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(311);

  ctx.fillStyle = '#848484';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(110 + rand() * 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow disc texture so every module sits grounded on the plinth.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(28, 24, 19, 0.44)');
  grad.addColorStop(0.55, 'rgba(28, 24, 19, 0.16)');
  grad.addColorStop(1, 'rgba(28, 24, 19, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a sharp architectural floor plaque label texture placed beside each 3D MCP module.
 */
export function createNodeLabelTexture(
  title: string,
  subtitle: string,
  maxAnisotropy: number,
  options?: { selected?: boolean; disabled?: boolean; error?: boolean },
): THREE.CanvasTexture {
  const width = 512;
  const height = 112;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bg = options?.selected
    ? '#111110'
    : options?.error
      ? '#7A2F22'
      : options?.disabled
        ? '#E2DBD0'
        : '#FFFFFF';
  const fg = options?.selected || options?.error ? '#FFFFFF' : '#111110';
  const subFg = options?.selected || options?.error ? '#E0D6C6' : '#4A453E';
  const border = options?.selected ? '#111110' : options?.error ? '#7A2F22' : '#9B8E7A';

  ctx.fillStyle = bg;
  ctx.fillRect(2, 2, width - 4, height - 4);
  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, width - 5, height - 5);

  ctx.fillStyle = fg;
  ctx.font = '700 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clippedTitle = title.length > 22 ? `${title.slice(0, 21)}…` : title;
  ctx.fillText(clippedTitle, width / 2, 41);

  ctx.fillStyle = subFg;
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  const clippedSub = subtitle.length > 28 ? `${subtitle.slice(0, 27)}…` : subtitle;
  ctx.fillText(clippedSub, width / 2, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}
