import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { CameraPresetId, InteractionMode } from '../../core/types';
import { McpSceneCanvas, type DragPayload } from '../../scene/McpSceneCanvas';
import { ComponentsDrawer } from '../studio/ComponentsDrawer';
import { InspectorDrawer } from '../studio/InspectorDrawer';
import { Topology2DFallback } from '../studio/Topology2DFallback';

const CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
  { id: 'detail', label: 'Detail' },
];

export const StudioView: React.FC = () => {
  const {
    topology,
    validation,
    selectedNodeId,
    selectedNodeIds,
    selectNode,
    highlightedPath,
    errorNodeIds,
    activePackets,
    spans,
    notice,
    showNotice,
    addNodeFromPayload,
    moveNode,
    updateNode,
    updateNodeConfig,
    deleteNode,
    deleteLink,
    connectNodes,
    toggleLinkBreakpoint,
    groupSelectedNodes,
    executeSimulated,
    loadTemplate,
    runSuite,
    state,
    setActiveSection,
  } = useWorkspace();

  const studioRootRef = useRef<HTMLDivElement>(null);
  const [drawerTab, setDrawerTab] = useState<'components' | 'inspector'>('components');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [showMinimap, setShowMinimap] = useState(true);
  const [showIssues, setShowIssues] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [interactionMode, setInteractionMode] = useState<InteractionMode>('select');
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [explodedFactor, setExplodedFactor] = useState(0);
  const [showLabels, setShowLabels] = useState(true);

  const selectedNode = useMemo(
    () => topology.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [topology.nodes, selectedNodeId],
  );

  const triggerPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleSelect = (nodeId: string | null, additive?: boolean) => {
    selectNode(nodeId, additive);
    if (nodeId) {
      setDrawerTab('inspector');
      setDrawerOpen(true);
    }
  };

  const handleConnectClick = (targetNodeId: string) => {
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
    connectNodes(connectSourceId, targetNodeId);
    setConnectSourceId(null);
    setInteractionMode('select');
  };

  const toggleFullscreen = async () => {
    if (!studioRootRef.current) return;
    if (!document.fullscreenElement) {
      try {
        await studioRootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } catch {
        setIsFullscreen(false);
      }
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  const handleGroup = () => {
    groupSelectedNodes(`Cluster ${new Set(topology.nodes.map((n) => n.groupId).filter(Boolean)).size + 1}`);
  };

  const handleDrop = (payload: DragPayload, pos: { x: number; z: number }) => {
    addNodeFromPayload(payload, pos);
    setDrawerTab('inspector');
    setDrawerOpen(true);
  };

  const errCount = validation.issues.filter((i) => i.severity === 'error').length;
  const warnCount = validation.issues.filter((i) => i.severity === 'warning').length;

  return (
    <div ref={studioRootRef} className="relative flex h-full w-full overflow-hidden bg-[#F1EBE0]">
      {/* Main Viewport Area */}
      <div className="relative min-w-0 flex-1">
        {viewMode === '3d' ? (
          <McpSceneCanvas
            nodes={topology.nodes}
            links={topology.links}
            selectedNodeId={selectedNodeId}
            selectedNodeIds={selectedNodeIds}
            focusNodeId={selectedNodeId}
            linkStates={validation.linkStates}
            highlightedPath={highlightedPath}
            errorNodeIds={errorNodeIds}
            activePackets={activePackets}
            cameraPreset={cameraPreset}
            cameraTrigger={cameraTrigger}
            explodedFactor={explodedFactor}
            interactionMode={interactionMode}
            connectSourceId={connectSourceId}
            showLabels={showLabels}
            onSelectNode={handleSelect}
            onMoveNode={moveNode}
            onConnectNode={handleConnectClick}
            onDropComponent={handleDrop}
          />
        ) : (
          <Topology2DFallback
            nodes={topology.nodes}
            links={topology.links}
            validation={validation}
            selectedNodeIds={selectedNodeIds}
            highlightedPath={highlightedPath}
            onSelectNode={handleSelect}
            onToggleBreakpoint={toggleLinkBreakpoint}
          />
        )}

        {/* Top-left Context Notice & Validation Trigger */}
        <div className="pointer-events-auto absolute top-4 left-4 z-10 flex flex-wrap items-center gap-2">
          {(notice || interactionMode === 'connect') && (
            <div className="border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#111110]">
              {interactionMode === 'connect'
                ? connectSourceId
                  ? 'Link mode: click destination (Esc to cancel)'
                  : 'Link mode: click source node'
                : notice}
            </div>
          )}

          {validation.issues.length > 0 && (
            <button
              type="button"
              onClick={() => setShowIssues((v) => !v)}
              className="inline-flex items-center gap-1.5 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
            >
              <AlertTriangle
                className={`h-3.5 w-3.5 ${errCount > 0 ? 'text-[#8D3B2B]' : 'text-[#9B6A1F]'}`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] tabular-nums">
                {errCount > 0 ? `${errCount} err` : ''}{errCount > 0 && warnCount > 0 ? ' · ' : ''}{warnCount > 0 ? `${warnCount} warn` : ''}
              </span>
            </button>
          )}
        </div>

        {/* Validation Issues Drawer Popover */}
        {showIssues && validation.issues.length > 0 && (
          <div className="absolute top-14 left-4 z-20 w-[340px] max-w-[90vw] border border-[#D9CFC0] bg-[#FAF7F2] p-3">
            <div className="flex items-center justify-between border-b border-[#E2D9C9] pb-1.5">
              <p className="text-xs font-semibold text-[#111110]">Connection Validation</p>
              <button type="button" onClick={() => setShowIssues(false)} className="text-[11px] text-[#5C574F] cursor-pointer">Close</button>
            </div>
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
              {validation.issues.map((issue) => (
                <li key={issue.id} className="border border-[#E2D9C9] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px]">
                  <span className={issue.severity === 'error' ? 'font-semibold text-[#8D3B2B]' : 'font-semibold text-[#9B6A1F]'}>
                    {issue.severity.toUpperCase()} · {issue.code}
                  </span>
                  <p className="mt-0.5 text-[#5C574F]">{issue.message}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Top-right Studio Controls */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5">
          <div className="flex items-center border border-[#D9CFC0] bg-[#FAF7F2] p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-2 py-1 cursor-pointer ${viewMode === '3d' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F]'}`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-2 py-1 cursor-pointer ${viewMode === '2d' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F]'}`}
            >
              2D
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const suiteId = state.evalSuites[0]?.id ?? 'suite-default';
              runSuite(suiteId);
              setActiveSection('evals');
            }}
            className="inline-flex items-center gap-1 bg-[#111110] px-2.5 py-1.5 text-[11px] font-medium text-[#FAF7F2] hover:bg-[#2A2825] whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            Run Evals
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen studio'}
            className="hidden border border-[#D9CFC0] bg-[#FAF7F2] p-1.5 text-[#111110] hover:bg-[#ECE5D8] sm:inline-flex cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label={drawerOpen ? 'Hide inspector drawer' : 'Show inspector drawer'}
            className="border border-[#D9CFC0] bg-[#FAF7F2] p-1.5 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
          >
            {drawerOpen ? <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" /> : <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>

        {/* Compact Architectural Minimap (bottom-left above dock on desktop) */}
        {showMinimap && viewMode === '3d' && (
          <div className="absolute bottom-20 left-4 z-10 hidden border border-[#D9CFC0] bg-[#FAF7F2] p-1.5 md:block">
            <div className="mb-1 flex items-center justify-between gap-2 text-[9px] font-medium text-[#8A7A63]">
              <span>Minimap</span>
              <button type="button" onClick={() => setShowMinimap(false)} className="hover:text-[#111110] cursor-pointer">×</button>
            </div>
            <svg width="112" height="84" viewBox="-8 -6 16 12" className="block bg-[#ECE5D8]">
              {topology.links.map((l) => {
                const a = topology.nodes.find((n) => n.id === l.sourceId);
                const b = topology.nodes.find((n) => n.id === l.targetId);
                if (!a || !b) return null;
                return (
                  <line
                    key={l.id}
                    x1={a.position.x}
                    y1={a.position.z}
                    x2={b.position.x}
                    y2={b.position.z}
                    stroke={validation.linkStates[l.id] === 'error' ? '#8D3B2B' : '#8A7A63'}
                    strokeWidth="0.22"
                  />
                );
              })}
              {topology.nodes.map((n) => (
                <circle
                  key={n.id}
                  cx={n.position.x}
                  cy={n.position.z}
                  r={selectedNodeIds.includes(n.id) ? 0.62 : 0.45}
                  fill={selectedNodeIds.includes(n.id) ? '#111110' : validation.nodeStates[n.id] === 'error' ? '#8D3B2B' : '#FAF7F2'}
                  stroke="#111110"
                  strokeWidth="0.18"
                  className="cursor-pointer"
                  onClick={() => handleSelect(n.id)}
                />
              ))}
            </svg>
          </div>
        )}

        {/* Collapsible Single-Row Bottom Control Dock */}
        <div className="absolute bottom-4 left-1/2 z-10 flex max-w-[94vw] -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1 inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-0.5 text-[11px] font-medium text-[#5C574F] hover:text-[#111110] cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="h-3 w-3" aria-hidden="true" /> : <ChevronUp className="h-3 w-3" aria-hidden="true" />}
            {dockOpen ? 'Hide Controls' : 'Show Controls'}
          </button>

          {dockOpen && (
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5">
              <div className="flex shrink-0 items-center gap-0.5 bg-[#ECE5D8] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setInteractionMode('select');
                    setConnectSourceId(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    interactionMode === 'select' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F]'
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
                    interactionMode === 'connect' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#5C574F]'
                  }`}
                >
                  <Link2 className="h-3 w-3" aria-hidden="true" />
                  Link
                </button>
              </div>

              <div className="hidden shrink-0 items-center gap-0.5 sm:flex">
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => triggerPreset(preset.id)}
                    className={`px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      cameraPreset === preset.id ? 'bg-[#ECE5D8] text-[#111110]' : 'text-[#5C574F] hover:bg-[#ECE5D8]/60'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => triggerPreset('focus')}
                  disabled={!selectedNodeId}
                  title="Focus selected component"
                  aria-label="Focus selected component"
                  className="p-1 text-[#5C574F] hover:bg-[#ECE5D8] hover:text-[#111110] disabled:opacity-35 cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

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

              {selectedNodeIds.length >= 2 && (
                <button
                  type="button"
                  onClick={handleGroup}
                  title="Group selected nodes"
                  className="inline-flex shrink-0 items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus className="h-3 w-3" aria-hidden="true" />
                  Group ({selectedNodeIds.length})
                </button>
              )}

              {!showMinimap && viewMode === '3d' && (
                <button
                  type="button"
                  onClick={() => setShowMinimap(true)}
                  title="Show minimap"
                  aria-label="Show minimap"
                  className="hidden shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] p-1 text-[#111110] md:inline-flex cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                aria-label={showLabels ? 'Hide 3D labels' : 'Show 3D labels'}
                className="shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] p-1 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
              >
                {showLabels ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={() => loadTemplate('enterprise-oauth-gateway')}
                title="Load Enterprise OAuth Gateway"
                aria-label="Reset topology"
                className="shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] p-1 text-[#5C574F] hover:text-[#111110] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Dockable Components + Inspector Drawer */}
      {drawerOpen && (
        <aside className="absolute inset-x-0 bottom-0 z-20 flex h-[52vh] flex-col border-t border-[#D9CFC0] bg-[#FAF7F2] lg:static lg:h-full lg:w-[348px] lg:shrink-0 lg:border-t-0 lg:border-l">
          <div className="flex shrink-0 items-center gap-0.5 border-b border-[#D9CFC0] bg-[#ECE5D8] p-1">
            <button
              type="button"
              onClick={() => setDrawerTab('components')}
              className={`flex-1 py-1.5 text-xs font-medium cursor-pointer ${
                drawerTab === 'components' ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F]'
              }`}
            >
              Components
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('inspector')}
              className={`flex-1 py-1.5 text-xs font-medium cursor-pointer ${
                drawerTab === 'inspector' ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F]'
              }`}
            >
              Inspector
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            {drawerTab === 'components' ? (
              <ComponentsDrawer
                onAddComponent={(payload) => {
                  addNodeFromPayload(payload);
                  setDrawerTab('inspector');
                }}
              />
            ) : (
              <InspectorDrawer
                topology={topology}
                validation={validation}
                node={selectedNode}
                lastSpan={spans[0] ?? null}
                onUpdateNode={updateNode}
                onUpdateNodeConfig={updateNodeConfig}
                onDeleteNode={deleteNode}
                onDeleteLink={deleteLink}
                onToggleBreakpoint={toggleLinkBreakpoint}
                onStartConnectFrom={(id) => {
                  setInteractionMode('connect');
                  setConnectSourceId(id);
                }}
                onExecuteCall={(targetId, m, p) => executeSimulated(targetId, m, p)}
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
