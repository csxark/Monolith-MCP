import { executeMcpCall, estimateTokens } from './mcpEngine';
import type { AgentConfig, AgentRun, AgentRunStep, McpTopology } from './types';

export function startDeterministicAgentRun(
  topology: McpTopology,
  config: AgentConfig,
  userPrompt: string,
): AgentRun {
  const startedAt = Date.now();
  const steps: AgentRunStep[] = [];
  const allowedNodes = topology.nodes.filter((n) => n.enabled && config.allowedNodeIds.includes(n.id));
  const toolNodes = allowedNodes.filter((n) => n.kind === 'tool' || n.kind === 'memory' || n.kind === 'resource');

  steps.push({
    id: `ag-plan-${startedAt}`,
    phase: 'plan',
    title: 'Interpret agent instructions',
    detail: `Prompt: "${userPrompt.slice(0, 120)}" · Context cap: ${config.contextLimitTokens} tok · Max calls: ${config.maxToolCalls}`,
    status: 'ok',
    tokensEstimated: estimateTokens(config.instructions) + estimateTokens(userPrompt),
    durationMs: 12,
    timestamp: startedAt,
  });

  steps.push({
    id: `ag-disc-${startedAt}`,
    phase: 'discover',
    title: 'Discover permitted MCP tools',
    detail: `Exposed ${toolNodes.length} allowed node(s) from ${topology.nodes.length} total topology modules.`,
    response: { allowed: toolNodes.map((n) => n.name) },
    status: 'ok',
    tokensEstimated: Math.max(8, toolNodes.length * 14),
    durationMs: 18,
    timestamp: startedAt + 12,
  });

  if (toolNodes.length === 0) {
    steps.push({
      id: `ag-none-${startedAt}`,
      phase: 'response',
      title: 'No accessible tools',
      detail: 'Agent policy blocks all tool/resource nodes. Enable at least one allowed MCP server.',
      status: 'error',
      tokensEstimated: 18,
      durationMs: 4,
      timestamp: startedAt + 30,
    });
    return {
      id: `agrun-${startedAt}`,
      prompt: userPrompt,
      status: 'error',
      steps,
      totalTokens: steps.reduce((a, s) => a + s.tokensEstimated, 0),
      totalDurationMs: steps.reduce((a, s) => a + s.durationMs, 0),
      toolCallsUsed: 0,
      startedAt,
      source: 'simulated',
    };
  }

  // Deterministic keyword matching to select the most relevant permitted node
  const q = userPrompt.toLowerCase();
  const scored = toolNodes
    .map((n) => {
      const hay = `${n.name} ${n.subtitle} ${n.description} ${n.kind}`.toLowerCase();
      let score = 0;
      for (const word of q.split(/\s+/).filter((w) => w.length > 2)) {
        if (hay.includes(word)) score += 2;
      }
      if (n.kind === 'tool') score += 1;
      return { node: n, score };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = scored[0].node;
  steps.push({
    id: `ag-sel-${startedAt}`,
    phase: 'select',
    title: `Selected ${chosen.name}`,
    detail: `Matched "${chosen.subtitle}" within configured permission boundaries.`,
    nodeId: chosen.id,
    nodeName: chosen.name,
    status: 'ok',
    tokensEstimated: 24,
    durationMs: 15,
    timestamp: startedAt + 30,
  });

  const needsApproval =
    config.requireApprovalForKinds.includes(chosen.kind) ||
    topology.nodes.some((n) => n.enabled && n.kind === 'elicitation');

  if (needsApproval) {
    steps.push({
      id: `ag-app-${startedAt}`,
      phase: 'approval',
      title: `Approval required for ${chosen.name}`,
      detail: `Elicitation checkpoint paused execution before invoking ${chosen.name}. Approve or reject below.`,
      nodeId: chosen.id,
      nodeName: chosen.name,
      method: chosen.kind === 'resource' ? 'resources/read' : chosen.kind === 'memory' ? 'memory/search' : 'tools/call',
      payload: chosen.config.samplePayload,
      status: 'pending-approval',
      tokensEstimated: 20,
      durationMs: 0,
      timestamp: startedAt + 45,
    });
    return {
      id: `agrun-${startedAt}`,
      prompt: userPrompt,
      status: 'awaiting-approval',
      steps,
      totalTokens: steps.reduce((a, s) => a + s.tokensEstimated, 0),
      totalDurationMs: steps.reduce((a, s) => a + s.durationMs, 0),
      toolCallsUsed: 0,
      startedAt,
      source: 'simulated',
    };
  }

  return completeAgentRun(topology, config, {
    id: `agrun-${startedAt}`,
    prompt: userPrompt,
    status: 'awaiting-approval',
    steps,
    totalTokens: 0,
    totalDurationMs: 0,
    toolCallsUsed: 0,
    startedAt,
    source: 'simulated',
  }, chosen.id, true);
}

export function completeAgentRun(
  topology: McpTopology,
  config: AgentConfig,
  run: AgentRun,
  targetNodeId: string,
  approved: boolean,
): AgentRun {
  const now = Date.now();
  const nextSteps = run.steps.map((s) =>
    s.status === 'pending-approval'
      ? { ...s, status: approved ? ('approved' as const) : ('rejected' as const), detail: approved ? 'Operator approved tool call.' : 'Operator rejected tool call.' }
      : s,
  );

  if (!approved) {
    nextSteps.push({
      id: `ag-rej-${now}`,
      phase: 'response',
      title: 'Execution halted by policy gate',
      detail: 'Tool invocation was blocked by human approval. No external call occurred.',
      status: 'rejected',
      tokensEstimated: 18,
      durationMs: 4,
      timestamp: now,
    });
    return {
      ...run,
      status: 'rejected',
      steps: nextSteps,
      totalTokens: nextSteps.reduce((a, s) => a + s.tokensEstimated, 0),
      totalDurationMs: nextSteps.reduce((a, s) => a + s.durationMs, 0),
    };
  }

  const targetNode = topology.nodes.find((n) => n.id === targetNodeId);
  if (!targetNode || !config.allowedNodeIds.includes(targetNodeId)) {
    nextSteps.push({
      id: `ag-block-${now}`,
      phase: 'response',
      title: 'Blocked by permission policy',
      detail: 'Target server is outside allowedNodeIds.',
      status: 'error',
      tokensEstimated: 14,
      durationMs: 2,
      timestamp: now,
    });
    return {
      ...run,
      status: 'error',
      steps: nextSteps,
      totalTokens: nextSteps.reduce((a, s) => a + s.tokensEstimated, 0),
      totalDurationMs: nextSteps.reduce((a, s) => a + s.durationMs, 0),
    };
  }

  const method = targetNode.kind === 'resource' ? 'resources/read' : targetNode.kind === 'memory' ? 'memory/search' : 'tools/call';
  const span = executeMcpCall(topology, {
    targetNodeId: targetNode.id,
    method,
    payload: targetNode.config.samplePayload,
  });

  nextSteps.push({
    id: `ag-inv-${now}`,
    phase: 'invoke',
    title: `Invoke ${method} on ${targetNode.name}`,
    detail: `Routed through ${span.path.length} hops in ${span.durationMs}ms.`,
    nodeId: targetNode.id,
    nodeName: targetNode.name,
    method,
    payload: span.requestJson,
    response: span.responseJson,
    status: span.status,
    tokensEstimated: span.tokensEstimated,
    durationMs: span.durationMs,
    timestamp: now,
  });

  if (config.enableSampling && topology.nodes.some((n) => n.enabled && n.kind === 'sampling')) {
    const sampNode = topology.nodes.find((n) => n.enabled && n.kind === 'sampling')!;
    const sampSpan = executeMcpCall(topology, {
      targetNodeId: sampNode.id,
      method: 'sampling/createMessage',
      payload: sampNode.config.samplePayload,
    });
    nextSteps.push({
      id: `ag-samp-${now}`,
      phase: 'sampling',
      title: `Sampling turn via ${sampNode.name}`,
      detail: 'Server requested a recursive host model completion to synthesize result.',
      nodeId: sampNode.id,
      nodeName: sampNode.name,
      method: 'sampling/createMessage',
      response: sampSpan.responseJson,
      status: sampSpan.status,
      tokensEstimated: sampSpan.tokensEstimated,
      durationMs: sampSpan.durationMs,
      timestamp: now + span.durationMs,
    });
  }

  nextSteps.push({
    id: `ag-res-${now}`,
    phase: 'response',
    title: 'Synthesized deterministic agent response',
    detail:
      span.status === 'ok'
        ? `Successfully gathered structured output from ${targetNode.name} while respecting approval gates.`
        : `Reported recoverable failure from ${targetNode.name}: ${span.errorMessage ?? 'error'}`,
    status: span.status,
    tokensEstimated: 32,
    durationMs: 14,
    timestamp: now + span.durationMs + 10,
  });

  return {
    ...run,
    status: span.status === 'ok' ? 'completed' : 'error',
    steps: nextSteps,
    totalTokens: nextSteps.reduce((a, s) => a + s.tokensEstimated, 0),
    totalDurationMs: nextSteps.reduce((a, s) => a + s.durationMs, 0),
    toolCallsUsed: 1,
  };
}
