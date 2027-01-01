import type { McpTopology, OAuthProfile, SecurityScenarioResult } from './types';

export function runSecurityScenarios(
  topology: McpTopology,
  profile: OAuthProfile,
  customRegistryTrustCount = 0,
): SecurityScenarioResult[] {
  const now = Date.now();
  const hasAuthServer = topology.nodes.some((n) => n.kind === 'auth' && n.enabled);
  const hasGuardrail = topology.nodes.some((n) => n.kind === 'guardrail' && n.enabled);
  const hasRegistry = topology.nodes.some((n) => n.kind === 'registry' && n.enabled);
  const protectedNodes = topology.nodes.filter((n) => n.enabled && n.config.authRequired);
  const strictPolicies = profile.resourcePolicies.filter((p) => !p.allowUnauthenticated);

  return [
    {
      id: 'missing-credentials',
      name: 'Missing credentials rejected',
      description: 'Verifies protected MCP servers deny anonymous requests when Authorization header is absent.',
      passed: protectedNodes.length === 0 || (hasAuthServer && strictPolicies.length > 0),
      expectedOutcome: '401 Unauthorized with WWW-Authenticate resource_metadata header',
      observedOutcome: hasAuthServer
        ? 'OAuth 2.1 Auth Server enforces Bearer challenge on protected endpoints.'
        : 'Warning: no enabled OAuth 2.1 Auth Server enforces missing-credential rejection.',
      remediation: 'Add an enabled OAuth 2.1 Auth Server node and disable allowUnauthenticated on sensitive resources.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'invalid-token',
      name: 'Invalid token signature blocked',
      description: 'Simulates a tampered JWT bearer token presented to the MCP gateway.',
      passed: hasAuthServer && Boolean(profile.jwksUri.startsWith('https://')),
      expectedOutcome: 'Token rejected via JWKS signature check (-32003)',
      observedOutcome: profile.jwksUri.startsWith('https://') && hasAuthServer
        ? `JWKS verification configured at ${profile.jwksUri}.`
        : 'Invalid or missing HTTPS JWKS endpoint or Auth Server.',
      remediation: 'Configure an HTTPS JWKS URI and enable an Auth Server node.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'expired-token',
      name: 'Expired token rejected',
      description: 'Checks token lifetime cap prevents long-lived static bearer tokens.',
      passed: profile.tokenTtlSeconds > 0 && profile.tokenTtlSeconds <= 3600,
      expectedOutcome: 'Token TTL <= 3600s requiring refresh rotation',
      observedOutcome:
        profile.tokenTtlSeconds <= 3600
          ? `Configured TTL is ${profile.tokenTtlSeconds}s (short-lived).`
          : `Token TTL is ${profile.tokenTtlSeconds}s (exceeds recommended 3600s ceiling).`,
      remediation: 'Set Token TTL to 3600 seconds or less with refresh rotation.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'insufficient-scopes',
      name: 'Insufficient scopes denied',
      description: 'Checks least-privilege scope requirements are enforced before tool invocation.',
      passed: profile.scopes.length > 0 && strictPolicies.every((p) => p.requiredScopes.length > 0),
      expectedOutcome: '403 Forbidden when scope claim lacks required tool scope',
      observedOutcome: strictPolicies.every((p) => p.requiredScopes.length > 0)
        ? `All ${strictPolicies.length} protected resource policies enforce explicit scopes.`
        : 'One or more protected resource policies lack required scopes.',
      remediation: 'Assign granular scopes (e.g., mcp:tools.read, mcp:data.query) to every protected resource policy.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'unauthorized-resource',
      name: 'RFC 8707 resource indicator check',
      description: 'Ensures tokens minted for one MCP server cannot be replayed against another resource.',
      passed: profile.rfc8707ResourceIndicator && profile.rfc9728Discovery,
      expectedOutcome: 'Token audience bound strictly to target resource URI',
      observedOutcome:
        profile.rfc8707ResourceIndicator && profile.rfc9728Discovery
          ? 'RFC 9728 discovery and RFC 8707 resource indicators enabled.'
          : 'Enable both RFC 9728 Protected Resource Metadata and RFC 8707 resource indicators.',
      remediation: 'Toggle RFC 9728 and RFC 8707 compliance flags in the OAuth 2.1 configuration inspector.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'invalid-origin',
      name: 'Invalid Origin rejected (CSRF/DNS rebind)',
      description: 'Validates Streamable HTTP origin allowlist prevents browser-based cross-origin abuse.',
      passed: profile.allowedOrigins.length > 0 && !profile.allowedOrigins.includes('*'),
      expectedOutcome: 'Requests with unlisted Origin rejected with 403',
      observedOutcome: profile.allowedOrigins.includes('*')
        ? 'Wildcard "*" origin detected — unsafe for authenticated MCP endpoints.'
        : profile.allowedOrigins.length > 0
          ? `${profile.allowedOrigins.length} explicit HTTPS origin(s) allowlisted.`
          : 'Origin allowlist is empty.',
      remediation: 'Specify explicit origin URLs and remove wildcard "*" entries.',
      executedAt: now,
      source: 'simulated',
    },
    {
      id: 'untrusted-server',
      name: 'Untrusted / poisoned server gated',
      description: 'Checks unverified servers pass through a guardrail or allowlisted registry.',
      passed: (hasGuardrail || hasRegistry) && customRegistryTrustCount === 0,
      expectedOutcome: 'Only allowlisted/inspected servers callable by host',
      observedOutcome:
        customRegistryTrustCount > 0
          ? `${customRegistryTrustCount} unverified custom server preset(s) present in registry.`
          : hasGuardrail || hasRegistry
            ? 'Policy Guardrail / MCP Registry active to screen server metadata.'
            : 'No Policy Guardrail or MCP Registry protecting host discovery.',
      remediation: 'Add a Policy Guardrail (tool-poisoning filter) or MCP Registry allowlist before adding unverified servers.',
      executedAt: now,
      source: 'simulated',
    },
  ];
}

export function detectPlaintextSecrets(raw: string): string[] {
  const findings: string[] = [];
  if (/sk-[A-Za-z0-9]{16,}/.test(raw)) findings.push('Possible OpenAI-style secret key detected');
  if (/ghp_[A-Za-z0-9]{20,}/.test(raw)) findings.push('Possible GitHub personal access token detected');
  if (/AIza[0-9A-Za-z\-_]{20,}/.test(raw)) findings.push('Possible Google API key detected');
  if (/Bearer\s+(?!\$\{)[A-Za-z0-9._\-]{20,}/i.test(raw)) findings.push('Raw Bearer token detected — use ${MCP_AUTH_TOKEN} placeholder instead');
  return findings;
}
