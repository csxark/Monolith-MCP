import type {
  HealthStatus,
  McpLink,
  McpNode,
  McpNodeKind,
  McpTopology,
  TopologyValidationReport,
  ValidationIssue,
} from './types';

const INCOMPATIBLE_PAIRS = new Set<string>([
  'resource->prompt',
  'prompt->resource',
  'resource->resource',
  'prompt->prompt',
  'roots->prompt',
  'roots->resource',
  'eval->elicitation',
]);

export function checkLinkCompatibility(
  source: McpNode,
  target: McpNode,
): { compatible: boolean; reason?: string } {
  if (source.id === target.id) {
    return { compatible: false, reason: 'Self-loop connections are not supported.' };
  }
  const key = `${source.kind}->${target.kind}`;
  if (INCOMPATIBLE_PAIRS.has(key)) {
    return {
      compatible: false,
      reason: `${source.name} (${source.kind}) should not connect directly to ${target.name} (${target.kind}); route through an MCP Client or Router.`,
    };
  }
  return { compatible: true };
}

export function getAllowedMethodsForKind(kind: McpNodeKind): string[] {
  switch (kind) {
    case 'host':
      return ['initialize', 'ping', 'notifications/initialized', 'notifications/cancelled'];
    case 'router':
      return ['initialize', 'ping', 'tools/list', 'resources/list', 'resources/templates/list', 'prompts/list', 'logging/setLevel', 'notifications/initialized', 'notifications/cancelled'];
    case 'transport':
      return ['initialize', 'ping', 'logging/setLevel', 'notifications/initialized'];
    case 'tool':
      return ['tools/list', 'tools/call', 'ping'];
    case 'resource':
      return ['resources/list', 'resources/read', 'resources/templates/list', 'completion/complete'];
    case 'prompt':
      return ['prompts/list', 'prompts/get', 'completion/complete'];
    case 'memory':
      return ['memory/search', 'tools/call'];
    case 'sampling':
      return ['sampling/createMessage'];
    case 'roots':
      return ['roots/list'];
    case 'elicitation':
      return ['elicitation/create'];
    case 'registry':
      return ['registry/search'];
    case 'auth':
      return ['oauth/token'];
    case 'guardrail':
      return ['initialize', 'ping', 'logging/setLevel'];
    case 'eval':
      return ['ping', 'initialize', 'tools/list', 'resources/list', 'prompts/list'];
    default:
      return ['ping'];
  }
}

