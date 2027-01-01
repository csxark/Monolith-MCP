import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPONENT_CATALOG,
  createAgenticMemoryTopology,
  createEnterpriseGatewayTopology,
  createNodeFromTemplate,
  createStandardTopology,
} from './catalog';
import {
  ALL_MCP_METHODS,
  buildDebugSession,
  executeMcpCall,
  exportEvalRunCsv,
  findNextOpenPosition,
  findOrphanNodeIds,
  findRoutePath,
  runEvalSuite,
  runNamedEvalSuite,
  summarizeTelemetry,
  validatePayloadAgainstSchema,
} from './mcpEngine';
import {
  computeLineDiff,
  generateExportArtifact,
  generateMcpClientJson,
  generateTypeScriptServer,
  generateYamlManifest,
  parseTopologyJson,
  serializeTopology,
  validateExportArtifact,
} from './exporters';
import { ARCHITECTURE_TEMPLATES } from './templates';
import { validateTopology } from './validator';
import { detectPlaintextSecrets, runSecurityScenarios } from './securityEngine';
import { completeAgentRun, startDeterministicAgentRun } from './agentEngine';
import { DEFAULT_OAUTH_PROFILE, createInitialPlatformState, localStorageAdapter } from './storage';
import { buildBaseRegistryEntries, validateCustomRegistryEntry } from './registryData';
import type { ExportArtifactId } from './types';

test('findRoutePath traces through guardrail to filesystem tool', () => {
  const topology = createStandardTopology();
  const path = findRoutePath(topology, 'host-primary', 'tool-filesystem');
  assert.deepEqual(path, ['host-primary', 'transport-edge', 'router-core', 'guardrail-policy', 'tool-filesystem']);
});

test('findRoutePath blocks route when intermediate node is disabled', () => {
  const topology = createStandardTopology();
  const guardrail = topology.nodes.find((n) => n.id === 'guardrail-policy')!;
  guardrail.enabled = false;
  const path = findRoutePath(topology, 'host-primary', 'tool-filesystem');
  assert.equal(path, null);
});

test('validatePayloadAgainstSchema catches missing required and wrong type fields', () => {
  const issues = validatePayloadAgainstSchema(
    { encoding: 123 },
    {
      path: { type: 'string', description: 'File path', required: true },
      encoding: { type: 'string', description: 'Encoding', required: false },
    },
  );
  assert.equal(issues.length, 2);
  assert.equal(issues[0].field, 'path');
  assert.equal(issues[1].field, 'encoding');
});

test('executeMcpCall succeeds for valid tool call, fails on invalid schema, and injects faults', () => {
  const topology = createStandardTopology();
  const okSpan = executeMcpCall(topology, {
    targetNodeId: 'tool-filesystem',
    method: 'tools/call',
    payload: { path: 'docs/spec.md', encoding: 'utf-8' },
  });
  assert.equal(okSpan.status, 'ok');
  assert.ok(okSpan.durationMs > 0);
  assert.equal(okSpan.hops.length, 5);

  const errSpan = executeMcpCall(topology, {
    targetNodeId: 'tool-filesystem',
    method: 'tools/call',
    payload: { encoding: 'utf-8' },
  });
  assert.equal(errSpan.status, 'error');
  assert.equal(errSpan.errorCode, -32602);

  const timeoutSpan = executeMcpCall(topology, {
    targetNodeId: 'tool-filesystem',
    method: 'tools/call',
    payload: { path: 'docs/spec.md' },
    fault: 'timeout',
  });
  assert.equal(timeoutSpan.status, 'error');
  assert.equal(timeoutSpan.errorCode, -32001);
  assert.ok((timeoutSpan.retryCount ?? 0) > 0);

  const authSpan = executeMcpCall(topology, {
    targetNodeId: 'tool-filesystem',
    method: 'tools/call',
    payload: { path: 'docs/spec.md' },
    fault: 'auth-failure',
  });
  assert.equal(authSpan.status, 'error');
  assert.equal(authSpan.errorCode, -32003);
});

test('ALL_MCP_METHODS covers 19 methods including ping, templates, completion, logging, and notifications', () => {
  assert.equal(ALL_MCP_METHODS.length, 19);
  const topology = createStandardTopology();
  for (const required of ['ping', 'resources/templates/list', 'completion/complete', 'logging/setLevel', 'notifications/initialized', 'notifications/cancelled'] as const) {
    assert.ok(ALL_MCP_METHODS.some((m) => m.method === required), `Missing method ${required}`);
    const span = executeMcpCall(topology, { targetNodeId: 'router-core', method: required, payload: {} });
    assert.equal(span.status, 'ok', `Method ${required} failed`);
  }
});

