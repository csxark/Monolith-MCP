export type ExplodedLayoutMode = 'matrix4x2' | 'paged2x2' | 'single';

export interface ExplodedPartLabelSpec {
  /** Key matching part.partGroup (or multi-group prefix such as 'bands' -> band0..2) */
  id: string;
  /** Real partGroup names in nodeBuilders.ts driven by this spec */
  groups: string[];
  /** Individual lift offsets aligned 1:1 with `groups` (allows clean fanning of rings/bands/cards/blades) */
  maxOffsetsY: number[];
  /** Concise plain honest label for this real 3D sub-assembly */
  label: string;
  /** Local Y midpoint relative to component base when assembled */
  anchorBaseY: number;
  /** Local horizontal radius so leader line dot hits the real edge of the part */
  anchorRadiusX: number;
  /** Left or right side of the component column */
  side: 'left' | 'right';
  /** 0 = lowest (opens last, closes first); highest = opens first, closes last */
  order: number;
}

export interface HeroComponentExplodedSpec {
  nodeId: string;
  title: string;
  role: string;
  /** Top height above plinth when fully exploded (for crisp title placement) */
  topHeight: number;
  /** Grid index 0..7 in data-flow order (Row 1: 0..3, Row 2: 4..7) */
  slotIndex: number;
  parts: ExplodedPartLabelSpec[];
}

