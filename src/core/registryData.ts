import { COMPONENT_CATALOG } from './catalog';
import type { RegistryEntry, RegistryTrust } from './types';

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const VERIFIED_VENDORS = new Set([
  'Anthropic',
  'OpenAI',
  'Microsoft',
  'GitHub',
  'Cloudflare',
  'Supabase',
  'Brave',
  'Sentry',
  'Linear',
  'Slack',
  'Figma',
  'Google',
  'Qdrant',
  'Pinecone',
  'Anysphere',
]);

function inferCapabilities(kind: string): string[] {
  if (kind === 'host') return ['tools', 'resources', 'prompts', 'sampling', 'roots', 'elicitation'];
  if (kind === 'router') return ['session-routing', 'initialize', 'tools/list', 'resources/list', 'prompts/list'];
  if (kind === 'tool') return ['tools/list', 'tools/call', 'json-schema'];
  if (kind === 'resource') return ['resources/list', 'resources/read', 'resources/templates/list'];
  if (kind === 'prompt') return ['prompts/list', 'prompts/get', 'completion/complete'];
  if (kind === 'memory') return ['memory/search', 'tools/call', 'rag-recall'];
  if (kind === 'sampling') return ['sampling/createMessage'];
  if (kind === 'roots') return ['roots/list'];
  if (kind === 'auth') return ['oauth/token', 'rfc-9728', 'rfc-8707', 'pkce-s256'];
  if (kind === 'registry') return ['registry/search', 'server-discovery'];
  if (kind === 'elicitation') return ['elicitation/create', 'human-approval'];
  if (kind === 'guardrail') return ['dlp-scan', 'rbac', 'poisoning-filter'];
  if (kind === 'eval') return ['assertions', 'sla-probes', 'protocol-inspector'];
  return ['streamable-http', 'stdio', 'sse'];
}

export function buildBaseRegistryEntries(): RegistryEntry[] {
  const entries: RegistryEntry[] = [];

  for (const tpl of COMPONENT_CATALOG) {
    entries.push({
      id: `reg-core-${tpl.kind}`,
      name: tpl.title,
      kind: tpl.kind,
      category: tpl.category,
      vendor: 'MCP Specification',
      version: '2025-03-26',
      subtitle: tpl.defaultSubtitle,
      description: tpl.description,
      transport: tpl.defaultConfig.transport,
      authType: tpl.defaultConfig.authRequired ? 'oauth2.1-pkce' : 'none',
      capabilities: inferCapabilities(tpl.kind),
      compatibility: ['Claude Desktop', 'Cursor IDE', 'VS Code Agent', 'MCP Inspector'],
      installCommand:
        tpl.defaultConfig.transport === 'stdio' && tpl.defaultConfig.command
          ? `${tpl.defaultConfig.command} ${(tpl.defaultConfig.args ?? []).join(' ')}`.trim()
          : `# Configure Streamable HTTP endpoint: ${tpl.defaultConfig.endpoint ?? 'https://mcp.example.com/mcp'}`,
      configExample:
        tpl.defaultConfig.transport === 'stdio'
          ? { command: tpl.defaultConfig.command ?? 'npx', args: tpl.defaultConfig.args ?? [] }
          : { transport: tpl.defaultConfig.transport, url: tpl.defaultConfig.endpoint ?? 'https://mcp.example.com/mcp' },
      healthStatus: 'healthy',
      trust: 'spec-reference',
    });

    if (tpl.variants) {
      for (const variant of tpl.variants) {
        const vendor = variant.vendor ?? 'MCP Reference';
        const trust: RegistryTrust =
          vendor === 'MCP Reference'
            ? 'spec-reference'
            : VERIFIED_VENDORS.has(vendor)
              ? 'verified-vendor'
              : 'community-unverified';
        const transport = variant.configPatch.transport ?? tpl.defaultConfig.transport;
        const authRequired = Boolean(variant.configPatch.authRequired ?? tpl.defaultConfig.authRequired);
        const args = variant.configPatch.args ?? tpl.defaultConfig.args ?? [];
        const command = variant.configPatch.command ?? tpl.defaultConfig.command ?? 'npx';
        const endpoint = variant.configPatch.endpoint ?? tpl.defaultConfig.endpoint ?? 'https://mcp.example.com/mcp';

        entries.push({
          id: `reg-var-${tpl.kind}-${slug(variant.name)}`,
          name: variant.name,
          kind: tpl.kind,
          category: tpl.category,
          vendor,
          version: '1.0.0',
          subtitle: variant.subtitle,
          description: variant.description,
          transport,
          authType: authRequired ? 'oauth2.1-pkce' : 'none',
          capabilities: inferCapabilities(tpl.kind),
          compatibility: ['Claude Desktop', 'Cursor IDE', 'VS Code Agent'],
          installCommand: transport === 'stdio' ? `${command} ${args.join(' ')}`.trim() : `# Remote Streamable HTTP: ${endpoint}`,
          configExample:
            transport === 'stdio'
              ? { command, args, env: authRequired ? { MCP_AUTH_TOKEN: '${MCP_AUTH_TOKEN}' } : {} }
              : { transport, url: endpoint, headers: authRequired ? { Authorization: 'Bearer ${MCP_AUTH_TOKEN}' } : {} },
          healthStatus: 'healthy',
          trust,
          configPatch: variant.configPatch,
        });
      }
    }
  }

  return entries;
}

export function validateCustomRegistryEntry(raw: string): { ok: true; entry: RegistryEntry } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<RegistryEntry>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Server definition must be a JSON object.' };
    }
    if (!parsed.name || !parsed.kind) {
      return { ok: false, error: 'Required fields: "name" and "kind".' };
    }
    const entry: RegistryEntry = {
      id: typeof parsed.id === 'string' ? parsed.id : `reg-custom-${Date.now()}`,
      name: String(parsed.name),
      kind: parsed.kind,
      category: parsed.category ?? 'Primitives',
      vendor: parsed.vendor ? String(parsed.vendor) : 'Custom Import',
      version: parsed.version ? String(parsed.version) : '0.1.0',
      subtitle: parsed.subtitle ? String(parsed.subtitle) : 'Imported Server',
      description: parsed.description ? String(parsed.description) : 'User-imported custom MCP server preset (unverified).',
      transport: parsed.transport ?? 'streamable-http',
      authType: parsed.authType ?? 'none',
      capabilities: Array.isArray(parsed.capabilities) ? parsed.capabilities.map(String) : inferCapabilities(parsed.kind),
      compatibility: Array.isArray(parsed.compatibility) ? parsed.compatibility.map(String) : ['Custom Host'],
      installCommand: parsed.installCommand ? String(parsed.installCommand) : '# Custom MCP server definition',
      configExample: parsed.configExample && typeof parsed.configExample === 'object' ? parsed.configExample : {},
      healthStatus: 'warning',
      trust: 'community-unverified',
      isCustom: true,
      configPatch: parsed.configPatch,
    };
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
  }
}
