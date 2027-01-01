import {
  createAgenticMemoryTopology,
  createDataHubTopology,
  createEnterpriseGatewayTopology,
  createNodeFromTemplate,
  createStandardTopology,
  getTemplateByKind,
} from './catalog';
import type { McpNode, McpTopology, TopologyTemplateMeta } from './types';

function toolVariant(name: string) {
  const tpl = getTemplateByKind('tool');
  return tpl.variants?.find((v) => v.name === name) ?? tpl.variants![0];
}

function makeTool(id: string, variantName: string, pos: { x: number; z: number }): McpNode {
  const v = toolVariant(variantName);
  return createNodeFromTemplate('tool', pos, {
    id,
    name: v.name,
    subtitle: v.subtitle,
    description: v.description,
    configPatch: v.configPatch,
  });
}

function createMultiServerArchitecture(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'host-app', name: 'Claude Desktop', subtitle: 'MCP Host' }),
    createNodeFromTemplate('router', { x: -1.5, z: 0 }, { id: 'router-mux', name: 'MCP Client Hub', subtitle: '1:1 Sessions' }),
    makeTool('tool-gh', 'GitHub', { x: 2.5, z: -3.2 }),
    makeTool('tool-pg', 'PostgreSQL', { x: 4.5, z: -1.0 }),
    makeTool('tool-slack', 'Slack', { x: 4.0, z: 2.2 }),
    createNodeFromTemplate('resource', { x: -1.0, z: 3.2 }, { id: 'res-runbooks', name: 'Runbooks Vault', subtitle: 'memo://ops' }),
    createNodeFromTemplate('prompt', { x: -4.2, z: 3.0 }, { id: 'prm-triage', name: 'Incident Prompt', subtitle: 'SOP Template' }),
  ];
  return {
    id: 'multi-server-mcp',
    name: 'Multi-Server MCP Architecture',
    description: 'Central MCP client orchestrating GitHub, PostgreSQL, Slack, resource vaults, and operational prompt templates.',
    nodes,
    links: [
      { id: 'ms-1', sourceId: 'host-app', targetId: 'router-mux', label: 'session', protocol: 'streamable-http', enabled: true },
      { id: 'ms-2', sourceId: 'router-mux', targetId: 'tool-gh', label: 'repos', protocol: 'streamable-http', enabled: true },
      { id: 'ms-3', sourceId: 'router-mux', targetId: 'tool-pg', label: 'sql', protocol: 'stdio', enabled: true },
      { id: 'ms-4', sourceId: 'router-mux', targetId: 'tool-slack', label: 'notify', protocol: 'streamable-http', enabled: true },
      { id: 'ms-5', sourceId: 'router-mux', targetId: 'res-runbooks', label: 'read', protocol: 'stdio', enabled: true },
      { id: 'ms-6', sourceId: 'router-mux', targetId: 'prm-triage', label: 'prompt', protocol: 'streamable-http', enabled: true },
    ],
    evals: [
      { id: 'ms-e1', name: 'Tools discovered across 3 servers', category: 'tool-discovery', description: 'Lists all connected tools.', targetNodeId: 'router-mux', method: 'tools/list', payload: {}, expectStatus: 'ok', maxLatencyMs: 120, assertKeyPresent: 'tools' },
      { id: 'ms-e2', name: 'GitHub PR lookup succeeds', category: 'tool-execution', description: 'Validates GitHub tool call.', targetNodeId: 'tool-gh', method: 'tools/call', payload: { repo: 'org/core', action: 'list_prs' }, expectStatus: 'ok', maxLatencyMs: 180 },
    ],
    updatedAt: 1735689600000,
  };
}

