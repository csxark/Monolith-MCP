import { createStandardTopology } from './catalog';
import type {
  DebugSession,
  EvalRun,
  EvalSuite,
  McpProject,
  McpTopology,
  OAuthProfile,
  RegistryEntry,
  RequestHistoryItem,
  SavedRequest,
  Workspace,
} from './types';

export interface PersistedPlatformState {
  schemaVersion: 2;
  activeWorkspaceId: string;
  workspaces: Workspace[];
  savedRequests: SavedRequest[];
  requestHistory: RequestHistoryItem[];
  evalSuites: EvalSuite[];
  evalRuns: EvalRun[];
  customRegistry: RegistryEntry[];
  oauthProfile: OAuthProfile;
  debugSessions: DebugSession[];
  lastSavedAt: number;
}

/**
 * Cloud-ready storage abstraction so localStorage can later be swapped
 * for a remote backend adapter without changing UI components.
 */
export interface WorkspaceStorageAdapter {
  loadState(): Promise<PersistedPlatformState>;
  saveState(state: PersistedPlatformState): Promise<void>;
  exportBundle(state: PersistedPlatformState): string;
  importBundle(raw: string): { ok: true; state: PersistedPlatformState } | { ok: false; error: string };
}

const MVP2_KEY = 'monolith-mcp-platform-v2';
const LEGACY_TOPOLOGY_KEY = 'monolith-mcp-topology-v1';

export const DEFAULT_OAUTH_PROFILE: OAuthProfile = {
  issuerUrl: 'https://auth.example.com',
  authorizationEndpoint: 'https://auth.example.com/oauth/authorize',
  tokenEndpoint: 'https://auth.example.com/oauth/token',
  jwksUri: 'https://auth.example.com/.well-known/jwks.json',
  clientIdPlaceholder: '${MCP_OAUTH_CLIENT_ID}',
  pkceMethod: 'S256',
  rfc9728Discovery: true,
  rfc8707ResourceIndicator: true,
  scopes: ['mcp:tools.read', 'mcp:resources.read', 'mcp:prompts.read'],
  tokenTtlSeconds: 3600,
  allowedOrigins: ['https://app.example.com', 'https://studio.example.com'],
  resourcePolicies: [
    { resource: 'https://mcp.example.com/github', requiredScopes: ['mcp:tools.read'], allowUnauthenticated: false },
    { resource: 'https://mcp.example.com/postgres', requiredScopes: ['mcp:tools.read', 'mcp:data.query'], allowUnauthenticated: false },
    { resource: 'https://mcp.example.com/docs', requiredScopes: ['mcp:resources.read'], allowUnauthenticated: true },
  ],
};

function makeDefaultProject(topology: McpTopology): McpProject {
  const now = Date.now();
  return {
    id: 'proj-default',
    name: topology.name,
    description: topology.description,
    topology,
    versions: [
      {
        id: 'ver-initial',
        label: 'Initial Snapshot',
        savedAt: now,
        topology: structuredClone(topology),
      },
    ],
    activity: [
      {
        id: `act-${now}`,
        timestamp: now,
        message: `Initialized project "${topology.name}"`,
      },
    ],
    updatedAt: now,
  };
}

export function createInitialPlatformState(seedTopology?: McpTopology): PersistedPlatformState {
  let baseTopo = seedTopology;
  if (!baseTopo && typeof window !== 'undefined') {
    try {
      const legacy = window.localStorage.getItem(LEGACY_TOPOLOGY_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy) as McpTopology;
        if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.links) && parsed.nodes.length > 0) {
          baseTopo = parsed;
        }
      }
    } catch {
      // Ignore legacy parse error and fall back to standard topology
    }
  }
  const topology = baseTopo ?? createStandardTopology();
  const project = makeDefaultProject(topology);
  const now = Date.now();

  const workspace: Workspace = {
    id: 'ws-primary',
    name: 'Core Platform',
    activeProjectId: project.id,
    projects: [project],
    createdAt: now,
  };

  return {
    schemaVersion: 2,
    activeWorkspaceId: workspace.id,
    workspaces: [workspace],
    savedRequests: [
      {
        id: 'saved-init',
        name: 'Protocol Initialize',
        targetNodeId: topology.nodes.find((n) => n.kind === 'router')?.id ?? topology.nodes[0]?.id ?? 'router-core',
        method: 'initialize',
        payload: { protocolVersion: '2025-03-26', clientInfo: { name: 'monolith-studio', version: '2.0.0' } },
        createdAt: now,
      },
      {
        id: 'saved-tools-list',
        name: 'Discover Tools',
        targetNodeId: topology.nodes.find((n) => n.kind === 'router')?.id ?? topology.nodes[0]?.id ?? 'router-core',
        method: 'tools/list',
        payload: {},
        createdAt: now,
      },
      {
        id: 'saved-ping',
        name: 'Health Ping',
        targetNodeId: topology.nodes.find((n) => n.kind === 'router')?.id ?? topology.nodes[0]?.id ?? 'router-core',
        method: 'ping',
        payload: {},
        createdAt: now,
      },
    ],
    requestHistory: [],
    evalSuites: [
      {
        id: 'suite-default',
        name: 'Core Compliance & Smoke Suite',
        description: 'Validates handshake, tool invocation, schema enforcement, resource read, and prompt rendering.',
        cases: structuredClone(topology.evals),
        updatedAt: now,
      },
    ],
    evalRuns: [],
    customRegistry: [],
    oauthProfile: structuredClone(DEFAULT_OAUTH_PROFILE),
    debugSessions: [],
    lastSavedAt: now,
  };
}

export function loadPlatformStateSync(): PersistedPlatformState {
  if (typeof window === 'undefined') return createInitialPlatformState();
  try {
    const raw = window.localStorage.getItem(MVP2_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedPlatformState>;
      if (parsed && parsed.schemaVersion === 2 && Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
        return {
          ...createInitialPlatformState(),
          ...parsed,
        };
      }
    }
  } catch {
    // Recover safely from corrupted storage
  }
  return createInitialPlatformState();
}

export function savePlatformStateSync(state: PersistedPlatformState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = { ...state, lastSavedAt: Date.now() };
    window.localStorage.setItem(MVP2_KEY, JSON.stringify(payload));
    const ws = state.workspaces.find((w) => w.id === state.activeWorkspaceId) ?? state.workspaces[0];
    const proj = ws?.projects.find((p) => p.id === ws.activeProjectId) ?? ws?.projects[0];
    if (proj) {
      window.localStorage.setItem(LEGACY_TOPOLOGY_KEY, JSON.stringify(proj.topology));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const localStorageAdapter: WorkspaceStorageAdapter = {
  async loadState() {
    return loadPlatformStateSync();
  },
  async saveState(state: PersistedPlatformState) {
    savePlatformStateSync(state);
  },
  exportBundle(state: PersistedPlatformState) {
    return JSON.stringify(state, null, 2);
  },
  importBundle(raw: string) {
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedPlatformState>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.workspaces) || parsed.workspaces.length === 0) {
        return { ok: false, error: 'Project bundle must contain a non-empty "workspaces" array.' };
      }
      return {
        ok: true,
        state: {
          ...createInitialPlatformState(),
          ...parsed,
          schemaVersion: 2,
          lastSavedAt: Date.now(),
        },
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON bundle.' };
    }
  },
};
