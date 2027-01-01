import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createNodeFromTemplate, getTemplateByKind } from '../core/catalog';
import {
  buildDebugSession,
  createLogsFromSpan,
  executeLiveProxyCall,
  executeMcpCall,
  findNextOpenPosition,
  runNamedEvalSuite,
} from '../core/mcpEngine';
import {
  loadPlatformStateSync,
  savePlatformStateSync,
  type PersistedPlatformState,
} from '../core/storage';
import { ARCHITECTURE_TEMPLATES } from '../core/templates';
import type {
  ActivePacket,
  AppSection,
  DebugSession,
  DocSlug,
  EvalCase,
  EvalRun,
  EvalSuite,
  FaultType,
  LogEntry,
  McpMethod,
  McpNode,
  McpNodeKind,
  McpProject,
  McpTopology,
  OAuthProfile,
  RegistryEntry,
  SavedRequest,
  TelemetrySpan,
  TopologyValidationReport,
  Workspace,
} from '../core/types';
import { validateTopology } from '../core/validator';

interface AddPayload {
  kind: McpNodeKind;
  variantIndex?: number;
  customEntry?: RegistryEntry;
}

interface WorkspaceContextValue {
  state: PersistedPlatformState;
  activeWorkspace: Workspace;
  activeProject: McpProject;
  topology: McpTopology;
  validation: TopologyValidationReport;
  activeSection: AppSection;
  setActiveSection: (section: AppSection) => void;
  activeDocSlug: DocSlug;
  setActiveDocSlug: (slug: DocSlug) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean | ((p: boolean) => boolean)) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;

  selectedNodeId: string | null;
  selectedNodeIds: string[];
  selectNode: (nodeId: string | null, additive?: boolean) => void;
  clearSelection: () => void;

  highlightedPath: string[];
  setHighlightedPath: (path: string[]) => void;
  errorNodeIds: string[];
  setErrorNodeIds: (ids: string[]) => void;
  activePackets: ActivePacket[];
  enqueuePacket: (path: string[], status: 'ok' | 'error', durationMs?: number) => void;

  spans: TelemetrySpan[];
  logs: LogEntry[];
  clearTelemetry: () => void;
  activeDebugSession: DebugSession | null;
  setActiveDebugSession: (session: DebugSession | null) => void;
  startDebugSession: (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>, fault: FaultType) => DebugSession;
  stepDebugSession: () => void;
  resumeDebugSession: () => void;
  toggleLinkBreakpoint: (linkId: string) => void;

  notice: string | null;
  showNotice: (msg: string) => void;

  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;

  // Topology mutations
  addNodeFromPayload: (payload: AddPayload, dropPos?: { x: number; z: number }) => McpNode;
  moveNode: (nodeId: string, pos: { x: number; z: number }) => void;
  updateNode: (nodeId: string, patch: Partial<McpNode>) => void;
  updateNodeConfig: (nodeId: string, patch: Partial<McpNode['config']>) => void;
  deleteNode: (nodeId: string) => void;
  deleteLink: (linkId: string) => void;
  connectNodes: (sourceId: string, targetId: string, label?: string) => void;
  groupSelectedNodes: (groupName: string) => void;
  importTopology: (next: McpTopology) => void;
  loadTemplate: (templateId: string) => void;

  // Execution & Evals
  executeSimulated: (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>, fault?: FaultType) => TelemetrySpan;
  executeLive: (targetNodeId: string, endpointUrl: string, method: McpMethod, payload: Record<string, unknown>, headers?: Record<string, string>) => Promise<TelemetrySpan>;
  saveRequest: (req: Omit<SavedRequest, 'id' | 'createdAt'>) => void;
  deleteSavedRequest: (id: string) => void;
  runSuite: (suiteId: string) => EvalRun;
  createSuite: (name: string, description: string) => void;
  addCaseToSuite: (suiteId: string, evalCase: EvalCase) => void;
  deleteCaseFromSuite: (suiteId: string, caseId: string) => void;

  // Registry & Security
  addCustomRegistryEntry: (entry: RegistryEntry) => void;
  deleteCustomRegistryEntry: (id: string) => void;
  updateOAuthProfile: (patch: Partial<OAuthProfile>) => void;

  // Workspaces / Projects / Versions
  createWorkspace: (name: string) => void;
  switchWorkspace: (workspaceId: string) => void;
  createProject: (name: string, templateId?: string) => void;
  switchProject: (projectId: string) => void;
  renameActiveProject: (name: string) => void;
  duplicateActiveProject: () => void;
  saveVersionSnapshot: (label: string) => void;
  restoreVersionSnapshot: (versionId: string) => void;
  importPlatformBundle: (next: PersistedPlatformState) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function resolveInitialSection(): AppSection {
  if (typeof window === 'undefined') return 'overview';
  const params = new URLSearchParams(window.location.search);
  const sec = params.get('section') as AppSection | null;
  if (params.get('autostart') === '1' || params.get('view') === 'playground') return 'studio';
  if (sec) return sec;
  return 'overview';
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedPlatformState>(() => loadPlatformStateSync());
  const [activeSection, setActiveSection] = useState<AppSection>(() => resolveInitialSection());
  const [activeDocSlug, setActiveDocSlug] = useState<DocSlug>('mcp-playground');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeWorkspace = useMemo(
    () => state.workspaces.find((w) => w.id === state.activeWorkspaceId) ?? state.workspaces[0],
    [state.workspaces, state.activeWorkspaceId],
  );
  const activeProject = useMemo(
    () => activeWorkspace.projects.find((p) => p.id === activeWorkspace.activeProjectId) ?? activeWorkspace.projects[0],
    [activeWorkspace],
  );
  const topology = activeProject.topology;

  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>(() => {
    const firstTool = topology.nodes.find((n) => n.kind === 'tool')?.id ?? topology.nodes[0]?.id;
    return firstTool ? [firstTool] : [];
  });
  const selectedNodeId = selectedNodeIds[selectedNodeIds.length - 1] ?? null;

  const [undoStack, setUndoStack] = useState<McpTopology[]>([]);
  const [redoStack, setRedoStack] = useState<McpTopology[]>([]);

  const [highlightedPath, setHighlightedPath] = useState<string[]>([]);
  const [errorNodeIds, setErrorNodeIds] = useState<string[]>([]);
  const [activePackets, setActivePackets] = useState<ActivePacket[]>([]);
  const [spans, setSpans] = useState<TelemetrySpan[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [activeDebugSession, setActiveDebugSession] = useState<DebugSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const noticeTimerRef = useRef<number | null>(null);
  const packetCleanupRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  // Persist to cloud-ready localStorage adapter
  useEffect(() => {
    savePlatformStateSync(state);
  }, [state]);

  // Seed one real handshake trace on mount so Observability starts populated
  useEffect(() => {
    const router = topology.nodes.find((n) => n.kind === 'router') ?? topology.nodes[0];
    if (!router) return;
    const initSpan = executeMcpCall(topology, {
      targetNodeId: router.id,
      method: 'initialize',
      payload: { protocolVersion: '2025-03-26', clientInfo: { name: 'monolith-studio', version: '2.0.0' } },
    });
    setSpans([initSpan]);
    setLogs(createLogsFromSpan(initSpan));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validation = useMemo(() => validateTopology(topology), [topology]);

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

  const appendActivity = useCallback((proj: McpProject, message: string): McpProject => {
    return {
      ...proj,
      activity: [{ id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, timestamp: Date.now(), message }, ...proj.activity].slice(0, 40),
    };
  }, []);

  const mutateActiveTopology = useCallback(
    (updater: (prev: McpTopology) => McpTopology, activityMsg?: string, pushUndo = true) => {
      setState((prev) => {
        const ws = prev.workspaces.find((w) => w.id === prev.activeWorkspaceId) ?? prev.workspaces[0];
        const proj = ws.projects.find((p) => p.id === ws.activeProjectId) ?? ws.projects[0];
        if (pushUndo) {
          setUndoStack((st) => [...st.slice(-24), structuredClone(proj.topology)]);
          setRedoStack([]);
        }
        const nextTopo = { ...updater(proj.topology), updatedAt: Date.now() };
        let nextProj: McpProject = {
          ...proj,
          topology: nextTopo,
          updatedAt: Date.now(),
        };
        if (activityMsg) nextProj = appendActivity(nextProj, activityMsg);
        const nextWs: Workspace = {
          ...ws,
          projects: ws.projects.map((p) => (p.id === proj.id ? nextProj : p)),
        };
        return {
          ...prev,
          workspaces: prev.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
        };
      });
    },
    [appendActivity],
  );

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevTopo = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-24), structuredClone(topology)]);
    mutateActiveTopology(() => prevTopo, 'Undid last topology change', false);
    showNotice('Undid last change');
  }, [undoStack, topology, mutateActiveTopology, showNotice]);

  const redo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextTopo = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-24), structuredClone(topology)]);
    mutateActiveTopology(() => nextTopo, 'Redid topology change', false);
    showNotice('Redid change');
  }, [redoStack, topology, mutateActiveTopology, showNotice]);

  const selectNode = useCallback((nodeId: string | null, additive = false) => {
    if (!nodeId) {
      setSelectedNodeIds([]);
      return;
    }
    setSelectedNodeIds((prev) => {
      if (!additive) return [nodeId];
      return prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId];
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedNodeIds([]), []);

  const addNodeFromPayload = useCallback(
    (payload: AddPayload, dropPos?: { x: number; z: number }) => {
      const tpl = getTemplateByKind(payload.kind);
      const variant = payload.variantIndex !== undefined ? tpl.variants?.[payload.variantIndex] : undefined;
      const custom = payload.customEntry;
      const pos = dropPos ?? findNextOpenPosition(topology.nodes, { x: 2, z: 2.5 });
      const newNode = createNodeFromTemplate(payload.kind, pos, {
        name: custom?.name ?? variant?.name ?? tpl.title,
        subtitle: custom?.subtitle ?? variant?.subtitle ?? tpl.defaultSubtitle,
        description: custom?.description ?? variant?.description ?? tpl.description,
        configPatch: custom?.configPatch ?? variant?.configPatch,
      });

      const anchor =
        topology.nodes.find((n) => n.kind === 'router' && n.enabled) ??
        topology.nodes.find((n) => n.kind === 'transport' && n.enabled) ??
        topology.nodes.find((n) => n.kind === 'host' && n.enabled);

      mutateActiveTopology(
        (prev) => ({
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
                    direction: 'bidirectional',
                  },
                ]
              : prev.links,
        }),
        `Added ${newNode.name}`,
      );
      setSelectedNodeIds([newNode.id]);
      showNotice(`Placed ${newNode.name}${anchor ? ` linked to ${anchor.name}` : ''}`);
      return newNode;
    },
    [topology.nodes, mutateActiveTopology, showNotice],
  );

  const moveNode = useCallback(
    (nodeId: string, pos: { x: number; z: number }) => {
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, position: pos } : n)),
        }),
        undefined,
        true,
      );
    },
    [mutateActiveTopology],
  );

  const updateNode = useCallback(
    (nodeId: string, patch: Partial<McpNode>) => {
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
        }),
        patch.name ? `Updated node "${patch.name}"` : undefined,
      );
    },
    [mutateActiveTopology],
  );

  const updateNodeConfig = useCallback(
    (nodeId: string, patch: Partial<McpNode['config']>) => {
      mutateActiveTopology((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, config: { ...n.config, ...patch } } : n)),
      }));
    },
    [mutateActiveTopology],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.filter((n) => n.id !== nodeId),
          links: prev.links.filter((l) => l.sourceId !== nodeId && l.targetId !== nodeId),
        }),
        'Removed component from topology',
      );
      setSelectedNodeIds((prev) => prev.filter((id) => id !== nodeId));
      showNotice('Removed module from topology.');
    },
    [mutateActiveTopology, showNotice],
  );

  const deleteLink = useCallback(
    (linkId: string) => {
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          links: prev.links.filter((l) => l.id !== linkId),
        }),
        'Removed connection',
      );
    },
    [mutateActiveTopology],
  );

  const connectNodes = useCallback(
    (sourceId: string, targetId: string, label = 'json-rpc') => {
      if (sourceId === targetId) return;
      const exists = topology.links.some(
        (l) =>
          (l.sourceId === sourceId && l.targetId === targetId) ||
          (l.sourceId === targetId && l.targetId === sourceId),
      );
      if (exists) {
        showNotice('Connection already exists between those components.');
        return;
      }
      const dst = topology.nodes.find((n) => n.id === targetId);
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          links: [
            ...prev.links,
            {
              id: `link-${Math.random().toString(36).slice(2, 7)}`,
              sourceId,
              targetId,
              label,
              protocol: dst?.config.transport ?? 'streamable-http',
              enabled: true,
              direction: 'bidirectional',
            },
          ],
        }),
        `Connected ${topology.nodes.find((n) => n.id === sourceId)?.name ?? sourceId} → ${dst?.name ?? targetId}`,
      );
      showNotice(`Linked to ${dst?.name ?? targetId}`);
    },
    [topology.links, topology.nodes, mutateActiveTopology, showNotice],
  );

  const groupSelectedNodes = useCallback(
    (groupName: string) => {
      if (selectedNodeIds.length < 2) {
        showNotice('Select 2 or more nodes (Shift+Click) to create a group.');
        return;
      }
      const set = new Set(selectedNodeIds);
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => (set.has(n.id) ? { ...n, groupId: groupName.trim() || 'Cluster' } : n)),
        }),
        `Grouped ${selectedNodeIds.length} nodes as "${groupName}"`,
      );
      showNotice(`Grouped ${selectedNodeIds.length} nodes into "${groupName}"`);
    },
    [selectedNodeIds, mutateActiveTopology, showNotice],
  );

  const recordSpan = useCallback((span: TelemetrySpan, targetNodeId: string, method: McpMethod, payload: Record<string, unknown>) => {
    setSpans((prev) => [span, ...prev].slice(0, 100));
    setLogs((prev) => [...createLogsFromSpan(span), ...prev].slice(0, 250));
    setHighlightedPath(span.path);
    setErrorNodeIds(span.status === 'error' ? [targetNodeId] : []);
    enqueuePacket(span.path, span.status, 1400);
    setState((prev) => ({
      ...prev,
      requestHistory: [
        {
          id: `hist-${span.id}`,
          timestamp: span.timestamp,
          targetNodeId,
          targetNodeName: span.targetNodeName,
          method,
          payload,
          source: span.source ?? 'simulated',
          status: span.status,
          durationMs: span.durationMs,
          spanId: span.id,
        },
        ...prev.requestHistory,
      ].slice(0, 60),
    }));
  }, [enqueuePacket]);

  const executeSimulated = useCallback(
    (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>, fault: FaultType = 'none'): TelemetrySpan => {
      const span = executeMcpCall(topology, { targetNodeId, method, payload, fault });
      recordSpan(span, targetNodeId, method, payload);
      return span;
    },
    [topology, recordSpan],
  );

  const executeLive = useCallback(
    async (
      targetNodeId: string,
      endpointUrl: string,
      method: McpMethod,
      payload: Record<string, unknown>,
      headers?: Record<string, string>,
    ): Promise<TelemetrySpan> => {
      const span = await executeLiveProxyCall(topology, { targetNodeId, endpointUrl, method, payload, headers });
      recordSpan(span, targetNodeId, method, payload);
      return span;
    },
    [topology, recordSpan],
  );

  const startDebugSession = useCallback(
    (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>, fault: FaultType): DebugSession => {
      const session = buildDebugSession(topology, { targetNodeId, method, payload, fault });
      setActiveDebugSession(session);
      setState((prev) => ({ ...prev, debugSessions: [session, ...prev.debugSessions].slice(0, 20) }));
      if (session.span) {
        recordSpan(session.span, targetNodeId, method, payload);
      }
      return session;
    },
    [topology, recordSpan],
  );

  const stepDebugSession = useCallback(() => {
    setActiveDebugSession((prev) => {
      if (!prev || prev.stages.length === 0) return prev;
      const nextCursor = Math.min(prev.stages.length - 1, prev.cursor + 1);
      const stages = prev.stages.map((s, idx) => {
        if (idx < nextCursor) return { ...s, status: s.errorMessage && idx === prev.stages.length - 2 ? 'error' as const : 'completed' as const };
        if (idx === nextCursor) {
          return {
            ...s,
            status: s.breakpointHit ? 'paused' as const : s.errorMessage ? 'error' as const : 'completed' as const,
          };
        }
        return s;
      });
      const hitBp = stages[nextCursor]?.breakpointHit;
      const isEnd = nextCursor === stages.length - 1;
      setHighlightedPath(stages.slice(0, nextCursor + 1).map((s) => s.nodeId));
      return {
        ...prev,
        cursor: nextCursor,
        stages,
        status: hitBp && !isEnd ? 'paused' : isEnd ? (prev.span?.status === 'error' ? 'error' : 'completed') : 'running',
      };
    });
  }, []);

  const resumeDebugSession = useCallback(() => {
    setActiveDebugSession((prev) => {
      if (!prev) return prev;
      const stages = prev.stages.map((s) => ({
        ...s,
        status: s.errorMessage ? 'error' as const : 'completed' as const,
      }));
      return {
        ...prev,
        cursor: Math.max(0, stages.length - 1),
        stages,
        status: prev.span?.status === 'error' ? 'error' : 'completed',
      };
    });
  }, []);

  const toggleLinkBreakpoint = useCallback(
    (linkId: string) => {
      mutateActiveTopology(
        (prev) => ({
          ...prev,
          links: prev.links.map((l) => (l.id === linkId ? { ...l, breakpoint: !l.breakpoint } : l)),
        }),
        'Toggled link breakpoint',
        false,
      );
    },
    [mutateActiveTopology],
  );

  const saveRequest = useCallback(
    (req: Omit<SavedRequest, 'id' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        savedRequests: [{ ...req, id: `saved-${Date.now()}`, createdAt: Date.now() }, ...prev.savedRequests],
      }));
      showNotice(`Saved request "${req.name}"`);
    },
    [showNotice],
  );

  const deleteSavedRequest = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedRequests: prev.savedRequests.filter((r) => r.id !== id),
    }));
  }, []);

  const runSuite = useCallback(
    (suiteId: string): EvalRun => {
      const suite = state.evalSuites.find((s) => s.id === suiteId);
      const cases = suite?.cases.length ? suite.cases : topology.evals;
      const name = suite?.name ?? `${topology.name} Eval Suite`;
      const { run, spans: evalSpans } = runNamedEvalSuite(topology, suiteId, name, cases);
      setState((prev) => ({ ...prev, evalRuns: [run, ...prev.evalRuns].slice(0, 30) }));
      setSpans((prev) => [...evalSpans.reverse(), ...prev].slice(0, 100));
      setLogs((prev) => [...evalSpans.flatMap(createLogsFromSpan), ...prev].slice(0, 250));
      const failing = run.results.filter((r) => !r.passed).map((r) => r.path[r.path.length - 1]).filter(Boolean);
      setErrorNodeIds(failing);
      if (evalSpans[0]) {
        setHighlightedPath(evalSpans[0].path);
        evalSpans.slice(0, 4).forEach((s) => enqueuePacket(s.path, s.status, 1500));
      }
      showNotice(`Eval run complete: ${run.metrics.passed}/${run.metrics.total} passed (P95 ${run.metrics.p95LatencyMs}ms)`);
      return run;
    },
    [state.evalSuites, topology, enqueuePacket, showNotice],
  );

  const createSuite = useCallback(
    (name: string, description: string) => {
      const next: EvalSuite = {
        id: `suite-${Date.now()}`,
        name: name.trim() || 'Custom Evaluation Suite',
        description: description.trim() || 'Custom MCP regression suite.',
        cases: [],
        updatedAt: Date.now(),
      };
      setState((prev) => ({ ...prev, evalSuites: [next, ...prev.evalSuites] }));
      showNotice(`Created suite "${next.name}"`);
    },
    [showNotice],
  );

  const addCaseToSuite = useCallback(
    (suiteId: string, evalCase: EvalCase) => {
      setState((prev) => ({
        ...prev,
        evalSuites: prev.evalSuites.map((s) =>
          s.id === suiteId ? { ...s, cases: [...s.cases, evalCase], updatedAt: Date.now() } : s,
        ),
      }));
      mutateActiveTopology((prev) => ({ ...prev, evals: [...prev.evals, evalCase] }), `Added eval "${evalCase.name}"`, false);
      showNotice(`Added test case "${evalCase.name}"`);
    },
    [mutateActiveTopology, showNotice],
  );

  const deleteCaseFromSuite = useCallback((suiteId: string, caseId: string) => {
    setState((prev) => ({
      ...prev,
      evalSuites: prev.evalSuites.map((s) =>
        s.id === suiteId ? { ...s, cases: s.cases.filter((c) => c.id !== caseId), updatedAt: Date.now() } : s,
      ),
    }));
  }, []);

  const addCustomRegistryEntry = useCallback(
    (entry: RegistryEntry) => {
      setState((prev) => ({
        ...prev,
        customRegistry: [entry, ...prev.customRegistry],
      }));
      showNotice(`Saved custom server "${entry.name}" (marked unverified)`);
    },
    [showNotice],
  );

  const deleteCustomRegistryEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customRegistry: prev.customRegistry.filter((r) => r.id !== id),
    }));
  }, []);

  const updateOAuthProfile = useCallback((patch: Partial<OAuthProfile>) => {
    setState((prev) => ({
      ...prev,
      oauthProfile: { ...prev.oauthProfile, ...patch },
    }));
  }, []);

  const loadTemplate = useCallback(
    (templateId: string) => {
      const tpl = ARCHITECTURE_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      const next = tpl.create();
      mutateActiveTopology(() => next, `Loaded template "${tpl.label}"`);
      setState((prev) => ({
        ...prev,
        evalSuites: prev.evalSuites.map((s, idx) =>
          idx === 0 ? { ...s, cases: structuredClone(next.evals), updatedAt: Date.now() } : s,
        ),
      }));
      setSelectedNodeIds([next.nodes.find((n) => n.kind === 'tool')?.id ?? next.nodes[0]?.id].filter(Boolean) as string[]);
      setHighlightedPath([]);
      setErrorNodeIds([]);
      showNotice(`Loaded template: ${tpl.label}`);
    },
    [mutateActiveTopology, showNotice],
  );

  const importTopology = useCallback(
    (next: McpTopology) => {
      mutateActiveTopology(() => next, `Imported topology "${next.name}"`);
      setSelectedNodeIds(next.nodes[0] ? [next.nodes[0].id] : []);
      setHighlightedPath([]);
      setErrorNodeIds([]);
      showNotice(`Imported ${next.name}`);
    },
    [mutateActiveTopology, showNotice],
  );

  const createWorkspace = useCallback(
    (name: string) => {
      const base = ARCHITECTURE_TEMPLATES[0].create();
      const proj: McpProject = {
        id: `proj-${Date.now()}`,
        name: base.name,
        description: base.description,
        topology: base,
        versions: [{ id: `ver-${Date.now()}`, label: 'Initial', savedAt: Date.now(), topology: structuredClone(base) }],
        activity: [{ id: `act-${Date.now()}`, timestamp: Date.now(), message: `Created workspace "${name}"` }],
        updatedAt: Date.now(),
      };
      const ws: Workspace = {
        id: `ws-${Date.now()}`,
        name: name.trim() || 'New Workspace',
        activeProjectId: proj.id,
        projects: [proj],
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        activeWorkspaceId: ws.id,
        workspaces: [...prev.workspaces, ws],
      }));
      showNotice(`Created workspace "${ws.name}"`);
    },
    [showNotice],
  );

  const switchWorkspace = useCallback((workspaceId: string) => {
    setState((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
  }, []);

  const createProject = useCallback(
    (name: string, templateId?: string) => {
      const tpl = ARCHITECTURE_TEMPLATES.find((t) => t.id === templateId) ?? ARCHITECTURE_TEMPLATES[0];
      const base = tpl.create();
      const nextTopo: McpTopology = { ...base, id: `proj-topo-${Date.now()}`, name: name.trim() || tpl.label };
      const proj: McpProject = {
        id: `proj-${Date.now()}`,
        name: nextTopo.name,
        description: nextTopo.description,
        topology: nextTopo,
        versions: [{ id: `ver-${Date.now()}`, label: 'v1.0', savedAt: Date.now(), topology: structuredClone(nextTopo) }],
        activity: [{ id: `act-${Date.now()}`, timestamp: Date.now(), message: `Created project "${nextTopo.name}"` }],
        updatedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === prev.activeWorkspaceId
            ? { ...w, activeProjectId: proj.id, projects: [...w.projects, proj] }
            : w,
        ),
      }));
      showNotice(`Created project "${proj.name}"`);
    },
    [showNotice],
  );

  const switchProject = useCallback((projectId: string) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: projectId } : w,
      ),
    }));
  }, []);

  const renameActiveProject = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === prev.activeWorkspaceId
          ? {
              ...w,
              projects: w.projects.map((p) =>
                p.id === w.activeProjectId
                  ? { ...p, name: clean, topology: { ...p.topology, name: clean }, updatedAt: Date.now() }
                  : p,
              ),
            }
          : w,
      ),
    }));
  }, []);

  const duplicateActiveProject = useCallback(() => {
    const copy: McpProject = {
      ...structuredClone(activeProject),
      id: `proj-${Date.now()}`,
      name: `${activeProject.name} (Copy)`,
      updatedAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === prev.activeWorkspaceId
          ? { ...w, activeProjectId: copy.id, projects: [...w.projects, copy] }
          : w,
      ),
    }));
    showNotice(`Duplicated project as "${copy.name}"`);
  }, [activeProject, showNotice]);

  const saveVersionSnapshot = useCallback(
    (label: string) => {
      const snap = {
        id: `ver-${Date.now()}`,
        label: label.trim() || `Snapshot ${activeProject.versions.length + 1}`,
        savedAt: Date.now(),
        topology: structuredClone(topology),
      };
      setState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === prev.activeWorkspaceId
            ? {
                ...w,
                projects: w.projects.map((p) =>
                  p.id === w.activeProjectId
                    ? appendActivity({ ...p, versions: [snap, ...p.versions].slice(0, 20) }, `Saved version "${snap.label}"`)
                    : p,
                ),
              }
            : w,
        ),
      }));
      showNotice(`Saved snapshot "${snap.label}"`);
    },
    [activeProject.versions.length, topology, appendActivity, showNotice],
  );

  const restoreVersionSnapshot = useCallback(
    (versionId: string) => {
      const ver = activeProject.versions.find((v) => v.id === versionId);
      if (!ver) return;
      mutateActiveTopology(() => structuredClone(ver.topology), `Restored version "${ver.label}"`);
      showNotice(`Restored "${ver.label}"`);
    },
    [activeProject.versions, mutateActiveTopology, showNotice],
  );

  const importPlatformBundle = useCallback(
    (next: PersistedPlatformState) => {
      setState(next);
      showNotice('Imported full workspace bundle.');
    },
    [showNotice],
  );

  const clearTelemetry = useCallback(() => {
    setSpans([]);
    setLogs([]);
  }, []);

  const value: WorkspaceContextValue = {
    state,
    activeWorkspace,
    activeProject,
    topology,
    validation,
    activeSection,
    setActiveSection,
    activeDocSlug,
    setActiveDocSlug,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    selectedNodeId,
    selectedNodeIds,
    selectNode,
    clearSelection,
    highlightedPath,
    setHighlightedPath,
    errorNodeIds,
    setErrorNodeIds,
    activePackets,
    enqueuePacket,
    spans,
    logs,
    clearTelemetry,
    activeDebugSession,
    setActiveDebugSession,
    startDebugSession,
    stepDebugSession,
    resumeDebugSession,
    toggleLinkBreakpoint,
    notice,
    showNotice,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undo,
    redo,
    addNodeFromPayload,
    moveNode,
    updateNode,
    updateNodeConfig,
    deleteNode,
    deleteLink,
    connectNodes,
    groupSelectedNodes,
    importTopology,
    loadTemplate,
    executeSimulated,
    executeLive,
    saveRequest,
    deleteSavedRequest,
    runSuite,
    createSuite,
    addCaseToSuite,
    deleteCaseFromSuite,
    addCustomRegistryEntry,
    deleteCustomRegistryEntry,
    updateOAuthProfile,
    createWorkspace,
    switchWorkspace,
    createProject,
    switchProject,
    renameActiveProject,
    duplicateActiveProject,
    saveVersionSnapshot,
    restoreVersionSnapshot,
    importPlatformBundle,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  return ctx;
}