function createSecureGitHubAgent(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'gh-host', name: 'VS Code Agent', subtitle: 'Developer Host' }),
    createNodeFromTemplate('auth', { x: -3.0, z: -2.8 }, { id: 'gh-auth', name: 'OAuth 2.1 Auth', subtitle: 'PKCE / S256' }),
    createNodeFromTemplate('router', { x: -0.5, z: 0 }, { id: 'gh-router', name: 'MCP Client', subtitle: 'Isolated Session' }),
    createNodeFromTemplate('guardrail', { x: 2.0, z: -1.8 }, { id: 'gh-guard', name: 'Policy Guardrail', subtitle: 'DLP & Poison Filter' }),
    createNodeFromTemplate('elicitation', { x: 2.2, z: 2.2 }, { id: 'gh-elicit', name: 'Elicitation Gate', subtitle: 'PR Merge Approval' }),
    makeTool('gh-tool', 'GitHub', { x: 5.2, z: -1.8 }),
    makeTool('gh-git', 'Git', { x: 5.2, z: 2.2 }),
  ];
  return {
    id: 'secure-github-agent',
    name: 'Secure GitHub Development Agent',
    description: 'Hardened coding agent requiring OAuth 2.1 PKCE tokens, poisoning checks, and explicit human approval before Git operations.',
    nodes,
    links: [
      { id: 'sg-1', sourceId: 'gh-host', targetId: 'gh-auth', label: 'token', protocol: 'streamable-http', enabled: true },
      { id: 'sg-2', sourceId: 'gh-host', targetId: 'gh-router', label: 'rpc', protocol: 'streamable-http', enabled: true },
      { id: 'sg-3', sourceId: 'gh-router', targetId: 'gh-guard', label: 'validate', protocol: 'streamable-http', enabled: true },
      { id: 'sg-4', sourceId: 'gh-guard', targetId: 'gh-tool', label: 'github', protocol: 'streamable-http', enabled: true },
      { id: 'sg-5', sourceId: 'gh-router', targetId: 'gh-elicit', label: 'approve', protocol: 'streamable-http', enabled: true },
      { id: 'sg-6', sourceId: 'gh-elicit', targetId: 'gh-git', label: 'commit', protocol: 'stdio', enabled: true },
    ],
    evals: [
      { id: 'sg-e1', name: 'GitHub routed via guardrail', category: 'auth-authorization', description: 'Requires policy gate on path.', targetNodeId: 'gh-tool', method: 'tools/call', payload: { repo: 'org/service', action: 'list_prs' }, expectStatus: 'ok', maxLatencyMs: 180, assertPathIncludesKind: 'guardrail' },
      { id: 'sg-e2', name: 'OAuth PKCE token returns Bearer', category: 'protocol-compliance', description: 'Confirms S256 token issuance.', targetNodeId: 'gh-auth', method: 'oauth/token', payload: { resource: 'https://mcp.example.com/github', codeChallengeMethod: 'S256' }, expectStatus: 'ok', maxLatencyMs: 120, assertKeyPresent: 'token_type' },
    ],
    updatedAt: 1735689600000,
  };
}

function createDatabaseAnalyticsAgent(): McpTopology {
  const base = createDataHubTopology();
  return {
    ...base,
    id: 'database-analytics-agent',
    name: 'Database Analytics Agent',
    description: 'Read-only PostgreSQL + Supabase analytics agent guarded by strict parameterized SQL checks and schema vault.',
    nodes: [
      ...base.nodes,
      makeTool('tool-supa', 'Supabase', { x: 5.2, z: 0.4 }),
    ],
    links: [
      ...base.links,
      { id: 'da-6', sourceId: 'guard-sql', targetId: 'tool-supa', label: 'rls-sql', protocol: 'streamable-http', enabled: true },
    ],
  };
}

