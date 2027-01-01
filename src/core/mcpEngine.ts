import type {
  DebugSession,
  DebugStage,
  EvalCase,
  EvalCategory,
  EvalResult,
  EvalRun,
  EvalRunMetrics,
  FaultType,
  HopMetric,
  JsonSchemaField,
  LogEntry,
  McpMethod,
  McpNode,
  McpNodeKind,
  McpTopology,
  TelemetrySpan,
} from './types';

export const ALL_MCP_METHODS: Array<{ method: McpMethod; label: string; group: string; sampleParams: Record<string, unknown> }> = [
  { method: 'initialize', label: 'initialize', group: 'Lifecycle', sampleParams: { protocolVersion: '2025-03-26', clientInfo: { name: 'monolith-studio', version: '2.0.0' } } },
  { method: 'ping', label: 'ping', group: 'Lifecycle', sampleParams: {} },
  { method: 'notifications/initialized', label: 'notifications/initialized', group: 'Notifications', sampleParams: {} },
  { method: 'notifications/cancelled', label: 'notifications/cancelled', group: 'Notifications', sampleParams: { requestId: 1, reason: 'User cancelled request' } },
  { method: 'tools/list', label: 'tools/list', group: 'Tools', sampleParams: {} },
  { method: 'tools/call', label: 'tools/call', group: 'Tools', sampleParams: { path: 'architecture/topology.json' } },
  { method: 'resources/list', label: 'resources/list', group: 'Resources', sampleParams: {} },
  { method: 'resources/read', label: 'resources/read', group: 'Resources', sampleParams: { uri: 'memo://docs/mcp-schema-overview' } },
  { method: 'resources/templates/list', label: 'resources/templates/list', group: 'Resources', sampleParams: {} },
  { method: 'prompts/list', label: 'prompts/list', group: 'Prompts', sampleParams: {} },
  { method: 'prompts/get', label: 'prompts/get', group: 'Prompts', sampleParams: { service: 'filesystem-tool', window: '24h' } },
  { method: 'completion/complete', label: 'completion/complete', group: 'Utilities', sampleParams: { ref: { type: 'ref/prompt', name: 'triage_prompt' }, argument: { name: 'window', value: '24' } } },
  { method: 'logging/setLevel', label: 'logging/setLevel', group: 'Utilities', sampleParams: { level: 'info' } },
  { method: 'sampling/createMessage', label: 'sampling/createMessage', group: 'Agentic', sampleParams: { messages: [{ role: 'user', content: { type: 'text', text: 'Classify migration risk.' } }], maxTokens: 256 } },
  { method: 'roots/list', label: 'roots/list', group: 'Security', sampleParams: {} },
  { method: 'elicitation/create', label: 'elicitation/create', group: 'Security', sampleParams: { message: 'Approve read-only query?', requestedSchema: { type: 'object', properties: { approved: { type: 'boolean' } } } } },
  { method: 'registry/search', label: 'registry/search', group: 'Core', sampleParams: { query: 'github playwright' } },
  { method: 'oauth/token', label: 'oauth/token', group: 'Security', sampleParams: { resource: 'https://mcp.example.com/github', codeChallengeMethod: 'S256' } },
  { method: 'memory/search', label: 'memory/search', group: 'Agentic', sampleParams: { query: 'oauth pkce architecture', topK: 3 } },
];

export function snapToGrid(value: number, step = 0.5): number {
  return Math.round(value / step) * step;
}

export function clampPlaygroundCoord(value: number, bound = 7): number {
  return Math.max(-bound, Math.min(bound, snapToGrid(value, 0.5)));
}

export function findNextOpenPosition(nodes: McpNode[], preferred: { x: number; z: number }): { x: number; z: number } {
  const occupied = (x: number, z: number) =>
    nodes.some((n) => Math.hypot(n.position.x - x, n.position.z - z) < 2.25);

  const px = clampPlaygroundCoord(preferred.x);
  const pz = clampPlaygroundCoord(preferred.z);
  if (!occupied(px, pz)) return { x: px, z: pz };

  for (let radius = 1; radius <= 10; radius++) {
    for (let angleIdx = 0; angleIdx < 12; angleIdx++) {
      const angle = (angleIdx / 12) * Math.PI * 2;
      const cx = clampPlaygroundCoord(px + Math.cos(angle) * radius * 1.2);
      const cz = clampPlaygroundCoord(pz + Math.sin(angle) * radius * 1.2);
      if (!occupied(cx, cz)) return { x: cx, z: cz };
    }
  }
  return { x: px, z: pz };
}