function detectDirectedCycles(nodes: McpNode[], links: McpLink[]): string[] {
  const adjacency = new Map<string, string[]>();
  for (const n of nodes) adjacency.set(n.id, []);
  for (const l of links) {
    if (!l.enabled) continue;
    adjacency.get(l.sourceId)?.push(l.targetId);
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const inCycle = new Set<string>();
  const stack: string[] = [];

  const dfs = (id: string) => {
    state.set(id, 1);
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const s = state.get(next) ?? 0;
      if (s === 1) {
        const idx = stack.indexOf(next);
        if (idx >= 0) {
          for (let i = idx; i < stack.length; i++) inCycle.add(stack[i]);
        }
      } else if (s === 0) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(id, 2);
  };

  for (const n of nodes) {
    if ((state.get(n.id) ?? 0) === 0) dfs(n.id);
  }
  return Array.from(inCycle);
}

export function validateTopology(topology: McpTopology): TopologyValidationReport {
  const issues: ValidationIssue[] = [];
  const nodeStates: Record<string, HealthStatus> = {};
  const linkStates: Record<string, HealthStatus> = {};
  const nodeMap = new Map(topology.nodes.map((n) => [n.id, n]));

  const hasHost = topology.nodes.some((n) => n.kind === 'host' && n.enabled);
  const hasAuth = topology.nodes.some((n) => n.kind === 'auth' && n.enabled);

  for (const node of topology.nodes) {
    if (!node.enabled) {
      nodeStates[node.id] = 'inactive';
      continue;
    }
    nodeStates[node.id] = 'healthy';

    if (node.config.transport !== 'stdio' && !node.config.endpoint?.trim()) {
      issues.push({
        id: `cfg-endpoint-${node.id}`,
        severity: 'error',
        code: 'invalid-config',
        message: `${node.name} uses ${node.config.transport} but has no endpoint URL configured.`,
        nodeIds: [node.id],
      });
    }

    if (node.config.baseLatencyMs <= 0 || node.config.timeoutMs < node.config.baseLatencyMs) {
      issues.push({
        id: `cfg-latency-${node.id}`,
        severity: 'warning',
        code: 'invalid-config',
        message: `${node.name} timeout (${node.config.timeoutMs}ms) should exceed its base latency (${node.config.baseLatencyMs}ms).`,
        nodeIds: [node.id],
      });
    }

    if (node.config.authRequired && !hasAuth) {
      issues.push({
        id: `auth-missing-${node.id}`,
        severity: 'warning',
        code: 'missing-auth',
        message: `${node.name} requires authentication, but no enabled OAuth 2.1 Auth Server is present in this topology.`,
        nodeIds: [node.id],
      });
    }
  }

  if (!hasHost && topology.nodes.length > 0) {
    issues.push({
      id: 'dep-no-host',
      severity: 'warning',
      code: 'missing-dependency',
      message: 'No enabled MCP Host node found; routing and evaluation paths require a client host.',
      nodeIds: topology.nodes.map((n) => n.id).slice(0, 1),
    });
  }

  const connectedNodeIds = new Set<string>();
  for (const link of topology.links) {
    if (!link.enabled) {
      linkStates[link.id] = 'inactive';
      continue;
    }
    const src = nodeMap.get(link.sourceId);
    const dst = nodeMap.get(link.targetId);
    if (!src || !dst) {
      linkStates[link.id] = 'error';
      issues.push({
        id: `link-dangling-${link.id}`,
        severity: 'error',
        code: 'missing-dependency',
        message: `Link "${link.label}" references a missing component.`,
        nodeIds: [link.sourceId, link.targetId].filter((id) => nodeMap.has(id)),
        linkId: link.id,
      });
      continue;
    }

    connectedNodeIds.add(src.id);
    connectedNodeIds.add(dst.id);

    if (!src.enabled || !dst.enabled) {
      linkStates[link.id] = 'warning';
      issues.push({
        id: `link-disabled-${link.id}`,
        severity: 'warning',
        code: 'disabled-endpoint',
        message: `Connection "${src.name} → ${dst.name}" touches a disabled component.`,
        nodeIds: [src.id, dst.id],
        linkId: link.id,
      });
      continue;
    }

    const compat = checkLinkCompatibility(src, dst);
    if (!compat.compatible) {
      linkStates[link.id] = 'error';
      issues.push({
        id: `link-compat-${link.id}`,
        severity: 'error',
        code: 'incompatible-connection',
        message: compat.reason ?? 'Incompatible connection.',
        nodeIds: [src.id, dst.id],
        linkId: link.id,
      });
    } else if ((src.config.authRequired || dst.config.authRequired) && !hasAuth) {
      linkStates[link.id] = 'warning';
    } else {
      linkStates[link.id] = 'healthy';
    }
  }

  const orphanIds = topology.nodes.filter((n) => n.enabled && !connectedNodeIds.has(n.id)).map((n) => n.id);
  for (const orphanId of orphanIds) {
    const n = nodeMap.get(orphanId)!;
    issues.push({
      id: `orphan-${orphanId}`,
      severity: 'warning',
      code: 'orphan-node',
      message: `${n.name} is disconnected from the active topology graph.`,
      nodeIds: [orphanId],
    });
  }

  const cycleNodeIds = detectDirectedCycles(topology.nodes, topology.links);
  if (cycleNodeIds.length > 0) {
    issues.push({
      id: `cycle-${cycleNodeIds.join('-')}`,
      severity: 'warning',
      code: 'circular-dependency',
      message: `Directed cycle detected involving ${cycleNodeIds.length} component(s); ensure termination limits are configured.`,
      nodeIds: cycleNodeIds,
    });
  }

  const promote = (id: string, next: HealthStatus) => {
    const cur = nodeStates[id] ?? 'healthy';
    if (cur === 'inactive') return;
    if (next === 'error' || (next === 'warning' && cur === 'healthy')) {
      nodeStates[id] = next;
    }
  };

  for (const issue of issues) {
    for (const id of issue.nodeIds) promote(id, issue.severity === 'error' ? 'error' : 'warning');
  }

  const hasError = issues.some((i) => i.severity === 'error');
  return {
    isValid: !hasError,
    issues,
    nodeStates,
    linkStates,
    orphanIds,
    cycleNodeIds,
  };
}
