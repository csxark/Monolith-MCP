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
  executeMcpCall,
  findNextOpenPosition,
  findOrphanNodeIds,
  findRoutePath,
  runEvalSuite,
  summarizeTelemetry,
  validatePayloadAgainstSchema,
} from './mcpEngine';
import {
  generateMcpClientJson,
  generateTypeScriptServer,
  generateYamlManifest,
  parseTopologyJson,
  serializeTopology,
} from './exporters';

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

test('executeMcpCall succeeds for valid tool call and fails cleanly on invalid schema', () => {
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
});

test('runEvalSuite passes all built-in standard cluster assertions', () => {
  const topology = createStandardTopology();
  const { results, spans } = runEvalSuite(topology);
  assert.equal(results.length, topology.evals.length);
  assert.equal(spans.length, topology.evals.length);
  for (const r of results) {
    assert.equal(r.passed, true, `Eval "${r.evalName}" failed: ${r.message}`);
  }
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
  assert.ok(summary.totalTokens > 0);
  assert.ok(summary.byMethod.length > 0);
});

test('exporters generate valid mcp.json, YAML, TypeScript scaffold, and round-trip topology JSON', () => {
  const topology = createStandardTopology();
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