function createRagKnowledgeAssistant(): McpTopology {
  const memTpl = getTemplateByKind('memory');
  const qdrant = memTpl.variants!.find((v) => v.name === 'Qdrant Vector DB')!;
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'rag-host', name: 'ChatGPT Connector', subtitle: 'Remote Host' }),
    createNodeFromTemplate('router', { x: -1.5, z: 0 }, { id: 'rag-router', name: 'MCP Client', subtitle: 'RAG Orchestrator' }),
    createNodeFromTemplate('memory', { x: 2.0, z: -2.4 }, { id: 'rag-vec', name: qdrant.name, subtitle: qdrant.subtitle, configPatch: qdrant.configPatch }),
    createNodeFromTemplate('resource', { x: 2.2, z: 2.4 }, { id: 'rag-docs', name: 'Knowledge Corpus', subtitle: 'memo://corpus' }),
    createNodeFromTemplate('prompt', { x: 5.0, z: 0 }, { id: 'rag-cite', name: 'Citation Prompt', subtitle: 'Grounded Answer' }),
    makeTool('rag-fetch', 'Fetch', { x: 5.0, z: -3.0 }),
  ];
  return {
    id: 'rag-knowledge-assistant',
    name: 'RAG Knowledge Assistant',
    description: 'Semantic vector recall paired with addressable document URIs, web fetch enrichment, and grounded citation prompts.',
    nodes,
    links: [
      { id: 'rg-1', sourceId: 'rag-host', targetId: 'rag-router', label: 'query', protocol: 'streamable-http', enabled: true },
      { id: 'rg-2', sourceId: 'rag-router', targetId: 'rag-vec', label: 'embed', protocol: 'streamable-http', enabled: true },
      { id: 'rg-3', sourceId: 'rag-router', targetId: 'rag-docs', label: 'read', protocol: 'stdio', enabled: true },
      { id: 'rg-4', sourceId: 'rag-router', targetId: 'rag-cite', label: 'synthesize', protocol: 'streamable-http', enabled: true },
      { id: 'rg-5', sourceId: 'rag-vec', targetId: 'rag-fetch', label: 'enrich', protocol: 'stdio', enabled: true },
    ],
    evals: [
      { id: 'rg-e1', name: 'Vector DB returns entities', category: 'resource-access', description: 'Semantic search check.', targetNodeId: 'rag-vec', method: 'memory/search', payload: { query: 'mcp oauth', topK: 3 }, expectStatus: 'ok', maxLatencyMs: 140, assertKeyPresent: 'entities' },
      { id: 'rg-e2', name: 'Resource corpus readable', category: 'resource-access', description: 'Checks URI resolution.', targetNodeId: 'rag-docs', method: 'resources/read', payload: { uri: 'memo://docs/mcp-schema-overview' }, expectStatus: 'ok', maxLatencyMs: 120, assertKeyPresent: 'contents' },
    ],
    updatedAt: 1735689600000,
  };
}

function createMultiAgentOrchestration(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'ma-coord', name: 'Coordinator Agent', subtitle: 'Planner Host' }),
    createNodeFromTemplate('router', { x: -1.5, z: 0 }, { id: 'ma-hub', name: 'MCP Portal', subtitle: 'Event Bus' }),
    createNodeFromTemplate('sampling', { x: 1.5, z: -2.8 }, { id: 'ma-samp', name: 'Sampling Loop', subtitle: 'Sub-Agent Call' }),
    createNodeFromTemplate('memory', { x: 1.5, z: 2.6 }, { id: 'ma-mem', name: 'Shared Memory', subtitle: 'Knowledge Graph' }),
    makeTool('ma-think', 'Sequential Thinking', { x: 5.0, z: -2.6 }),
    makeTool('ma-linear', 'Linear', { x: 5.0, z: 0.4 }),
    createNodeFromTemplate('elicitation', { x: 4.5, z: 3.0 }, { id: 'ma-elicit', name: 'Human Review', subtitle: 'Approval Gate' }),
  ];
  return {
    id: 'multi-agent-orchestration',
    name: 'Multi-Agent Orchestration',
    description: 'Coordinator host delegating subtasks via Sampling loops, shared knowledge-graph memory, reasoning, Linear tracking, and human approval.',
    nodes,
    links: [
      { id: 'ma-1', sourceId: 'ma-coord', targetId: 'ma-hub', label: 'dispatch', protocol: 'streamable-http', enabled: true },
      { id: 'ma-2', sourceId: 'ma-hub', targetId: 'ma-samp', label: 'delegate', protocol: 'streamable-http', enabled: true },
      { id: 'ma-3', sourceId: 'ma-hub', targetId: 'ma-mem', label: 'sync', protocol: 'stdio', enabled: true },
      { id: 'ma-4', sourceId: 'ma-samp', targetId: 'ma-think', label: 'plan', protocol: 'stdio', enabled: true },
      { id: 'ma-5', sourceId: 'ma-hub', targetId: 'ma-linear', label: 'track', protocol: 'streamable-http', enabled: true },
      { id: 'ma-6', sourceId: 'ma-mem', targetId: 'ma-elicit', label: 'confirm', protocol: 'streamable-http', enabled: true },
    ],
    evals: [
      { id: 'ma-e1', name: 'Sampling turn resolves', category: 'agent-tool-interaction', description: 'Verifies recursive model call.', targetNodeId: 'ma-samp', method: 'sampling/createMessage', payload: { messages: [{ role: 'user', content: { type: 'text', text: 'Plan tasks' } }] }, expectStatus: 'ok', maxLatencyMs: 220, assertKeyPresent: 'stopReason' },
    ],
    updatedAt: 1735689600000,
  };
}

