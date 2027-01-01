import type { ExportArtifactId, ExportEnvironment, McpNode, McpTopology } from './types';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'node'
  );
}

function envHostPrefix(env: ExportEnvironment): string {
  if (env === 'production') return 'https://mcp.example.com';
  if (env === 'staging') return 'https://staging-mcp.example.com';
  return 'http://localhost:3000';
}

export function scopeTopology(topology: McpTopology, selectedNodeIds?: string[]): McpTopology {
  if (!selectedNodeIds || selectedNodeIds.length === 0) return topology;
  const set = new Set(selectedNodeIds);
  return {
    ...topology,
    nodes: topology.nodes.filter((n) => set.has(n.id)),
    links: topology.links.filter((l) => set.has(l.sourceId) && set.has(l.targetId)),
  };
}

export function generateMcpClientJson(topology: McpTopology, env: ExportEnvironment = 'local'): string {
  const mcpServers: Record<string, Record<string, unknown>> = {};
  const hostPrefix = envHostPrefix(env);

  const serverNodes = topology.nodes.filter(
    (n) =>
      n.enabled &&
      (n.kind === 'tool' ||
        n.kind === 'resource' ||
        n.kind === 'prompt' ||
        n.kind === 'transport' ||
        n.kind === 'memory' ||
        n.kind === 'registry' ||
        n.kind === 'auth'),
  );

  for (const node of serverNodes) {
    const key = slugify(node.name);
    if (node.config.transport === 'stdio') {
      mcpServers[key] = {
        command: node.config.command ?? 'npx',
        args: node.config.args ?? ['-y', `@modelcontextprotocol/server-${key}`],
        env: {
          MCP_NODE_ID: node.id,
          MCP_ENV: env,
          MCP_TIMEOUT_MS: String(node.config.timeoutMs),
          ...(node.config.authRequired ? { MCP_AUTH_TOKEN: '${MCP_AUTH_TOKEN}' } : {}),
        },
      };
    } else {
      mcpServers[key] = {
        transport: node.config.transport,
        url: node.config.endpoint ?? `${hostPrefix}/${key}`,
        timeoutMs: node.config.timeoutMs,
        ...(node.config.authRequired ? { headers: { Authorization: 'Bearer ${MCP_AUTH_TOKEN}' } } : {}),
      };
    }
  }

  return JSON.stringify({ mcpServers }, null, 2);
}

export function generateYamlManifest(topology: McpTopology, env: ExportEnvironment = 'local'): string {
  const lines: string[] = [
    `version: "2.0"`,
    `environment: "${env}"`,
    `starterConfig: true`,
    `cluster: "${topology.name.replace(/"/g, '\\"')}"`,
    `description: "${topology.description.replace(/"/g, '\\"')}"`,
    `nodes:`,
  ];

  for (const node of topology.nodes) {
    lines.push(`  - id: ${node.id}`);
    lines.push(`    kind: ${node.kind}`);
    lines.push(`    name: "${node.name.replace(/"/g, '\\"')}"`);
    lines.push(`    enabled: ${node.enabled}`);
    lines.push(`    transport: ${node.config.transport}`);
    lines.push(`    latency_budget_ms: ${node.config.baseLatencyMs}`);
    lines.push(`    rate_limit_rpm: ${node.config.rateLimitRpm}`);
    lines.push(`    auth_required: ${Boolean(node.config.authRequired)}`);
    lines.push(`    position: [${node.position.x}, ${node.position.z}]`);
  }

  lines.push(`links:`);
  for (const link of topology.links) {
    lines.push(`  - from: ${link.sourceId}`);
    lines.push(`    to: ${link.targetId}`);
    lines.push(`    protocol: ${link.protocol}`);
    lines.push(`    label: "${link.label}"`);
    lines.push(`    enabled: ${link.enabled}`);
  }

  return lines.join('\n');
}

function schemaFieldsToZod(node: McpNode): string {
  const entries = Object.entries(node.config.schema);
  if (entries.length === 0) return '{}';
  const props = entries.map(([key, spec]) => {
    const base =
      spec.type === 'number'
        ? 'z.number()'
        : spec.type === 'boolean'
          ? 'z.boolean()'
          : spec.type === 'array'
            ? 'z.array(z.unknown())'
            : spec.type === 'object'
              ? 'z.record(z.unknown())'
              : 'z.string()';
    const opt = spec.required ? '' : '.optional()';
    return `    ${key}: ${base}${opt}.describe(${JSON.stringify(spec.description)}),`;
  });
  return `{\n${props.join('\n')}\n  }`;
}