export function findRoutePath(
  topology: McpTopology,
  sourceNodeId: string,
  targetNodeId: string,
): string[] | null {
  if (sourceNodeId === targetNodeId) {
    const node = topology.nodes.find((n) => n.id === sourceNodeId && n.enabled);
    return node ? [sourceNodeId] : null;
  }

  const enabledNodes = new Set(topology.nodes.filter((n) => n.enabled).map((n) => n.id));
  if (!enabledNodes.has(sourceNodeId) || !enabledNodes.has(targetNodeId)) {
    return null;
  }

  const adjacency = new Map<string, string[]>();
  for (const id of enabledNodes) {
    adjacency.set(id, []);
  }
  for (const link of topology.links) {
    if (!link.enabled) continue;
    if (enabledNodes.has(link.sourceId) && enabledNodes.has(link.targetId)) {
      adjacency.get(link.sourceId)!.push(link.targetId);
      adjacency.get(link.targetId)!.push(link.sourceId);
    }
  }

  const queue: string[][] = [[sourceNodeId]];
  const visited = new Set<string>([sourceNodeId]);

  while (queue.length > 0) {
    const currentPath = queue.shift()!;
    const tail = currentPath[currentPath.length - 1];
    const neighbors = adjacency.get(tail) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      const candidate = [...currentPath, next];
      if (next === targetNodeId) return candidate;
      visited.add(next);
      queue.push(candidate);
    }
  }

  return null;
}

export function findPrimaryHostId(topology: McpTopology): string | null {
  const enabledHost = topology.nodes.find((n) => n.kind === 'host' && n.enabled);
  if (enabledHost) return enabledHost.id;
  const anyHost = topology.nodes.find((n) => n.kind === 'host');
  return anyHost ? anyHost.id : topology.nodes[0]?.id ?? null;
}

export function findOrphanNodeIds(topology: McpTopology): string[] {
  const connected = new Set<string>();
  for (const link of topology.links) {
    if (!link.enabled) continue;
    connected.add(link.sourceId);
    connected.add(link.targetId);
  }
  return topology.nodes.filter((n) => !connected.has(n.id)).map((n) => n.id);
}

export interface SchemaValidationIssue {
  field: string;
  reason: string;
}

export function validatePayloadAgainstSchema(
  payload: Record<string, unknown>,
  schema: Record<string, JsonSchemaField>,
): SchemaValidationIssue[] {
  const issues: SchemaValidationIssue[] = [];
  for (const [field, spec] of Object.entries(schema)) {
    const value = payload[field];
    if (value === undefined || value === null || value === '') {
      if (spec.required) {
        issues.push({ field, reason: `Missing required ${spec.type} parameter "${field}"` });
      }
      continue;
    }

    if (spec.type === 'array') {
      if (!Array.isArray(value)) {
        issues.push({ field, reason: `Expected array for "${field}"` });
      }
    } else if (spec.type === 'object') {
      if (typeof value !== 'object' || Array.isArray(value)) {
        issues.push({ field, reason: `Expected object for "${field}"` });
      }
    } else if (typeof value !== spec.type) {
      issues.push({ field, reason: `Expected ${spec.type} for "${field}", received ${typeof value}` });
    }
  }
  return issues;
}

export function estimateTokens(data: unknown): number {
  const serialized = typeof data === 'string' ? data : JSON.stringify(data);
  return Math.max(1, Math.ceil(serialized.length / 4));
}

function byteSize(data: unknown): number {
  const serialized = typeof data === 'string' ? data : JSON.stringify(data);
  return serialized.length;
}

let rpcCounter = 1;

function interpolatePrompt(template: string, payload: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = payload[key];
    return val !== undefined ? String(val) : `{{${key}}}`;
  });
}

