export type McpNodeKind =
  | 'host'
  | 'router'
  | 'tool'
  | 'resource'
  | 'prompt'
  | 'transport'
  | 'guardrail'
  | 'eval'
  | 'auth'
  | 'registry'
  | 'memory'
  | 'sampling'
  | 'roots'
  | 'elicitation';

export type McpTransport = 'stdio' | 'sse' | 'streamable-http';

export type McpMethod =
  | 'initialize'
  | 'ping'
  | 'tools/list'
  | 'tools/call'
  | 'resources/list'
  | 'resources/read'
  | 'resources/templates/list'
  | 'prompts/list'
  | 'prompts/get'
  | 'completion/complete'
  | 'logging/setLevel'
  | 'notifications/initialized'
  | 'notifications/cancelled'
  | 'sampling/createMessage'
  | 'roots/list'
  | 'elicitation/create'
  | 'registry/search'
  | 'oauth/token'
  | 'memory/search';

export type JsonSchemaFieldType = 'string' | 'number' | 'boolean' | 'object' | 'array';

export interface JsonSchemaField {
  type: JsonSchemaFieldType;
  description: string;
  required?: boolean;
  defaultValue?: unknown;
}

export type HealthStatus = 'healthy' | 'warning' | 'error' | 'inactive';

export interface McpNodeConfig {
  transport: McpTransport;
  command?: string;
  args?: string[];
  endpoint?: string;
  baseLatencyMs: number;
  rateLimitRpm: number;
  timeoutMs: number;
  schema: Record<string, JsonSchemaField>;
  samplePayload: Record<string, unknown>;
  sampleResponse: Record<string, unknown>;
  uriTemplate?: string;
  mimeType?: string;
  templateText?: string;
  strictSchema?: boolean;
  authRequired?: boolean;
  vendor?: string;
  specRef?: string;
  version?: string;
  envPlaceholders?: Record<string, string>;
}

export interface McpNode {
  id: string;
  kind: McpNodeKind;
  name: string;
  subtitle: string;
  description: string;
  position: { x: number; z: number };
  enabled: boolean;
  groupId?: string;
  floorLevel?: number;
  config: McpNodeConfig;
}

export interface McpLink {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  protocol: McpTransport;
  enabled: boolean;
  direction?: 'forward' | 'bidirectional';
  breakpoint?: boolean;
}

export type EvalCategory =
  | 'protocol-compliance'
  | 'tool-discovery'
  | 'tool-execution'
  | 'schema-validation'
  | 'auth-authorization'
  | 'error-handling'
  | 'timeout-retry'
  | 'context-preservation'
  | 'resource-access'
  | 'agent-tool-interaction';

export interface EvalCase {
  id: string;
  name: string;
  description: string;
  category?: EvalCategory;
  targetNodeId: string;
  method: McpMethod;
  payload: Record<string, unknown>;
  expectStatus: 'ok' | 'error';
  maxLatencyMs: number;
  assertKeyPresent?: string;
  assertErrorCode?: number;
  assertPathIncludesKind?: McpNodeKind;
}

export interface EvalResult {
  evalId: string;
  evalName: string;
  category: EvalCategory;
  passed: boolean;
  status: 'ok' | 'error';
  latencyMs: number;
  tokensEstimated: number;
  path: string[];
  message: string;
  executedAt: number;
  spanId: string;
  source: ExecutionSource;
}

export interface EvalSuite {
  id: string;
  name: string;
  description: string;
  cases: EvalCase[];
  updatedAt: number;
}

export interface EvalRunMetrics {
  total: number;
  passed: number;
  failed: number;
  passRate: number;
  failRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  errorCount: number;
  toolSuccessRate: number;
  complianceScore: number;
}

export interface EvalRun {
  id: string;
  suiteId: string;
  suiteName: string;
  topologyName: string;
  executedAt: number;
  source: ExecutionSource;
  results: EvalResult[];
  metrics: EvalRunMetrics;
}

export interface HopMetric {
  nodeId: string;
  nodeName: string;
  kind: McpNodeKind;
  durationMs: number;
  offsetMs: number;
  spanId?: string;
  parentSpanId?: string | null;
  status?: 'ok' | 'error';
  errorMessage?: string;
}