export function generateTypeScriptServer(topology: McpTopology): string {
  const tools = topology.nodes.filter((n) => n.kind === 'tool' && n.enabled);
  const resources = topology.nodes.filter((n) => n.kind === 'resource' && n.enabled);
  const prompts = topology.nodes.filter((n) => n.kind === 'prompt' && n.enabled);

  const toolBlocks = tools.map((tool) => {
    const toolName = slugify(tool.name).replace(/-/g, '_');
    return `server.tool(
  ${JSON.stringify(toolName)},
  ${JSON.stringify(tool.description)},
  ${schemaFieldsToZod(tool)},
  async (params) => {
    // Starter scaffold from node "${tool.id}" (${tool.config.transport}, budget ${tool.config.baseLatencyMs}ms)
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ node: ${JSON.stringify(tool.id)}, received: params }),
        },
      ],
    };
  },
);`;
  });

  const resourceBlocks = resources.map((res) => {
    const resName = slugify(res.name);
    const uri = res.config.uriTemplate ?? `memo://resources/${resName}`;
    return `server.resource(
  ${JSON.stringify(resName)},
  ${JSON.stringify(uri)},
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: ${JSON.stringify(res.config.mimeType ?? 'application/json')},
        text: JSON.stringify(${JSON.stringify(res.config.sampleResponse)}),
      },
    ],
  }),
);`;
  });

  const promptBlocks = prompts.map((prompt) => {
    const promptName = slugify(prompt.name).replace(/-/g, '_');
    return `server.prompt(
  ${JSON.stringify(promptName)},
  ${JSON.stringify(prompt.description)},
  ${schemaFieldsToZod(prompt)},
  async (args) => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: ${JSON.stringify(prompt.config.templateText ?? prompt.description)} + ' ' + JSON.stringify(args),
        },
      },
    ],
  }),
);`;
  });

  return `// STARTER CONFIGURATION — review auth, validation, and secrets before production deployment.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const server = new McpServer({
  name: ${JSON.stringify(slugify(topology.name))},
  version: '1.0.0',
});

${toolBlocks.join('\n\n') || '// No enabled tool servers in current topology.'}

${resourceBlocks.join('\n\n') || '// No enabled resource vaults in current topology.'}

${promptBlocks.join('\n\n') || '// No enabled prompt registries in current topology.'}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('MCP server startup failed:', err);
  process.exit(1);
});
`;
}

export function generateEnvExample(topology: McpTopology, env: ExportEnvironment = 'local'): string {
  const lines = [
    `# Generated starter environment file (${env}) — replace placeholders via your secret manager.`,
    `NODE_ENV=${env === 'local' ? 'development' : 'production'}`,
    `PORT=3000`,
    `MCP_ENV=${env}`,
  ];
  const needsAuth = topology.nodes.some((n) => n.enabled && n.config.authRequired);
  if (needsAuth) {
    lines.push(`MCP_OAUTH_CLIENT_ID=YOUR_CLIENT_ID_PLACEHOLDER`);
    lines.push(`MCP_OAUTH_ISSUER=https://auth.example.com`);
    lines.push(`MCP_AUTH_TOKEN=YOUR_BEARER_TOKEN_PLACEHOLDER`);
  }
  for (const node of topology.nodes.filter((n) => n.enabled && n.config.transport !== 'stdio')) {
    const key = slugify(node.name).toUpperCase().replace(/-/g, '_');
    lines.push(`MCP_${key}_URL=${node.config.endpoint ?? `${envHostPrefix(env)}/${slugify(node.name)}`}`);
  }
  return lines.join('\n');
}

export function generateDockerfile(topology: McpTopology): string {
  return `# Starter Dockerfile for ${topology.name} (review base digest and security policies for production)
FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 3000
CMD ["node", "server.ts"]
`;
}

