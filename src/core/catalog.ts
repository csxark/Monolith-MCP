import type { ComponentTemplate, EvalCase, McpNode, McpNodeKind, McpTopology } from './types';

export const COMPONENT_CATALOG: ComponentTemplate[] = [
  {
    kind: 'host',
    title: 'MCP Host',
    shortLabel: 'Host',
    category: 'Core',
    specRef: 'Client-Host-Server',
    description: 'User-facing AI application owning the LLM loop, user consent dialogs, and permission boundaries.',
    defaultSubtitle: 'Claude Desktop / IDE',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:3000/mcp',
      baseLatencyMs: 12,
      rateLimitRpm: 600,
      timeoutMs: 5000,
      specRef: 'Client-Host-Server',
      schema: {
        clientInfo: { type: 'object', description: 'Host identity payload', required: true },
      },
      samplePayload: {
        protocolVersion: '2025-03-26',
        clientInfo: { name: 'monolith-host', version: '1.0.0' },
      },
      sampleResponse: {
        protocolVersion: '2025-03-26',
        capabilities: {
          tools: { listChanged: true },
          resources: { subscribe: true },
          prompts: { listChanged: true },
          sampling: {},
          roots: { listChanged: true },
          elicitation: {},
        },
        serverInfo: { name: 'monolith-mcp-cluster', version: '1.0.0' },
      },
    },
    variants: [
      {
        name: 'Claude Desktop',
        subtitle: 'Anthropic Host',
        vendor: 'Anthropic',
        description: 'Desktop MCP host spawning local stdio servers and connecting remote Streamable HTTP connectors.',
        configPatch: { transport: 'stdio', baseLatencyMs: 10, vendor: 'Anthropic' },
      },
      {
        name: 'Cursor IDE',
        subtitle: 'Agentic Editor',
        vendor: 'Anysphere',
        description: 'Code editor host coordinating multi-root workspaces, Git tools, and Playwright checks.',
        configPatch: { transport: 'streamable-http', baseLatencyMs: 11, vendor: 'Anysphere' },
      },
      {
        name: 'VS Code Agent',
        subtitle: 'Workspace Host',
        vendor: 'Microsoft',
        description: 'IDE host declaring workspace roots, OAuth 2.1 tokens, and MCP server portals.',
        configPatch: { transport: 'streamable-http', baseLatencyMs: 12, vendor: 'Microsoft' },
      },
      {
        name: 'ChatGPT Connector',
        subtitle: 'Remote Host',
        vendor: 'OpenAI',
        description: 'Cloud-hosted MCP client connecting to remote Streamable HTTP servers with OAuth PKCE.',
        configPatch: { transport: 'streamable-http', baseLatencyMs: 18, vendor: 'OpenAI' },
      },
    ],
  },
  {
    kind: 'router',
    title: 'MCP Client / Router',
    shortLabel: 'Client',
    category: 'Core',
    specRef: '1:1 Session Layer',
    description: 'Maintains isolated 1:1 server sessions, negotiates capabilities, and multiplexes JSON-RPC 2.0 traffic.',
    defaultSubtitle: 'Session Hub',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:3000/rpc',
      baseLatencyMs: 14,
      rateLimitRpm: 1200,
      timeoutMs: 4000,
      specRef: '1:1 Session Layer',
      schema: {},
      samplePayload: {},
      sampleResponse: { routed: true, activeSessions: 5, protocolVersion: '2025-03-26' },
    },
    variants: [
      {
        name: 'MCP Client (1:1)',
        subtitle: 'Dedicated Session',
        description: 'Protocol-compliant client maintaining a strict 1:1 security boundary per MCP server.',
        configPatch: { transport: 'stdio', baseLatencyMs: 9 },
      },
      {
        name: 'Cloudflare MCP Portal',
        subtitle: 'Edge Aggregator',
        vendor: 'Cloudflare',
        description: 'Edge gateway aggregating internal and SaaS MCP servers behind Enterprise-Managed Authorization.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://portal.edge.internal/mcp',
          baseLatencyMs: 19,
          vendor: 'Cloudflare',
        },
      },
    ],
  },
  {
    kind: 'transport',
    title: 'Transport Gateway',
    shortLabel: 'Transport',
    category: 'Core',
    specRef: 'Streamable HTTP / stdio',
    description: 'Bidirectional JSON-RPC framing across Streamable HTTP, local stdio subprocesses, or legacy SSE.',
    defaultSubtitle: 'Streamable HTTP',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'https://mcp.example.internal/mcp',
      baseLatencyMs: 16,
      rateLimitRpm: 900,
      timeoutMs: 6000,
      specRef: 'Streamable HTTP',
      schema: {},
      samplePayload: {},
      sampleResponse: { framing: 'streamable-http', sessionActive: true, chunked: true },
    },
    variants: [
      {
        name: 'Stdio Bridge',
        subtitle: 'Local Subprocess',
        description: 'Newline-delimited JSON-RPC over stdin/stdout for local CLI and desktop MCP servers.',
        configPatch: { transport: 'stdio', command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem'], baseLatencyMs: 7 },
      },
      {
        name: 'SSE Gateway',
        subtitle: 'Legacy Downlink',
        description: 'Persistent Server-Sent Events stream paired with HTTP POST uplink (pre-Streamable HTTP).',
        configPatch: { transport: 'sse', endpoint: 'https://mcp.example.internal/sse', baseLatencyMs: 22 },
      },
    ],
  },
  {
    kind: 'registry',
    title: 'MCP Registry',
    shortLabel: 'Registry',
    category: 'Core',
    specRef: 'registry.modelcontextprotocol.io',
    description: 'Centralized or federated catalog where hosts discover verified servers, schemas, and security metadata.',
    defaultSubtitle: 'Server Catalog',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'https://registry.modelcontextprotocol.io/v0/servers',
      baseLatencyMs: 20,
      rateLimitRpm: 600,
      timeoutMs: 4000,
      specRef: 'Official Registry',
      schema: {
        query: { type: 'string', description: 'Server capability or vendor search', required: true },
      },
      samplePayload: { query: 'github playwright postgres' },
      sampleResponse: {
        servers: [
          { name: 'io.github/github-mcp-server', transport: 'streamable-http', oauth: true },
          { name: 'com.microsoft/playwright-mcp', transport: 'stdio', oauth: false },
          { name: 'org.mcp/postgres-readonly', transport: 'stdio', oauth: false },
        ],
        total: 3,
      },
    },
  },
  {
    kind: 'tool',
    title: 'Tool Server',
    shortLabel: 'Tool',
    category: 'Primitives',
    specRef: 'tools/list · tools/call',
    description: 'Executable MCP server exposing JSON Schema-validated actions across AI labs and SaaS ecosystems.',
    defaultSubtitle: 'Filesystem',
    defaultConfig: {
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '/workspace'],
      baseLatencyMs: 32,
      rateLimitRpm: 240,
      timeoutMs: 5000,
      vendor: 'MCP Reference',
      specRef: 'tools/call',
      schema: {
        path: { type: 'string', description: 'Workspace-relative file path', required: true },
        encoding: { type: 'string', description: 'Text encoding format', required: false, defaultValue: 'utf-8' },
      },
      samplePayload: { path: 'architecture/topology.json', encoding: 'utf-8' },
      sampleResponse: {
        content: [{ type: 'text', text: '{"status":"readable","bytes":1842,"checksum":"sha256:9c4a"}' }],
        isError: false,
      },
    },
    variants: [
      {
        name: 'GitHub',
        subtitle: 'Official Repo MCP',
        vendor: 'GitHub',
        description: 'Manage repositories, inspect PR diffs, search code, triage issues, and review Actions CI.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://api.githubcopilot.com/mcp/',
          baseLatencyMs: 48,
          vendor: 'GitHub',
          authRequired: true,
          schema: {
            repo: { type: 'string', description: 'owner/repository identifier', required: true },
            action: { type: 'string', description: 'list_prs | get_issue | read_file', required: true },
          },
          samplePayload: { repo: 'modelcontextprotocol/servers', action: 'list_prs' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Found 4 open pull requests matching scope.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Playwright',
        subtitle: 'Browser Automation',
        vendor: 'Microsoft',
        description: 'Navigate real pages, interact via accessibility snapshots, run UI assertions, and capture logs.',
        configPatch: {
          transport: 'stdio',
          command: 'npx',
          args: ['@playwright/mcp@latest'],
          baseLatencyMs: 85,
          vendor: 'Microsoft',
          schema: {
            url: { type: 'string', description: 'Target page URL', required: true },
            action: { type: 'string', description: 'navigate | snapshot | screenshot', required: true },
          },
          samplePayload: { url: 'http://localhost:3000', action: 'snapshot' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Captured accessibility tree (42 interactive nodes, 0 console errors).' }],
            isError: false,
          },
        },
      },
      {
        name: 'PostgreSQL',
        subtitle: 'Read-Only SQL',
        vendor: 'MCP Reference',
        description: 'Inspect relational schemas and execute parameterized read-only SQL queries.',
        configPatch: {
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-postgres', 'postgresql://readonly@localhost/app'],
          baseLatencyMs: 52,
          vendor: 'MCP Reference',
          schema: {
            query: { type: 'string', description: 'Parameterized SELECT query', required: true },
            limit: { type: 'number', description: 'Maximum rows returned', required: false, defaultValue: 50 },
          },
          samplePayload: { query: 'SELECT service, p95_ms FROM telemetry_daily LIMIT 10', limit: 10 },
          sampleResponse: {
            content: [{ type: 'text', text: '[{"service":"router","p95_ms":42},{"service":"github","p95_ms":118}]' }],
            rowCount: 2,
            isError: false,
          },
        },
      },
      {
        name: 'Supabase',
        subtitle: 'Managed Remote DB',
        vendor: 'Supabase',
        description: 'Remote MCP endpoint for database migrations, RLS policies, SQL queries, and edge logs.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.supabase.com/mcp',
          baseLatencyMs: 56,
          vendor: 'Supabase',
          authRequired: true,
          schema: {
            projectRef: { type: 'string', description: 'Supabase project reference ID', required: true },
            sql: { type: 'string', description: 'Read-only SQL statement', required: true },
          },
          samplePayload: { projectRef: 'proj_prod_01', sql: 'SELECT table_name FROM information_schema.tables LIMIT 5' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Returned 5 public schema tables with RLS enabled.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Brave Search',
        subtitle: 'Web & Local Search',
        vendor: 'Brave',
        description: 'Web and local citation retrieval backed by Brave Search API.',
        configPatch: {
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-brave-search'],
          baseLatencyMs: 74,
          vendor: 'Brave',
          schema: {
            query: { type: 'string', description: 'Search query terms', required: true },
            count: { type: 'number', description: 'Result count', required: false, defaultValue: 5 },
          },
          samplePayload: { query: 'MCP Streamable HTTP OAuth 2.1 specification', count: 3 },
          sampleResponse: {
            content: [{ type: 'text', text: 'Returned 3 verified specification references.' }],
            sources: ['modelcontextprotocol.io/specification', 'rfc9728', 'rfc8707'],
            isError: false,
          },
        },
      },
      {
        name: 'Fetch',
        subtitle: 'Web Content Reader',
        vendor: 'MCP Reference',
        description: 'Efficient HTTP retrieval converting HTML pages into token-clean markdown for models.',
        configPatch: {
          transport: 'stdio',
          command: 'uvx',
          args: ['mcp-server-fetch'],
          baseLatencyMs: 62,
          vendor: 'MCP Reference',
          schema: {
            url: { type: 'string', description: 'Target HTTPS URL', required: true },
            maxLength: { type: 'number', description: 'Character limit', required: false, defaultValue: 4000 },
          },
          samplePayload: { url: 'https://modelcontextprotocol.io/docs', maxLength: 2000 },
          sampleResponse: {
            content: [{ type: 'text', text: '# Model Context Protocol Docs (converted to 1,420 chars markdown)' }],
            isError: false,
          },
        },
      },
      {
        name: 'Sequential Thinking',
        subtitle: 'Reasoning Server',
        vendor: 'MCP Reference',
        description: 'Dynamic, reflective problem-solving through branching and revisable thought sequences.',
        configPatch: {
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-sequential-thinking'],
          baseLatencyMs: 24,
          vendor: 'MCP Reference',
          schema: {
            thought: { type: 'string', description: 'Current reasoning step', required: true },
            thoughtNumber: { type: 'number', description: 'Step index', required: true },
            nextThoughtNeeded: { type: 'boolean', description: 'Whether more steps follow', required: true },
          },
          samplePayload: { thought: 'Check OAuth PKCE discovery before tool invocation.', thoughtNumber: 1, nextThoughtNeeded: true },
          sampleResponse: {
            content: [{ type: 'text', text: '{"thoughtNumber":1,"branchCount":1,"recorded":true}' }],
            isError: false,
          },
        },
      },
      {
        name: 'Sentry',
        subtitle: 'Error Telemetry',
        vendor: 'Sentry',
        description: 'Fetches live stack traces, issue groups, and release regressions for root-cause debugging.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.sentry.dev/mcp',
          baseLatencyMs: 44,
          vendor: 'Sentry',
          authRequired: true,
          schema: {
            project: { type: 'string', description: 'Sentry project slug', required: true },
            issueId: { type: 'string', description: 'Optional issue identifier', required: false },
          },
          samplePayload: { project: 'edge-gateway', issueId: 'GW-4821' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Issue GW-4821: TypeError at verifyResourceIndicator (18 events).' }],
            isError: false,
          },
        },
      },
      {
        name: 'Linear',
        subtitle: 'Issue Tracking',
        vendor: 'Linear',
        description: 'Reads ticket specs, tracks sprint milestones, and links pull requests to active issues.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.linear.app/mcp',
          baseLatencyMs: 41,
          vendor: 'Linear',
          authRequired: true,
          schema: {
            team: { type: 'string', description: 'Team key', required: true },
            state: { type: 'string', description: 'Issue status filter', required: false },
          },
          samplePayload: { team: 'ENG', state: 'In Progress' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Retrieved 6 active sprint issues for team ENG.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Slack',
        subtitle: 'Team Context',
        vendor: 'Slack',
        description: 'Searches channel history, summarizes thread replies, and posts release updates.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.slack.internal/mcp',
          baseLatencyMs: 46,
          vendor: 'Slack',
          authRequired: true,
          schema: {
            channel: { type: 'string', description: 'Channel ID or name', required: true },
            limit: { type: 'number', description: 'Recent message count', required: false, defaultValue: 20 },
          },
          samplePayload: { channel: 'eng-platform', limit: 10 },
          sampleResponse: {
            content: [{ type: 'text', text: 'Retrieved 10 messages from #eng-platform thread history.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Figma',
        subtitle: 'Design Handoff',
        vendor: 'Figma',
        description: 'Reads design tokens, component trees, and layout frames for accurate code generation.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.figma.com/mcp',
          baseLatencyMs: 53,
          vendor: 'Figma',
          authRequired: true,
          schema: {
            fileKey: { type: 'string', description: 'Figma file key', required: true },
            nodeId: { type: 'string', description: 'Target frame node ID', required: false },
          },
          samplePayload: { fileKey: 'ab12cd34', nodeId: '102:44' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Extracted 14 color tokens, 4 type styles, and 3 component frames.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Git',
        subtitle: 'Local Repository',
        vendor: 'MCP Reference',
        description: 'Reads commit logs, staged diffs, branches, and repository status locally.',
        configPatch: {
          transport: 'stdio',
          command: 'uvx',
          args: ['mcp-server-git', '--repository', '.'],
          baseLatencyMs: 26,
          vendor: 'MCP Reference',
          schema: {
            ref: { type: 'string', description: 'Branch or commit reference', required: true },
          },
          samplePayload: { ref: 'HEAD~1' },
          sampleResponse: {
            content: [{ type: 'text', text: '3 files changed, 84 insertions(+), 12 deletions(-)' }],
            isError: false,
          },
        },
      },
      {
        name: 'Google Drive',
        subtitle: 'Workspace Files',
        vendor: 'Google',
        description: 'Searches Workspace documents, spreadsheets, and shared folders with OAuth scopes.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.workspace.google.com/drive',
          baseLatencyMs: 58,
          vendor: 'Google',
          authRequired: true,
          schema: {
            query: { type: 'string', description: 'Drive search query', required: true },
          },
          samplePayload: { query: 'name contains "Architecture"' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Found 3 matching documents in shared workspace.' }],
            isError: false,
          },
        },
      },
      {
        name: 'Everything (Ref)',
        subtitle: 'Test Harness',
        vendor: 'MCP Reference',
        description: 'Official protocol test server exercising tools, resources, prompts, logging, and progress.',
        configPatch: {
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-everything'],
          baseLatencyMs: 14,
          vendor: 'MCP Reference',
          schema: {
            message: { type: 'string', description: 'Echo test payload', required: true },
          },
          samplePayload: { message: 'ping' },
          sampleResponse: {
            content: [{ type: 'text', text: 'Echo: ping' }],
            isError: false,
          },
        },
      },
    ],
  },
  {
    kind: 'resource',
    title: 'Resource Server',
    shortLabel: 'Resource',
    category: 'Primitives',
    specRef: 'resources/list · read',
    description: 'Read-only addressable documents, schemas, logs, and URI templates with subscription updates.',
    defaultSubtitle: 'URI Store',
    defaultConfig: {
      transport: 'stdio',
      command: 'node',
      args: ['dist/resources.js'],
      baseLatencyMs: 22,
      rateLimitRpm: 480,
      timeoutMs: 3000,
      uriTemplate: 'memo://docs/{slug}',
      mimeType: 'application/json',
      specRef: 'resources/read',
      schema: {
        uri: { type: 'string', description: 'Canonical resource URI', required: true },
      },
      samplePayload: { uri: 'memo://docs/mcp-schema-overview' },
      sampleResponse: {
        contents: [
          {
            uri: 'memo://docs/mcp-schema-overview',
            mimeType: 'application/json',
            text: '{"spec":"MCP","transports":["stdio","sse","streamable-http"],"primitives":6}',
          },
        ],
      },
    },
  },
  {
    kind: 'prompt',
    title: 'Prompt Server',
    shortLabel: 'Prompt',
    category: 'Primitives',
    specRef: 'prompts/list · get',
    description: 'Reusable parameterized instruction templates and expert recipes loaded dynamically into context.',
    defaultSubtitle: 'Template Store',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:8084/prompts',
      baseLatencyMs: 19,
      rateLimitRpm: 500,
      timeoutMs: 3000,
      templateText: 'Summarize telemetry anomalies for {{service}} over the last {{window}} and cite supporting traces.',
      specRef: 'prompts/get',
      schema: {
        service: { type: 'string', description: 'Target MCP service name', required: true },
        window: { type: 'string', description: 'Observation timeframe', required: false, defaultValue: '24h' },
      },
      samplePayload: { service: 'filesystem-tool', window: '24h' },
      sampleResponse: {
        description: 'Telemetry triage prompt',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: 'Summarize telemetry anomalies for filesystem-tool over the last 24h and cite supporting traces.',
            },
          },
        ],
      },
    },
  },
  {
    kind: 'memory',
    title: 'Memory & Vector DB',
    shortLabel: 'Memory',
    category: 'Primitives',
    specRef: 'Graph / RAG Store',
    description: 'Persistent agent knowledge graph and semantic vector search across Qdrant, Milvus, or Pinecone.',
    defaultSubtitle: 'Knowledge Graph',
    defaultConfig: {
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-memory'],
      baseLatencyMs: 28,
      rateLimitRpm: 420,
      timeoutMs: 4000,
      specRef: 'Knowledge Graph',
      schema: {
        query: { type: 'string', description: 'Semantic or entity search query', required: true },
        topK: { type: 'number', description: 'Maximum recalled items', required: false, defaultValue: 5 },
      },
      samplePayload: { query: 'gateway oauth pkce architecture decisions', topK: 3 },
      sampleResponse: {
        entities: [
          { name: 'EdgeGateway', relation: 'enforces', target: 'OAuth2.1-PKCE' },
          { name: 'MemoryGraph', relation: 'stores', target: 'ArchitectureDecisionRecords' },
        ],
        totalMatched: 2,
      },
    },
    variants: [
      {
        name: 'Knowledge Graph',
        subtitle: 'Entity-Relation Graph',
        vendor: 'MCP Reference',
        description: 'Official entity-relation graph storing persistent facts and user preferences across threads.',
        configPatch: { transport: 'stdio', baseLatencyMs: 22 },
      },
      {
        name: 'Qdrant Vector DB',
        subtitle: 'Semantic RAG',
        vendor: 'Qdrant',
        description: 'Embedding similarity search over documentation, tickets, and prior agent traces.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'http://localhost:6333/mcp',
          baseLatencyMs: 38,
          vendor: 'Qdrant',
        },
      },
      {
        name: 'Pinecone Index',
        subtitle: 'Managed Vectors',
        vendor: 'Pinecone',
        description: 'Serverless vector index for long-term retrieval-augmented generation.',
        configPatch: {
          transport: 'streamable-http',
          endpoint: 'https://mcp.pinecone.io/mcp',
          baseLatencyMs: 44,
          vendor: 'Pinecone',
          authRequired: true,
        },
      },
    ],
  },
  {
    kind: 'sampling',
    title: 'Sampling Loop',
    shortLabel: 'Sampling',
    category: 'Primitives',
    specRef: 'sampling/createMessage',
    description: 'Bi-directional primitive letting a server request an LLM completion back through the Host model.',
    defaultSubtitle: 'Recursive Inference',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:3000/sampling',
      baseLatencyMs: 65,
      rateLimitRpm: 180,
      timeoutMs: 12000,
      specRef: 'sampling/createMessage',
      schema: {
        messages: { type: 'array', description: 'Prompt messages forwarded to host model', required: true },
        maxTokens: { type: 'number', description: 'Maximum completion tokens', required: false, defaultValue: 512 },
      },
      samplePayload: {
        messages: [{ role: 'user', content: { type: 'text', text: 'Classify the risk of this SQL migration.' } }],
        maxTokens: 256,
      },
      sampleResponse: {
        role: 'assistant',
        model: 'host-selected-model',
        stopReason: 'endTurn',
        content: { type: 'text', text: 'Risk: Low — read-only index creation with no destructive DDL.' },
      },
    },
  },
  {
    kind: 'roots',
    title: 'Workspace Roots',
    shortLabel: 'Roots',
    category: 'Security',
    specRef: 'roots/list',
    description: 'Client-declared directory and URI boundaries scoping what files or projects servers may access.',
    defaultSubtitle: 'Boundary Scope',
    defaultConfig: {
      transport: 'stdio',
      command: 'builtin',
      args: ['--roots-policy'],
      baseLatencyMs: 6,
      rateLimitRpm: 1000,
      timeoutMs: 2000,
      specRef: 'roots/list',
      schema: {},
      samplePayload: {},
      sampleResponse: {
        roots: [
          { uri: 'file:///workspace/monolith-mcp', name: 'monolith-mcp' },
          { uri: 'file:///workspace/schemas', name: 'schemas' },
        ],
      },
    },
  },
  {
    kind: 'auth',
    title: 'OAuth 2.1 Auth Server',
    shortLabel: 'OAuth 2.1',
    category: 'Security',
    specRef: 'RFC 9728 · PKCE · DCR',
    description: 'Issues resource-scoped bearer tokens via PKCE (S256), RFC 9728 discovery, and RFC 8707 indicators.',
    defaultSubtitle: 'PKCE / IdP',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'https://auth.example.internal/oauth/token',
      baseLatencyMs: 26,
      rateLimitRpm: 360,
      timeoutMs: 4000,
      authRequired: true,
      specRef: 'RFC 9728 · RFC 8707',
      schema: {
        resource: { type: 'string', description: 'RFC 8707 target MCP resource URI', required: true },
        codeChallengeMethod: { type: 'string', description: 'Mandatory S256 PKCE method', required: true },
      },
      samplePayload: { resource: 'https://mcp.example.internal/github', codeChallengeMethod: 'S256' },
      sampleResponse: {
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'mcp:tools.read mcp:resources.read',
        pkceVerified: true,
        resourceIndicator: 'https://mcp.example.internal/github',
      },
    },
  },
  {
    kind: 'guardrail',
    title: 'Policy Guardrail',
    shortLabel: 'Guardrail',
    category: 'Security',
    specRef: 'DLP · RBAC · Poison Filter',
    description: 'Runtime security gate enforcing strict JSON Schema checks, tool-poisoning defense, DLP, and rate limits.',
    defaultSubtitle: 'Schema & DLP Policy',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:8090/policy',
      baseLatencyMs: 11,
      rateLimitRpm: 120,
      timeoutMs: 2000,
      strictSchema: true,
      authRequired: true,
      specRef: 'Runtime Guardrail',
      schema: {},
      samplePayload: {},
      sampleResponse: { policy: 'passed', checks: ['schema', 'tool-poisoning', 'dlp-scan', 'rate-limit'] },
    },
    variants: [
      {
        name: 'Tool-Poisoning Filter',
        subtitle: 'Prompt Injection Guard',
        description: 'Scans tool descriptions and responses for hidden instruction overrides before model ingest.',
        configPatch: { baseLatencyMs: 14 },
      },
      {
        name: 'RBAC / CEL Policy',
        subtitle: 'Access Control',
        description: 'Evaluates fine-grained tenant and scope permissions on every MCP tool invocation.',
        configPatch: { baseLatencyMs: 10 },
      },
    ],
  },
  {
    kind: 'elicitation',
    title: 'Elicitation Gate',
    shortLabel: 'Elicitation',
    category: 'Security',
    specRef: 'elicitation/create',
    description: 'Human-in-the-loop pause requesting explicit user approval, missing inputs, or sensitive confirmations.',
    defaultSubtitle: 'Human-in-the-Loop',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:3000/elicitation',
      baseLatencyMs: 15,
      rateLimitRpm: 200,
      timeoutMs: 30000,
      specRef: 'InputRequiredResult',
      schema: {
        message: { type: 'string', description: 'Prompt shown to the user', required: true },
        requestedSchema: { type: 'object', description: 'Expected confirmation schema', required: true },
      },
      samplePayload: {
        message: 'Approve read-only query against production analytics table?',
        requestedSchema: { type: 'object', properties: { approved: { type: 'boolean' } } },
      },
      sampleResponse: {
        action: 'accept',
        content: { approved: true },
        resultType: 'InputResolved',
      },
    },
  },
  {
    kind: 'eval',
    title: 'MCP Inspector & Eval',
    shortLabel: 'Inspector',
    category: 'Operations',
    specRef: 'Inspector / SLA Probe',
    description: 'Official-style protocol inspector and regression probe validating schemas, latency SLAs, and assertions.',
    defaultSubtitle: 'Assertion Runner',
    defaultConfig: {
      transport: 'streamable-http',
      endpoint: 'http://localhost:8095/evals',
      baseLatencyMs: 16,
      rateLimitRpm: 300,
      timeoutMs: 8000,
      specRef: 'MCP Inspector',
      schema: {},
      samplePayload: {},
      sampleResponse: { probe: 'ready', assertionsLoaded: 6, schemaConformance: 'strict' },
    },
  },
];