export type ExecutionSource = 'simulated' | 'live-proxy';
export type FaultType = 'none' | 'error' | 'timeout' | 'auth-failure';

export interface TelemetrySpan {
  id: string;
  traceId?: string;
  parentSpanId?: string | null;
  source?: ExecutionSource;
  timestamp: number;
  method: McpMethod;
  sourceNodeId: string;
  targetNodeId: string;
  targetNodeName: string;
  path: string[];
  hops: HopMetric[];
  status: 'ok' | 'error';
  errorCode?: number;
  errorMessage?: string;
  durationMs: number;
  requestBytes: number;
  responseBytes: number;
  tokensEstimated: number;
  retryCount?: number;
  faultInjected?: FaultType;
  statusCode?: number;
  headersRedacted?: Record<string, string>;
  requestJson: Record<string, unknown>;
  responseJson: Record<string, unknown>;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  componentId: string;
  componentName: string;
  correlationId: string;
  source: ExecutionSource;
  message: string;
}

export interface RequestHistoryItem {
  id: string;
  timestamp: number;
  targetNodeId: string;
  targetNodeName: string;
  method: McpMethod;
  payload: Record<string, unknown>;
  source: ExecutionSource;
  status: 'ok' | 'error';
  durationMs: number;
  spanId: string;
}

export interface SavedRequest {
  id: string;
  name: string;
  targetNodeId: string;
  method: McpMethod;
  payload: Record<string, unknown>;
  endpointOverride?: string;
  createdAt: number;
}

export interface DebugStage {
  id: string;
  stageLabel: string;
  nodeId: string;
  nodeName: string;
  kind: McpNodeKind;
  status: 'pending' | 'active' | 'paused' | 'completed' | 'error';
  durationMs: number;
  startedAtOffsetMs: number;
  payload: Record<string, unknown>;
  response?: Record<string, unknown>;
  errorMessage?: string;
  retries: number;
  breakpointHit?: boolean;
}

export interface DebugSession {
  id: string;
  requestId: string;
  method: McpMethod;
  targetNodeId: string;
  targetNodeName: string;
  startedAt: number;
  source: ExecutionSource;
  fault: FaultType;
  status: 'running' | 'paused' | 'completed' | 'error';
  cursor: number;
  stages: DebugStage[];
  span?: TelemetrySpan;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  code:
    | 'incompatible-connection'
    | 'missing-dependency'
    | 'orphan-node'
    | 'circular-dependency'
    | 'missing-auth'
    | 'disabled-endpoint'
    | 'invalid-config';
  message: string;
  nodeIds: string[];
  linkId?: string;
}

export interface TopologyValidationReport {
  isValid: boolean;
  issues: ValidationIssue[];
  nodeStates: Record<string, HealthStatus>;
  linkStates: Record<string, HealthStatus>;
  orphanIds: string[];
  cycleNodeIds: string[];
}

export interface McpTopology {
  id: string;
  name: string;
  description: string;
  nodes: McpNode[];
  links: McpLink[];
  evals: EvalCase[];
  updatedAt: number;
}

export interface TopologyTemplateMeta {
  id: string;
  label: string;
  category: string;
  summary: string;
  expectedFlow: string[];
  exampleRequests: Array<{ method: McpMethod; targetNodeId: string; label: string; payload: Record<string, unknown> }>;
  create: () => McpTopology;
}

export type ComponentCategory = 'Core' | 'Primitives' | 'Security' | 'Operations';

export interface ComponentTemplate {
  kind: McpNodeKind;
  title: string;
  shortLabel: string;
  category: ComponentCategory;
  specRef: string;
  description: string;
  defaultSubtitle: string;
  defaultConfig: McpNodeConfig;
  variants?: Array<{
    name: string;
    subtitle: string;
    vendor?: string;
    description: string;
    configPatch: Partial<McpNodeConfig>;
  }>;
}

export type RegistryTrust = 'spec-reference' | 'verified-vendor' | 'community-unverified';

