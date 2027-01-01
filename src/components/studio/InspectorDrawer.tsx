import React, { useEffect, useMemo, useState } from 'react';
import { Link2, Play, Power, Trash2, Unlink } from 'lucide-react';
import type { McpLink, McpMethod, McpNode, McpTopology, McpTransport, TelemetrySpan } from '../../core/types';

interface InspectorDrawerProps {
  topology: McpTopology;
  node: McpNode | null;
  lastSpan: TelemetrySpan | null;
  onUpdateNode: (nodeId: string, patch: Partial<McpNode>) => void;
  onUpdateNodeConfig: (nodeId: string, patch: Partial<McpNode['config']>) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteLink: (linkId: string) => void;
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
  guardrail: 'tools/list',
  eval: 'tools/list',
  auth: 'oauth/token',
  registry: 'registry/search',
  memory: 'memory/search',
  sampling: 'sampling/createMessage',
  roots: 'roots/list',
  elicitation: 'elicitation/create',
};

const ALL_METHODS: McpMethod[] = [
  'initialize',
  'tools/list',
  'tools/call',
  'resources/list',
  'resources/read',
  'prompts/list',
  'prompts/get',
  'sampling/createMessage',
  'roots/list',
  'elicitation/create',
  'registry/search',
  'oauth/token',
  'memory/search',
];

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  topology,
  node,
  lastSpan,
  onUpdateNode,
  onUpdateNodeConfig,
  onDeleteNode,
  onDeleteLink,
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

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-semibold text-[#111110]">No module selected</p>
        <p className="mt-2 max-w-[240px] text-xs leading-relaxed text-[#5C574F]">
          Click any 3D node on the plinth to edit its transport settings, manage links, and send live JSON-RPC calls.
        </p>
      </div>
    );
  }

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

  const loadInvalidSample = () => {
    setPayloadText(JSON.stringify({ invalid_arg: true }, null, 2));
    setJsonError(null);
  };

  const loadValidSample = () => {
    setPayloadText(JSON.stringify(node.config.samplePayload ?? {}, null, 2));
    setJsonError(null);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Node Header & Quick Actions */}
      <div className="border-b border-[#E2D9C9] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-[#8A7A63]">
              {node.kind} · {node.id}
            </p>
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
              className={`border p-1.5 transition-colors cursor-pointer ${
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
              className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#111110] transition-colors hover:bg-[#ECE5D8] cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              aria-label={`Delete ${node.name}`}
              title="Delete node"
              className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#5C574F] transition-colors hover:border-[#8D3B2B] hover:text-[#8D3B2B] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#5C574F]">{node.description}</p>
      </div>

      {/* Live JSON-RPC 2.0 Tester */}
      <div className="border-b border-[#E2D9C9] bg-[#FAF7F2] p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#111110]">Real-time request tester</h3>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={loadValidSample}
              className="text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
            >
              Valid sample
            </button>
            <button
              type="button"
              onClick={loadInvalidSample}
              className="text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
            >
              Invalid args
            </button>
          </div>
        </div>

        <label className="mt-3 block text-[11px] font-medium text-[#5C574F]" htmlFor="rpc-method-select">
          JSON-RPC method
        </label>
        <select
          id="rpc-method-select"
          value={method}
          onChange={(e) => setMethod(e.target.value as McpMethod)}
          className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
        >
          {ALL_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <label className="mt-3 block text-[11px] font-medium text-[#5C574F]" htmlFor="rpc-payload-input">
          Params JSON
        </label>
        <textarea
          id="rpc-payload-input"
          rows={5}
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          spellCheck={false}
          className="mt-1 w-full resize-y border border-[#D9CFC0] bg-[#FFFFFF] p-2.5 font-mono text-[11px] leading-relaxed text-[#111110]"
        />
        {jsonError && <p className="mt-1 text-[11px] font-medium text-[#8D3B2B]">{jsonError}</p>}

        <button
          type="button"
          onClick={runRequest}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#2A2825] cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Send JSON-RPC Request
        </button>

        {lastSpan && lastSpan.targetNodeId === node.id && (
          <div className="mt-3 border border-[#D9CFC0] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#ECE5D8] px-2.5 py-1.5 text-[11px]">
              <span className={lastSpan.status === 'ok' ? 'font-semibold text-[#111110]' : 'font-semibold text-[#8D3B2B]'}>
                {lastSpan.status === 'ok' ? 'OK' : `Error ${lastSpan.errorCode ?? ''}`}
              </span>
              <span className="font-mono tabular-nums text-[#5C574F]">
                {lastSpan.durationMs}ms · {lastSpan.tokensEstimated} tok
              </span>
            </div>
            <pre className="max-h-40 overflow-auto p-2.5 font-mono text-[11px] leading-relaxed text-[#2A2825]">
              {JSON.stringify(lastSpan.responseJson, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Node Configuration */}
      <div className="space-y-3 border-b border-[#E2D9C9] p-4">
        <h3 className="text-xs font-semibold text-[#111110]">Configuration</h3>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-transport">
              Transport
            </label>
            <select
              id="node-transport"
              value={node.config.transport}
              onChange={(e) => {
                const next = e.target.value as McpTransport;
                onUpdateNodeConfig(node.id, { transport: next });
                onUpdateNode(node.id, { subtitle: next });
              }}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] text-[#111110]"
            >
              <option value="stdio">stdio</option>
              <option value="sse">sse</option>
              <option value="streamable-http">streamable-http</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-latency">
              Base latency (ms)
            </label>
            <input
              id="node-latency"
              type="number"
              min={4}
              max={1500}
              value={node.config.baseLatencyMs}
              onChange={(e) => onUpdateNodeConfig(node.id, { baseLatencyMs: Math.max(4, Number(e.target.value) || 4) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums text-[#111110]"
            />
          </div>
        </div>

        {node.config.transport === 'stdio' ? (
          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-command">
              Command
            </label>
            <input
              id="node-command"
              type="text"
              value={node.config.command ?? 'npx'}
              onChange={(e) => onUpdateNodeConfig(node.id, { command: e.target.value })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] text-[#111110]"
            />
          </div>
        ) : (
          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-endpoint">
              Endpoint URL
            </label>
            <input
              id="node-endpoint"
              type="text"
              value={node.config.endpoint ?? ''}
              onChange={(e) => onUpdateNodeConfig(node.id, { endpoint: e.target.value })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] text-[#111110]"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-ratelimit">
              Rate limit (rpm)
            </label>
            <input
              id="node-ratelimit"
              type="number"
              min={10}
              max={10000}
              value={node.config.rateLimitRpm}
              onChange={(e) => onUpdateNodeConfig(node.id, { rateLimitRpm: Math.max(10, Number(e.target.value) || 60) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums text-[#111110]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#5C574F]" htmlFor="node-timeout">
              Timeout (ms)
            </label>
            <input
              id="node-timeout"
              type="number"
              min={500}
              max={60000}
              step={500}
              value={node.config.timeoutMs}
              onChange={(e) => onUpdateNodeConfig(node.id, { timeoutMs: Math.max(500, Number(e.target.value) || 5000) })}
              className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] tabular-nums text-[#111110]"
            />
          </div>
        </div>
      </div>

      {/* Connected Conduits */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#111110]">Connected links ({connectedLinks.length})</h3>
          <button
            type="button"
            onClick={() => onStartConnectFrom(node.id)}
            className="text-[11px] font-medium text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
          >
            Add link
          </button>
        </div>

        {connectedLinks.length === 0 ? (
          <p className="mt-2 text-xs text-[#8A7A63]">No active conduits connected to this node.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {connectedLinks.map((link) => {
              const peerId = link.sourceId === node.id ? link.targetId : link.sourceId;
              const peer = topology.nodes.find((n) => n.id === peerId);
              const direction = link.sourceId === node.id ? 'to' : 'from';
              return (
                <li
                  key={link.id}
                  className="flex items-center justify-between border border-[#E2D9C9] bg-[#FFFFFF] px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#111110]">
                      {direction} {peer?.name ?? peerId}
                    </p>
                    <p className="font-mono text-[11px] text-[#8A7A63]">
                      {link.label} · {link.protocol}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLink(link.id)}
                    aria-label={`Remove link to ${peer?.name ?? peerId}`}
                    className="p-1 text-[#5C574F] hover:text-[#8D3B2B] cursor-pointer"
                  >
                    <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