test('buildDebugSession produces lifecycle stages and honors link breakpoints', () => {
  const topology = createStandardTopology();
  topology.links[0].breakpoint = true;
  const session = buildDebugSession(topology, {
    targetNodeId: 'tool-filesystem',
    method: 'tools/call',
    payload: { path: 'docs/spec.md' },
    fault: 'none',
  });
  assert.ok(session.stages.length >= 4);
  assert.equal(session.stages[session.stages.length - 1].stageLabel, 'Response');
  assert.ok(session.stages.some((s) => s.breakpointHit));
});

test('runEvalSuite and runNamedEvalSuite compute P95/P99 and export CSV', () => {
  const topology = createStandardTopology();
  const { results, spans, metrics } = runEvalSuite(topology);
  assert.equal(results.length, topology.evals.length);
  assert.equal(spans.length, topology.evals.length);
  assert.ok(metrics.p99LatencyMs >= metrics.p95LatencyMs);
  for (const r of results) {
    assert.equal(r.passed, true, `Eval "${r.evalName}" failed: ${r.message}`);
  }
  const { run } = runNamedEvalSuite(topology, 'suite-1', 'Core', topology.evals);
  const csv = exportEvalRunCsv(run);
  assert.ok(csv.includes('evalId,evalName,category'));
  assert.equal(csv.split('\n').length, topology.evals.length + 1);
});

test('Enterprise OAuth Gateway and Agentic Memory presets pass all evals', () => {
  for (const factory of [createEnterpriseGatewayTopology, createAgenticMemoryTopology]) {
    const topo = factory();
    const { results } = runEvalSuite(topo);
    assert.ok(results.length >= 3);
    for (const r of results) {
      assert.equal(r.passed, true, `[${topo.name}] Eval "${r.evalName}" failed: ${r.message}`);
    }
  }
});

test('ARCHITECTURE_TEMPLATES includes all 12 valid editable templates', () => {
  assert.equal(ARCHITECTURE_TEMPLATES.length, 12);
  for (const tpl of ARCHITECTURE_TEMPLATES) {
    const topo = tpl.create();
    assert.ok(topo.nodes.length >= 3, `${tpl.id} too few nodes`);
    assert.ok(topo.links.length >= 2, `${tpl.id} too few links`);
    assert.ok(tpl.expectedFlow.length >= 2);
  }
});

test('validateTopology detects orphan nodes and cycles', () => {
  const topology = createStandardTopology();
  const cleanReport = validateTopology(topology);
  assert.equal(cleanReport.orphanIds.length, 0);

  topology.nodes.push(createNodeFromTemplate('tool', { x: 6, z: 6 }, { id: 'tool-orphan', name: 'Orphan' }));
  topology.links.push({
    id: 'link-cycle',
    sourceId: 'tool-filesystem',
    targetId: 'host-primary',
    label: 'cycle',
    protocol: 'streamable-http',
    enabled: true,
    direction: 'forward',
  });
  const dirtyReport = validateTopology(topology);
  assert.ok(dirtyReport.orphanIds.includes('tool-orphan'));
  assert.ok(dirtyReport.issues.some((i) => i.code === 'circular-dependency'));
});

test('securityEngine executes all 7 scenarios and detects plaintext secrets', () => {
  const gw = createEnterpriseGatewayTopology();
  const results = runSecurityScenarios(gw, DEFAULT_OAUTH_PROFILE, 0);
  assert.equal(results.length, 7);
  assert.equal(results.every((r) => r.passed), true);

  const findings = detectPlaintextSecrets('Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc');
  assert.ok(findings.length > 0);
  assert.equal(detectPlaintextSecrets('Authorization: Bearer ${MCP_AUTH_TOKEN}').length, 0);
});

test('agentEngine pauses for approval and handles approve and reject cleanly', () => {
  const topo = createStandardTopology();
  const config = {
    name: 'Test Agent',
    instructions: 'Follow policy',
    allowedNodeIds: topo.nodes.map((n) => n.id),
    maxToolCalls: 2,
    contextLimitTokens: 4096,
    requireApprovalForKinds: ['tool' as const],
    enableSampling: true,
  };
  const paused = startDeterministicAgentRun(topo, config, 'Inspect filesystem topology');
  assert.equal(paused.status, 'awaiting-approval');
  const pending = paused.steps.find((s) => s.status === 'pending-approval')!;
  assert.ok(pending?.nodeId);

  const rejected = completeAgentRun(topo, config, paused, pending.nodeId!, false);
  assert.equal(rejected.status, 'rejected');

  const approved = completeAgentRun(topo, config, paused, pending.nodeId!, true);
  assert.equal(approved.status, 'completed');
  assert.equal(approved.toolCallsUsed, 1);
});

