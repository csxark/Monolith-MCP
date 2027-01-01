import type { McpNode, McpTopology } from './types';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'node'
  );
}

/**
 * Generates standard mcp.json compatible with Claude Desktop, Cursor, Windsurf, and VS Code MCP clients.
 */
export function generateMcpClientJson(topology: McpTopology): string {
  const mcpServers: Record<string, Record<string, unknown>> = {};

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
          MCP_TIMEOUT_MS: String(node.config.timeoutMs),
        },
      };
    } else {
      mcpServers[key] = {
        transport: node.config.transport,
        url: node.config.endpoint ?? `http://localhost:3000/${key}`,
        timeoutMs: node.config.timeoutMs,
      };
    }
  }

  return JSON.stringify({ mcpServers }, null, 2);
}

/**
 * Generates a declarative YAML manifest describing topology nodes, transports, guardrails, and links.
 */
export function generateYamlManifest(topology: McpTopology): string {
  const lines: string[] = [
    `version: "1.0"`,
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

/**
 * Generates a runnable @modelcontextprotocol/sdk TypeScript scaffold reflecting the placed 3D topology.
 */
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
    // Generated from node "${tool.id}" (${tool.config.transport}, budget ${tool.config.baseLatencyMs}ms)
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

  return `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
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

export function serializeTopology(topology: McpTopology): string {
  return JSON.stringify(topology, null, 2);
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
