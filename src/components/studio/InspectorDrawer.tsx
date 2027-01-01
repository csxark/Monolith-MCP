import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CirclePause, Link2, Play, Power, Shield, Trash2, Unlink } from 'lucide-react';
import { ALL_MCP_METHODS } from '../../core/mcpEngine';
import type {
  HealthStatus,
  McpLink,
  McpMethod,
  McpNode,
  McpTopology,
  McpTransport,
  TelemetrySpan,
  TopologyValidationReport,
} from '../../core/types';
import { getAllowedMethodsForKind } from '../../core/validator';

interface InspectorDrawerProps {
  topology: McpTopology;
  validation?: TopologyValidationReport;
  node: McpNode | null;
  lastSpan: TelemetrySpan | null;
  onUpdateNode: (nodeId: string, patch: Partial<McpNode>) => void;
  onUpdateNodeConfig: (nodeId: string, patch: Partial<McpNode['config']>) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteLink: (linkId: string) => void;
  onToggleBreakpoint?: (linkId: string) => void;
  onStartConnectFrom: (nodeId: string) => void;
  onExecuteCall: (targetNodeId: string, method: McpMethod, payload: Record<string, unknown>) => TelemetrySpan;
}

const DEFAULT_METHOD_BY_KIND: Record<McpNode['kind'], McpMethod> = {
  host: 'initialize',
  router: 'initialize',
  transport: 'initialize',
  tool: 'tools/call',
  resource: 'resources/read',
  prompt: 'prompts/get',
  guardrail: 'ping',
  eval: 'tools/list',
  auth: 'oauth/token',
  registry: 'registry/search',
  memory: 'memory/search',
  sampling: 'sampling/createMessage',
  roots: 'roots/list',
  elicitation: 'elicitation/create',
};

