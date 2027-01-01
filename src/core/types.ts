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
  | 'tools/list'
  | 'tools/call'
  | 'resources/list'
  | 'resources/read'
  | 'prompts/list'
  | 'prompts/get'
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
}

export interface McpNode {
  id: string;
  kind: McpNodeKind;
  name: string;
  subtitle: string;
  description: string;
  position: { x: number; z: number };
  enabled: boolean;
  config: McpNodeConfig;
}

export interface McpLink {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  protocol: McpTransport;
  enabled: boolean;
}

export interface EvalCase {
  id: string;
  name: string;
  description: string;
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
  passed: boolean;
  status: 'ok' | 'error';
  latencyMs: number;
  tokensEstimated: number;
  path: string[];
  message: string;
  executedAt: number;
  spanId: string;
}

export interface HopMetric {
  nodeId: string;
  nodeName: string;
  kind: McpNodeKind;
  durationMs: number;
  offsetMs: number;
}

export interface TelemetrySpan {
  id: string;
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
  requestJson: Record<string, unknown>;
  responseJson: Record<string, unknown>;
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

export interface ActivePacket {
  id: string;
  path: string[];
  status: 'ok' | 'error';
  startedAt: number;
  durationMs: number;
  roundTrip: boolean;
}

export type CameraPresetId = 'overview' | 'front' | 'top' | 'detail';
export type StudioTab = 'components' | 'inspector' | 'evals' | 'telemetry' | 'export';
export type InteractionMode = 'select' | 'connect';
