import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Code2,
  Eye,
  EyeOff,
  Link2,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  PlusSquare,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  createNodeFromTemplate,
  createStandardTopology,
  getTemplateByKind,
  TOPOLOGY_PRESETS,
} from '../core/catalog';
import { evaluateCase, executeMcpCall, findNextOpenPosition, runEvalSuite } from '../core/mcpEngine';
import type {
  ActivePacket,
  CameraPresetId,
  EvalCase,
  EvalResult,
  InteractionMode,
  McpMethod,
  McpNode,
  McpTopology,
  StudioTab,
  TelemetrySpan,
} from '../core/types';
import { McpSceneCanvas, type DragPayload } from '../scene/McpSceneCanvas';
import { ComponentsDrawer } from './studio/ComponentsDrawer';
import { EvalsDrawer } from './studio/EvalsDrawer';
import { ExportDrawer } from './studio/ExportDrawer';
import { InspectorDrawer } from './studio/InspectorDrawer';
import { TelemetryDrawer } from './studio/TelemetryDrawer';

const STORAGE_KEY = 'monolith-mcp-topology-v1';

interface PlaygroundStudioProps {
  initialPresetId?: string;
  onBackToLanding: () => void;
}

const STUDIO_TABS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'components', label: 'Components', icon: PlusSquare },
  { id: 'inspector', label: 'Inspector', icon: Sliders },
  { id: 'evals', label: 'Evals', icon: ClipboardCheck },
  { id: 'telemetry', label: 'Telemetry', icon: Activity },
  { id: 'export', label: 'Export', icon: Code2 },
];

const CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
  { id: 'detail', label: 'Detail' },
];

function loadInitialTopology(presetId?: string): McpTopology {
  if (presetId) {
    const preset = TOPOLOGY_PRESETS.find((p) => p.id === presetId);
    if (preset) return preset.create();
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as McpTopology;
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.links) && parsed.nodes.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to deterministic preset
  }
  return createStandardTopology();
}