function createObservabilityStack(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'obs-host', name: 'Cursor IDE', subtitle: 'MCP Host' }),
    createNodeFromTemplate('transport', { x: -2.8, z: 0 }, { id: 'obs-tr', name: 'Streamable HTTP', subtitle: 'Telemetry Tap' }),
    createNodeFromTemplate('router', { x: 0.0, z: 0 }, { id: 'obs-router', name: 'MCP Portal', subtitle: 'Span Emitter' }),
    createNodeFromTemplate('eval', { x: 0.0, z: -3.2 }, { id: 'obs-eval', name: 'MCP Inspector', subtitle: 'SLA Assertions' }),
    makeTool('obs-sentry', 'Sentry', { x: 4.0, z: -2.2 }),
    makeTool('obs-pg', 'PostgreSQL', { x: 4.0, z: 1.8 }),
  ];
  return {
    id: 'observability-monitoring-stack',
    name: 'Observability and Monitoring Stack',
    description: 'Instrument every MCP hop with Sentry issue context, SLA probes, structured logging, and metrics warehouse storage.',
    nodes,
    links: [
      { id: 'ob-1', sourceId: 'obs-host', targetId: 'obs-tr', label: 'stream', protocol: 'streamable-http', enabled: true },
      { id: 'ob-2', sourceId: 'obs-tr', targetId: 'obs-router', label: 'trace', protocol: 'streamable-http', enabled: true },
      { id: 'ob-3', sourceId: 'obs-eval', targetId: 'obs-router', label: 'probe', protocol: 'streamable-http', enabled: true },
      { id: 'ob-4', sourceId: 'obs-router', targetId: 'obs-sentry', label: 'issues', protocol: 'streamable-http', enabled: true },
      { id: 'ob-5', sourceId: 'obs-router', targetId: 'obs-pg', label: 'spans', protocol: 'stdio', enabled: true },
    ],
    evals: [
      { id: 'ob-e1', name: 'Inspector handshake healthy', category: 'protocol-compliance', description: 'Checks router health.', targetNodeId: 'obs-router', method: 'ping', payload: {}, expectStatus: 'ok', maxLatencyMs: 90 },
    ],
    updatedAt: 1735689600000,
  };
}

function createEnterpriseSlackAutomation(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'sl-host', name: 'ChatGPT Connector', subtitle: 'Enterprise Host' }),
    createNodeFromTemplate('auth', { x: -2.5, z: -2.8 }, { id: 'sl-auth', name: 'OAuth 2.1 Auth', subtitle: 'Workspace Scopes' }),
    createNodeFromTemplate('router', { x: -0.5, z: 0 }, { id: 'sl-router', name: 'MCP Portal', subtitle: 'Policy Hub' }),
    createNodeFromTemplate('elicitation', { x: 2.2, z: 2.2 }, { id: 'sl-elicit', name: 'Elicitation Gate', subtitle: 'Post Confirmation' }),
    makeTool('sl-slack', 'Slack', { x: 4.8, z: -1.8 }),
    makeTool('sl-linear', 'Linear', { x: 4.8, z: 2.2 }),
  ];
  return {
    id: 'enterprise-slack-automation',
    name: 'Enterprise Slack Automation',
    description: 'Summarizes Slack engineering channels and creates Linear follow-ups behind OAuth scopes and explicit post confirmation.',
    nodes,
    links: [
      { id: 'sl-1', sourceId: 'sl-host', targetId: 'sl-auth', label: 'oauth', protocol: 'streamable-http', enabled: true },
      { id: 'sl-2', sourceId: 'sl-host', targetId: 'sl-router', label: 'rpc', protocol: 'streamable-http', enabled: true },
      { id: 'sl-3', sourceId: 'sl-router', targetId: 'sl-slack', label: 'threads', protocol: 'streamable-http', enabled: true },
      { id: 'sl-4', sourceId: 'sl-router', targetId: 'sl-elicit', label: 'confirm', protocol: 'streamable-http', enabled: true },
      { id: 'sl-5', sourceId: 'sl-elicit', targetId: 'sl-linear', label: 'issue', protocol: 'streamable-http', enabled: true },
    ],
    evals: [
      { id: 'sl-e1', name: 'Slack channel fetch ok', category: 'tool-execution', description: 'Validates Slack args.', targetNodeId: 'sl-slack', method: 'tools/call', payload: { channel: 'eng-platform', limit: 10 }, expectStatus: 'ok', maxLatencyMs: 160 },
    ],
    updatedAt: 1735689600000,
  };
}