function buildSuccessResult(node: McpNode, method: McpMethod, payload: Record<string, unknown>, topology: McpTopology) {
  if (method === 'ping') {
    return { status: 'ok', pong: true, node: node.id };
  }
  if (method === 'notifications/initialized') {
    return { acknowledged: true, notification: 'initialized' };
  }
  if (method === 'notifications/cancelled') {
    return { acknowledged: true, cancelledRequestId: payload.requestId ?? null, reason: payload.reason ?? 'Cancelled' };
  }
  if (method === 'logging/setLevel') {
    const level = typeof payload.level === 'string' ? payload.level : 'info';
    return { level, appliedTo: node.name };
  }
  if (method === 'completion/complete') {
    const arg = (payload.argument as { value?: string } | undefined)?.value ?? '';
    return {
      completion: {
        values: [`${arg}h`, `${arg}d`, '24h', '7d'].slice(0, 3),
        total: 3,
        hasMore: false,
      },
    };
  }
  if (method === 'resources/templates/list') {
    return {
      resourceTemplates: topology.nodes
        .filter((n) => n.kind === 'resource' && n.enabled)
        .map((n) => ({
          uriTemplate: n.config.uriTemplate ?? `memo://${n.id}/{slug}`,
          name: n.name,
          mimeType: n.config.mimeType ?? 'application/json',
        })),
    };
  }
  if (method === 'initialize') {
    return {
      protocolVersion: '2025-03-26',
      capabilities: {
        tools: { listChanged: topology.nodes.some((n) => n.kind === 'tool') },
        resources: { subscribe: topology.nodes.some((n) => n.kind === 'resource') },
        prompts: { listChanged: topology.nodes.some((n) => n.kind === 'prompt') },
        logging: {},
        completions: {},
      },
      serverInfo: {
        name: topology.name.toLowerCase().replace(/\s+/g, '-'),
        version: '2.0.0',
      },
    };
  }
  if (method === 'tools/list') {
    return {
      tools: topology.nodes
        .filter((n) => n.kind === 'tool' && n.enabled)
        .map((n) => ({
          name: n.name.toLowerCase().replace(/\s+/g, '_'),
          description: n.description,
          inputSchema: {
            type: 'object',
            properties: Object.fromEntries(
              Object.entries(n.config.schema).map(([k, v]) => [k, { type: v.type, description: v.description }]),
            ),
            required: Object.entries(n.config.schema)
              .filter(([, v]) => v.required)
              .map(([k]) => k),
          },
        })),
    };
  }
  if (method === 'resources/list') {
    return {
      resources: topology.nodes
        .filter((n) => n.kind === 'resource' && n.enabled)
        .map((n) => ({
          uri: n.config.uriTemplate ?? `memo://${n.id}`,
          name: n.name,
          mimeType: n.config.mimeType ?? 'application/json',
        })),
    };
  }
  if (method === 'prompts/list') {
    return {
      prompts: topology.nodes
        .filter((n) => n.kind === 'prompt' && n.enabled)
        .map((n) => ({
          name: n.name.toLowerCase().replace(/\s+/g, '_'),
          description: n.description,
          arguments: Object.entries(n.config.schema).map(([k, v]) => ({
            name: k,
            description: v.description,
            required: Boolean(v.required),
          })),
        })),
    };
  }
  if (method === 'prompts/get' && node.config.templateText) {
    const rendered = interpolatePrompt(node.config.templateText, payload);
    return {
      description: node.description,
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: rendered },
        },
      ],
    };
  }

  return structuredClone(node.config.sampleResponse);
}