export const PlaygroundStudio: React.FC<PlaygroundStudioProps> = ({ initialPresetId, onBackToLanding }) => {
  const [topology, setTopology] = useState<McpTopology>(() => loadInitialTopology(initialPresetId));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    const init = loadInitialTopology(initialPresetId);
    return init.nodes.find((n) => n.kind === 'tool')?.id ?? init.nodes[0]?.id ?? null;
  });
  const [activeTab, setActiveTab] = useState<StudioTab>('components');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);

  const [interactionMode, setInteractionMode] = useState<InteractionMode>('select');
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [explodedFactor, setExplodedFactor] = useState(0);
  const [showLabels, setShowLabels] = useState(true);

  const [highlightedPath, setHighlightedPath] = useState<string[]>([]);
  const [errorNodeIds, setErrorNodeIds] = useState<string[]>([]);
  const [activePackets, setActivePackets] = useState<ActivePacket[]>([]);
  const [spans, setSpans] = useState<TelemetrySpan[]>([]);
  const [evalResults, setEvalResults] = useState<EvalResult[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const noticeTimerRef = useRef<number | null>(null);
  const packetCleanupRef = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  // Persist topology locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(topology));
    } catch {
      // Ignore storage quota errors
    }
  }, [topology]);

  // Seed one initial handshake telemetry span so Telemetry view isn't empty on first visit
  useEffect(() => {
    const router = topology.nodes.find((n) => n.kind === 'router') ?? topology.nodes[0];
    if (!router) return;
    const initSpan = executeMcpCall(topology, {
      targetNodeId: router.id,
      method: 'initialize',
      payload: { protocolVersion: '2025-03-26' },
    });
    setSpans([initSpan]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcut: H toggles HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (inInput) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setInteractionMode('select');
        setConnectSourceId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (packetCleanupRef.current) window.clearTimeout(packetCleanupRef.current);
    };
  }, []);

  const selectedNode = useMemo(
    () => topology.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [topology.nodes, selectedNodeId],
  );

  const enqueuePacket = useCallback((path: string[], status: 'ok' | 'error', durationMs = 1500) => {
    if (path.length < 2) return;
    const packet: ActivePacket = {
      id: `pkt-${performance.now()}-${Math.random().toString(36).slice(2, 5)}`,
      path,
      status,
      startedAt: performance.now(),
      durationMs,
      roundTrip: true,
    };
    setActivePackets((prev) => [...prev.slice(-8), packet]);
    if (packetCleanupRef.current) window.clearTimeout(packetCleanupRef.current);
    packetCleanupRef.current = window.setTimeout(() => {
      const now = performance.now();
      setActivePackets((prev) => prev.filter((p) => now - p.startedAt < p.durationMs + 200));
    }, durationMs + 300);
  }, []);

  const addNodeFromPayload = useCallback(
    (payload: DragPayload, dropPos?: { x: number; z: number }) => {
      const tpl = getTemplateByKind(payload.kind);
      const variant = payload.variantIndex !== undefined ? tpl.variants?.[payload.variantIndex] : undefined;
      const position = dropPos ?? findNextOpenPosition(topology.nodes, { x: 2, z: 2.5 });
      const newNode = createNodeFromTemplate(payload.kind, position, {
        name: variant?.name ?? tpl.title,
        subtitle: variant?.subtitle ?? tpl.defaultSubtitle,
        description: variant?.description ?? tpl.description,
        configPatch: variant?.configPatch,
      });

      // Auto-connect to nearest router/transport/host so newly added nodes are immediately testable
      const anchor =
        topology.nodes.find((n) => n.kind === 'router' && n.enabled) ??
        topology.nodes.find((n) => n.kind === 'transport' && n.enabled) ??
        topology.nodes.find((n) => n.kind === 'host' && n.enabled);

      setTopology((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
        links:
          anchor && anchor.id !== newNode.id
            ? [
                ...prev.links,
                {
                  id: `link-${Math.random().toString(36).slice(2, 7)}`,
                  sourceId: anchor.id,
                  targetId: newNode.id,
                  label: newNode.kind === 'tool' ? 'invoke' : newNode.kind === 'resource' ? 'read' : 'link',
                  protocol: newNode.config.transport,
                  enabled: true,
                },
              ]
            : prev.links,
        updatedAt: Date.now(),
      }));

      setSelectedNodeId(newNode.id);
      setActiveTab('inspector');
      setDrawerOpen(true);
      showNotice(`Placed ${newNode.name}${anchor ? ` linked to ${anchor.name}` : ''}`);
    },
    [topology.nodes, showNotice],
  );

  const handleMoveNode = useCallback((nodeId: string, pos: { x: number; z: number }) => {
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, position: pos } : n)),
      updatedAt: Date.now(),
    }));
  }, []);

  const handleSelectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    if (nodeId) {
      setActiveTab('inspector');
      setDrawerOpen(true);
    }
  }, []);

  const handleConnectClick = useCallback(
    (targetNodeId: string) => {
      if (!connectSourceId) {
        setConnectSourceId(targetNodeId);
        const src = topology.nodes.find((n) => n.id === targetNodeId);
        showNotice(`Select destination node to link from ${src?.name ?? targetNodeId}`);
        return;
      }
      if (connectSourceId === targetNodeId) {
        setConnectSourceId(null);
        return;
      }
      const exists = topology.links.some(
        (l) =>
          (l.sourceId === connectSourceId && l.targetId === targetNodeId) ||
          (l.sourceId === targetNodeId && l.targetId === connectSourceId),
      );
      if (!exists) {
        const dst = topology.nodes.find((n) => n.id === targetNodeId);
        setTopology((prev) => ({
          ...prev,
          links: [
            ...prev.links,
            {
              id: `link-${Math.random().toString(36).slice(2, 7)}`,
              sourceId: connectSourceId,
              targetId: targetNodeId,
              label: 'json-rpc',
              protocol: dst?.config.transport ?? 'streamable-http',
              enabled: true,
            },
          ],
          updatedAt: Date.now(),
        }));
        showNotice(`Linked to ${dst?.name ?? targetNodeId}`);
      } else {
        showNotice('Conduit link already exists between those nodes.');
      }
      setConnectSourceId(null);
      setInteractionMode('select');
    },
    [connectSourceId, topology.links, topology.nodes, showNotice],
  );

  const handleUpdateNode = useCallback((nodeId: string, patch: Partial<McpNode>) => {
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      updatedAt: Date.now(),
    }));
  }, []);

  const handleUpdateNodeConfig = useCallback((nodeId: string, patch: Partial<McpNode['config']>) => {
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, config: { ...n.config, ...patch } } : n)),
      updatedAt: Date.now(),
    }));
  }, []);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setTopology((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        links: prev.links.filter((l) => l.sourceId !== nodeId && l.targetId !== nodeId),
        updatedAt: Date.now(),
      }));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
      showNotice('Removed module from topology.');
    },
    [selectedNodeId, showNotice],
  );

  const handleDeleteLink = useCallback((linkId: string) => {
    setTopology((prev) => ({
      ...prev,
      links: prev.links.filter((l) => l.id !== linkId),
      updatedAt: Date.now(),
    }));
  }, []);

  const handleExecuteCall = useCallback(
    (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>): TelemetrySpan => {
      const span = executeMcpCall(topology, { targetNodeId, method, payload });
      setSpans((prev) => [span, ...prev].slice(0, 60));
      setHighlightedPath(span.path);
      setErrorNodeIds(span.status === 'error' ? [targetNodeId] : []);
      enqueuePacket(span.path, span.status, 1400);
      return span;
    },
    [topology, enqueuePacket],
  );

  const handleRunAllEvals = useCallback(() => {
    const { results, spans: evalSpans } = runEvalSuite(topology);
    setEvalResults(results);
    setSpans((prev) => [...evalSpans.reverse(), ...prev].slice(0, 60));
    const failingNodes = results.filter((r) => !r.passed).map((r) => r.path[r.path.length - 1]).filter(Boolean);
    setErrorNodeIds(failingNodes);
    const firstPath = evalSpans[0]?.path ?? [];
    setHighlightedPath(firstPath);
    evalSpans.slice(0, 4).forEach((s) => enqueuePacket(s.path, s.status, 1600));
    const passed = results.filter((r) => r.passed).length;
    setActiveTab('evals');
    setDrawerOpen(true);
    showNotice(`Eval suite complete: ${passed}/${results.length} passed`);
  }, [topology, enqueuePacket, showNotice]);

  const handleRunOneEval = useCallback(
    (evalCase: EvalCase) => {
      const { result, span } = evaluateCase(topology, evalCase);
      setEvalResults((prev) => [result, ...prev.filter((r) => r.evalId !== evalCase.id)]);
      setSpans((prev) => [span, ...prev].slice(0, 60));
      setHighlightedPath(span.path);
      setErrorNodeIds(result.passed ? [] : [evalCase.targetNodeId]);
      enqueuePacket(span.path, span.status, 1500);
    },
    [topology, enqueuePacket],
  );

  const handleLoadPreset = (presetId: string) => {
    const preset = TOPOLOGY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next = preset.create();
    setTopology(next);
    setSelectedNodeId(next.nodes.find((n) => n.kind === 'tool')?.id ?? next.nodes[0]?.id ?? null);
    setHighlightedPath([]);
    setErrorNodeIds([]);
    setEvalResults([]);
    showNotice(`Loaded ${preset.label}`);
  };

  const handleImportTopology = (next: McpTopology) => {
    setTopology(next);
    setSelectedNodeId(next.nodes[0]?.id ?? null);
    setHighlightedPath([]);
    setErrorNodeIds([]);
    setEvalResults([]);
    showNotice(`Imported ${next.name}`);
  };

  const triggerPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const startConnectFrom = (nodeId: string) => {
    setInteractionMode('connect');
    setConnectSourceId(nodeId);
    const node = topology.nodes.find((n) => n.id === nodeId);
    showNotice(`Click another node to connect from ${node?.name ?? nodeId}`);
  };

  const openTab = (tab: StudioTab) => {
    if (drawerOpen && activeTab === tab) {
      setDrawerOpen(false);
    } else {
      setActiveTab(tab);
      setDrawerOpen(true);
    }
  };

  const passedEvalCount = evalResults.filter((r) => r.passed).length;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F1EBE0] text-[#111110]">
      {/* Top Studio Bar */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#D9CFC0] bg-[#FAF7F2] px-4">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111110] hover:text-[#5C574F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Monolith MCP</span>
          </button>
          <span className="hidden h-4 w-px bg-[#D9CFC0] sm:block" aria-hidden="true" />
          <select
            aria-label="Load architecture preset"
            value={TOPOLOGY_PRESETS.some((p) => p.id === topology.id) ? topology.id : 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') handleLoadPreset(e.target.value);
            }}
            className="hidden border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#111110] sm:block"
          >
            {TOPOLOGY_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            {!TOPOLOGY_PRESETS.some((p) => p.id === topology.id) && (
              <option value="custom">{topology.name}</option>
            )}
          </select>
        </div>

        {/* Center Workbench Tabs */}
        <nav aria-label="Studio panels" className="hidden items-center gap-1 bg-[#ECE5D8] p-1 lg:flex">
          {STUDIO_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = drawerOpen && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => openTab(tab.id)}
                aria-pressed={isActive}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F] hover:text-[#111110]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
                {tab.id === 'telemetry' && spans.length > 0 && (
                  <span className="font-mono text-[10px] tabular-nums text-[#8A7A63]">{spans.length}</span>
                )}
                {tab.id === 'evals' && evalResults.length > 0 && (
                  <span className="font-mono text-[10px] tabular-nums text-[#8A7A63]">
                    {passedEvalCount}/{evalResults.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleRunAllEvals}
            className="inline-flex items-center gap-1.5 bg-[#111110] px-3 py-1.5 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#2A2825] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            Run Evals
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label={drawerOpen ? 'Hide side panel' : 'Show side panel'}
            className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
          >
            {drawerOpen ? <PanelRightClose className="h-4 w-4" aria-hidden="true" /> : <PanelRightOpen className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* 3D Playground Viewport */}
        <div className="relative min-w-0 flex-1">
          <McpSceneCanvas
            nodes={topology.nodes}
            links={topology.links}
            selectedNodeId={selectedNodeId}
            highlightedPath={highlightedPath}
            errorNodeIds={errorNodeIds}
            activePackets={activePackets}
            cameraPreset={cameraPreset}
            cameraTrigger={cameraTrigger}
            explodedFactor={explodedFactor}
            interactionMode={interactionMode}
            connectSourceId={connectSourceId}
            showLabels={showLabels}
            onSelectNode={handleSelectNode}
            onMoveNode={handleMoveNode}
            onConnectNode={handleConnectClick}
            onDropComponent={addNodeFromPayload}
          />

          {/* Compact Context Notice (top-left inside canvas) */}
          {(notice || interactionMode === 'connect') && (
            <div className="pointer-events-none absolute top-4 left-4 z-10 border border-[#D9CFC0] bg-[#FAF7F2]/95 px-3 py-1.5 text-xs font-medium text-[#111110]">
              {interactionMode === 'connect'
                ? connectSourceId
                  ? 'Link mode: click target node (Esc to cancel)'
                  : 'Link mode: click source node (Esc to cancel)'
                : notice}
            </div>
          )}

          {/* Subtle Topology Counts (top-right of canvas when unobstructed) */}
          <div className="pointer-events-none absolute top-4 right-4 z-10 hidden border border-[#D9CFC0] bg-[#FAF7F2]/92 px-3 py-1.5 font-mono text-[11px] tabular-nums text-[#5C574F] sm:block">
            {topology.nodes.length} nodes · {topology.links.length} links
          </div>

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-4 left-1/2 z-10 flex max-w-[94vw] -translate-x-1/2 flex-col items-center">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="mb-1 inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2]/96 px-3 py-0.5 text-[11px] font-medium text-[#5C574F] hover:text-[#111110] cursor-pointer"
            >
              {dockOpen ? <ChevronDown className="h-3 w-3" aria-hidden="true" /> : <ChevronUp className="h-3 w-3" aria-hidden="true" />}
              {dockOpen ? 'Hide Controls' : 'Show Controls'}
            </button>

            {dockOpen && (
              <div className="flex flex-nowrap items-center justify-center gap-1.5 overflow-x-auto border border-[#D9CFC0] bg-[#FAF7F2]/96 px-2.5 py-1.5">
                {/* Interaction Mode */}
                <div className="flex shrink-0 items-center gap-0.5 bg-[#ECE5D8] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInteractionMode('select');
                      setConnectSourceId(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      interactionMode === 'select' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F] hover:text-[#111110]'
                    }`}
                  >
                    <MousePointer2 className="h-3 w-3" aria-hidden="true" />
                    Move
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInteractionMode('connect');
                      setConnectSourceId(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      interactionMode === 'connect' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F] hover:text-[#111110]'
                    }`}
                  >
                    <Link2 className="h-3 w-3" aria-hidden="true" />
                    Link
                  </button>
                </div>

                <span className="hidden h-4 w-px shrink-0 bg-[#D9CFC0] sm:block" aria-hidden="true" />

                {/* Camera Presets */}
                <div className="flex shrink-0 items-center gap-0.5">
                  {CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => triggerPreset(preset.id)}
                      className={`px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        cameraPreset === preset.id
                          ? 'bg-[#ECE5D8] text-[#111110]'
                          : 'text-[#5C574F] hover:bg-[#ECE5D8]/60 hover:text-[#111110]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <span className="hidden h-4 w-px shrink-0 bg-[#D9CFC0] md:block" aria-hidden="true" />

                {/* Exploded View Slider */}
                <label className="hidden shrink-0 items-center gap-1.5 text-xs text-[#5C574F] md:flex">
                  <span>Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explodedFactor}
                    onChange={(e) => setExplodedFactor(Number(e.target.value))}
                    className="h-1 w-16 accent-[#111110]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  aria-label={showLabels ? 'Hide 3D labels' : 'Show 3D labels'}
                  title={showLabels ? 'Hide labels' : 'Show labels'}
                  className="shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] p-1 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
                >
                  {showLabels ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadPreset('standard-cluster')}
                  aria-label="Reset topology"
                  title="Reset to Standard Cluster"
                  className="shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] p-1 text-[#5C574F] hover:text-[#111110] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Dockable Workbench Drawer */}
        {drawerOpen && (
          <aside className="absolute inset-x-0 bottom-0 z-30 flex h-[54vh] flex-col border-t border-[#D9CFC0] bg-[#FAF7F2] lg:static lg:h-full lg:w-[360px] lg:shrink-0 lg:border-t-0 lg:border-l">
            {/* Mobile Tab Switcher */}
            <div className="flex items-center gap-0.5 overflow-x-auto border-b border-[#D9CFC0] bg-[#ECE5D8] p-1 lg:hidden">
              {STUDIO_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-hidden">
              {activeTab === 'components' && <ComponentsDrawer onAddComponent={(payload) => addNodeFromPayload(payload)} />}
              {activeTab === 'inspector' && (
                <InspectorDrawer
                  topology={topology}
                  node={selectedNode}
                  lastSpan={spans[0] ?? null}
                  onUpdateNode={handleUpdateNode}
                  onUpdateNodeConfig={handleUpdateNodeConfig}
                  onDeleteNode={handleDeleteNode}
                  onDeleteLink={handleDeleteLink}
                  onStartConnectFrom={startConnectFrom}
                  onExecuteCall={handleExecuteCall}
                />
              )}
              {activeTab === 'evals' && (
                <EvalsDrawer
                  topology={topology}
                  results={evalResults}
                  onRunAll={handleRunAllEvals}
                  onRunOne={handleRunOneEval}
                  onAddEval={(ev) => {
                    setTopology((prev) => ({ ...prev, evals: [...prev.evals, ev], updatedAt: Date.now() }));
                    showNotice(`Added eval "${ev.name}"`);
                  }}
                  onDeleteEval={(evalId) => {
                    setTopology((prev) => ({
                      ...prev,
                      evals: prev.evals.filter((e) => e.id !== evalId),
                      updatedAt: Date.now(),
                    }));
                    setEvalResults((prev) => prev.filter((r) => r.evalId !== evalId));
                  }}
                  onHighlightPath={(path) => {
                    setHighlightedPath(path);
                    enqueuePacket(path, 'ok', 1400);
                  }}
                />
              )}
              {activeTab === 'telemetry' && (
                <TelemetryDrawer
                  spans={spans}
                  onClearSpans={() => setSpans([])}
                  onHighlightPath={(path) => {
                    setHighlightedPath(path);
                    enqueuePacket(path, 'ok', 1400);
                  }}
                />
              )}
              {activeTab === 'export' && (
                <ExportDrawer topology={topology} onImportTopology={handleImportTopology} />
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