export interface RegistryEntry {
  id: string;
  name: string;
  kind: McpNodeKind;
  category: ComponentCategory;
  vendor: string;
  version: string;
  subtitle: string;
  description: string;
  transport: McpTransport;
  authType: 'none' | 'oauth2.1-pkce' | 'api-key-env' | 'mtls';
  capabilities: string[];
  compatibility: string[];
  installCommand: string;
  configExample: Record<string, unknown>;
  healthStatus: HealthStatus;
  trust: RegistryTrust;
  isCustom?: boolean;
  configPatch?: Partial<McpNodeConfig>;
}

export interface OAuthProfile {
  issuerUrl: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  jwksUri: string;
  clientIdPlaceholder: string;
  pkceMethod: 'S256';
  rfc9728Discovery: boolean;
  rfc8707ResourceIndicator: boolean;
  scopes: string[];
  tokenTtlSeconds: number;
  allowedOrigins: string[];
  resourcePolicies: Array<{ resource: string; requiredScopes: string[]; allowUnauthenticated: boolean }>;
}

export type SecurityScenarioId =
  | 'missing-credentials'
  | 'invalid-token'
  | 'expired-token'
  | 'insufficient-scopes'
  | 'unauthorized-resource'
  | 'invalid-origin'
  | 'untrusted-server';

export interface SecurityScenarioResult {
  id: SecurityScenarioId;
  name: string;
  description: string;
  passed: boolean;
  expectedOutcome: string;
  observedOutcome: string;
  remediation: string;
  executedAt: number;
  source: ExecutionSource;
}

export interface AgentConfig {
  name: string;
  instructions: string;
  allowedNodeIds: string[];
  maxToolCalls: number;
  contextLimitTokens: number;
  requireApprovalForKinds: McpNodeKind[];
  enableSampling: boolean;
}

export interface AgentRunStep {
  id: string;
  phase: 'plan' | 'discover' | 'select' | 'approval' | 'invoke' | 'sampling' | 'result' | 'response';
  title: string;
  detail: string;
  nodeId?: string;
  nodeName?: string;
  method?: McpMethod;
  payload?: Record<string, unknown>;
  response?: Record<string, unknown>;
  status: 'ok' | 'pending-approval' | 'approved' | 'rejected' | 'error';
  tokensEstimated: number;
  durationMs: number;
  timestamp: number;
}

export interface AgentRun {
  id: string;
  prompt: string;
  status: 'idle' | 'awaiting-approval' | 'completed' | 'rejected' | 'error';
  steps: AgentRunStep[];
  totalTokens: number;
  totalDurationMs: number;
  toolCallsUsed: number;
  startedAt: number;
  source: ExecutionSource;
}

export interface TopologyVersion {
  id: string;
  label: string;
  savedAt: number;
  topology: McpTopology;
}

export interface ActivityItem {
  id: string;
  timestamp: number;
  message: string;
}

export interface McpProject {
  id: string;
  name: string;
  description: string;
  topology: McpTopology;
  versions: TopologyVersion[];
  activity: ActivityItem[];
  updatedAt: number;
}

export interface Workspace {
  id: string;
  name: string;
  activeProjectId: string;
  projects: McpProject[];
  createdAt: number;
}

export interface ActivePacket {
  id: string;
  path: string[];
  status: 'ok' | 'error';
  startedAt: number;
  durationMs: number;
  roundTrip: boolean;
}

export type CameraPresetId = 'overview' | 'front' | 'top' | 'detail' | 'focus';
export type StudioTab = 'components' | 'inspector' | 'evals' | 'telemetry' | 'export';
export type InteractionMode = 'select' | 'connect';

export type AppSection =
  | 'overview'
  | 'studio'
  | 'library'
  | 'requests'
  | 'debugging'
  | 'evals'
  | 'observability'
  | 'security'
  | 'registry'
  | 'templates'
  | 'export'
  | 'docs';

export type DocSlug =
  | 'mcp-playground'
  | 'mcp-server-visualizer'
  | 'mcp-protocol-testing'
  | 'mcp-server-registry'
  | 'mcp-observability'
  | 'mcp-evaluation-framework'
  | 'mcp-architecture-templates'
  | 'mcp-security-testing';

export type ExportEnvironment = 'local' | 'staging' | 'production';
export type ExportArtifactId =
  | 'topology.json'
  | 'mcp.json'
  | 'manifest.yaml'
  | 'server.ts'
  | '.env.example'
  | 'Dockerfile'
  | 'docker-compose.yaml'
  | 'README.md';