export function executeMcpCall(
  topology: McpTopology,
  options: {
    targetNodeId: string;
    method: McpMethod;
    payload?: Record<string, unknown>;
    sourceNodeId?: string;
    timestamp?: number;
    fault?: FaultType;
  },
): TelemetrySpan {
  const timestamp = options.timestamp ?? Date.now();
  const payload = options.payload ?? {};
  const sourceNodeId = options.sourceNodeId ?? findPrimaryHostId(topology) ?? options.targetNodeId;
  const targetNode = topology.nodes.find((n) => n.id === options.targetNodeId);
  const rpcId = rpcCounter++;
  const traceId = `tr-${rpcId.toString(16).padStart(4, '0')}-${timestamp.toString(36).slice(-4)}`;
  const rootSpanId = `span-${rpcId}-${timestamp}`;
  const fault = options.fault ?? 'none';

  const requestJson: Record<string, unknown> = options.method.startsWith('notifications/')
    ? { jsonrpc: '2.0', method: options.method, params: payload }
    : {
        jsonrpc: '2.0',
        id: rpcId,
        method: options.method,
        params:
          options.method === 'tools/call'
            ? { name: targetNode?.name.toLowerCase().replace(/\s+/g, '_') ?? options.targetNodeId, arguments: payload }
            : payload,
      };

  if (!targetNode) {
    const errorJson = {
      jsonrpc: '2.0',
      id: rpcId,
      error: { code: -32601, message: `Target node "${options.targetNodeId}" not found in topology.` },
    };
    return {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      source: 'simulated',
      timestamp,
      method: options.method,
      sourceNodeId,
      targetNodeId: options.targetNodeId,
      targetNodeName: 'Unknown Node',
      path: [],
      hops: [],
      status: 'error',
      errorCode: -32601,
      errorMessage: errorJson.error.message,
      durationMs: 4,
      requestBytes: byteSize(requestJson),
      responseBytes: byteSize(errorJson),
      tokensEstimated: estimateTokens(requestJson) + estimateTokens(errorJson),
      faultInjected: fault,
      requestJson,
      responseJson: errorJson,
    };
  }

  const route = findRoutePath(topology, sourceNodeId, targetNode.id);
  if (!route) {
    const reason = !targetNode.enabled
      ? `Node "${targetNode.name}" is currently disabled.`
      : `No active conduit path from host to "${targetNode.name}".`;
    const errorJson = {
      jsonrpc: '2.0',
      id: rpcId,
      error: { code: -32000, message: reason },
    };
    return {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      source: 'simulated',
      timestamp,
      method: options.method,
      sourceNodeId,
      targetNodeId: targetNode.id,
      targetNodeName: targetNode.name,
      path: [sourceNodeId],
      hops: [],
      status: 'error',
      errorCode: -32000,
      errorMessage: reason,
      durationMs: 6,
      requestBytes: byteSize(requestJson),
      responseBytes: byteSize(errorJson),
      tokensEstimated: estimateTokens(requestJson) + estimateTokens(errorJson),
      faultInjected: fault,
      requestJson,
      responseJson: errorJson,
    };
  }

  const hops: HopMetric[] = [];
  let runningMs = 0;
  let prevSpanId: string | null = null;
  for (let i = 0; i < route.length; i++) {
    const nodeId = route[i];
    const node = topology.nodes.find((n) => n.id === nodeId)!;
    const overhead = Math.max(4, Math.round(node.config.baseLatencyMs));
    const hopSpanId = `${rootSpanId}-h${i}`;
    hops.push({
      nodeId: node.id,
      nodeName: node.name,
      kind: node.kind,
      durationMs: overhead,
      offsetMs: runningMs,
      spanId: hopSpanId,
      parentSpanId: prevSpanId,
      status: 'ok',
    });
    prevSpanId = hopSpanId;
    runningMs += overhead;
  }

  if (fault !== 'none') {
    const faultMap = {
      error: { code: -32603, message: `Simulated upstream execution error on "${targetNode.name}".`, extraMs: 0, retries: 1 },
      timeout: { code: -32001, message: `Simulated timeout after ${targetNode.config.timeoutMs}ms waiting for "${targetNode.name}".`, extraMs: targetNode.config.timeoutMs, retries: 2 },
      'auth-failure': { code: -32003, message: `Simulated OAuth 2.1 rejection (401 Unauthorized) on "${targetNode.name}".`, extraMs: 0, retries: 0 },
    }[fault];
    if (hops.length > 0) {
      hops[hops.length - 1].status = 'error';
      hops[hops.length - 1].errorMessage = faultMap.message;
    }
    const errorJson = {
      jsonrpc: '2.0',
      id: rpcId,
      error: { code: faultMap.code, message: faultMap.message },
    };
    return {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      source: 'simulated',
      timestamp,
      method: options.method,
      sourceNodeId,
      targetNodeId: targetNode.id,
      targetNodeName: targetNode.name,
      path: route,
      hops,
      status: 'error',
      errorCode: faultMap.code,
      errorMessage: faultMap.message,
      durationMs: runningMs + faultMap.extraMs,
      requestBytes: byteSize(requestJson),
      responseBytes: byteSize(errorJson),
      tokensEstimated: estimateTokens(requestJson) + estimateTokens(errorJson),
      retryCount: faultMap.retries,
      faultInjected: fault,
      requestJson,
      responseJson: errorJson,
    };
  }

  const enforcesSchema =
    options.method === 'tools/call' ||
    options.method === 'resources/read' ||
    options.method === 'prompts/get' ||
    options.method === 'sampling/createMessage' ||
    options.method === 'elicitation/create' ||
    options.method === 'registry/search' ||
    options.method === 'oauth/token' ||
    options.method === 'memory/search';

  if (enforcesSchema && Object.keys(targetNode.config.schema).length > 0) {
    const issues = validatePayloadAgainstSchema(payload, targetNode.config.schema);
    if (issues.length > 0) {
      const errorMessage = issues.map((i) => i.reason).join('; ');
      if (hops.length > 0) {
        hops[hops.length - 1].status = 'error';
        hops[hops.length - 1].errorMessage = errorMessage;
      }
      const errorJson = {
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32602, message: `Invalid params: ${errorMessage}`, data: { issues } },
      };
      return {
        id: rootSpanId,
        traceId,
        parentSpanId: null,
        source: 'simulated',
        timestamp,
        method: options.method,
        sourceNodeId,
        targetNodeId: targetNode.id,
        targetNodeName: targetNode.name,
        path: route,
        hops,
        status: 'error',
        errorCode: -32602,
        errorMessage,
        durationMs: runningMs,
        requestBytes: byteSize(requestJson),
        responseBytes: byteSize(errorJson),
        tokensEstimated: estimateTokens(requestJson) + estimateTokens(errorJson),
        faultInjected: 'none',
        requestJson,
        responseJson: errorJson,
      };
    }
  }

  const result = buildSuccessResult(targetNode, options.method, payload, topology);
  const responseJson = {
    jsonrpc: '2.0',
    id: rpcId,
    result,
  };

  return {
    id: rootSpanId,
    traceId,
    parentSpanId: null,
    source: 'simulated',
    timestamp,
    method: options.method,
    sourceNodeId,
    targetNodeId: targetNode.id,
    targetNodeName: targetNode.name,
    path: route,
    hops,
    status: 'ok',
    durationMs: runningMs,
    requestBytes: byteSize(requestJson),
    responseBytes: byteSize(responseJson),
    tokensEstimated: estimateTokens(requestJson) + estimateTokens(responseJson),
    faultInjected: 'none',
    retryCount: 0,
    requestJson,
    responseJson,
  };
}