const HEALTH_LABEL: Record<HealthStatus, { label: string; cls: string }> = {
  healthy: { label: 'Healthy', cls: 'text-[#3B6244]' },
  warning: { label: 'Warning', cls: 'text-[#9B6A1F]' },
  error: { label: 'Error', cls: 'text-[#8D3B2B]' },
  inactive: { label: 'Inactive', cls: 'text-[#7D776D]' },
};

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  topology,
  validation,
  node,
  lastSpan,
  onUpdateNode,
  onUpdateNodeConfig,
  onDeleteNode,
  onDeleteLink,
  onToggleBreakpoint,
  onStartConnectFrom,
  onExecuteCall,
}) => {
  const [method, setMethod] = useState<McpMethod>('tools/call');
  const [payloadText, setPayloadText] = useState('{}');
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    setMethod(DEFAULT_METHOD_BY_KIND[node.kind]);
    setPayloadText(JSON.stringify(node.config.samplePayload ?? {}, null, 2));
    setJsonError(null);
  }, [node?.id]);

  const connectedLinks: McpLink[] = useMemo(() => {
    if (!node) return [];
    return topology.links.filter((l) => l.sourceId === node.id || l.targetId === node.id);
  }, [node, topology.links]);

  const nodeIssues = useMemo(() => {
    if (!node || !validation) return [];
    return validation.issues.filter((i) => i.nodeIds.includes(node.id));
  }, [node, validation]);

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-semibold text-[#111110]">No component selected</p>
        <p className="mt-2 max-w-[240px] text-xs leading-relaxed text-[#5C574F]">
          Click any 3D module on the plinth (or in 2D schematic view) to inspect schemas, auth, health, validation, and live JSON-RPC calls.
        </p>
      </div>
    );
  }

  const health: HealthStatus = validation?.nodeStates[node.id] ?? (node.enabled ? 'healthy' : 'inactive');
  const healthMeta = HEALTH_LABEL[health];
  const allowedMethods = getAllowedMethodsForKind(node.kind);
  const schemaFields = Object.entries(node.config.schema ?? {});

  const runRequest = () => {
    try {
      const parsed = JSON.parse(payloadText) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setJsonError('Payload must be a JSON object.');
        return;
      }
      setJsonError(null);
      onExecuteCall(node.id, method, parsed);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax.');
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header & Runtime Health */}
      <div className="border-b border-[#E2D9C9] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#8A7A63]">
              <span>{node.kind}</span>
              <span aria-hidden="true">·</span>
              <span className={healthMeta.cls}>{healthMeta.label}</span>
              {node.groupId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Group: {node.groupId}</span>
                </>
              )}
            </div>
            <input
              type="text"
              aria-label="Node name"
              value={node.name}
              onChange={(e) => onUpdateNode(node.id, { name: e.target.value })}
              className="mt-1 w-full border border-transparent bg-transparent text-base font-semibold text-[#111110] hover:border-[#D9CFC0] focus:border-[#111110] focus:bg-[#FFFFFF] focus:px-1.5 focus:outline-none"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateNode(node.id, { enabled: !node.enabled })}
              aria-label={node.enabled ? `Disable ${node.name}` : `Enable ${node.name}`}
              title={node.enabled ? 'Disable node' : 'Enable node'}
              className={`border p-1.5 cursor-pointer ${
                node.enabled
                  ? 'border-[#D9CFC0] bg-[#FFFFFF] text-[#111110] hover:bg-[#ECE5D8]'
                  : 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
              }`}
            >
              <Power className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onStartConnectFrom(node.id)}
              aria-label={`Connect link from ${node.name}`}
              title="Connect to another node"
              className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              aria-label={`Delete ${node.name}`}
              title="Delete node"
              className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#5C574F] hover:border-[#8D3B2B] hover:text-[#8D3B2B] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#5C574F]">{node.description}</p>
        <p className="mt-1.5 font-mono text-[10px] text-[#8A7A63]">
          Spec: {node.config.specRef ?? 'MCP 2025-03-26'} · Auth: {node.config.authRequired ? 'OAuth 2.1 Required' : 'Optional'} · {node.config.transport}
        </p>
      </div>

      {/* Validation Status */}
      {nodeIssues.length > 0 ? (
        <div className="border-b border-[#E2D9C9] bg-[#F6EFE6] px-4 py-2.5 space-y-1.5">
          {nodeIssues.map((issue) => (
            <div key={issue.id} className="flex items-start gap-2 text-[11px]">
              <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${issue.severity === 'error' ? 'text-[#8D3B2B]' : 'text-[#9B6A1F]'}`} aria-hidden="true" />
              <span className={issue.severity === 'error' ? 'text-[#8D3B2B]' : 'text-[#734F16]'}>{issue.message}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 border-b border-[#E2D9C9] bg-[#FFFFFF] px-4 py-2 text-[11px] text-[#3B6244]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Configuration &amp; connections pass validation checks.</span>
        </div>
      )}

      {/* Quick JSON-RPC Tester */}
      <div className="border-b border-[#E2D9C9] bg-[#FAF7F2] p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#111110]">Quick request test</h3>
          <button
            type="button"
            onClick={() => {
              setPayloadText(JSON.stringify(node.config.samplePayload ?? {}, null, 2));
              setJsonError(null);
            }}
            className="text-[11px] text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
          >
            Load sample
          </button>
        </div>

        <select
          aria-label="JSON-RPC method"
          value={method}
          onChange={(e) => setMethod(e.target.value as McpMethod)}
          className="mt-2 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
        >
          {ALL_MCP_METHODS.map((m) => (
            <option key={m.method} value={m.method}>
              {m.method}
            </option>
          ))}
        </select>

        <textarea
          aria-label="Params JSON"
          rows={4}
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          spellCheck={false}
          className="mt-2 w-full resize-y border border-[#D9CFC0] bg-[#FFFFFF] p-2 font-mono text-[11px] leading-relaxed text-[#111110]"
        />
        {jsonError && <p className="mt-1 text-[11px] font-medium text-[#8D3B2B]">{jsonError}</p>}

        <button
          type="button"
          onClick={runRequest}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#2A2825] cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Send Simulated Request
        </button>

        {lastSpan && lastSpan.targetNodeId === node.id && (
          <div className="mt-2.5 border border-[#D9CFC0] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#ECE5D8] px-2.5 py-1 text-[10px]">
              <span className={lastSpan.status === 'ok' ? 'font-semibold text-[#3B6244]' : 'font-semibold text-[#8D3B2B]'}>
                {lastSpan.status === 'ok' ? 'OK' : `Error ${lastSpan.errorCode ?? ''}`} · {lastSpan.source === 'live-proxy' ? 'Live' : 'Simulated'}
              </span>
              <span className="font-mono tabular-nums text-[#5C574F]">
                {lastSpan.durationMs}ms · {lastSpan.tokensEstimated} tok
              </span>
            </div>
            <pre className="max-h-32 overflow-auto p-2 font-mono text-[10px] leading-relaxed text-[#2A2825]">
              {JSON.stringify(lastSpan.responseJson, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Configuration & Auth */}
      <div className="space-y-2.5 border-b border-[#E2D9C9] p-4">
        <h3 className="text-xs font-semibold text-[#111110]">Configuration</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-[#5C574F]">Transport</label>
            <select
              value={node.config.transport}
              onChange={(e) => {
                const next = e.target.value as McpTransport;
                onUpdateNodeConfig(node.id, { transport: next });
                onUpdateNode(node.id, { subtitle: next });
              }}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px]"
            >
              <option value="stdio">stdio</option>
              <option value="sse">sse</option>
              <option value="streamable-http">streamable-http</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#5C574F]">Base latency (ms)</label>
            <input
              type="number"
              min={4}
              max={1500}
              value={node.config.baseLatencyMs}
              onChange={(e) => onUpdateNodeConfig(node.id, { baseLatencyMs: Math.max(4, Number(e.target.value) || 4) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums"
            />
          </div>
        </div>

        {node.config.transport === 'stdio' ? (
          <div>
            <label className="block text-[11px] text-[#5C574F]">Command</label>
            <input
              type="text"
              value={node.config.command ?? 'npx'}
              onChange={(e) => onUpdateNodeConfig(node.id, { command: e.target.value })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px]"
            />
          </div>
        ) : (
          <div>
            <label className="block text-[11px] text-[#5C574F]">Endpoint URL</label>
            <input
              type="text"
              value={node.config.endpoint ?? ''}
              onChange={(e) => onUpdateNodeConfig(node.id, { endpoint: e.target.value })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px]"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-[#5C574F]">Rate limit (rpm)</label>
            <input
              type="number"
              min={10}
              max={10000}
              value={node.config.rateLimitRpm}
              onChange={(e) => onUpdateNodeConfig(node.id, { rateLimitRpm: Math.max(10, Number(e.target.value) || 60) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#5C574F]">Timeout (ms)</label>
            <input
              type="number"
              min={500}
              max={60000}
              step={500}
              value={node.config.timeoutMs}
              onChange={(e) => onUpdateNodeConfig(node.id, { timeoutMs: Math.max(500, Number(e.target.value) || 5000) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 pt-1 text-xs text-[#111110] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(node.config.authRequired)}
            onChange={(e) => onUpdateNodeConfig(node.id, { authRequired: e.target.checked })}
            className="accent-[#111110]"
          />
          <Shield className="h-3.5 w-3.5 text-[#5C574F]" aria-hidden="true" />
          Require OAuth 2.1 Bearer authentication
        </label>
      </div>

      {/* Input/Output Schema & Supported Methods */}
      <div className="border-b border-[#E2D9C9] p-4 space-y-2">
        <h3 className="text-xs font-semibold text-[#111110]">Schema &amp; protocol methods</h3>
        <p className="font-mono text-[10px] leading-relaxed text-[#5C574F]">
          Methods: {allowedMethods.join(', ')}
        </p>
        {schemaFields.length === 0 ? (
          <p className="text-[11px] text-[#8A7A63]">No required input schema parameters defined.</p>
        ) : (
          <div className="divide-y divide-[#ECE5D8] border border-[#E2D9C9] bg-[#FFFFFF]">
            {schemaFields.map(([field, spec]) => (
              <div key={field} className="px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-[#111110]">{field}</span>
                  <span className="font-mono text-[10px] text-[#8A7A63]">
                    {spec.type}{spec.required ? ' · required' : ''}
                  </span>
                </div>
                <p className="text-[10px] text-[#5C574F]">{spec.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Connected Links & Breakpoints */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#111110]">Connections ({connectedLinks.length})</h3>
          <button
            type="button"
            onClick={() => onStartConnectFrom(node.id)}
            className="text-[11px] font-medium text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
          >
            Add link
          </button>
        </div>

        {connectedLinks.length === 0 ? (
          <p className="mt-2 text-xs text-[#8A7A63]">Disconnected node — add a link to route packets.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {connectedLinks.map((link) => {
              const peerId = link.sourceId === node.id ? link.targetId : link.sourceId;
              const peer = topology.nodes.find((n) => n.id === peerId);
              const direction = link.sourceId === node.id ? '→' : '←';
              const lState = validation?.linkStates[link.id] ?? (link.enabled ? 'healthy' : 'inactive');
              return (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-2 border border-[#E2D9C9] bg-[#FFFFFF] px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#111110]">
                      {direction} {peer?.name ?? peerId}
                    </p>
                    <p className="font-mono text-[10px] text-[#8A7A63]">
                      {link.label} · {link.protocol} · {lState}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onToggleBreakpoint && (
                      <button
                        type="button"
                        onClick={() => onToggleBreakpoint(link.id)}
                        title={link.breakpoint ? 'Remove debug breakpoint' : 'Set debug breakpoint'}
                        aria-label={link.breakpoint ? 'Remove breakpoint' : 'Set breakpoint'}
                        className={`p-1 cursor-pointer ${link.breakpoint ? 'text-[#9B6A1F]' : 'text-[#8A7A63] hover:text-[#111110]'}`}
                      >
                        <CirclePause className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteLink(link.id)}
                      aria-label={`Remove link to ${peer?.name ?? peerId}`}
                      className="p-1 text-[#5C574F] hover:text-[#8D3B2B] cursor-pointer"
                    >
                      <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