export const HERO_COMPONENT_SPECS: HeroComponentExplodedSpec[] = [
  {
    nodeId: 'host-primary',
    title: 'Claude Desktop',
    role: 'Host',
    topHeight: 3.68,
    slotIndex: 0,
    parts: [
      { id: 'brassRail', groups: ['brassRail'], maxOffsetsY: [1.55], label: 'Crown rail', anchorBaseY: 1.97, anchorRadiusX: 0.42, side: 'right', order: 4 },
      { id: 'crown', groups: ['crown'], maxOffsetsY: [1.20], label: 'Top cap', anchorBaseY: 1.85, anchorRadiusX: 0.54, side: 'left', order: 3 },
      { id: 'visor', groups: ['visor'], maxOffsetsY: [1.32], label: 'Optical visor', anchorBaseY: 1.15, anchorRadiusX: 0.30, side: 'right', order: 2 },
      { id: 'bezel', groups: ['bezel'], maxOffsetsY: [0.68], label: 'Front bezel', anchorBaseY: 1.04, anchorRadiusX: 0.42, side: 'left', order: 1 },
      { id: 'tower', groups: ['tower'], maxOffsetsY: [0.28], label: 'Main tower', anchorBaseY: 0.98, anchorRadiusX: 0.52, side: 'right', order: 0 },
    ],
  },
  {
    nodeId: 'transport-edge',
    title: 'Streamable HTTP',
    role: 'Transport',
    topHeight: 3.26,
    slotIndex: 1,
    parts: [
      { id: 'lintel', groups: ['lintel'], maxOffsetsY: [1.58], label: 'Top bridge', anchorBaseY: 1.48, anchorRadiusX: 0.62, side: 'right', order: 3 },
      { id: 'pane', groups: ['pane'], maxOffsetsY: [1.34], label: 'Glass pane', anchorBaseY: 0.77, anchorRadiusX: 0.30, side: 'left', order: 2 },
      { id: 'collars', groups: ['collars'], maxOffsetsY: [0.72], label: 'Brass collars', anchorBaseY: 0.71, anchorRadiusX: 0.58, side: 'right', order: 1 },
      { id: 'pillars', groups: ['pillars'], maxOffsetsY: [0.26], label: 'Twin pillars', anchorBaseY: 0.75, anchorRadiusX: 0.58, side: 'left', order: 0 },
    ],
  },
  {
    nodeId: 'router-core',
    title: 'MCP Client Hub',
    role: 'Router',
    topHeight: 3.86,
    slotIndex: 2,
    parts: [
      { id: 'lens', groups: ['lens'], maxOffsetsY: [2.38], label: 'Top lens', anchorBaseY: 1.39, anchorRadiusX: 0.36, side: 'right', order: 4 },
      { id: 'cap', groups: ['cap'], maxOffsetsY: [2.02], label: 'Top cover', anchorBaseY: 1.30, anchorRadiusX: 0.56, side: 'left', order: 3 },
      { id: 'rings', groups: ['rings'], maxOffsetsY: [1.88], label: 'Connector rings', anchorBaseY: 0.81, anchorRadiusX: 0.53, side: 'right', order: 2 },
      { id: 'core', groups: ['core'], maxOffsetsY: [0.85], label: 'Core drum', anchorBaseY: 0.81, anchorRadiusX: 0.54, side: 'left', order: 1 },
      { id: 'collar', groups: ['collar'], maxOffsetsY: [0.36], label: 'Base collar', anchorBaseY: 0.28, anchorRadiusX: 0.74, side: 'right', order: 0 },
    ],
  },
  {
    nodeId: 'eval-suite',
    title: 'MCP Inspector',
    role: 'Inspector',
    topHeight: 3.78,
    slotIndex: 3,
    parts: [
      { id: 'disc', groups: ['disc'], maxOffsetsY: [2.26], label: 'Top disc', anchorBaseY: 1.41, anchorRadiusX: 0.26, side: 'right', order: 3 },
      { id: 'reticle', groups: ['reticle'], maxOffsetsY: [1.86], label: 'Reticle ring', anchorBaseY: 1.39, anchorRadiusX: 0.48, side: 'left', order: 2 },
      { id: 'plumb', groups: ['plumb'], maxOffsetsY: [1.48], label: 'Center column', anchorBaseY: 0.81, anchorRadiusX: 0.14, side: 'right', order: 1 },
      { id: 'struts', groups: ['struts'], maxOffsetsY: [0.28], label: 'Tripod struts', anchorBaseY: 0.71, anchorRadiusX: 0.44, side: 'left', order: 0 },
    ],
  },
  {
    nodeId: 'guardrail-policy',
    title: 'Schema Guard',
    role: 'Guardrail',
    topHeight: 3.68,
    slotIndex: 4,
    parts: [
      { id: 'cap', groups: ['cap'], maxOffsetsY: [2.08], label: 'Top cap', anchorBaseY: 1.45, anchorRadiusX: 0.42, side: 'right', order: 4 },
      { id: 'baffleTop', groups: ['baffleTop'], maxOffsetsY: [1.82], label: 'Upper collar', anchorBaseY: 1.15, anchorRadiusX: 0.56, side: 'left', order: 3 },
      { id: 'ring', groups: ['ring'], maxOffsetsY: [1.72], label: 'Sensor ring', anchorBaseY: 0.78, anchorRadiusX: 0.54, side: 'right', order: 2 },
      { id: 'pylon', groups: ['pylon'], maxOffsetsY: [0.78], label: 'Shield pylon', anchorBaseY: 0.78, anchorRadiusX: 0.52, side: 'left', order: 1 },
      { id: 'baffleBot', groups: ['baffleBot'], maxOffsetsY: [0.22], label: 'Lower collar', anchorBaseY: 0.41, anchorRadiusX: 0.56, side: 'right', order: 0 },
    ],
  },
  {
    nodeId: 'resource-docs',
    title: 'Spec Vault',
    role: 'Resource',
    topHeight: 3.55,
    slotIndex: 5,
    parts: [
      { id: 'cap', groups: ['cap'], maxOffsetsY: [1.96], label: 'Pressure cap', anchorBaseY: 1.47, anchorRadiusX: 0.24, side: 'right', order: 3 },
      { id: 'bands', groups: ['band0', 'band1', 'band2'], maxOffsetsY: [1.90, 1.86, 1.82], label: 'Lock bands', anchorBaseY: 0.75, anchorRadiusX: 0.52, side: 'left', order: 2 },
      { id: 'slit', groups: ['slit'], maxOffsetsY: [0.85], label: 'Sight window', anchorBaseY: 0.75, anchorRadiusX: 0.14, side: 'right', order: 1 },
      { id: 'silo', groups: ['silo'], maxOffsetsY: [0.28], label: 'Vault silo', anchorBaseY: 0.82, anchorRadiusX: 0.48, side: 'left', order: 0 },
    ],
  },
  {
    nodeId: 'prompt-triage',
    title: 'Triage Prompt',
    role: 'Prompt',
    topHeight: 3.20,
    slotIndex: 6,
    parts: [
      { id: 'cards', groups: ['card0', 'card1', 'card2'], maxOffsetsY: [1.32, 1.52, 1.72], label: 'Index plates', anchorBaseY: 1.13, anchorRadiusX: 0.44, side: 'right', order: 2 },
      { id: 'clasp', groups: ['clasp'], maxOffsetsY: [0.86], label: 'Binding bar', anchorBaseY: 0.93, anchorRadiusX: 0.48, side: 'left', order: 1 },
      { id: 'spine', groups: ['spine'], maxOffsetsY: [0.34], label: 'Base spine', anchorBaseY: 0.55, anchorRadiusX: 0.48, side: 'right', order: 0 },
    ],
  },
  {
    nodeId: 'tool-filesystem',
    title: 'Filesystem Tool',
    role: 'Tool',
    topHeight: 3.45,
    slotIndex: 7,
    parts: [
      { id: 'rails', groups: ['rails'], maxOffsetsY: [2.02], label: 'Side rails', anchorBaseY: 1.29, anchorRadiusX: 0.56, side: 'right', order: 2 },
      { id: 'blades', groups: ['blade0', 'blade1', 'blade2', 'blade3'], maxOffsetsY: [1.48, 1.60, 1.72, 1.84], label: 'Tool blades', anchorBaseY: 0.68, anchorRadiusX: 0.56, side: 'left', order: 1 },
      { id: 'chassis', groups: ['chassis'], maxOffsetsY: [0.28], label: 'Rack frame', anchorBaseY: 0.66, anchorRadiusX: 0.64, side: 'right', order: 0 },
    ],
  },
];