export async function executeLiveProxyCall(
  topology: McpTopology,
  options: {
    targetNodeId: string;
    endpointUrl: string;
    method: McpMethod;
    payload: Record<string, unknown>;
    headers?: Record<string, string>;
  },
): Promise<TelemetrySpan> {
  const timestamp = Date.now();
  const rpcId = rpcCounter++;
  const traceId = `tr-live-${rpcId.toString(16)}`;
  const rootSpanId = `span-live-${rpcId}-${timestamp}`;
  const targetNode = topology.nodes.find((n) => n.id === options.targetNodeId);
  const sourceNodeId = findPrimaryHostId(topology) ?? options.targetNodeId;
  const route = findRoutePath(topology, sourceNodeId, options.targetNodeId) ?? [sourceNodeId, options.targetNodeId];

  const requestJson: Record<string, unknown> = options.method.startsWith('notifications/')
    ? { jsonrpc: '2.0', method: options.method, params: options.payload }
    : { jsonrpc: '2.0', id: rpcId, method: options.method, params: options.payload };

  try {
    const res = await fetch('/api/mcp/proxy', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: options.endpointUrl,
        payload: requestJson,
        headers: options.headers ?? {},
        timeoutMs: targetNode?.config.timeoutMs ?? 8000,
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      statusCode?: number;
      durationMs?: number;
      error?: string;
      body?: Record<string, unknown>;
      responseHeaders?: Record<string, string>;
    };
    const responseJson = (data.body ?? { error: { code: data.statusCode ?? -32000, message: data.error ?? 'Proxy error' } }) as Record<string, unknown>;
    const hasRpcError = Boolean((responseJson as { error?: unknown }).error);
    const isOk = Boolean(data.ok) && !hasRpcError;

    return {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      source: 'live-proxy',
      timestamp,
      method: options.method,
      sourceNodeId,
      targetNodeId: options.targetNodeId,
      targetNodeName: targetNode?.name ?? options.endpointUrl,
      path: route,
      hops: [
        {
          nodeId: sourceNodeId,
          nodeName: 'Express Proxy',
          kind: 'transport',
          durationMs: 4,
          offsetMs: 0,
          spanId: `${rootSpanId}-proxy`,
          parentSpanId: null,
          status: 'ok',
        },
        {
          nodeId: options.targetNodeId,
          nodeName: targetNode?.name ?? options.endpointUrl,
          kind: targetNode?.kind ?? 'tool',
          durationMs: Math.max(1, (data.durationMs ?? 12) - 4),
          offsetMs: 4,
          spanId: `${rootSpanId}-remote`,
          parentSpanId: `${rootSpanId}-proxy`,
          status: isOk ? 'ok' : 'error',
          errorMessage: isOk ? undefined : data.error,
        },
      ],
      status: isOk ? 'ok' : 'error',
      statusCode: data.statusCode ?? res.status,
      errorMessage: isOk ? undefined : data.error ?? 'Remote MCP server returned an error payload.',
      durationMs: data.durationMs ?? 0,
      requestBytes: byteSize(requestJson),
      responseBytes: byteSize(responseJson),
      tokensEstimated: estimateTokens(requestJson) + estimateTokens(responseJson),
      headersRedacted: data.responseHeaders,
      requestJson,
      responseJson,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach /api/mcp/proxy.';
    const responseJson = { jsonrpc: '2.0', id: rpcId, error: { code: -32000, message } };
    return {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      source: 'live-proxy',
      timestamp,
      method: options.method,
      sourceNodeId,
      targetNodeId: options.targetNodeId,
      targetNodeName: targetNode?.name ?? options.endpointUrl,
      path: route,
      hops: [],
      status: 'error',
      errorCode: -32000,
      errorMessage: message,
      durationMs: 0,
      requestBytes: byteSize(requestJson),
      responseBytes: byteSize(responseJson),
      tokensEstimated: estimateTokens(requestJson) + estimateTokens(responseJson),
      requestJson,
      responseJson,
    };
  }
}

function mapKindToStageLabel(kind: McpNodeKind, idx: number, total: number): string {
  if (idx === 0) return 'Client';
  if (kind === 'transport' || kind === 'router' || kind === 'guardrail' || kind === 'auth') return 'Gateway';
  if (kind === 'tool') return idx === total - 1 ? 'Tool' : 'MCP Server';
  if (idx === total - 1) return 'MCP Server';
  return 'MCP Server';
}

export function buildDebugSession(
  topology: McpTopology,
  options: { targetNodeId: string; method: McpMethod; payload: Record<string, unknown>; fault: FaultType },
): DebugSession {
  const span = executeMcpCall(topology, {
    targetNodeId: options.targetNodeId,
    method: options.method,
    payload: options.payload,
    fault: options.fault,
  });

  const breakpointLinks = new Set<string>();
  for (const l of topology.links) {
    if (l.breakpoint && l.enabled) {
      breakpointLinks.add(`${l.sourceId}->${l.targetId}`);
      breakpointLinks.add(`${l.targetId}->${l.sourceId}`);
    }
  }

  const stages: DebugStage[] = [];
  for (let i = 0; i < span.hops.length; i++) {
    const hop = span.hops[i];
    const prevId = i > 0 ? span.hops[i - 1].nodeId : null;
    const hitBp = prevId ? breakpointLinks.has(`${prevId}->${hop.nodeId}`) : false;
    stages.push({
      id: `stg-${i}-${hop.nodeId}`,
      stageLabel: mapKindToStageLabel(hop.kind, i, span.hops.length),
      nodeId: hop.nodeId,
      nodeName: hop.nodeName,
      kind: hop.kind,
      status: 'pending',
      durationMs: hop.durationMs,
      startedAtOffsetMs: hop.offsetMs,
      payload: span.requestJson,
      response: i === span.hops.length - 1 ? span.responseJson : { forwarded: true, nextHop: span.hops[i + 1]?.nodeName },
      errorMessage: hop.errorMessage,
      retries: i === span.hops.length - 1 ? (span.retryCount ?? 0) : 0,
      breakpointHit: hitBp,
    });
  }

  if (stages.length > 0) {
    stages.push({
      id: `stg-resp`,
      stageLabel: 'Response',
      nodeId: span.sourceNodeId,
      nodeName: topology.nodes.find((n) => n.id === span.sourceNodeId)?.name ?? 'Client Host',
      kind: 'host',
      status: 'pending',
      durationMs: 2,
      startedAtOffsetMs: span.durationMs,
      payload: span.requestJson,
      response: span.responseJson,
      errorMessage: span.errorMessage,
      retries: 0,
    });
  }

  const firstBreakpoint = stages.findIndex((s) => s.breakpointHit);
  const startCursor = 0;
  if (stages[startCursor]) {
    stages[startCursor].status = firstBreakpoint === 0 ? 'paused' : stages[startCursor].errorMessage ? 'error' : 'completed';
  }

  return {
    id: `dbg-${Date.now()}`,
    requestId: span.id,
    method: options.method,
    targetNodeId: options.targetNodeId,
    targetNodeName: span.targetNodeName,
    startedAt: span.timestamp,
    source: 'simulated',
    fault: options.fault,
    status: firstBreakpoint === 0 ? 'paused' : span.status === 'error' ? 'error' : 'running',
    cursor: startCursor,
    stages,
    span,
  };
}

export function inferEvalCategory(evalCase: EvalCase): EvalCategory {
  if (evalCase.category) return evalCase.category;
  if (evalCase.method === 'initialize' || evalCase.method === 'ping') return 'protocol-compliance';
  if (evalCase.method === 'tools/list') return 'tool-discovery';
  if (evalCase.method === 'resources/read' || evalCase.method === 'resources/list') return 'resource-access';
  if (evalCase.method === 'oauth/token' || evalCase.assertPathIncludesKind === 'guardrail') return 'auth-authorization';
  if (evalCase.expectStatus === 'error' && evalCase.assertErrorCode === -32602) return 'schema-validation';
  if (evalCase.expectStatus === 'error') return 'error-handling';
  if (evalCase.method === 'sampling/createMessage' || evalCase.method === 'elicitation/create') return 'agent-tool-interaction';
  return 'tool-execution';
}

export function evaluateCase(topology: McpTopology, evalCase: EvalCase): { result: EvalResult; span: TelemetrySpan } {
  const span = executeMcpCall(topology, {
    targetNodeId: evalCase.targetNodeId,
    method: evalCase.method,
    payload: evalCase.payload,
  });

  const failures: string[] = [];

  if (span.status !== evalCase.expectStatus) {
    failures.push(`Expected status "${evalCase.expectStatus}", received "${span.status}"`);
  }

  if (span.durationMs > evalCase.maxLatencyMs) {
    failures.push(`Latency ${span.durationMs}ms exceeded SLA budget ${evalCase.maxLatencyMs}ms`);
  }

  if (evalCase.assertErrorCode !== undefined && span.errorCode !== evalCase.assertErrorCode) {
    failures.push(`Expected error code ${evalCase.assertErrorCode}, received ${span.errorCode ?? 'none'}`);
  }

  if (evalCase.assertKeyPresent) {
    const resultObj = (span.responseJson.result as Record<string, unknown> | undefined) ?? {};
    if (!(evalCase.assertKeyPresent in resultObj)) {
      failures.push(`Expected response key "${evalCase.assertKeyPresent}" in result`);
    }
  }

  if (evalCase.assertPathIncludesKind) {
    const includesKind = span.path.some((nodeId) => {
      const node = topology.nodes.find((n) => n.id === nodeId);
      return node?.kind === evalCase.assertPathIncludesKind;
    });
    if (!includesKind) {
      failures.push(`Route path does not pass through a "${evalCase.assertPathIncludesKind}" node`);
    }
  }

  const passed = failures.length === 0;
  const result: EvalResult = {
    evalId: evalCase.id,
    evalName: evalCase.name,
    category: inferEvalCategory(evalCase),
    passed,
    status: span.status,
    latencyMs: span.durationMs,
    tokensEstimated: span.tokensEstimated,
    path: span.path,
    message: passed
      ? `Passed in ${span.durationMs}ms across ${span.path.length} hops`
      : failures.join(' · '),
    executedAt: span.timestamp,
    spanId: span.id,
    source: span.source ?? 'simulated',
  };

  return { result, span };
}

export function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(sortedValues.length - 1, Math.max(0, Math.ceil((percentile / 100) * sortedValues.length) - 1));
  return sortedValues[idx];
}