export function getTemplateByKind(kind: McpNodeKind): ComponentTemplate {
  return COMPONENT_CATALOG.find((t) => t.kind === kind) ?? COMPONENT_CATALOG[0];
}

export function createNodeFromTemplate(
  kind: McpNodeKind,
  position: { x: number; z: number },
  overrides?: {
    id?: string;
    name?: string;
    subtitle?: string;
    description?: string;
    configPatch?: Partial<McpNode['config']>;
  },
): McpNode {
  const tpl = getTemplateByKind(kind);
  const id = overrides?.id ?? `${kind}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    kind,
    name: overrides?.name ?? tpl.title,
    subtitle: overrides?.subtitle ?? tpl.defaultSubtitle,
    description: overrides?.description ?? tpl.description,
    position: {
      x: Math.round(position.x * 2) / 2,
      z: Math.round(position.z * 2) / 2,
    },
    enabled: true,
    config: {
      ...structuredClone(tpl.defaultConfig),
      ...(overrides?.configPatch ? structuredClone(overrides.configPatch) : {}),
    },
  };
}

export function createStandardTopology(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5, z: 0 }, {
      id: 'host-primary',
      name: 'Claude Desktop',
      subtitle: 'MCP Host',
    }),
    createNodeFromTemplate('transport', { x: -2.5, z: 0 }, {
      id: 'transport-edge',
      name: 'Streamable HTTP',
      subtitle: 'Transport Layer',
    }),
    createNodeFromTemplate('router', { x: 0, z: 0 }, {
      id: 'router-core',
      name: 'MCP Client Hub',
      subtitle: '1:1 Session Router',
    }),
    createNodeFromTemplate('guardrail', { x: 2.5, z: -2.5 }, {
      id: 'guardrail-policy',
      name: 'Schema Guard',
      subtitle: 'DLP & Policy',
    }),
    createNodeFromTemplate('tool', { x: 5, z: -2.5 }, {
      id: 'tool-filesystem',
      name: 'Filesystem Tool',
      subtitle: 'stdio server',
    }),
    createNodeFromTemplate('resource', { x: 3.5, z: 0.5 }, {
      id: 'resource-docs',
      name: 'Spec Vault',
      subtitle: 'memo://docs',
    }),
    createNodeFromTemplate('prompt', { x: 2.5, z: 3 }, {
      id: 'prompt-triage',
      name: 'Triage Prompt',
      subtitle: 'Template Store',
    }),
    createNodeFromTemplate('eval', { x: -0.5, z: -3.5 }, {
      id: 'eval-suite',
      name: 'MCP Inspector',
      subtitle: 'SLA Probe',
    }),
  ];

  const evals: EvalCase[] = [
    {
      id: 'eval-handshake',
      name: 'Protocol handshake reachable',
      description: 'Verifies the host reaches the router and receives valid MCP capabilities.',
      targetNodeId: 'router-core',
      method: 'initialize',
      payload: { protocolVersion: '2025-03-26', clientInfo: { name: 'monolith-eval', version: '1.0' } },
      expectStatus: 'ok',
      maxLatencyMs: 120,
      assertKeyPresent: 'protocolVersion',
    },
    {
      id: 'eval-fs-read',
      name: 'Filesystem tool returns content',
      description: 'Routes through Policy Guardrail and verifies text content payload.',
      targetNodeId: 'tool-filesystem',
      method: 'tools/call',
      payload: { path: 'architecture/topology.json', encoding: 'utf-8' },
      expectStatus: 'ok',
      maxLatencyMs: 180,
      assertKeyPresent: 'content',
      assertPathIncludesKind: 'guardrail',
    },
    {
      id: 'eval-schema-reject',
      name: 'Schema rejects missing path',
      description: 'Ensures invalid tool input fails deterministically with JSON-RPC error -32602.',
      targetNodeId: 'tool-filesystem',
      method: 'tools/call',
      payload: { encoding: 'utf-8' },
      expectStatus: 'error',
      maxLatencyMs: 150,
      assertErrorCode: -32602,
    },
    {
      id: 'eval-resource-uri',
      name: 'Resource vault resolves MIME payload',
      description: 'Reads memo://docs/mcp-schema-overview and checks contents field.',
      targetNodeId: 'resource-docs',
      method: 'resources/read',
      payload: { uri: 'memo://docs/mcp-schema-overview' },
      expectStatus: 'ok',
      maxLatencyMs: 150,
      assertKeyPresent: 'contents',
    },
    {
      id: 'eval-prompt-render',
      name: 'Prompt registry renders message',
      description: 'Validates template interpolation returns structured messages array.',
      targetNodeId: 'prompt-triage',
      method: 'prompts/get',
      payload: { service: 'filesystem-tool', window: '24h' },
      expectStatus: 'ok',
      maxLatencyMs: 150,
      assertKeyPresent: 'messages',
    },
  ];

  return {
    id: 'standard-cluster',
    name: 'Standard Agent Cluster',
    description: 'Host client, Streamable HTTP transport, MCP client router, guardrail, filesystem tool, resources, prompts, and MCP Inspector.',
    nodes,
    links: [
      { id: 'l-1', sourceId: 'host-primary', targetId: 'transport-edge', label: 'session', protocol: 'streamable-http', enabled: true },
      { id: 'l-2', sourceId: 'transport-edge', targetId: 'router-core', label: 'json-rpc', protocol: 'streamable-http', enabled: true },
      { id: 'l-3', sourceId: 'router-core', targetId: 'guardrail-policy', label: 'validate', protocol: 'streamable-http', enabled: true },
      { id: 'l-4', sourceId: 'guardrail-policy', targetId: 'tool-filesystem', label: 'invoke', protocol: 'stdio', enabled: true },
      { id: 'l-5', sourceId: 'router-core', targetId: 'resource-docs', label: 'read', protocol: 'stdio', enabled: true },
      { id: 'l-6', sourceId: 'router-core', targetId: 'prompt-triage', label: 'render', protocol: 'streamable-http', enabled: true },
      { id: 'l-7', sourceId: 'eval-suite', targetId: 'router-core', label: 'probe', protocol: 'streamable-http', enabled: true },
    ],
    evals,
    updatedAt: 1735689600000,
  };
}

export function createEnterpriseGatewayTopology(): McpTopology {
  const toolTpl = getTemplateByKind('tool');
  const gh = toolTpl.variants!.find((v) => v.name === 'GitHub')!;
  const pw = toolTpl.variants!.find((v) => v.name === 'Playwright')!;
  const sentry = toolTpl.variants!.find((v) => v.name === 'Sentry')!;

  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: -0.5 }, { id: 'host-vscode', name: 'VS Code Agent', subtitle: 'Enterprise Host' }),
    createNodeFromTemplate('registry', { x: -3.0, z: -3.5 }, { id: 'reg-official', name: 'MCP Registry', subtitle: 'Server Discovery' }),
    createNodeFromTemplate('auth', { x: -2.5, z: 2.5 }, { id: 'auth-oauth', name: 'OAuth 2.1 Auth', subtitle: 'PKCE / RFC 9728' }),
    createNodeFromTemplate('router', { x: 0.0, z: -0.2 }, { id: 'router-portal', name: 'MCP Portal', subtitle: 'Edge Aggregator' }),
    createNodeFromTemplate('guardrail', { x: 2.2, z: -2.2 }, { id: 'guard-dlp', name: 'Tool-Poison Guard', subtitle: 'RBAC / DLP' }),
    createNodeFromTemplate('tool', { x: 5.5, z: -3.0 }, {
      id: 'tool-github',
      name: gh.name,
      subtitle: gh.subtitle,
      description: gh.description,
      configPatch: gh.configPatch,
    }),
    createNodeFromTemplate('tool', { x: 5.0, z: 0.2 }, {
      id: 'tool-playwright',
      name: pw.name,
      subtitle: pw.subtitle,
      description: pw.description,
      configPatch: pw.configPatch,
    }),
    createNodeFromTemplate('tool', { x: 3.0, z: 2.8 }, {
      id: 'tool-sentry',
      name: sentry.name,
      subtitle: sentry.subtitle,
      description: sentry.description,
      configPatch: sentry.configPatch,
    }),
  ];

  return {
    id: 'enterprise-oauth-gateway',
    name: 'Enterprise OAuth Gateway',
    description: 'AI lab gateway architecture with MCP Registry discovery, OAuth 2.1 PKCE tokens, portal aggregation, poisoning filter, GitHub, Playwright, and Sentry.',
    nodes,
    links: [
      { id: 'e-1', sourceId: 'host-vscode', targetId: 'reg-official', label: 'discover', protocol: 'streamable-http', enabled: true },
      { id: 'e-2', sourceId: 'host-vscode', targetId: 'auth-oauth', label: 'pkce', protocol: 'streamable-http', enabled: true },
      { id: 'e-3', sourceId: 'host-vscode', targetId: 'router-portal', label: 'bearer', protocol: 'streamable-http', enabled: true },
      { id: 'e-4', sourceId: 'auth-oauth', targetId: 'router-portal', label: 'jwks', protocol: 'streamable-http', enabled: true },
      { id: 'e-5', sourceId: 'router-portal', targetId: 'guard-dlp', label: 'inspect', protocol: 'streamable-http', enabled: true },
      { id: 'e-6', sourceId: 'guard-dlp', targetId: 'tool-github', label: 'invoke', protocol: 'streamable-http', enabled: true },
      { id: 'e-7', sourceId: 'guard-dlp', targetId: 'tool-playwright', label: 'verify', protocol: 'stdio', enabled: true },
      { id: 'e-8', sourceId: 'router-portal', targetId: 'tool-sentry', label: 'errors', protocol: 'streamable-http', enabled: true },
    ],
    evals: [
      {
        id: 'eval-oauth-pkce',
        name: 'OAuth 2.1 PKCE token issued',
        description: 'Verifies resource indicator token issuance over RFC 8707.',
        targetNodeId: 'auth-oauth',
        method: 'oauth/token',
        payload: { resource: 'https://mcp.example.internal/github', codeChallengeMethod: 'S256' },
        expectStatus: 'ok',
        maxLatencyMs: 120,
        assertKeyPresent: 'token_type',
      },
      {
        id: 'eval-registry-lookup',
        name: 'Registry discovers official servers',
        description: 'Queries MCP Registry catalog for verified endpoints.',
        targetNodeId: 'reg-official',
        method: 'registry/search',
        payload: { query: 'github playwright' },
        expectStatus: 'ok',
        maxLatencyMs: 120,
        assertKeyPresent: 'servers',
      },
      {
        id: 'eval-gh-guard',
        name: 'GitHub routed through poisoning guard',
        description: 'Ensures GitHub invocations pass through runtime guardrail.',
        targetNodeId: 'tool-github',
        method: 'tools/call',
        payload: { repo: 'modelcontextprotocol/servers', action: 'list_prs' },
        expectStatus: 'ok',
        maxLatencyMs: 180,
        assertPathIncludesKind: 'guardrail',
      },
    ],
    updatedAt: 1735689600000,
  };
}

export function createAgenticMemoryTopology(): McpTopology {
  const toolTpl = getTemplateByKind('tool');
  const pg = toolTpl.variants!.find((v) => v.name === 'PostgreSQL')!;
  const think = toolTpl.variants!.find((v) => v.name === 'Sequential Thinking')!;

  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5.5, z: 0.0 }, { id: 'host-cursor', name: 'Cursor IDE', subtitle: 'Agent Host' }),
    createNodeFromTemplate('roots', { x: -3.5, z: -3.5 }, { id: 'roots-ws', name: 'Workspace Roots', subtitle: 'roots/list' }),
    createNodeFromTemplate('router', { x: -1.0, z: -0.2 }, { id: 'router-agent', name: 'MCP Client', subtitle: 'Session Loop' }),
    createNodeFromTemplate('memory', { x: 1.8, z: -2.8 }, { id: 'mem-qdrant', name: 'Qdrant Vector DB', subtitle: 'Semantic RAG' }),
    createNodeFromTemplate('sampling', { x: 1.2, z: 2.6 }, { id: 'samp-loop', name: 'Sampling Loop', subtitle: 'createMessage' }),
    createNodeFromTemplate('elicitation', { x: 4.4, z: 0.0 }, { id: 'elicit-gate', name: 'Elicitation Gate', subtitle: 'User Consent' }),
    createNodeFromTemplate('tool', { x: 5.4, z: -3.2 }, {
      id: 'tool-pg',
      name: pg.name,
      subtitle: pg.subtitle,
      description: pg.description,
      configPatch: pg.configPatch,
    }),
    createNodeFromTemplate('tool', { x: 4.8, z: 2.6 }, {
      id: 'tool-think',
      name: think.name,
      subtitle: think.subtitle,
      description: think.description,
      configPatch: think.configPatch,
    }),
  ];

  return {
    id: 'agentic-memory-sampling',
    name: 'Agentic Memory & Sampling',
    description: 'Bi-directional MCP stack combining Workspace Roots, Qdrant Vector DB memory, recursive Sampling loops, Elicitation consent gates, and Postgres.',
    nodes,
    links: [
      { id: 'a-1', sourceId: 'host-cursor', targetId: 'roots-ws', label: 'scope', protocol: 'stdio', enabled: true },
      { id: 'a-2', sourceId: 'host-cursor', targetId: 'router-agent', label: 'session', protocol: 'streamable-http', enabled: true },
      { id: 'a-3', sourceId: 'router-agent', targetId: 'mem-qdrant', label: 'recall', protocol: 'streamable-http', enabled: true },
      { id: 'a-4', sourceId: 'router-agent', targetId: 'samp-loop', label: 'sample', protocol: 'streamable-http', enabled: true },
      { id: 'a-5', sourceId: 'router-agent', targetId: 'elicit-gate', label: 'confirm', protocol: 'streamable-http', enabled: true },
      { id: 'a-6', sourceId: 'mem-qdrant', targetId: 'tool-pg', label: 'query', protocol: 'stdio', enabled: true },
      { id: 'a-7', sourceId: 'samp-loop', targetId: 'tool-think', label: 'reason', protocol: 'stdio', enabled: true },
    ],
    evals: [
      {
        id: 'eval-roots-list',
        name: 'Workspace roots declared',
        description: 'Ensures client declares allowed project directories.',
        targetNodeId: 'roots-ws',
        method: 'roots/list',
        payload: {},
        expectStatus: 'ok',
        maxLatencyMs: 90,
        assertKeyPresent: 'roots',
      },
      {
        id: 'eval-memory-search',
        name: 'Vector DB returns semantic matches',
        description: 'Verifies memory recall returns matching entities.',
        targetNodeId: 'mem-qdrant',
        method: 'memory/search',
        payload: { query: 'oauth pkce', topK: 3 },
        expectStatus: 'ok',
        maxLatencyMs: 120,
        assertKeyPresent: 'entities',
      },
      {
        id: 'eval-sampling-turn',
        name: 'Sampling loop returns assistant message',
        description: 'Validates bi-directional completion request through host.',
        targetNodeId: 'samp-loop',
        method: 'sampling/createMessage',
        payload: { messages: [{ role: 'user', content: { type: 'text', text: 'Audit query' } }], maxTokens: 128 },
        expectStatus: 'ok',
        maxLatencyMs: 200,
        assertKeyPresent: 'stopReason',
      },
    ],
    updatedAt: 1735689600000,
  };
}

export function createDataHubTopology(): McpTopology {
  const toolTpl = getTemplateByKind('tool');
  const pgVariant = toolTpl.variants!.find((v) => v.name === 'PostgreSQL')!;
  const searchVariant = toolTpl.variants!.find((v) => v.name === 'Brave Search')!;
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -5, z: 0 }, { id: 'host-analyst', name: 'ChatGPT Connector', subtitle: 'Remote Host' }),
    createNodeFromTemplate('router', { x: -1, z: 0 }, { id: 'router-hub', name: 'MCP Client Hub', subtitle: 'Dispatch Hub' }),
    createNodeFromTemplate('guardrail', { x: 2, z: -2.5 }, { id: 'guard-sql', name: 'SQL Guardrail', subtitle: 'Read-Only Policy' }),
    createNodeFromTemplate('tool', { x: 5, z: -2.5 }, {
      id: 'tool-sql',
      name: pgVariant.name,
      subtitle: pgVariant.subtitle,
      description: pgVariant.description,
      configPatch: pgVariant.configPatch,
    }),
    createNodeFromTemplate('tool', { x: 3.5, z: 2.5 }, {
      id: 'tool-search',
      name: searchVariant.name,
      subtitle: searchVariant.subtitle,
      description: searchVariant.description,
      configPatch: searchVariant.configPatch,
    }),
    createNodeFromTemplate('resource', { x: -1, z: 3.5 }, { id: 'resource-catalog', name: 'Table Catalog', subtitle: 'schema://tables' }),
  ];

  return {
    id: 'multi-tool-data-hub',
    name: 'Multi-Tool Data Hub',
    description: 'Read-only PostgreSQL analytics, Brave Search retrieval, and schema catalog behind a central router and SQL guardrail.',
    nodes,
    links: [
      { id: 'd-1', sourceId: 'host-analyst', targetId: 'router-hub', label: 'rpc', protocol: 'streamable-http', enabled: true },
      { id: 'd-2', sourceId: 'router-hub', targetId: 'guard-sql', label: 'policy', protocol: 'streamable-http', enabled: true },
      { id: 'd-3', sourceId: 'guard-sql', targetId: 'tool-sql', label: 'query', protocol: 'stdio', enabled: true },
      { id: 'd-4', sourceId: 'router-hub', targetId: 'tool-search', label: 'retrieve', protocol: 'stdio', enabled: true },
      { id: 'd-5', sourceId: 'router-hub', targetId: 'resource-catalog', label: 'describe', protocol: 'stdio', enabled: true },
    ],
    evals: [
      {
        id: 'eval-sql-ok',
        name: 'PostgreSQL query returns rows',
        description: 'Ensures parameterized SELECT passes SQL Guardrail.',
        targetNodeId: 'tool-sql',
        method: 'tools/call',
        payload: { query: 'SELECT service, p95_ms FROM telemetry_daily LIMIT 10', limit: 10 },
        expectStatus: 'ok',
        maxLatencyMs: 180,
        assertKeyPresent: 'rowCount',
        assertPathIncludesKind: 'guardrail',
      },
      {
        id: 'eval-search-ok',
        name: 'Brave Search returns citations',
        description: 'Verifies citation array returned within latency SLA.',
        targetNodeId: 'tool-search',
        method: 'tools/call',
        payload: { query: 'Model Context Protocol', count: 3 },
        expectStatus: 'ok',
        maxLatencyMs: 220,
        assertKeyPresent: 'sources',
      },
    ],
    updatedAt: 1735689600000,
  };
}

export function createMinimalStdioTopology(): McpTopology {
  const nodes: McpNode[] = [
    createNodeFromTemplate('host', { x: -3.5, z: 0 }, { id: 'host-local', name: 'Local CLI Host', subtitle: 'stdio client' }),
    createNodeFromTemplate('transport', { x: 0, z: 0 }, {
      id: 'transport-stdio',
      name: 'Stdio Bridge',
      subtitle: 'stdio',
      configPatch: { transport: 'stdio', baseLatencyMs: 8 },
    }),
    createNodeFromTemplate('tool', { x: 3.5, z: 0 }, { id: 'tool-local-fs', name: 'Filesystem', subtitle: 'stdio server' }),
  ];

  return {
    id: 'minimal-stdio',
    name: 'Minimal Local Stdio',
    description: 'Compact three-node local MCP setup bridging a CLI host directly to a filesystem server over stdio.',
    nodes,
    links: [
      { id: 'm-1', sourceId: 'host-local', targetId: 'transport-stdio', label: 'pipe', protocol: 'stdio', enabled: true },
      { id: 'm-2', sourceId: 'transport-stdio', targetId: 'tool-local-fs', label: 'invoke', protocol: 'stdio', enabled: true },
    ],
    evals: [
      {
        id: 'eval-stdio-read',
        name: 'Local stdio call under 100ms',
        description: 'Verifies low-latency stdio execution.',
        targetNodeId: 'tool-local-fs',
        method: 'tools/call',
        payload: { path: 'README.md' },
        expectStatus: 'ok',
        maxLatencyMs: 100,
      },
    ],
    updatedAt: 1735689600000,
  };
}

export const TOPOLOGY_PRESETS: Array<{ id: string; label: string; create: () => McpTopology }> = [
  { id: 'standard-cluster', label: 'Standard Agent Cluster', create: createStandardTopology },
  { id: 'enterprise-oauth-gateway', label: 'Enterprise OAuth Gateway', create: createEnterpriseGatewayTopology },
  { id: 'agentic-memory-sampling', label: 'Agentic Memory & Sampling', create: createAgenticMemoryTopology },
  { id: 'multi-tool-data-hub', label: 'Multi-Tool Data Hub', create: createDataHubTopology },
  { id: 'minimal-stdio', label: 'Minimal Local Stdio', create: createMinimalStdioTopology },
];