function createPlaywrightAutomation(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.0, z: 0 }, { id: 'pw-host', name: 'VS Code Agent', subtitle: 'QA Host' }),
    createNodeFromTemplate('roots', { x: -2.5, z: -2.8 }, { id: 'pw-roots', name: 'Workspace Roots', subtitle: 'Artifact Scope' }),
    createNodeFromTemplate('router', { x: -0.5, z: 0 }, { id: 'pw-router', name: 'MCP Client', subtitle: 'Test Runner' }),
    makeTool('pw-browser', 'Playwright', { x: 3.5, z: -1.4 }),
    createNodeFromTemplate('resource', { x: 3.5, z: 2.2 }, { id: 'pw-shots', name: 'Trace Artifacts', subtitle: 'memo://traces' }),
  ];
  return {
    id: 'playwright-browser-automation',
    name: 'Browser Automation with Playwright',
    description: 'Accessibility-first browser testing flow connecting VS Code Agent to Playwright MCP with scoped artifact storage.',
    nodes,
    links: [
      { id: 'pw-1', sourceId: 'pw-host', targetId: 'pw-roots', label: 'scope', protocol: 'stdio', enabled: true },
      { id: 'pw-2', sourceId: 'pw-host', targetId: 'pw-router', label: 'session', protocol: 'stdio', enabled: true },
      { id: 'pw-3', sourceId: 'pw-router', targetId: 'pw-browser', label: 'snapshot', protocol: 'stdio', enabled: true },
      { id: 'pw-4', sourceId: 'pw-router', targetId: 'pw-shots', label: 'store', protocol: 'stdio', enabled: true },
    ],
    evals: [
      { id: 'pw-e1', name: 'Playwright snapshot executes', category: 'tool-execution', description: 'Checks Playwright tool.', targetNodeId: 'pw-browser', method: 'tools/call', payload: { url: 'http://localhost:3000', action: 'snapshot' }, expectStatus: 'ok', maxLatencyMs: 200 },
    ],
    updatedAt: 1735689600000,
  };
}