export function computeEvalRunMetrics(results: EvalResult[]): EvalRunMetrics {
  const total = results.length;
  if (total === 0) {
    return {
      total: 0,
      passed: 0,
      failed: 0,
      passRate: 0,
      failRate: 0,
      avgLatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      errorCount: 0,
      toolSuccessRate: 0,
      complianceScore: 0,
    };
  }
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;
  const durations = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const sum = durations.reduce((acc, v) => acc + v, 0);
  const errorCount = results.filter((r) => r.status === 'error').length;
  const toolCases = results.filter((r) => r.category === 'tool-execution' || r.category === 'tool-discovery');
  const toolPassed = toolCases.filter((r) => r.passed).length;
  const protoCases = results.filter((r) => r.category === 'protocol-compliance' || r.category === 'schema-validation');
  const protoPassed = protoCases.filter((r) => r.passed).length;

  return {
    total,
    passed,
    failed,
    passRate: Math.round((passed / total) * 100),
    failRate: Math.round((failed / total) * 100),
    avgLatencyMs: Math.round(sum / total),
    p95LatencyMs: computePercentile(durations, 95),
    p99LatencyMs: computePercentile(durations, 99),
    errorCount,
    toolSuccessRate: toolCases.length > 0 ? Math.round((toolPassed / toolCases.length) * 100) : Math.round((passed / total) * 100),
    complianceScore: protoCases.length > 0 ? Math.round((protoPassed / protoCases.length) * 100) : Math.round((passed / total) * 100),
  };
}

