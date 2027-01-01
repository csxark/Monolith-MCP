import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  History,
  Play,
  Radio,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { completeAgentRun, startDeterministicAgentRun } from '../../core/agentEngine';
import { ALL_MCP_METHODS, validatePayloadAgainstSchema } from '../../core/mcpEngine';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { AgentConfig, AgentRun, ExecutionSource, McpMethod, McpNodeKind, TelemetrySpan } from '../../core/types';

type RequestsTab = 'builder' | 'agent';

export const RequestsView: React.FC = () => {
  const {
    state,
    topology,
    selectedNodeId,
    executeSimulated,
    executeLive,
    saveRequest,
    deleteSavedRequest,
    showNotice,
    setHighlightedPath,
    enqueuePacket,
  } = useWorkspace();

  const [tab, setTab] = useState<RequestsTab>('builder');
  const [targetNodeId, setTargetNodeId] = useState<string>(
    selectedNodeId ?? topology.nodes.find((n) => n.kind === 'tool')?.id ?? topology.nodes[0]?.id ?? '',
  );
  const [method, setMethod] = useState<McpMethod>('tools/call');
  const [mode, setMode] = useState<ExecutionSource>('simulated');
  const [endpointUrl, setEndpointUrl] = useState<string>('https://mcp.example.com/mcp');
  const [authHeader, setAuthHeader] = useState<string>('Bearer ${MCP_AUTH_TOKEN}');
  const [paramsText, setParamsText] = useState<string>('{}');
  const [saveName, setSaveName] = useState<string>('');
  const [lastSpan, setLastSpan] = useState<TelemetrySpan | null>(null);
  const [running, setRunning] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'req' | 'res' | null>(null);

  // Agent Simulation state
  const [agentPrompt, setAgentPrompt] = useState<string>(
    'Inspect the latest topology configuration and summarize schema risks.',
  );
  const [agentInstructions, setAgentInstructions] = useState<string>(
    'Operate within least-privilege MCP tool boundaries and pause for approval before mutations.',
  );
  const [allowedNodeIds, setAllowedNodeIds] = useState<string[]>(() =>
    topology.nodes.filter((n) => n.enabled && (n.kind === 'tool' || n.kind === 'resource' || n.kind === 'memory')).map((n) => n.id),
  );
  const [maxToolCalls, setMaxToolCalls] = useState<number>(3);
  const [contextLimit, setContextLimit] = useState<number>(4096);
  const [requireApprovalKinds, setRequireApprovalKinds] = useState<McpNodeKind[]>(['tool']);
  const [enableSampling, setEnableSampling] = useState<boolean>(true);
  const [agentRun, setAgentRun] = useState<AgentRun | null>(null);

  const targetNode = useMemo(
    () => topology.nodes.find((n) => n.id === targetNodeId) ?? topology.nodes[0],
    [topology.nodes, targetNodeId],
  );

  useEffect(() => {
    if (!topology.nodes.some((n) => n.id === targetNodeId) && topology.nodes[0]) {
      setTargetNodeId(topology.nodes[0].id);
    }
    setAllowedNodeIds((prev) => {
      const valid = prev.filter((id) => topology.nodes.some((n) => n.id === id));
      return valid.length > 0
        ? valid
        : topology.nodes.filter((n) => n.enabled && (n.kind === 'tool' || n.kind === 'resource' || n.kind === 'memory')).map((n) => n.id);
    });
  }, [topology.nodes, targetNodeId]);

  useEffect(() => {
    if (!targetNode) return;
    if (targetNode.config.endpoint) setEndpointUrl(targetNode.config.endpoint);
    setParamsText(JSON.stringify(targetNode.config.samplePayload ?? {}, null, 2));
  }, [targetNode?.id]);

  const methodGroups = useMemo(() => {
    const groups = new Map<string, typeof ALL_MCP_METHODS>();
    for (const item of ALL_MCP_METHODS) {
      const arr = groups.get(item.group) ?? [];
      arr.push(item);
      groups.set(item.group, arr);
    }
    return Array.from(groups.entries());
  }, []);

  const parsedParams = useMemo<{ ok: true; value: Record<string, unknown> } | { ok: false; error: string }>(() => {
    try {
      const raw = JSON.parse(paramsText || '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { ok: false, error: 'Params must be a JSON object.' };
      }
      return { ok: true, value: raw as Record<string, unknown> };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
    }
  }, [paramsText]);

  const schemaIssues = useMemo(() => {
    if (!parsedParams.ok || !targetNode) return [];
    const enforces = [
      'tools/call',
      'resources/read',
      'prompts/get',
      'sampling/createMessage',
      'elicitation/create',
      'registry/search',
      'oauth/token',
      'memory/search',
    ].includes(method);
    if (!enforces) return [];
    return validatePayloadAgainstSchema(parsedParams.value, targetNode.config.schema);
  }, [parsedParams, targetNode, method]);

  const handleMethodChange = (next: McpMethod) => {
    setMethod(next);
    const meta = ALL_MCP_METHODS.find((m) => m.method === next);
    if (meta) {
      if (next === 'tools/call' && targetNode?.config.samplePayload) {
        setParamsText(JSON.stringify(targetNode.config.samplePayload, null, 2));
      } else {
        setParamsText(JSON.stringify(meta.sampleParams, null, 2));
      }
    }
  };

  const insertSchemaParam = (key: string, defaultVal: unknown) => {
    if (!parsedParams.ok) return;
    const next = { ...parsedParams.value, [key]: defaultVal ?? '' };
    setParamsText(JSON.stringify(next, null, 2));
  };

  const handleExecute = async () => {
    if (!targetNode || !parsedParams.ok) return;
    setRunning(true);
    try {
      if (mode === 'simulated') {
        const span = executeSimulated(targetNode.id, method, parsedParams.value);
        setLastSpan(span);
      } else {
        const headers: Record<string, string> = {};
        if (authHeader.trim()) headers.Authorization = authHeader.trim();
        const span = await executeLive(targetNode.id, endpointUrl.trim(), method, parsedParams.value, headers);
        setLastSpan(span);
      }
    } finally {
      setRunning(false);
    }
  };

  const handleSave = () => {
    if (!targetNode || !parsedParams.ok) return;
    saveRequest({
      name: saveName.trim() || `${method} · ${targetNode.name}`,
      targetNodeId: targetNode.id,
      method,
      payload: parsedParams.value,
      endpointOverride: mode === 'live-proxy' ? endpointUrl : undefined,
    });
    setSaveName('');
  };

  const copyJson = async (key: 'req' | 'res', data: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showNotice('Clipboard unavailable in this browser context.');
    }
  };

  const currentAgentConfig = (): AgentConfig => ({
    name: 'Monolith Deterministic Agent',
    instructions: agentInstructions,
    allowedNodeIds,
    maxToolCalls,
    contextLimitTokens: contextLimit,
    requireApprovalForKinds: requireApprovalKinds,
    enableSampling,
  });

  const handleStartAgent = () => {
    const run = startDeterministicAgentRun(topology, currentAgentConfig(), agentPrompt);
    setAgentRun(run);
    const chosen = run.steps.find((s) => s.nodeId)?.nodeId;
    if (chosen) {
      const host = topology.nodes.find((n) => n.kind === 'host')?.id;
      if (host) {
        setHighlightedPath([host, chosen]);
        enqueuePacket([host, chosen], run.status === 'error' ? 'error' : 'ok', 1200);
      }
    }
  };

  const handleAgentDecision = (approved: boolean) => {
    if (!agentRun) return;
    const pending = agentRun.steps.find((s) => s.status === 'pending-approval');
    if (!pending?.nodeId) return;
    const done = completeAgentRun(topology, currentAgentConfig(), agentRun, pending.nodeId, approved);
    setAgentRun(done);
    showNotice(approved ? 'Agent tool call approved and executed.' : 'Agent tool call rejected.');
  };

  const toggleAllowedNode = (id: string) => {
    setAllowedNodeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleApprovalKind = (kind: McpNodeKind) => {
    setRequireApprovalKinds((prev) => (prev.includes(kind) ? prev.filter((x) => x !== kind) : [...prev, kind]));
  };

  const selectableAgentNodes = topology.nodes.filter(
    (n) => n.kind === 'tool' || n.kind === 'resource' || n.kind === 'memory' || n.kind === 'prompt',
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Protocol Workbench
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Request Playground &amp; Agent Simulation
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Execute all 19 JSON-RPC 2.0 MCP methods against the deterministic simulator or a real Streamable HTTP server via proxy.
          </p>
        </div>
        <div className="flex border border-[#D9CFC0] bg-[#FAF7F2]">
          <button
            type="button"
            onClick={() => setTab('builder')}
            className={`whitespace-nowrap shrink-0 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              tab === 'builder' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#57524A] hover:bg-[#ECE5D8]'
            }`}
          >
            Request Builder
          </button>
          <button
            type="button"
            onClick={() => setTab('agent')}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 border-l border-[#D9CFC0] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              tab === 'agent' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#57524A] hover:bg-[#ECE5D8]'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            Agent Simulation
          </button>
        </div>
      </div>

      {tab === 'builder' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Builder Form */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E1D3] pb-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('simulated')}
                    className={`whitespace-nowrap shrink-0 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
                      mode === 'simulated'
                        ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
                        : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#57524A]'
                    }`}
                  >
                    Simulated
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('live-proxy')}
                    className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
                      mode === 'live-proxy'
                        ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
                        : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#57524A]'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Live Proxy
                  </button>
                </div>
                <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
                  {mode === 'simulated' ? 'Deterministic local engine' : 'Guarded server-side HTTP proxy'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    Target Component
                  </span>
                  <select
                    value={targetNodeId}
                    onChange={(e) => setTargetNodeId(e.target.value)}
                    className="border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 text-sm text-[#111110] outline-none focus:border-[#111110]"
                  >
                    {topology.nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name} ({n.kind})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    JSON-RPC Method (19)
                  </span>
                  <select
                    value={method}
                    onChange={(e) => handleMethodChange(e.target.value as McpMethod)}
                    className="border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 font-mono text-xs text-[#111110] outline-none focus:border-[#111110]"
                  >
                    {methodGroups.map(([group, items]) => (
                      <optgroup key={group} label={group}>
                        {items.map((item) => (
                          <option key={item.method} value={item.method}>
                            {item.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>

              {mode === 'live-proxy' && (
                <div className="mt-4 grid grid-cols-1 gap-4 border border-[#D9CFC0] bg-[#FAF7F2] p-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      Streamable HTTP Endpoint
                    </span>
                    <input
                      type="url"
                      value={endpointUrl}
                      onChange={(e) => setEndpointUrl(e.target.value)}
                      placeholder="https://mcp.example.com/mcp"
                      className="border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-xs text-[#111110] outline-none focus:border-[#111110]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      Authorization Header (Placeholder)
                    </span>
                    <input
                      type="text"
                      value={authHeader}
                      onChange={(e) => setAuthHeader(e.target.value)}
                      placeholder="Bearer ${MCP_AUTH_TOKEN}"
                      className="border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-xs text-[#111110] outline-none focus:border-[#111110]"
                    />
                  </label>
                  <p className="sm:col-span-2 text-xs text-[#57524A]">
                    Unresolved placeholders like <code className="font-mono">${'{MCP_AUTH_TOKEN}'}</code> are stripped server-side. Private and loopback addresses are blocked by the Express proxy.
                  </p>
                </div>
              )}

              {/* Autocomplete Schema Parameter Chips */}
              {targetNode && Object.keys(targetNode.config.schema).length > 0 && (
                <div className="mt-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    Parameter Autocomplete ({targetNode.name})
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Object.entries(targetNode.config.schema).map(([field, spec]) => (
                      <button
                        key={field}
                        type="button"
                        onClick={() => insertSchemaParam(field, spec.defaultValue ?? (spec.type === 'number' ? 1 : spec.type === 'boolean' ? true : ''))}
                        className="whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 font-mono text-[11px] text-[#111110] hover:bg-[#ECE5D8]"
                        title={spec.description}
                      >
                        + {field}: {spec.type}
                        {spec.required ? '*' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="mt-4 flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                  JSON-RPC Params
                </span>
                <textarea
                  value={paramsText}
                  onChange={(e) => setParamsText(e.target.value)}
                  rows={7}
                  spellCheck={false}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] p-3 font-mono text-xs leading-relaxed text-[#111110] outline-none focus:border-[#111110]"
                />
              </label>

              {/* Validation feedback */}
              {!parsedParams.ok ? (
                <div className="mt-3 flex items-center gap-2 border border-[#8D3B2B] bg-[#FAF2F0] px-3 py-2 text-xs text-[#8D3B2B]">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>{parsedParams.error}</span>
                </div>
              ) : schemaIssues.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1 border border-[#9B6A1F] bg-[#FAF5EA] px-3 py-2 text-xs text-[#9B6A1F]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em]">Schema Validation Warnings</span>
                  {schemaIssues.map((iss) => (
                    <span key={iss.field}>• {iss.reason}</span>
                  ))}
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 text-xs text-[#3B6244]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Payload syntax and input schema checks passed.</span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E9E1D3] pt-4">
                <button
                  type="button"
                  disabled={!parsedParams.ok || running}
                  onClick={handleExecute}
                  className="flex items-center gap-2 whitespace-nowrap shrink-0 bg-[#111110] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#FAF7F2] disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5" />
                  {running ? 'Executing...' : mode === 'simulated' ? 'Send Simulated' : 'Send via Live Proxy'}
                </button>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Preset name (optional)"
                  className="min-w-[160px] flex-1 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 text-xs text-[#111110] outline-none focus:border-[#111110]"
                />
                <button
                  type="button"
                  disabled={!parsedParams.ok}
                  onClick={handleSave}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#111110] hover:bg-[#ECE5D8] disabled:opacity-40"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
            </div>

            {/* Response & Request Inspector */}
            {lastSpan && (
              <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E1D3] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                        lastSpan.status === 'ok'
                          ? 'border-[#3B6244] bg-[#F2F7F3] text-[#3B6244]'
                          : 'border-[#8D3B2B] bg-[#FAF2F0] text-[#8D3B2B]'
                      }`}
                    >
                      {lastSpan.status}
                    </span>
                    <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
                      {lastSpan.source === 'live-proxy' ? 'LIVE PROXY' : 'SIMULATED'}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#111110]">
                      {lastSpan.durationMs}ms
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#7D776D]">
                      {lastSpan.requestBytes}B → {lastSpan.responseBytes}B · {lastSpan.tokensEstimated} tok
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyJson('req', lastSpan.requestJson)}
                      className="flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                    >
                      {copiedKey === 'req' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      Request
                    </button>
                    <button
                      type="button"
                      onClick={() => copyJson('res', lastSpan.responseJson)}
                      className="flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                    >
                      {copiedKey === 'res' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      Response
                    </button>
                  </div>
                </div>

                {lastSpan.errorMessage && (
                  <p className="mt-3 border border-[#8D3B2B] bg-[#FAF2F0] px-3 py-2 text-xs text-[#8D3B2B]">
                    {lastSpan.errorMessage}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      Dispatched Envelope
                    </span>
                    <pre className="mt-1 max-h-64 overflow-auto border border-[#E9E1D3] bg-[#FAF7F2] p-3 font-mono text-[11px] leading-relaxed text-[#111110]">
                      {JSON.stringify(lastSpan.requestJson, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      JSON-RPC Response
                    </span>
                    <pre className="mt-1 max-h-64 overflow-auto border border-[#E9E1D3] bg-[#111110] p-3 font-mono text-[11px] leading-relaxed text-[#F1EBE0]">
                      {JSON.stringify(lastSpan.responseJson, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Saved & History */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between border-b border-[#E9E1D3] pb-2.5">
                <h2 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                  <Bookmark className="h-3.5 w-3.5" />
                  Saved Requests ({state.savedRequests.length})
                </h2>
              </div>
              {state.savedRequests.length === 0 ? (
                <p className="py-5 text-center text-xs text-[#7D776D]">
                  No saved requests yet. Save frequent MCP calls to reuse them across sessions.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[#E9E1D3]">
                  {state.savedRequests.map((req) => (
                    <li key={req.id} className="flex items-center justify-between gap-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetNodeId(req.targetNodeId);
                          setMethod(req.method);
                          setParamsText(JSON.stringify(req.payload, null, 2));
                          if (req.endpointOverride) {
                            setEndpointUrl(req.endpointOverride);
                            setMode('live-proxy');
                          }
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-medium text-[#111110]">{req.name}</div>
                        <div className="font-mono text-[10px] text-[#7D776D]">{req.method}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedRequest(req.id)}
                        className="p-1 text-[#7D776D] hover:text-[#8D3B2B]"
                        aria-label={`Delete ${req.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between border-b border-[#E9E1D3] pb-2.5">
                <h2 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                  <History className="h-3.5 w-3.5" />
                  Execution History ({state.requestHistory.length})
                </h2>
              </div>
              {state.requestHistory.length === 0 ? (
                <p className="py-5 text-center text-xs text-[#7D776D]">
                  Sent requests appear here automatically.
                </p>
              ) : (
                <ul className="mt-2 max-h-[380px] divide-y divide-[#E9E1D3] overflow-auto">
                  {state.requestHistory.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetNodeId(item.targetNodeId);
                          setMethod(item.method);
                          setParamsText(JSON.stringify(item.payload, null, 2));
                        }}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-left hover:bg-[#FAF7F2]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-[11px] text-[#111110]">{item.method}</div>
                          <div className="truncate text-[11px] text-[#7D776D]">{item.targetNodeName}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                          <span className={item.status === 'ok' ? 'text-[#3B6244]' : 'text-[#8D3B2B]'}>
                            {item.status.toUpperCase()}
                          </span>
                          <span className="text-[#7D776D]">{item.durationMs}ms</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Agent Simulation Mode */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#E9E1D3] pb-3">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Deterministic Agent Policy
              </h2>
              <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2 py-0.5 font-mono text-[10px] uppercase text-[#57524A]">
                SIMULATED
              </span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                User Task Prompt
              </span>
              <textarea
                rows={3}
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                className="border border-[#D9CFC0] bg-[#FAF7F2] p-2.5 text-xs text-[#111110] outline-none focus:border-[#111110]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                System Instructions
              </span>
              <textarea
                rows={2}
                value={agentInstructions}
                onChange={(e) => setAgentInstructions(e.target.value)}
                className="border border-[#D9CFC0] bg-[#FAF7F2] p-2.5 text-xs text-[#111110] outline-none focus:border-[#111110]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                  Max Tool Calls
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxToolCalls}
                  onChange={(e) => setMaxToolCalls(Number(e.target.value) || 1)}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111110]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                  Context Cap (Tokens)
                </span>
                <input
                  type="number"
                  min={512}
                  max={128000}
                  step={512}
                  value={contextLimit}
                  onChange={(e) => setContextLimit(Number(e.target.value) || 4096)}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111110]"
                />
              </label>
            </div>

            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                Permitted MCP Servers
              </span>
              <div className="mt-1.5 flex flex-col gap-1.5 border border-[#E9E1D3] bg-[#FAF7F2] p-2.5">
                {selectableAgentNodes.map((node) => (
                  <label key={node.id} className="flex items-center justify-between gap-2 text-xs text-[#111110]">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allowedNodeIds.includes(node.id)}
                        onChange={() => toggleAllowedNode(node.id)}
                        className="accent-[#111110]"
                      />
                      {node.name}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#7D776D]">{node.kind}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#111110]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={requireApprovalKinds.includes('tool')}
                  onChange={() => toggleApprovalKind('tool')}
                  className="accent-[#111110]"
                />
                Require approval for tools
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enableSampling}
                  onChange={(e) => setEnableSampling(e.target.checked)}
                  className="accent-[#111110]"
                />
                Enable sampling turn
              </label>
            </div>

            <button
              type="button"
              onClick={handleStartAgent}
              className="flex items-center justify-center gap-2 bg-[#111110] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#FAF7F2]"
            >
              <Play className="h-3.5 w-3.5" />
              Run Deterministic Simulation
            </button>
          </div>

          <div className="flex flex-col gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E1D3] pb-3">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Reasoning &amp; Tool-Call Timeline
              </h2>
              {agentRun && (
                <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#57524A]">
                  <span>{agentRun.totalTokens} tok</span>
                  <span>{agentRun.totalDurationMs}ms</span>
                  <span className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-0.5 uppercase text-[#111110]">
                    {agentRun.status}
                  </span>
                </div>
              )}
            </div>

            {!agentRun ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
                <Bot className="h-8 w-8 text-[#7D776D]" />
                <p className="text-sm font-medium text-[#111110]">No simulation executed yet</p>
                <p className="max-w-sm text-xs text-[#7D776D]">
                  Run a prompt to inspect plan, discovery, approval checkpoint, invocation, sampling, and final response steps.
                </p>
              </div>
            ) : (
              <ol className="flex flex-col gap-3">
                {agentRun.steps.map((step, idx) => (
                  <li key={step.id} className="border border-[#E9E1D3] bg-[#FAF7F2] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] tabular-nums text-[#7D776D]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="border border-[#D9CFC0] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#57524A]">
                          {step.phase}
                        </span>
                        <span className="text-xs font-medium text-[#111110]">{step.title}</span>
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-[#7D776D]">
                        {step.durationMs}ms · {step.tokensEstimated} tok
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#57524A]">{step.detail}</p>

                    {step.status === 'pending-approval' && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-[#9B6A1F] bg-[#FAF5EA] p-3">
                        <div className="flex items-center gap-2 text-xs text-[#9B6A1F]">
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          <span>Human approval required before invoking {step.nodeName}.</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAgentDecision(true)}
                            className="bg-[#111110] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#FAF7F2]"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAgentDecision(false)}
                            className="border border-[#8D3B2B] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#8D3B2B]"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}

                    {step.response && (
                      <pre className="mt-2 max-h-40 overflow-auto border border-[#D9CFC0] bg-[#FFFFFF] p-2.5 font-mono text-[10px] text-[#111110]">
                        {JSON.stringify(step.response, null, 2)}
                      </pre>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