function createHybridLocalRemote(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'hy-host', name: 'Claude Desktop', subtitle: 'Hybrid Host' }),
    createNodeFromTemplate('transport', { x: -2.2, z: -2.4 }, { id: 'hy-stdio', name: 'Stdio Bridge', subtitle: 'Local Subprocess', configPatch: { transport: 'stdio', baseLatencyMs: 7 } }),
    createNodeFromTemplate('transport', { x: -2.2, z: 2.4 }, { id: 'hy-http', name: 'Streamable HTTP', subtitle: 'Remote TLS', configPatch: { transport: 'streamable-http', baseLatencyMs: 18 } }),
    makeTool('hy-git', 'Git', { x: 2.2, z: -2.4 }),
    createNodeFromTemplate('auth', { x: 1.5, z: 2.4 }, { id: 'hy-auth', name: 'OAuth 2.1 Auth', subtitle: 'Remote Token' }),
    makeTool('hy-drive', 'Google Drive', { x: 5.0, z: 2.4 }),
  ];
  return {
    id: 'hybrid-local-remote',
    name: 'Hybrid Local and Remote MCP Servers',
    description: 'Combines low-latency local stdio tools (Git) with OAuth-protected remote Streamable HTTP services (Google Drive).',
    nodes,
    links: [
      { id: 'hy-1', sourceId: 'hy-host', targetId: 'hy-stdio', label: 'pipe', protocol: 'stdio', enabled: true },
      { id: 'hy-2', sourceId: 'hy-stdio', targetId: 'hy-git', label: 'local', protocol: 'stdio', enabled: true },
      { id: 'hy-3', sourceId: 'hy-host', targetId: 'hy-http', label: 'https', protocol: 'streamable-http', enabled: true },
      { id: 'hy-4', sourceId: 'hy-http', targetId: 'hy-auth', label: 'pkce', protocol: 'streamable-http', enabled: true },
      { id: 'hy-5', sourceId: 'hy-auth', targetId: 'hy-drive', label: 'bearer', protocol: 'streamable-http', enabled: true },
    ],
    evals: [
      { id: 'hy-e1', name: 'Local Git diff fast path', category: 'tool-execution', description: 'Verifies stdio latency.', targetNodeId: 'hy-git', method: 'tools/call', payload: { ref: 'HEAD~1' }, expectStatus: 'ok', maxLatencyMs: 100 },
    ],
    updatedAt: 1735689600000,
  };
}

function createSecureDeveloperWorkspace(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0 }, { id: 'sd-host', name: 'Cursor IDE', subtitle: 'Workspace Host' }),
    createNodeFromTemplate('roots', { x: -3.2, z: -3.0 }, { id: 'sd-roots', name: 'Workspace Roots', subtitle: 'Scoped Repo' }),
    createNodeFromTemplate('registry', { x: -3.2, z: 3.0 }, { id: 'sd-reg', name: 'MCP Registry', subtitle: 'Approved Allowlist' }),
    createNodeFromTemplate('router', { x: -0.5, z: 0 }, { id: 'sd-router', name: 'MCP Portal', subtitle: 'Zero-Trust Hub' }),
    createNodeFromTemplate('guardrail', { x: 2.2, z: -2.0 }, { id: 'sd-guard', name: 'RBAC / CEL Policy', subtitle: 'Least Privilege' }),
    makeTool('sd-figma', 'Figma', { x: 5.0, z: -2.6 }),
    makeTool('sd-gh', 'GitHub', { x: 5.0, z: 0.4 }),
    makeTool('sd-pw', 'Playwright', { x: 4.5, z: 3.0 }),
  ];
  return {
    id: 'secure-developer-workspace',
    name: 'Secure Developer Workspace',
    description: 'End-to-end approved developer setup pairing Workspace Roots, allowlisted Registry, RBAC guardrails, Figma, GitHub, and Playwright.',
    nodes,
    links: [
      { id: 'sd-1', sourceId: 'sd-host', targetId: 'sd-roots', label: 'scope', protocol: 'stdio', enabled: true },
      { id: 'sd-2', sourceId: 'sd-host', targetId: 'sd-reg', label: 'allowlist', protocol: 'streamable-http', enabled: true },
      { id: 'sd-3', sourceId: 'sd-host', targetId: 'sd-router', label: 'session', protocol: 'streamable-http', enabled: true },
      { id: 'sd-4', sourceId: 'sd-router', targetId: 'sd-guard', label: 'rbac', protocol: 'streamable-http', enabled: true },
      { id: 'sd-5', sourceId: 'sd-guard', targetId: 'sd-figma', label: 'tokens', protocol: 'streamable-http', enabled: true },
      { id: 'sd-6', sourceId: 'sd-guard', targetId: 'sd-gh', label: 'code', protocol: 'streamable-http', enabled: true },
      { id: 'sd-7', sourceId: 'sd-router', targetId: 'sd-pw', label: 'verify', protocol: 'stdio', enabled: true },
    ],
    evals: [
      { id: 'sd-e1', name: 'Roots policy declared', category: 'auth-authorization', description: 'Checks workspace scope.', targetNodeId: 'sd-roots', method: 'roots/list', payload: {}, expectStatus: 'ok', maxLatencyMs: 90, assertKeyPresent: 'roots' },
      { id: 'sd-e2', name: 'Figma access guarded', category: 'auth-authorization', description: 'Requires guardrail hop.', targetNodeId: 'sd-figma', method: 'tools/call', payload: { fileKey: 'ab12cd34' }, expectStatus: 'ok', maxLatencyMs: 180, assertPathIncludesKind: 'guardrail' },
    ],
    updatedAt: 1735689600000,
  };
}