export function runEvalSuite(topology: McpTopology): { results: EvalResult[]; spans: TelemetrySpan[]; metrics: EvalRunMetrics } {
  const results: EvalResult[] = [];
  const spans: TelemetrySpan[] = [];
  for (const evalCase of topology.evals) {
    const { result, span } = evaluateCase(topology, evalCase);
    results.push(result);
    spans.push(span);
  }
  return { results, spans, metrics: computeEvalRunMetrics(results) };
}

export function runNamedEvalSuite(topology: McpTopology, suiteId: string, suiteName: string, cases: EvalCase[]): { run: EvalRun; spans: TelemetrySpan[] } {
  const results: EvalResult[] = [];
  const spans: TelemetrySpan[] = [];
  for (const c of cases) {
    const { result, span } = evaluateCase(topology, c);
    results.push(result);
    spans.push(span);
  }
  return {
    run: {
      id: `run-${Date.now()}`,
      suiteId,
      suiteName,
      topologyName: topology.name,
      executedAt: Date.now(),
      source: 'simulated',
      results,
      metrics: computeEvalRunMetrics(results),
    },
    spans,
  };
}

export function exportEvalRunCsv(run: EvalRun): string {
  const header = ['evalId', 'evalName', 'category', 'passed', 'status', 'latencyMs', 'tokensEstimated', 'source', 'message'].join(',');
  const rows = run.results.map((r) =>
    [
      r.evalId,
      JSON.stringify(r.evalName),
      r.category,
      r.passed ? 'true' : 'false',
      r.status,
      String(r.latencyMs),
      String(r.tokensEstimated),
      r.source,
      JSON.stringify(r.message),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export function createLogsFromSpan(span: TelemetrySpan): LogEntry[] {
  const correlationId = span.traceId ?? span.id;
  const source = span.source ?? 'simulated';
  const entries: LogEntry[] = [
    {
      id: `log-${span.id}-start`,
      timestamp: span.timestamp,
      level: 'info',
      componentId: span.sourceNodeId,
      componentName: span.hops[0]?.nodeName ?? 'Host',
      correlationId,
      source,
      message: `Dispatched ${span.method} to ${span.targetNodeName} (${span.requestBytes}B)`,
    },
  ];
  for (const hop of span.hops) {
    if (hop.status === 'error') {
      entries.push({
        id: `log-${span.id}-${hop.nodeId}`,
        timestamp: span.timestamp + hop.offsetMs,
        level: 'error',
        componentId: hop.nodeId,
        componentName: hop.nodeName,
        correlationId,
        source,
        message: hop.errorMessage ?? `Error at ${hop.nodeName}`,
      });
    } else if (hop.durationMs >= 60) {
      entries.push({
        id: `log-${span.id}-${hop.nodeId}`,
        timestamp: span.timestamp + hop.offsetMs,
        level: 'warn',
        componentId: hop.nodeId,
        componentName: hop.nodeName,
        correlationId,
        source,
        message: `Slow hop detected (${hop.durationMs}ms) on ${hop.nodeName}`,
      });
    } else {
      entries.push({
        id: `log-${span.id}-${hop.nodeId}`,
        timestamp: span.timestamp + hop.offsetMs,
        level: 'debug',
        componentId: hop.nodeId,
        componentName: hop.nodeName,
        correlationId,
        source,
        message: `Forwarded through ${hop.nodeName} in ${hop.durationMs}ms`,
      });
    }
  }
  entries.push({
    id: `log-${span.id}-end`,
    timestamp: span.timestamp + span.durationMs,
    level: span.status === 'ok' ? 'info' : 'error',
    componentId: span.targetNodeId,
    componentName: span.targetNodeName,
    correlationId,
    source,
    message:
      span.status === 'ok'
        ? `Completed ${span.method} in ${span.durationMs}ms (${span.tokensEstimated} tok)`
        : `Failed ${span.method}: ${span.errorMessage ?? 'unknown error'}`,
  });
  return entries;
}

export interface TelemetrySummary {
  totalCalls: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  meanLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  totalTokens: number;
  totalBytes: number;
  requestsPerMinute: number;
  byMethod: Array<{ method: string; count: number; avgMs: number }>;
  byNode: Array<{ nodeId: string; nodeName: string; kind: McpNodeKind; avgMs: number; calls: number }>;
}

export function summarizeTelemetry(spans: TelemetrySpan[]): TelemetrySummary {
  if (spans.length === 0) {
    return {
      totalCalls: 0,
      successCount: 0,
      failureCount: 0,
      successRate: 100,
      meanLatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      totalTokens: 0,
      totalBytes: 0,
      requestsPerMinute: 0,
      byMethod: [],
      byNode: [],
    };
  }

  const okCount = spans.filter((s) => s.status === 'ok').length;
  const durations = spans.map((s) => s.durationMs).sort((a, b) => a - b);
  const sumDuration = durations.reduce((acc, v) => acc + v, 0);
  const timestamps = spans.map((s) => s.timestamp);
  const windowMinutes = Math.max(1, (Math.max(...timestamps) - Math.min(...timestamps)) / 60000);

  const methodMap = new Map<string, { count: number; sumMs: number }>();
  const nodeMap = new Map<string, { nodeName: string; kind: McpNodeKind; sumMs: number; calls: number }>();

  for (const span of spans) {
    const m = methodMap.get(span.method) ?? { count: 0, sumMs: 0 };
    m.count += 1;
    m.sumMs += span.durationMs;
    methodMap.set(span.method, m);

    for (const hop of span.hops) {
      const entry = nodeMap.get(hop.nodeId) ?? {
        nodeName: hop.nodeName,
        kind: hop.kind,
        sumMs: 0,
        calls: 0,
      };
      entry.sumMs += hop.durationMs;
      entry.calls += 1;
      nodeMap.set(hop.nodeId, entry);
    }
  }

  return {
    totalCalls: spans.length,
    successCount: okCount,
    failureCount: spans.length - okCount,
    successRate: Math.round((okCount / spans.length) * 100),
    meanLatencyMs: Math.round(sumDuration / spans.length),
    p95LatencyMs: computePercentile(durations, 95),
    p99LatencyMs: computePercentile(durations, 99),
    totalTokens: spans.reduce((acc, s) => acc + s.tokensEstimated, 0),
    totalBytes: spans.reduce((acc, s) => acc + s.requestBytes + s.responseBytes, 0),
    requestsPerMinute: Math.round((spans.length / windowMinutes) * 10) / 10,
    byMethod: Array.from(methodMap.entries())
      .map(([method, stats]) => ({
        method,
        count: stats.count,
        avgMs: Math.round(stats.sumMs / stats.count),
      }))
      .sort((a, b) => b.count - a.count),
    byNode: Array.from(nodeMap.entries())
      .map(([nodeId, stats]) => ({
        nodeId,
        nodeName: stats.nodeName,
        kind: stats.kind,
        avgMs: Math.round(stats.sumMs / stats.calls),
        calls: stats.calls,
      }))
      .sort((a, b) => b.avgMs - a.avgMs),
  };
}
