import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, Layers } from 'lucide-react';
import { COMPONENT_CATALOG, createStandardTopology } from '../core/catalog';
import { generateMcpClientJson } from '../core/exporters';
import type { CameraPresetId } from '../core/types';
import { McpSceneCanvas } from '../scene/McpSceneCanvas';
import {
  evaluateHeroTimeline,
  getExplodedLayoutMode,
  HERO_COMPONENT_SPECS,
  type ExplodedGalleryMeta,
  type ProjectedComponentOverlay,
} from '../scene/heroExploded';

interface LandingPageProps {
  onOpenPlayground: (presetId?: string) => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'front', label: 'Elevation' },
  { id: 'top', label: 'Top Plan' },
  { id: 'detail', label: 'Router Detail' },
];

const FAQ_ITEMS = [
  {
    q: 'What is a 3D MCP server visualizer?',
    a: 'Monolith MCP renders Model Context Protocol architectures—hosts, protocol routers, tool servers, resource vaults, prompt registries, transports, guardrails, and evaluation probes—as interactive 3D hardware modules connected by live conduit paths on a spatial grid.',
  },
  {
    q: 'How do drag-and-drop testing and real-time packet tracing work?',
    a: 'Drag any component from the catalog directly onto the 3D floor plane (or click to place), connect nodes with conduit links, and execute JSON-RPC 2.0 requests such as tools/call, resources/read, or prompts/get. Requests traverse the shortest enabled graph path while validating input schemas and recording hop-by-hop latency.',
  },
  {
    q: 'Which configuration formats can I export from the playground?',
    a: 'Every edit in the 3D playground continuously updates four exportable formats: standard mcp.json client config, a runnable @modelcontextprotocol/sdk TypeScript scaffold (server.ts), a declarative YAML manifest (manifest.yaml), and an importable 3D topology snapshot (topology.json).',
  },
  {
    q: 'Does Monolith MCP run locally without external API keys?',
    a: 'Yes. Topology editing, JSON-RPC 2.0 protocol execution, schema validation, evaluation assertions, telemetry inspection, and configuration exports all execute deterministically in your browser with localStorage persistence.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenPlayground }) => {
  const heroTopology = useMemo(() => createStandardTopology(), []);
  const sampleMcpJson = useMemo(() => generateMcpClientJson(heroTopology), [heroTopology]);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [exploded, setExploded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [staticGalleryPage, setStaticGalleryPage] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [pinEnabled, setPinEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    return !reduced && window.innerHeight >= 520;
  });

  const heroTrackRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);
  const copyTextRef = useRef<HTMLDivElement>(null);
  const readOverviewRef = useRef<HTMLAnchorElement>(null);
  const controlsBarRef = useRef<HTMLDivElement>(null);
  const orbitHintRef = useRef<HTMLParagraphElement>(null);
  const closeupLineRef = useRef<HTMLParagraphElement>(null);
  const pageIndicatorRef = useRef<HTMLParagraphElement>(null);
  const compTitleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const partRootRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const partDotRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const partLineRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const partTextRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  // Re-evaluate pinning eligibility and layout width on viewport resize or reduced-motion change
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const check = () => {
      const reduced = mq?.matches ?? false;
      setReducedMotion(reduced);
      setViewportWidth(window.innerWidth);
      setPinEnabled(!reduced && window.innerHeight >= 520);
    };
    check();
    window.addEventListener('resize', check, { passive: true });
    mq?.addEventListener?.('change', check);
    return () => {
      window.removeEventListener('resize', check);
      mq?.removeEventListener?.('change', check);
    };
  }, []);

  // Direct-DOM positioning for all 8 component titles & internal part leader lines (zero React re-renders per frame)
  useEffect(() => {
    const hideAllOverlays = () => {
      for (const spec of HERO_COMPONENT_SPECS) {
        const titleEl = compTitleRefs.current[spec.nodeId];
        if (titleEl) {
          titleEl.style.opacity = '0';
          titleEl.style.visibility = 'hidden';
        }
        for (const pt of spec.parts) {
          const el = partRootRefs.current[`${spec.nodeId}:${pt.id}`];
          if (el) {
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
          }
        }
      }
      if (pageIndicatorRef.current) {
        pageIndicatorRef.current.style.opacity = '0';
        pageIndicatorRef.current.style.visibility = 'hidden';
      }
    };

    const handleOverlays = (ev: Event) => {
      const stage = stageRef.current;
      const detail = (ev as CustomEvent<{ overlays: ProjectedComponentOverlay[]; meta: ExplodedGalleryMeta }>).detail;
      if (!stage || !detail || !Array.isArray(detail.overlays) || detail.overlays.length === 0) {
        hideAllOverlays();
        return;
      }

      const stageW = stage.clientWidth;
      const stageH = stage.clientHeight;
      const { overlays, meta } = detail;
      const activeIds = new Set(overlays.map((o) => o.nodeId));

      // Hide any component whose node is not in the active slice
      for (const spec of HERO_COMPONENT_SPECS) {
        if (!activeIds.has(spec.nodeId)) {
          const tEl = compTitleRefs.current[spec.nodeId];
          if (tEl) {
            tEl.style.opacity = '0';
            tEl.style.visibility = 'hidden';
          }
          for (const pt of spec.parts) {
            const pEl = partRootRefs.current[`${spec.nodeId}:${pt.id}`];
            if (pEl) {
              pEl.style.opacity = '0';
              pEl.style.visibility = 'hidden';
            }
          }
        }
      }

      if (pageIndicatorRef.current) {
        if (meta.pageLabel && meta.opacity > 0.01) {
          pageIndicatorRef.current.textContent = meta.pageLabel;
          pageIndicatorRef.current.style.opacity = meta.opacity.toFixed(3);
          pageIndicatorRef.current.style.visibility = 'visible';
        } else {
          pageIndicatorRef.current.style.opacity = '0';
          pageIndicatorRef.current.style.visibility = 'hidden';
        }
      }

      for (const ov of overlays) {
        const isMatrix = ov.mode === 'matrix4x2';
        const isPaged = ov.mode === 'paged2x2';
        const isSingle = ov.mode === 'single';

        const minY = isSingle ? 62 : 70;
        const maxY = Math.max(minY + 40, stageH - (isSingle ? 28 : 12));
        const safeMarginX = isSingle ? 10 : isMatrix ? 8 : 14;
        const halfCell = isMatrix ? stageW / 8 : isPaged ? stageW / 4 : stageW / 2;
        const cellCenterX = ov.titleX;
        const cellMinX = Math.max(safeMarginX, cellCenterX - halfCell + (isMatrix ? 4 : 8));
        const cellMaxX = Math.min(stageW - safeMarginX, cellCenterX + halfCell - (isMatrix ? 4 : 8));

        const titleEl = compTitleRefs.current[ov.nodeId];
        if (titleEl) {
          if (ov.opacity <= 0.01) {
            titleEl.style.opacity = '0';
            titleEl.style.visibility = 'hidden';
          } else {
            const titleH = Math.max(28, titleEl.offsetHeight || 34);
            const clampedTitleY = Math.max(minY + titleH, Math.min(maxY - 20, ov.titleY));
            const titleW = Math.max(80, titleEl.offsetWidth || 120);
            const clampedTitleX = Math.max(safeMarginX + titleW * 0.5, Math.min(stageW - safeMarginX - titleW * 0.5, ov.titleX));
            titleEl.style.visibility = 'visible';
            titleEl.style.opacity = ov.opacity.toFixed(3);
            titleEl.style.transform = `translate3d(${clampedTitleX.toFixed(1)}px, ${clampedTitleY.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }

        const baseLineLen = isSingle ? 18 : isPaged ? 26 : stageW >= 1360 ? 18 : 12;
        const textGap = isSingle ? 5 : 4;

        for (const pt of ov.parts) {
          const root = partRootRefs.current[pt.key];
          const dot = partDotRefs.current[pt.key];
          const line = partLineRefs.current[pt.key];
          const text = partTextRefs.current[pt.key];
          if (!root || !dot || !line || !text) continue;

          if (pt.opacity <= 0.01) {
            root.style.opacity = '0';
            root.style.visibility = 'hidden';
            continue;
          }

          const clampedY = Math.max(minY + 12, Math.min(maxY, pt.anchorY));
          const clampedAnchorX = Math.max(cellMinX + 20, Math.min(cellMaxX - 20, pt.anchorX));
          const textWidth = Math.max(40, text.offsetWidth || 72);

          root.style.visibility = 'visible';
          root.style.opacity = pt.opacity.toFixed(3);
          root.style.transform = `translate3d(0, ${clampedY.toFixed(1)}px, 0)`;
          dot.style.left = `${clampedAnchorX.toFixed(1)}px`;

          if (pt.side === 'right') {
            const maxAvail = Math.max(6, cellMaxX - clampedAnchorX - textGap - textWidth);
            const lineLen = Math.max(5, Math.min(baseLineLen, maxAvail));
            const desiredTextX = clampedAnchorX + lineLen + textGap;
            const textX = Math.min(cellMaxX - textWidth, desiredTextX);
            line.style.left = `${clampedAnchorX.toFixed(1)}px`;
            line.style.width = `${Math.max(4, textX - textGap - clampedAnchorX).toFixed(1)}px`;
            text.style.left = `${textX.toFixed(1)}px`;
            text.style.textAlign = 'left';
          } else {
            const maxAvail = Math.max(6, clampedAnchorX - cellMinX - textGap - textWidth);
            const lineLen = Math.max(5, Math.min(baseLineLen, maxAvail));
            const desiredTextX = clampedAnchorX - lineLen - textGap - textWidth;
            const textX = Math.max(cellMinX, desiredTextX);
            const lineStartX = textX + textWidth + textGap;
            line.style.left = `${lineStartX.toFixed(1)}px`;
            line.style.width = `${Math.max(4, clampedAnchorX - lineStartX).toFixed(1)}px`;
            text.style.left = `${textX.toFixed(1)}px`;
            text.style.textAlign = 'right';
          }
        }
      }
    };

    window.addEventListener('monolith:exploded-overlays', handleOverlays);
    window.dispatchEvent(new Event('monolith:hero-scroll'));
    return () => {
      window.removeEventListener('monolith:exploded-overlays', handleOverlays);
    };
  }, [reducedMotion, pinEnabled, staticGalleryPage]);

  // Native scroll-driven camera & all-8 exploded view tracking (exact 1:1 with finger/wheel, zero auto-motion)
  useEffect(() => {
    const applyVisuals = (p: number) => {
      scrollProgressRef.current = p;
      const mode = getExplodedLayoutMode(window.innerWidth);
      const tl = evaluateHeroTimeline(p, mode, reducedMotion, staticGalleryPage);

      if (copyTextRef.current) {
        copyTextRef.current.style.opacity = tl.copyOpacity.toFixed(3);
        const shift = p < 0.5 ? -p * 14 : -(1 - p) * 14;
        copyTextRef.current.style.transform = `translate3d(0, ${(reducedMotion ? 0 : shift).toFixed(2)}px, 0)`;
      }
      if (readOverviewRef.current) {
        readOverviewRef.current.style.opacity = tl.copyOpacity.toFixed(3);
        readOverviewRef.current.style.pointerEvents = tl.copyOpacity < 0.05 ? 'none' : 'auto';
      }
      if (controlsBarRef.current) {
        controlsBarRef.current.style.opacity = tl.controlsOpacity.toFixed(3);
        controlsBarRef.current.style.pointerEvents = tl.controlsOpacity < 0.05 ? 'none' : 'auto';
      }
      if (orbitHintRef.current) {
        orbitHintRef.current.style.opacity = tl.controlsOpacity.toFixed(3);
      }
      if (closeupLineRef.current) {
        closeupLineRef.current.style.opacity = tl.closeupLineOpacity.toFixed(3);
        closeupLineRef.current.style.transform = `translate3d(0, ${((1 - tl.closeupLineOpacity) * 10).toFixed(2)}px, 0)`;
      }

      window.dispatchEvent(new Event('monolith:hero-scroll'));
    };

    const onScroll = () => {
      setScrolled(window.scrollY > 48);
      if (!pinEnabled || !heroTrackRef.current || !heroSectionRef.current) {
        applyVisuals(0);
        return;
      }
      const track = heroTrackRef.current;
      const section = heroSectionRef.current;
      const maxScroll = Math.max(1, track.offsetHeight - section.offsetHeight);
      const rect = track.getBoundingClientRect();
      const rawP = -rect.top / maxScroll;
      const p = Math.max(0, Math.min(1, rawP));
      applyVisuals(p);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pinEnabled, reducedMotion, staticGalleryPage]);

  const currentLayoutMode = getExplodedLayoutMode(viewportWidth);
  const staticMaxPage = currentLayoutMode === 'paged2x2' ? 1 : currentLayoutMode === 'single' ? HERO_COMPONENT_SPECS.length - 1 : 0;

  const selectPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-[#0C0B0A] text-[#F3ECE1]">
      {/* Strict 3-Zone Top Bar floating seamlessly over the full-bleed dark hero */}
      <header
        className={`fixed inset-x-0 top-0 z-30 transition-colors duration-300 ${
          scrolled ? 'border-b border-[#26221D] bg-[#0C0B0A]/92' : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-6 px-5 sm:h-16 sm:px-6 lg:px-10">
          <a href="#top" className="text-lg font-semibold tracking-tight text-[#F3ECE1] whitespace-nowrap shrink-0">
            Monolith MCP
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#C5BAA9] md:flex">
            <a href="#architecture" className="transition-colors hover:text-[#F3ECE1] whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#components" className="transition-colors hover:text-[#F3ECE1] whitespace-nowrap shrink-0">
              Components
            </a>
            <a href="#exports" className="transition-colors hover:text-[#F3ECE1] whitespace-nowrap shrink-0">
              Exports
            </a>
            <a href="#faq" className="transition-colors hover:text-[#F3ECE1] whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenPlayground()}
            className="inline-flex items-center gap-2 bg-[#C99A5B] px-4 py-2 text-xs font-semibold text-[#11100E] transition-colors hover:bg-[#D8AD72] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Playground
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="top">
        {/* Pinned Scroll Camera + All-8 Exploded Components Track — disabled on reduced motion or very short viewports */}
        <div
          ref={heroTrackRef}
          className={`relative w-full bg-[#0C0B0A] ${pinEnabled ? 'h-[720svh] sm:h-[560svh] lg:h-[500svh]' : ''}`}
        >
          <section
            ref={heroSectionRef}
            className={`${
              pinEnabled
                ? 'sticky top-0 flex h-[100svh] max-h-[960px] w-full flex-col overflow-hidden bg-[#0C0B0A]'
                : 'relative flex h-[100svh] min-h-[640px] max-h-[960px] w-full flex-col overflow-hidden bg-[#0C0B0A]'
            }`}
          >
            {/* Dedicated 3D Stage filling upper viewport seamlessly edge-to-edge */}
            <div ref={stageRef} className="relative min-h-0 flex-1 w-full">
              <div className="absolute inset-0">
                <McpSceneCanvas
                  nodes={heroTopology.nodes}
                  links={heroTopology.links}
                  cameraPreset={cameraPreset}
                  cameraTrigger={cameraTrigger}
                  explodedFactor={exploded ? 1 : 0}
                  showLabels={false}
                  isLandingHero
                  scrollProgressRef={scrollProgressRef}
                  forceStaticExploded={reducedMotion}
                  staticGalleryPage={staticGalleryPage}
                />
              </div>

              {/* Single warm light spill from upper left across both wall type and 3D product (no box, no neon) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 66% at 14% 12%, rgba(201, 154, 91, 0.16) 0%, rgba(201, 154, 91, 0.04) 46%, rgba(12, 11, 10, 0) 76%)',
                }}
              />

              {/* Right-side deep shadow falloff & vignette keeping focus on the lit left/center hardware */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(108deg, rgba(12, 11, 10, 0.08) 0%, rgba(12, 11, 10, 0.0) 44%, rgba(12, 11, 10, 0.56) 100%)',
                }}
              />

              {/* Gentle top-edge darkening strictly behind nav bar so wall letters remain vivid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-32 sm:h-40"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(12, 11, 10, 0.78) 0%, rgba(12, 11, 10, 0.34) 48%, rgba(12, 11, 10, 0) 100%)',
                }}
              />

              {/* Soft bottom melt into the calm row (#0C0B0A) with zero hard edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 sm:h-32"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(12, 11, 10, 0) 0%, rgba(12, 11, 10, 0.65) 68%, rgba(12, 11, 10, 1) 100%)',
                }}
              />

              {/* Close-up single true line from page — revealed calmly above the zoomed-in product */}
              {pinEnabled && (
                <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-6 text-center sm:top-20">
                  <p
                    ref={closeupLineRef}
                    style={{ opacity: 0 }}
                    className="text-base font-semibold tracking-tight text-[#F3ECE1] sm:text-xl lg:text-2xl"
                  >
                    14 spec-aligned MCP primitives.
                  </p>
                </div>
              )}

              {/* All-8 exploded component titles & thin leader-line part callouts (direct-DOM projected) */}
              <div
                aria-label="MCP architecture components exploded view"
                className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
              >
                {HERO_COMPONENT_SPECS.map((comp) => (
                  <React.Fragment key={comp.nodeId}>
                    <div
                      ref={(el) => {
                        compTitleRefs.current[comp.nodeId] = el;
                      }}
                      style={{ opacity: 0, visibility: 'hidden', top: 0, left: 0 }}
                      className="absolute flex flex-col items-center text-center whitespace-nowrap will-change-transform"
                    >
                      <span
                        style={{ textShadow: '0 1px 8px rgba(12, 11, 10, 0.94)' }}
                        className="text-[15px] leading-tight font-semibold tracking-[-0.01em] text-[#F3ECE1] sm:text-[14px] lg:text-[13px] xl:text-[14px]"
                      >
                        {comp.title}
                      </span>
                      <span className="mt-0.5 text-[11px] leading-none font-medium tracking-[0.06em] uppercase text-[#C99A5B]">
                        {comp.role}
                      </span>
                    </div>

                    {comp.parts.map((pt) => {
                      const key = `${comp.nodeId}:${pt.id}`;
                      return (
                        <div
                          key={key}
                          ref={(el) => {
                            partRootRefs.current[key] = el;
                          }}
                          style={{ opacity: 0, visibility: 'hidden', top: 0, left: 0 }}
                          className="absolute inset-x-0 h-0 will-change-transform"
                        >
                          <span
                            ref={(el) => {
                              partDotRefs.current[key] = el;
                            }}
                            aria-hidden="true"
                            className="absolute top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C99A5B]"
                          />
                          <span
                            ref={(el) => {
                              partLineRefs.current[key] = el;
                            }}
                            aria-hidden="true"
                            className="absolute top-0 h-px -translate-y-1/2 bg-[#F3ECE1]/55"
                          />
                          <span
                            ref={(el) => {
                              partTextRefs.current[key] = el;
                            }}
                            style={{ textShadow: '0 1px 8px rgba(12, 11, 10, 0.95), 0 0 16px rgba(12, 11, 10, 0.88)' }}
                            className="absolute top-0 -translate-y-1/2 text-[14px] leading-none font-medium tracking-[-0.01em] text-[#EAE1D3] whitespace-nowrap sm:text-[12.5px] lg:text-[11.5px] xl:text-[12px]"
                          >
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))}

                {/* Quiet bottom-center step label for paged tablet / single phone exploded views */}
                <p
                  ref={pageIndicatorRef}
                  style={{ opacity: 0, visibility: 'hidden' }}
                  className="absolute inset-x-0 bottom-2 text-center text-[12px] font-medium tracking-[0.06em] uppercase text-[#C99A5B] sm:bottom-3 sm:text-[13px]"
                />
              </div>

              {/* Minimal Previous / Next controls strictly for reduced-motion narrow screens (no pinning) */}
              {reducedMotion && staticMaxPage > 0 && (
                <div className="absolute right-4 bottom-8 z-20 flex items-center gap-2 sm:bottom-9">
                  <button
                    type="button"
                    onClick={() => setStaticGalleryPage((v) => Math.max(0, v - 1))}
                    disabled={staticGalleryPage === 0}
                    className="border border-[#3A332A] bg-[#110F0D]/92 px-3 py-1.5 text-xs font-medium text-[#F3ECE1] transition-colors hover:border-[#C99A5B] disabled:opacity-35 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaticGalleryPage((v) => Math.min(staticMaxPage, v + 1))}
                    disabled={staticGalleryPage >= staticMaxPage}
                    className="border border-[#3A332A] bg-[#110F0D]/92 px-3 py-1.5 text-xs font-medium text-[#F3ECE1] transition-colors hover:border-[#C99A5B] disabled:opacity-35 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}

              {/* Minimal Low-Key Camera Controls Bar anchored softly along bottom of stage */}
              <div
                ref={controlsBarRef}
                className="absolute bottom-2 left-1/2 z-10 flex max-w-[96vw] -translate-x-1/2 items-center gap-0.5 border border-[#2C2721] bg-[#110F0D]/92 p-1 sm:bottom-3 sm:gap-1"
              >
                {CAMERA_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectPreset(opt.id)}
                    className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:py-1.5 sm:text-xs ${
                      cameraPreset === opt.id
                        ? 'bg-[#C99A5B] text-[#11100E]'
                        : 'text-[#B7AC9C] hover:bg-[#1D1A16] hover:text-[#F3ECE1]'
                    }`}
                  >
                    {opt.id === 'detail' ? (
                      <>
                        <span className="sm:hidden">Detail</span>
                        <span className="hidden sm:inline">{opt.label}</span>
                      </>
                    ) : (
                      opt.label
                    )}
                  </button>
                ))}
                <span className="mx-0.5 h-4 w-px shrink-0 bg-[#2C2721]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  aria-pressed={exploded}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                    exploded
                      ? 'bg-[#C99A5B] text-[#11100E]'
                      : 'text-[#B7AC9C] hover:bg-[#1D1A16] hover:text-[#F3ECE1]'
                  }`}
                >
                  <Layers className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  {exploded ? 'Assembled' : 'Explode'}
                </button>
              </div>

              {/* Subtle bottom-right orbit hint */}
              <p
                ref={orbitHintRef}
                className="pointer-events-none absolute right-6 bottom-3.5 z-10 hidden text-xs text-[#9C9181] lg:block"
              >
                Drag to orbit · Scroll to zoom · Right-drag to pan
              </p>
            </div>

            {/* Calm editorial row directly under the product — small text fades on scroll, main button stays */}
            <div className="relative z-10 w-full shrink-0 bg-[#0C0B0A] px-5 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-5 lg:px-10 lg:pt-4 lg:pb-6">
              <div className="mx-auto flex max-w-[1360px] flex-col gap-2.5 sm:gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
                <div ref={copyTextRef} className="max-w-2xl">
                  <p className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#C99A5B] sm:text-xs">
                    Model Context Protocol · Spatial Studio
                  </p>
                  <h1 className="mt-1 text-[19px] font-semibold leading-[1.15] tracking-tight text-[#F3ECE1] sm:text-2xl lg:text-[30px]">
                    Visualize, test, and inspect MCP servers in 3D.
                  </h1>
                  <p className="mt-1 text-[11.5px] leading-snug text-[#B7AC9C] sm:mt-1.5 sm:text-[13px] sm:leading-relaxed">
                    Drag modular hosts, routers, tools, resources, prompts, and guardrails onto a spatial grid. Trace
                    real-time JSON-RPC packets, run eval assertions, inspect latency telemetry, and export production
                    configurations.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 shrink-0 lg:gap-5 lg:pb-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenPlayground()}
                    className="inline-flex items-center gap-2 bg-[#C99A5B] px-4 py-2 text-xs font-semibold text-[#11100E] transition-colors hover:bg-[#D8AD72] whitespace-nowrap shrink-0 cursor-pointer sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    Open Playground
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <a
                    ref={readOverviewRef}
                    href="#architecture"
                    className="text-xs font-medium text-[#F3ECE1] underline decoration-[#C99A5B]/70 underline-offset-4 transition-colors hover:decoration-[#F3ECE1] whitespace-nowrap shrink-0 sm:text-sm"
                  >
                    Read overview
                  </a>
                </div>
              </div>
            </div>

            {/* One-time ~1s slow light-up veil (automatically bypassed with prefers-reduced-motion) */}
            <div
              aria-hidden="true"
              className="hero-light-reveal pointer-events-none absolute inset-0 z-20 bg-[#080706]"
            />
          </section>
        </div>

        {/* When pinning is disabled (reduced motion or low window), show the calm close-up line right before Section 01 */}
        {!pinEnabled && (
          <div className="w-full bg-[#0C0B0A] px-6 py-8 text-center">
            <p className="text-lg font-semibold tracking-tight text-[#F3ECE1] sm:text-xl">
              14 spec-aligned MCP primitives.
            </p>
          </div>
        )}

        {/* Section 01: Architecture Pillars — seamlessly melts from hero #0C0B0A */}
        <section id="architecture" className="border-b border-[#221E1A] bg-[#0C0B0A] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-[#C99A5B]">01. Spatial Workflow</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F3ECE1] lg:text-4xl">
                  Built for protocol clarity before deployment.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#B7AC9C] lg:col-span-5">
                Inspect every boundary in your Model Context Protocol stack—from client session framing and policy
                guardrails to tool input schemas and response token footprints—inside one coherent workspace.
              </p>
            </div>

            <div className="mt-14 grid gap-x-10 gap-y-10 border-t border-[#26221D] pt-10 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs text-[#C99A5B]">01</p>
                <h3 className="mt-2 text-lg font-semibold text-[#F3ECE1]">Drag-and-drop topology</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B7AC9C]">
                  Place MCP hosts, routers, tools, resource vaults, prompt registries, and guardrails directly onto a
                  snapping 3D grid. Reposition units or rewire conduits without reloading the scene.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#C99A5B]">02</p>
                <h3 className="mt-2 text-lg font-semibold text-[#F3ECE1]">Real-time evals &amp; schemas</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B7AC9C]">
                  Run live JSON-RPC 2.0 requests and deterministic assertion suites against your active graph. Verify
                  routing through guardrails, missing-parameter error codes, and latency SLA budgets.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#C99A5B]">03</p>
                <h3 className="mt-2 text-lg font-semibold text-[#F3ECE1]">Telemetry &amp; clean exports</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B7AC9C]">
                  Trace hop-by-hop durations, byte sizes, and estimated token usage per request. Export verified stacks
                  to mcp.json, TypeScript SDK code, YAML manifests, or importable topology JSON.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Component Catalog Overview */}
        <section id="components" className="border-b border-[#221E1A] bg-[#110F0D] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium text-[#C99A5B]">02. Hardware Modules</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F3ECE1]">
                  {COMPONENT_CATALOG.length} spec-aligned MCP primitives.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenPlayground()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F3ECE1] underline decoration-[#C99A5B]/70 underline-offset-4 hover:decoration-[#F3ECE1] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try in playground
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-12 grid gap-px border border-[#26221D] bg-[#26221D] md:grid-cols-2 lg:grid-cols-4">
              {COMPONENT_CATALOG.map((item, idx) => (
                <article key={item.kind} className="flex flex-col bg-[#141210] p-6">
                  <div className="flex items-center justify-between text-xs text-[#B7AC9C]">
                    <span>{item.category}</span>
                    <span className="font-mono tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#F3ECE1]">{item.title}</h3>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-[#B7AC9C]">{item.description}</p>
                  <p className="mt-4 border-t border-[#26221D] pt-3 font-mono text-[11px] text-[#C99A5B]">
                    {item.specRef} · {item.defaultConfig.baseLatencyMs}ms
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 03: Exportable Configuration Preview */}
        <section id="exports" className="border-b border-[#221E1A] bg-[#0C0B0A] py-20 text-[#F3ECE1] lg:py-24">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-6 lg:grid-cols-12 lg:items-start lg:px-10">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#C99A5B]">03. Exportable Configurations</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F3ECE1]">
                From 3D canvas straight to production config.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#B7AC9C]">
                Every node added, wired, or tuned in the playground immediately compiles into clean configuration
                artifacts ready for Claude Desktop, Cursor, custom TypeScript SDK servers, or version-controlled
                infrastructure manifests.
              </p>

              <dl className="mt-8 space-y-4 border-t border-[#26221D] pt-6 text-sm">
                <div className="flex justify-between border-b border-[#1E1B17] pb-3">
                  <dt className="font-mono text-[#F3ECE1]">mcp.json</dt>
                  <dd className="text-[#B7AC9C]">Standard client server map</dd>
                </div>
                <div className="flex justify-between border-b border-[#1E1B17] pb-3">
                  <dt className="font-mono text-[#F3ECE1]">server.ts</dt>
                  <dd className="text-[#B7AC9C]">TypeScript SDK scaffold</dd>
                </div>
                <div className="flex justify-between border-b border-[#1E1B17] pb-3">
                  <dt className="font-mono text-[#F3ECE1]">manifest.yaml</dt>
                  <dd className="text-[#B7AC9C]">Declarative cluster spec</dd>
                </div>
                <div className="flex justify-between pb-1">
                  <dt className="font-mono text-[#F3ECE1]">topology.json</dt>
                  <dd className="text-[#B7AC9C]">Importable 3D layout &amp; evals</dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onOpenPlayground('enterprise-oauth-gateway')}
                  className="bg-[#C99A5B] px-4 py-2 text-xs font-semibold text-[#11100E] transition-colors hover:bg-[#D8AD72] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open OAuth Gateway
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlayground('agentic-memory-sampling')}
                  className="border border-[#3A332A] px-4 py-2 text-xs font-medium text-[#F3ECE1] transition-colors hover:border-[#C99A5B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Memory &amp; Sampling
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlayground('standard-cluster')}
                  className="border border-[#3A332A] px-4 py-2 text-xs font-medium text-[#F3ECE1] transition-colors hover:border-[#C99A5B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Standard Cluster
                </button>
              </div>
            </div>

            <div className="border border-[#26221D] bg-[#141210] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#26221D] px-5 py-3 text-xs text-[#C99A5B]">
                <span className="font-mono">mcp.json</span>
                <span>Generated live from cluster graph</span>
              </div>
              <pre className="max-h-[420px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#E9E0D2]">
                {sampleMcpJson}
              </pre>
            </div>
          </div>
        </section>

        {/* Section 04: SEO-Friendly FAQ */}
        <section id="faq" className="bg-[#110F0D] py-20 lg:py-24">
          <div className="mx-auto max-w-[920px] px-6 lg:px-10">
            <p className="text-xs font-medium text-[#C99A5B]">04. Reference</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F3ECE1]">Frequently asked questions</h2>

            <div className="mt-10 divide-y divide-[#26221D] border-y border-[#26221D]">
              {FAQ_ITEMS.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-medium text-[#F3ECE1]">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[#B7AC9C] transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#B7AC9C]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Dark Editorial Footer */}
      <footer className="border-t border-[#221E1A] bg-[#0C0B0A] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-10">
          <div>
            <p className="text-sm font-semibold text-[#F3ECE1]">Monolith MCP</p>
            <p className="mt-1 text-xs text-[#B7AC9C]">
              Interactive 3D Model Context Protocol server visualizer, evaluator, and config studio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#B7AC9C]">
            <a href="#architecture" className="hover:text-[#F3ECE1]">
              Architecture
            </a>
            <a href="#components" className="hover:text-[#F3ECE1]">
              Components
            </a>
            <a href="#exports" className="hover:text-[#F3ECE1]">
              Exports
            </a>
            <button
              type="button"
              onClick={() => onOpenPlayground()}
              className="text-[#F3ECE1] underline decoration-[#C99A5B]/70 underline-offset-4 hover:decoration-[#F3ECE1] cursor-pointer"
            >
              Open Playground
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