export const ARCHITECTURE_TEMPLATES: TopologyTemplateMeta[] = [
  {
    id: 'enterprise-oauth-gateway',
    label: 'Enterprise OAuth Gateway',
    category: 'Security',
    summary: 'Registry discovery, OAuth 2.1 PKCE tokens, portal aggregation, poisoning filter, GitHub, Playwright, and Sentry.',
    expectedFlow: ['VS Code Agent', 'OAuth 2.1 Auth', 'MCP Portal', 'Tool-Poison Guard', 'GitHub / Playwright'],
    exampleRequests: [{ method: 'oauth/token', targetNodeId: 'auth-oauth', label: 'Issue PKCE Token', payload: { resource: 'https://mcp.example.internal/github', codeChallengeMethod: 'S256' } }],
    create: createEnterpriseGatewayTopology,
  },
  {
    id: 'agentic-memory-sampling',
    label: 'Agentic Memory & Sampling',
    category: 'Agentic',
    summary: 'Workspace Roots, Qdrant Vector DB recall, recursive Sampling loops, Elicitation consent gates, and Postgres.',
    expectedFlow: ['Cursor IDE', 'MCP Client', 'Qdrant Vector DB', 'Sampling Loop', 'Elicitation Gate'],
    exampleRequests: [{ method: 'sampling/createMessage', targetNodeId: 'samp-loop', label: 'Sample Turn', payload: { messages: [{ role: 'user', content: { type: 'text', text: 'Audit query' } }], maxTokens: 128 } }],
    create: createAgenticMemoryTopology,
  },
  {
    id: 'multi-server-mcp',
    label: 'Multi-Server MCP Architecture',
    category: 'Core',
    summary: 'Central hub routing requests across GitHub, PostgreSQL, Slack, resource vaults, and prompt templates.',
    expectedFlow: ['Claude Desktop', 'MCP Client Hub', 'GitHub / PostgreSQL / Slack'],
    exampleRequests: [{ method: 'tools/list', targetNodeId: 'router-mux', label: 'Discover All Tools', payload: {} }],
    create: createMultiServerArchitecture,
  },
  {
    id: 'secure-github-agent',
    label: 'Secure GitHub Development Agent',
    category: 'Security',
    summary: 'Hardened coding workflow with OAuth 2.1, poisoning guardrails, and human PR approval gates.',
    expectedFlow: ['VS Code Agent', 'OAuth 2.1 Auth', 'Policy Guardrail', 'GitHub / Elicitation', 'Git'],
    exampleRequests: [{ method: 'tools/call', targetNodeId: 'gh-tool', label: 'List PRs', payload: { repo: 'org/service', action: 'list_prs' } }],
    create: createSecureGitHubAgent,
  },
  {
    id: 'database-analytics-agent',
    label: 'Database Analytics Agent',
    category: 'Data',
    summary: 'Read-only PostgreSQL and Supabase analytics gated by SQL policy validation and schema catalog.',
    expectedFlow: ['ChatGPT Connector', 'MCP Client Hub', 'SQL Guardrail', 'PostgreSQL / Supabase'],
    exampleRequests: [{ method: 'tools/call', targetNodeId: 'tool-sql', label: 'Run Read-Only Query', payload: { query: 'SELECT service, p95_ms FROM telemetry_daily LIMIT 10', limit: 10 } }],
    create: createDatabaseAnalyticsAgent,
  },
  {
    id: 'rag-knowledge-assistant',
    label: 'RAG Knowledge Assistant',
    category: 'Data',
    summary: 'Qdrant vector recall paired with addressable document URIs, web fetch, and citation prompts.',
    expectedFlow: ['ChatGPT Connector', 'MCP Client', 'Qdrant Vector DB', 'Knowledge Corpus', 'Citation Prompt'],
    exampleRequests: [{ method: 'memory/search', targetNodeId: 'rag-vec', label: 'Semantic Recall', payload: { query: 'oauth pkce', topK: 3 } }],
    create: createRagKnowledgeAssistant,
  },
  {
    id: 'multi-agent-orchestration',
    label: 'Multi-Agent Orchestration',
    category: 'Agentic',
    summary: 'Coordinator host delegating subtasks via Sampling loops, shared memory, reasoning, and human review.',
    expectedFlow: ['Coordinator Agent', 'MCP Portal', 'Sampling Loop', 'Sequential Thinking', 'Human Review'],
    exampleRequests: [{ method: 'sampling/createMessage', targetNodeId: 'ma-samp', label: 'Delegate Subtask', payload: { messages: [{ role: 'user', content: { type: 'text', text: 'Plan sprint' } }] } }],
    create: createMultiAgentOrchestration,
  },
  {
    id: 'observability-monitoring-stack',
    label: 'Observability and Monitoring Stack',
    category: 'Operations',
    summary: 'End-to-end telemetry topology with Inspector SLA probes, Sentry stack traces, and span storage.',
    expectedFlow: ['Cursor IDE', 'Streamable HTTP', 'MCP Portal', 'Sentry / PostgreSQL'],
    exampleRequests: [{ method: 'ping', targetNodeId: 'obs-router', label: 'Health Ping', payload: {} }],
    create: createObservabilityStack,
  },
  {
    id: 'enterprise-slack-automation',
    label: 'Enterprise Slack Automation',
    category: 'Operations',
    summary: 'OAuth-protected Slack summarization and Linear issue creation behind confirmation gates.',
    expectedFlow: ['ChatGPT Connector', 'OAuth 2.1 Auth', 'MCP Portal', 'Slack / Elicitation', 'Linear'],
    exampleRequests: [{ method: 'tools/call', targetNodeId: 'sl-slack', label: 'Read Channel', payload: { channel: 'eng-platform', limit: 10 } }],
    create: createEnterpriseSlackAutomation,
  },
  {
    id: 'playwright-browser-automation',
    label: 'Browser Automation with Playwright',
    category: 'Testing',
    summary: 'Accessibility snapshot browser testing with scoped Workspace Roots and trace artifact vault.',
    expectedFlow: ['VS Code Agent', 'Workspace Roots', 'MCP Client', 'Playwright', 'Trace Artifacts'],
    exampleRequests: [{ method: 'tools/call', targetNodeId: 'pw-browser', label: 'Snapshot Page', payload: { url: 'http://localhost:3000', action: 'snapshot' } }],
    create: createPlaywrightAutomation,
  },
  {
    id: 'hybrid-local-remote',
    label: 'Hybrid Local and Remote MCP Servers',
    category: 'Core',
    summary: 'Combines local stdio Git subprocesses with remote Streamable HTTP Google Drive under OAuth.',
    expectedFlow: ['Claude Desktop', 'Stdio Bridge / Streamable HTTP', 'Git / OAuth 2.1 → Google Drive'],
    exampleRequests: [{ method: 'tools/call', targetNodeId: 'hy-git', label: 'Local Git Diff', payload: { ref: 'HEAD~1' } }],
    create: createHybridLocalRemote,
  },
  {
    id: 'secure-developer-workspace',
    label: 'Secure Developer Workspace',
    category: 'Security',
    summary: 'Allowlisted Registry, Workspace Roots, RBAC policy gate, Figma tokens, GitHub, and Playwright.',
    expectedFlow: ['Cursor IDE', 'Workspace Roots / Registry', 'MCP Portal', 'RBAC Policy', 'Figma / GitHub'],
    exampleRequests: [{ method: 'roots/list', targetNodeId: 'sd-roots', label: 'List Roots', payload: {} }],
    create: createSecureDeveloperWorkspace,
  },
];

// Keep MVP 1.0 preset lookup compatibility
export { createStandardTopology, createEnterpriseGatewayTopology, createAgenticMemoryTopology, createDataHubTopology };
