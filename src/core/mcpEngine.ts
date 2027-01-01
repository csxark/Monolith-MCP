import type {
  EvalCase,
  EvalResult,
  HopMetric,
  JsonSchemaField,
  McpMethod,
  McpNode,
  McpNodeKind,
  McpTopology,
  TelemetrySpan,
} from './types';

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

/**
 * Finds the shortest enabled path from a host node (or specified source) to a target node.
 * Treats conduits as bidirectional for routing traversal.
 */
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
  if (method === 'initialize') {
    return {
      protocolVersion: '2025-03-26',
      capabilities: {
        tools: { listChanged: topology.nodes.some((n) => n.kind === 'tool') },
        resources: { subscribe: topology.nodes.some((n) => n.kind === 'resource') },
        prompts: { listChanged: topology.nodes.some((n) => n.kind === 'prompt') },
      },
      serverInfo: {
        name: topology.name.toLowerCase().replace(/\s+/g, '-'),
        version: '1.0.0',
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

/**
 * Executes a deterministic JSON-RPC 2.0 call against the live topology graph.
 * Computes exact BFS route path, per-hop latency breakdown, schema validation,
 * byte sizes, and estimated token counts.
 */
export function executeMcpCall(
  topology: McpTopology,
  options: {
    targetNodeId: string;
    method: McpMethod;
    payload?: Record<string, unknown>;
    sourceNodeId?: string;
    timestamp?: number;
  },
): TelemetrySpan {
  const timestamp = options.timestamp ?? Date.now();
  const payload = options.payload ?? {};
  const sourceNodeId = options.sourceNodeId ?? findPrimaryHostId(topology) ?? options.targetNodeId;
  const targetNode = topology.nodes.find((n) => n.id === options.targetNodeId);
  const rpcId = rpcCounter++;

  const requestJson: Record<string, unknown> = {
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
      id: `span-${rpcId}-${timestamp}`,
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
      id: `span-${rpcId}-${timestamp}`,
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
      requestJson,
      responseJson: errorJson,
    };
  }

  const hops: HopMetric[] = [];
  let runningMs = 0;
  for (const nodeId of route) {
    const node = topology.nodes.find((n) => n.id === nodeId)!;
    const overhead = Math.max(4, Math.round(node.config.baseLatencyMs));
    hops.push({
      nodeId: node.id,
      nodeName: node.name,
      kind: node.kind,
      durationMs: overhead,
      offsetMs: runningMs,
    });
    runningMs += overhead;
  }

  // Validate schema if the method passes typed params and node defines a schema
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
      const errorJson = {
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32602, message: `Invalid params: ${errorMessage}`, data: { issues } },
      };
      return {
        id: `span-${rpcId}-${timestamp}`,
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
    id: `span-${rpcId}-${timestamp}`,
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
    requestJson,
    responseJson,
  };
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
  };

  return { result, span };
}

export function runEvalSuite(topology: McpTopology): { results: EvalResult[]; spans: TelemetrySpan[] } {
  const results: EvalResult[] = [];
  const spans: TelemetrySpan[] = [];
  for (const evalCase of topology.evals) {
    const { result, span } = evaluateCase(topology, evalCase);
    results.push(result);
    spans.push(span);
  }
  return { results, spans };
}

export interface TelemetrySummary {
  totalCalls: number;
  successRate: number;
  meanLatencyMs: number;
  p95LatencyMs: number;
  totalTokens: number;
  totalBytes: number;
  byMethod: Array<{ method: string; count: number; avgMs: number }>;
  byNode: Array<{ nodeId: string; nodeName: string; kind: McpNodeKind; avgMs: number; calls: number }>;
}

export function summarizeTelemetry(spans: TelemetrySpan[]): TelemetrySummary {
  if (spans.length === 0) {
    return {
      totalCalls: 0,
      successRate: 100,
      meanLatencyMs: 0,
      p95LatencyMs: 0,
      totalTokens: 0,
      totalBytes: 0,
      byMethod: [],
      byNode: [],
    };
  }

  const okCount = spans.filter((s) => s.status === 'ok').length;
  const durations = spans.map((s) => s.durationMs).sort((a, b) => a - b);
  const sumDuration = durations.reduce((acc, v) => acc + v, 0);
  const p95Index = Math.min(durations.length - 1, Math.floor(durations.length * 0.95));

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
    successRate: Math.round((okCount / spans.length) * 100),
    meanLatencyMs: Math.round(sumDuration / spans.length),
    p95LatencyMs: durations[p95Index],
    totalTokens: spans.reduce((acc, s) => acc + s.tokensEstimated, 0),
    totalBytes: spans.reduce((acc, s) => acc + s.requestBytes + s.responseBytes, 0),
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