export interface ProjectedExplodedPartOverlay {
  key: string;
  label: string;
  anchorX: number;
  anchorY: number;
  side: 'left' | 'right';
  opacity: number;
}

export interface ProjectedComponentOverlay {
  nodeId: string;
  title: string;
  role: string;
  titleX: number;
  titleY: number;
  opacity: number;
  mode: ExplodedLayoutMode;
  parts: ProjectedExplodedPartOverlay[];
}

export interface ExplodedGalleryMeta {
  mode: ExplodedLayoutMode;
  pageLabel: string;
  opacity: number;
}

export function getExplodedLayoutMode(viewportWidth: number): ExplodedLayoutMode {
  if (viewportWidth >= 1024) return 'matrix4x2';
  if (viewportWidth >= 640) return 'paged2x2';
  return 'single';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Computes lift (0..1) and label opacity (0..1) for a part inside a component's
 * normalized exploded phase t (0..1):
 *  - [0.00, 0.34]: parts open sequentially, top part first
 *  - [0.28, 0.40]: thin leader lines & labels fade in
 *  - [0.40, 0.68]: calm hold
 *  - [0.64, 0.74]: labels fade out cleanly
 *  - [0.68, 1.00]: parts close sequentially, lowest part first
 */
export function evaluatePartWithinPhase(
  order: number,
  maxOrder: number,
  localT: number,
  forceStaticOpen = false,
): { lift: number; labelOpacity: number } {
  if (forceStaticOpen) {
    return { lift: 1, labelOpacity: 1 };
  }
  const c = clamp01(localT);
  const count = Math.max(1, maxOrder + 1);
  // Top part opens first
  const openIdx = maxOrder - order;
  const openStart = (openIdx / count) * 0.18;
  const openEnd = openStart + 0.16;
  const openFrac = smoothstep((c - openStart) / Math.max(0.01, openEnd - openStart));

  // Lowest part closes first
  const closeStart = 0.68 + (order / count) * 0.16;
  const closeEnd = closeStart + 0.16;
  const closeFrac = smoothstep((c - closeStart) / Math.max(0.01, closeEnd - closeStart));

  const lift = clamp01(openFrac * (1 - closeFrac));

  const labelIn = clamp01((c - (openStart + 0.12)) / 0.08);
  const labelOut = clamp01((c - 0.64) / 0.08);
  const labelOpacity = clamp01(labelIn * (1 - labelOut));

  return { lift, labelOpacity };
}

/**
 * Evaluates hero scroll timeline across the full pinned track:
 *  - [0.00, 0.30]: camera move in + wordmark & copy fade + close-up line reveal
 *  - [0.30, 0.38]: close-up line fades + camera pulls back to drafting front view
 *  - [0.38, 0.46]: all 8 components glide smoothly into clean grid arrangement
 *  - [0.46, 0.86]: exploded phase (all 8 together on desktop, 2x2 pages on tablet, 1-by-1 on phone)
 *  - [0.86, 0.94]: components glide smoothly back home to their connected cluster
 *  - [0.94, 1.00]: camera returns to exact start overview with wordmark, copy & button
 */
export function evaluateHeroTimeline(
  p: number,
  mode: ExplodedLayoutMode,
  forceStaticOpen = false,
  staticPageIndex = 0,
) {
  if (forceStaticOpen) {
    const activePage =
      mode === 'paged2x2' ? Math.max(0, Math.min(1, staticPageIndex)) :
      mode === 'single' ? Math.max(0, Math.min(HERO_COMPONENT_SPECS.length - 1, staticPageIndex)) :
      0;
    const activeSet = new Set<string>();
    if (mode === 'matrix4x2') {
      for (const spec of HERO_COMPONENT_SPECS) activeSet.add(spec.nodeId);
    } else if (mode === 'paged2x2') {
      const start = activePage * 4;
      for (let i = start; i < start + 4; i++) activeSet.add(HERO_COMPONENT_SPECS[i].nodeId);
    } else {
      activeSet.add(HERO_COMPONENT_SPECS[activePage].nodeId);
    }

    return {
      wordmarkOpacity: 0,
      copyOpacity: 1,
      controlsOpacity: 0,
      closeupLineOpacity: 0,
      zoomMix: 0,
      galleryCamMix: 1,
      layoutMix: 1,
      linksVisible: false,
      inExplodedGallery: true,
      activeSet,
      activePage,
      localPhaseT: 0.5,
      titleOpacity: 1,
      pageLabel:
        mode === 'paged2x2'
          ? activePage === 0
            ? '01–04 / 08 · Core & Inspection'
            : '05–08 / 08 · Security & Primitives'
          : mode === 'single'
            ? `${String(activePage + 1).padStart(2, '0')} / 08 · ${HERO_COMPONENT_SPECS[activePage].role}`
            : '',
      pageLabelOpacity: mode === 'matrix4x2' ? 0 : 1,
    };
  }

  const c = clamp01(p);
  const zoomIn = smoothstep(c / 0.28);
  const pullBack = smoothstep((c - 0.30) / 0.08);
  const returnStartMix = smoothstep((c - 0.93) / 0.065);

  const wmFadeOut = 1 - clamp01((c - 0.025) / 0.11);
  const wmFadeBackIn = clamp01((c - 0.94) / 0.055);
  const wordmarkOpacity = Math.max(wmFadeOut, wmFadeBackIn);

  const copyOut = 1 - clamp01((c - 0.025) / 0.11);
  const copyBack = clamp01((c - 0.94) / 0.055);
  const copyOpacity = Math.max(copyOut, copyBack);

  const controlsOut = 1 - clamp01((c - 0.025) / 0.09);
  const controlsBack = clamp01((c - 0.945) / 0.05);
  const controlsOpacity = Math.max(controlsOut, controlsBack);

  const lineIn = clamp01((c - 0.18) / 0.08);
  const lineOut = clamp01((c - 0.30) / 0.05);
  const closeupLineOpacity = clamp01(lineIn * (1 - lineOut));

  const zoomMix = zoomIn * (1 - pullBack);
  const galleryCamMix = pullBack * (1 - returnStartMix);

  // Smooth layout spread into drafting grid and glide back to connected cluster
  const spreadIn = smoothstep((c - 0.36) / 0.10);
  const spreadOut = smoothstep((c - 0.86) / 0.08);
  const layoutMix = clamp01(spreadIn * (1 - spreadOut));
  const inExplodedGallery = c > 0.36 && c < 0.94;
  const linksVisible = layoutMix < 0.05;

  // Determine active component set & normalized local phase within [0.46, 0.86]
  const activeSet = new Set<string>();
  let activePage = 0;
  let localPhaseT = 0;
  let titleOpacity = 0;
  let pageLabel = '';
  let pageLabelOpacity = 0;

  if (c >= 0.44 && c <= 0.88) {
    const seqT = clamp01((c - 0.46) / 0.40);
    if (mode === 'matrix4x2') {
      for (const spec of HERO_COMPONENT_SPECS) activeSet.add(spec.nodeId);
      localPhaseT = seqT;
      const tIn = clamp01((c - 0.45) / 0.06);
      const tOut = clamp01((c - 0.81) / 0.05);
      titleOpacity = clamp01(tIn * (1 - tOut));
    } else if (mode === 'paged2x2') {
      activePage = seqT < 0.5 ? 0 : 1;
      const start = activePage * 4;
      for (let i = start; i < start + 4; i++) activeSet.add(HERO_COMPONENT_SPECS[i].nodeId);
      localPhaseT = activePage === 0 ? seqT / 0.5 : (seqT - 0.5) / 0.5;
      const tIn = clamp01(localPhaseT / 0.14);
      const tOut = clamp01((localPhaseT - 0.86) / 0.14);
      titleOpacity = clamp01(tIn * (1 - tOut));
      pageLabel = activePage === 0 ? '01–04 / 08 · Core & Inspection' : '05–08 / 08 · Security & Primitives';
      pageLabelOpacity = titleOpacity;
    } else {
      const n = HERO_COMPONENT_SPECS.length;
      const scaled = Math.min(n - 0.0001, seqT * n);
      activePage = Math.floor(scaled);
      localPhaseT = scaled - activePage;
      activeSet.add(HERO_COMPONENT_SPECS[activePage].nodeId);
      const tIn = clamp01(localPhaseT / 0.14);
      const tOut = clamp01((localPhaseT - 0.86) / 0.14);
      titleOpacity = clamp01(tIn * (1 - tOut));
      pageLabel = `${String(activePage + 1).padStart(2, '0')} / 08 · ${HERO_COMPONENT_SPECS[activePage].role}`;
      pageLabelOpacity = clamp01((c - 0.46) / 0.03) * (1 - clamp01((c - 0.84) / 0.04));
    }
  } else if (inExplodedGallery) {
    // While gliding in/out between cluster and grid, keep all 8 visible
    for (const spec of HERO_COMPONENT_SPECS) activeSet.add(spec.nodeId);
  }

  return {
    wordmarkOpacity,
    copyOpacity,
    controlsOpacity,
    closeupLineOpacity,
    zoomMix,
    galleryCamMix,
    layoutMix,
    linksVisible,
    inExplodedGallery,
    activeSet,
    activePage,
    localPhaseT,
    titleOpacity,
    pageLabel,
    pageLabelOpacity,
  };
}