export function generateDockerCompose(topology: McpTopology, env: ExportEnvironment = 'local'): string {
  const serviceName = slugify(topology.name);
  const lines = [
    `# Starter Docker Compose bundle (${env})`,
    `services:`,
    `  ${serviceName}:`,
    `    build: .`,
    `    ports:`,
    `      - "3000:3000"`,
    `    env_file:`,
    `      - .env.example`,
    `    environment:`,
    `      - MCP_ENV=${env}`,
    `    restart: unless-stopped`,
  ];
  return lines.join('\n');
}

export function generateReadme(topology: McpTopology, env: ExportEnvironment = 'local'): string {
  const enabledNodes = topology.nodes.filter((n) => n.enabled);
  const rows = enabledNodes.map((n) => `| ${n.name} | ${n.kind} | ${n.config.transport} | ${n.config.authRequired ? 'OAuth 2.1' : 'None'} |`);
  return `# ${topology.name}

> **Starter Configuration (${env})** — Generated from Monolith MCP. Review authentication, secrets, rate limits, and network policies before production deployment.

${topology.description}

## Active Components (${enabledNodes.length})

| Name | Kind | Transport | Auth |
| --- | --- | --- | --- |
${rows.join('\n')}

## Quick Start

1. Copy \`.env.example\` to \`.env\` and populate secret placeholders securely.
2. Load \`mcp.json\` into Claude Desktop, Cursor, or VS Code MCP settings.
3. Run \`npm install && npx tsx server.ts\` or deploy with \`docker compose up --build\`.
`;
}

export function serializeTopology(topology: McpTopology): string {
  return JSON.stringify(topology, null, 2);
}

export function generateExportArtifact(
  artifact: ExportArtifactId,
  topology: McpTopology,
  env: ExportEnvironment = 'local',
): string {
  switch (artifact) {
    case 'topology.json':
      return serializeTopology(topology);
    case 'mcp.json':
      return generateMcpClientJson(topology, env);
    case 'manifest.yaml':
      return generateYamlManifest(topology, env);
    case 'server.ts':
      return generateTypeScriptServer(topology);
    case '.env.example':
      return generateEnvExample(topology, env);
    case 'Dockerfile':
      return generateDockerfile(topology);
    case 'docker-compose.yaml':
      return generateDockerCompose(topology, env);
    case 'README.md':
      return generateReadme(topology, env);
  }
}

export function validateExportArtifact(artifact: ExportArtifactId, content: string): { ok: boolean; message: string } {
  if (!content.trim()) return { ok: false, message: 'Generated file is empty.' };
  if (artifact === 'topology.json' || artifact === 'mcp.json') {
    try {
      JSON.parse(content);
      return { ok: true, message: 'Valid JSON syntax verified.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Invalid JSON.' };
    }
  }
  if (/sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}/.test(content)) {
    return { ok: false, message: 'Potential raw secret detected; replace with env placeholder.' };
  }
  return { ok: true, message: `Starter ${artifact} syntax checks passed.` };
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export function computeLineDiff(before: string, after: string): DiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const max = Math.max(a.length, b.length);
  const out: DiffLine[] = [];
  for (let i = 0; i < max; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb && la !== undefined) {
      out.push({ type: 'same', text: la });
    } else {
      if (la !== undefined) out.push({ type: 'removed', text: la });
      if (lb !== undefined) out.push({ type: 'added', text: lb });
    }
  }
  return out.slice(0, 220);
}

export function parseTopologyJson(raw: string): { ok: true; topology: McpTopology } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<McpTopology>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Configuration must be a JSON object.' };
    }
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.links)) {
      return { ok: false, error: 'Missing required "nodes" or "links" arrays.' };
    }
    for (const n of parsed.nodes) {
      if (!n || typeof n.id !== 'string' || typeof n.kind !== 'string' || typeof n.name !== 'string' || !n.position) {
        return { ok: false, error: 'Each node must define id, kind, name, and position.' };
      }
    }
    return {
      ok: true,
      topology: {
        id: typeof parsed.id === 'string' ? parsed.id : `imported-${Date.now()}`,
        name: typeof parsed.name === 'string' ? parsed.name : 'Imported Topology',
        description: typeof parsed.description === 'string' ? parsed.description : 'Imported 3D MCP configuration.',
        nodes: parsed.nodes,
        links: parsed.links,
        evals: Array.isArray(parsed.evals) ? parsed.evals : [],
        updatedAt: Date.now(),
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
  }
}