test('registryData validates custom imports honestly as unverified', () => {
  const base = buildBaseRegistryEntries();
  assert.ok(base.length >= 27);
  const res = validateCustomRegistryEntry(JSON.stringify({ name: 'Custom Lab Server', kind: 'tool' }));
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.entry.trust, 'community-unverified');
    assert.equal(res.entry.isCustom, true);
  }
});

test('storage bundle round-trips cleanly', () => {
  const state = createInitialPlatformState();
  const serialized = localStorageAdapter.exportBundle(state);
  const restored = localStorageAdapter.importBundle(serialized);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.state.workspaces.length, state.workspaces.length);
  }
});

test('catalog includes all 14 spec-aligned MCP primitives and new AI-lab ecosystem servers', () => {
  const kinds = new Set(COMPONENT_CATALOG.map((c) => c.kind));
  assert.equal(kinds.size, 14);
  for (const required of ['auth', 'registry', 'memory', 'sampling', 'roots', 'elicitation']) {
    assert.ok(kinds.has(required as never), `Missing primitive ${required}`);
  }
  const toolVariants = COMPONENT_CATALOG.find((c) => c.kind === 'tool')!.variants!.map((v) => v.name);
  for (const server of ['GitHub', 'Playwright', 'PostgreSQL', 'Supabase', 'Sentry', 'Linear', 'Figma', 'Slack']) {
    assert.ok(toolVariants.includes(server), `Missing ecosystem server ${server}`);
  }
});

test('findOrphanNodeIds detects newly placed unlinked node', () => {
  const topology = createStandardTopology();
  assert.deepEqual(findOrphanNodeIds(topology), []);
  const open = findNextOpenPosition(topology.nodes, { x: 0, z: 0 });
  topology.nodes.push(createNodeFromTemplate('tool', open, { id: 'tool-orphan', name: 'Unlinked Tool' }));
  assert.deepEqual(findOrphanNodeIds(topology), ['tool-orphan']);
});

test('summarizeTelemetry aggregates latency, success rate, and method counts', () => {
  const topology = createStandardTopology();
  const { spans } = runEvalSuite(topology);
  const summary = summarizeTelemetry(spans);
  assert.equal(summary.totalCalls, spans.length);
  assert.ok(summary.meanLatencyMs > 0);
  assert.ok(summary.p95LatencyMs >= summary.meanLatencyMs);
  assert.ok(summary.p99LatencyMs >= summary.p95LatencyMs);
  assert.ok(summary.totalTokens > 0);
  assert.ok(summary.byMethod.length > 0);
});

test('exporters generate all 8 valid starter artifacts, diffs, and round-trip topology JSON', () => {
  const topology = createStandardTopology();
  const artifacts: ExportArtifactId[] = [
    'topology.json',
    'mcp.json',
    'manifest.yaml',
    'server.ts',
    '.env.example',
    'Dockerfile',
    'docker-compose.yaml',
    'README.md',
  ];
  for (const art of artifacts) {
    const out = generateExportArtifact(art, topology, 'production');
    const check = validateExportArtifact(art, out);
    assert.equal(check.ok, true, `${art} failed validation: ${check.message}`);
  }

  const localEnv = generateExportArtifact('.env.example', topology, 'local');
  const prodEnv = generateExportArtifact('.env.example', topology, 'production');
  const diff = computeLineDiff(localEnv, prodEnv);
  assert.ok(diff.some((d) => d.type === 'added' || d.type === 'removed'));

  const mcpJson = JSON.parse(generateMcpClientJson(topology));
  assert.ok(mcpJson.mcpServers['filesystem-tool']);
  assert.equal(mcpJson.mcpServers['filesystem-tool'].command, 'npx');

  const gatewayJson = JSON.parse(generateMcpClientJson(createEnterpriseGatewayTopology()));
  assert.ok(gatewayJson.mcpServers['mcp-registry']);
  assert.ok(gatewayJson.mcpServers['oauth-2-1-auth']);

  const yaml = generateYamlManifest(topology);
  assert.ok(yaml.includes('Standard Agent Cluster'));
  assert.ok(yaml.includes('tool-filesystem'));

  const ts = generateTypeScriptServer(topology);
  assert.ok(ts.includes('McpServer'));
  assert.ok(ts.includes('filesystem_tool'));

  const roundTrip = parseTopologyJson(serializeTopology(topology));
  assert.equal(roundTrip.ok, true);
  if (roundTrip.ok) {
    assert.equal(roundTrip.topology.nodes.length, topology.nodes.length);
    assert.equal(roundTrip.topology.links.length, topology.links.length);
  }
});

test('parseTopologyJson rejects malformed JSON safely', () => {
  const res = parseTopologyJson('{"broken": true}');
  assert.equal(res.ok, false);
});
