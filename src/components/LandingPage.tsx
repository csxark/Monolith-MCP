import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, Layers } from 'lucide-react';
import { COMPONENT_CATALOG, createStandardTopology } from '../core/catalog';
import { generateMcpClientJson } from '../core/exporters';
import type { CameraPresetId } from '../core/types';
import { McpSceneCanvas } from '../scene/McpSceneCanvas';

interface LandingPageProps {
  onOpenPlayground: (presetId?: string) => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'front', label: 'Elevation' },
  { id: 'top', label: 'Top Plan' },
  { id: 'detail', label: 'Router Detail' },
];

const FAQ_ITEMS = [
  {
    q: 'What is a 3D MCP server visualizer?',
    a: 'Monolith MCP renders Model Context Protocol architectures—hosts, protocol routers, tool servers, resource vaults, prompt registries, transports, guardrails, and evaluation probes—as interactive 3D hardware modules connected by live conduit paths on a spatial grid.',
  },
  {
    q: 'How do drag-and-drop testing and real-time packet tracing work?',
    a: 'Drag any component from the catalog directly onto the 3D floor plane (or click to place), connect nodes with conduit links, and execute JSON-RPC 2.0 requests such as tools/call, resources/read, or prompts/get. Requests traverse the shortest enabled graph path while validating input schemas and recording hop-by-hop latency.',
  },
  {
    q: 'Which configuration formats can I export from the playground?',
    a: 'Every edit in the 3D playground continuously updates four exportable formats: standard mcp.json client config, a runnable @modelcontextprotocol/sdk TypeScript scaffold (server.ts), a declarative YAML manifest (manifest.yaml), and an importable 3D topology snapshot (topology.json).',
  },
  {
    q: 'Does Monolith MCP run locally without external API keys?',
    a: 'Yes. Topology editing, JSON-RPC 2.0 protocol execution, schema validation, evaluation assertions, telemetry inspection, and configuration exports all execute deterministically in your browser with localStorage persistence.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenPlayground }) => {
  const heroTopology = useMemo(() => createStandardTopology(), []);
  const sampleMcpJson = useMemo(() => generateMcpClientJson(heroTopology), [heroTopology]);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [exploded, setExploded] = useState(false);

  const selectPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#111110]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D9CFC0] bg-[#F5F0E8]/95">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-6 lg:px-10">
          <a href="#top" className="text-lg font-semibold tracking-tight text-[#111110] whitespace-nowrap shrink-0">
            Monolith MCP
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#5C574F] md:flex">
            <a href="#architecture" className="transition-colors hover:text-[#111110] whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#components" className="transition-colors hover:text-[#111110] whitespace-nowrap shrink-0">
              Components
            </a>
            <a href="#exports" className="transition-colors hover:text-[#111110] whitespace-nowrap shrink-0">
              Exports
            </a>
            <a href="#faq" className="transition-colors hover:text-[#111110] whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenPlayground()}
            className="inline-flex items-center gap-2 bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#2A2825] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Playground
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="top">
        {/* Full-Viewport 3D Hero Section */}
        <section className="relative h-[calc(100vh-4rem)] min-h-[600px] max-h-[860px] w-full overflow-hidden border-b border-[#D9CFC0] bg-[#F1EBE0]">
          {/* Interactive 3D Viewport */}
          <McpSceneCanvas
            nodes={heroTopology.nodes}
            links={heroTopology.links}
            cameraPreset={cameraPreset}
            cameraTrigger={cameraTrigger}
            explodedFactor={exploded ? 1 : 0}
            showLabels={false}
            isLandingHero
          />

          {/* Top-Left Editorial Hero Copy (solid translucent beige surface, NO backdrop-filter over WebGL) */}
          <div className="pointer-events-none absolute top-6 left-6 z-10 max-w-md lg:top-10 lg:left-10">
            <div className="pointer-events-auto border border-[#D9CFC0] bg-[#FAF7F2]/92 p-6 lg:p-8">
              <p className="text-xs font-medium tracking-wide text-[#5C574F]">
                Model Context Protocol · Spatial Studio
              </p>
              <h1 className="mt-3 text-3xl font-semibold leading-[1.1] tracking-tight text-[#111110] lg:text-4xl">
                Visualize, test, and inspect MCP servers in 3D.
              </h1>
              <p className="mt-3.5 text-sm leading-relaxed text-[#4A453E]">
                Drag modular hosts, routers, tools, resources, prompts, and guardrails onto a spatial grid. Trace
                real-time JSON-RPC packets, run eval assertions, inspect latency telemetry, and export production
                configurations.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenPlayground()}
                  className="inline-flex items-center gap-2 bg-[#111110] px-5 py-2.5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#2A2825] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Playground
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#architecture"
                  className="text-sm font-medium text-[#111110] underline decoration-[#B8A890] underline-offset-4 transition-colors hover:decoration-[#111110] whitespace-nowrap shrink-0"
                >
                  Read overview
                </a>
              </div>
            </div>
          </div>

          {/* Bottom-Center Smooth Camera Controls Bar */}
          <div className="absolute bottom-5 left-1/2 z-10 flex max-w-[94vw] -translate-x-1/2 items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2]/94 p-1.5">
            {CAMERA_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectPreset(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraPreset === opt.id
                    ? 'bg-[#111110] text-[#FAF7F2]'
                    : 'text-[#5C574F] hover:bg-[#ECE5D8] hover:text-[#111110]'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[#D9CFC0]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              aria-pressed={exploded}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                exploded
                  ? 'bg-[#111110] text-[#FAF7F2]'
                  : 'text-[#5C574F] hover:bg-[#ECE5D8] hover:text-[#111110]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {exploded ? 'Assembled' : 'Explode'}
            </button>
          </div>

          {/* Subtle bottom-right orbit hint */}
          <p className="pointer-events-none absolute right-6 bottom-6 z-10 hidden text-xs text-[#5C574F] lg:block">
            Drag to orbit · Scroll to zoom · Right-drag to pan
          </p>
        </section>

        {/* Section 01: Architecture Pillars */}
        <section id="architecture" className="border-b border-[#D9CFC0] bg-[#FFFFFF] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-[#5C574F]">01. Spatial Workflow</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#111110] lg:text-4xl">
                  Built for protocol clarity before deployment.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#5C574F] lg:col-span-5">
                Inspect every boundary in your Model Context Protocol stack—from client session framing and policy
                guardrails to tool input schemas and response token footprints—inside one coherent workspace.
              </p>
            </div>

            <div className="mt-14 grid gap-x-10 gap-y-10 border-t border-[#E5DDD0] pt-10 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs text-[#8A7A63]">01</p>
                <h3 className="mt-2 text-lg font-semibold text-[#111110]">Drag-and-drop topology</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C574F]">
                  Place MCP hosts, routers, tools, resource vaults, prompt registries, and guardrails directly onto a
                  snapping 3D grid. Reposition units or rewire conduits without reloading the scene.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#8A7A63]">02</p>
                <h3 className="mt-2 text-lg font-semibold text-[#111110]">Real-time evals &amp; schemas</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C574F]">
                  Run live JSON-RPC 2.0 requests and deterministic assertion suites against your active graph. Verify
                  routing through guardrails, missing-parameter error codes, and latency SLA budgets.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#8A7A63]">03</p>
                <h3 className="mt-2 text-lg font-semibold text-[#111110]">Telemetry &amp; clean exports</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C574F]">
                  Trace hop-by-hop durations, byte sizes, and estimated token usage per request. Export verified stacks
                  to mcp.json, TypeScript SDK code, YAML manifests, or importable topology JSON.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Component Catalog Overview */}
        <section id="components" className="border-b border-[#D9CFC0] bg-[#F5F0E8] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium text-[#5C574F]">02. Hardware Modules</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#111110]">
                  {COMPONENT_CATALOG.length} spec-aligned MCP primitives.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenPlayground()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111110] underline decoration-[#B8A890] underline-offset-4 hover:decoration-[#111110] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try in playground
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-12 grid gap-px border border-[#D9CFC0] bg-[#D9CFC0] md:grid-cols-2 lg:grid-cols-4">
              {COMPONENT_CATALOG.map((item, idx) => (
                <article key={item.kind} className="flex flex-col bg-[#FAF7F2] p-6">
                  <div className="flex items-center justify-between text-xs text-[#5C574F]">
                    <span>{item.category}</span>
                    <span className="font-mono tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#111110]">{item.title}</h3>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-[#5C574F]">{item.description}</p>
                  <p className="mt-4 border-t border-[#E5DDD0] pt-3 font-mono text-[11px] text-[#8A7A63]">
                    {item.specRef} · {item.defaultConfig.baseLatencyMs}ms
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 03: Exportable Configuration Preview (High-Contrast Black Band) */}
        <section id="exports" className="border-b border-[#2A2825] bg-[#111110] py-20 text-[#FAF7F2] lg:py-24">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-6 lg:grid-cols-12 lg:items-start lg:px-10">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#C4B69F]">03. Exportable Configurations</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#FFFFFF]">
                From 3D canvas straight to production config.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#C9C1B4]">
                Every node added, wired, or tuned in the playground immediately compiles into clean configuration
                artifacts ready for Claude Desktop, Cursor, custom TypeScript SDK servers, or version-controlled
                infrastructure manifests.
              </p>

              <dl className="mt-8 space-y-4 border-t border-[#2A2825] pt-6 text-sm">
                <div className="flex justify-between border-b border-[#24221F] pb-3">
                  <dt className="font-mono text-[#FAF7F2]">mcp.json</dt>
                  <dd className="text-[#B8AFA0]">Standard client server map</dd>
                </div>
                <div className="flex justify-between border-b border-[#24221F] pb-3">
                  <dt className="font-mono text-[#FAF7F2]">server.ts</dt>
                  <dd className="text-[#B8AFA0]">TypeScript SDK scaffold</dd>
                </div>
                <div className="flex justify-between border-b border-[#24221F] pb-3">
                  <dt className="font-mono text-[#FAF7F2]">manifest.yaml</dt>
                  <dd className="text-[#B8AFA0]">Declarative cluster spec</dd>
                </div>
                <div className="flex justify-between pb-1">
                  <dt className="font-mono text-[#FAF7F2]">topology.json</dt>
                  <dd className="text-[#B8AFA0]">Importable 3D layout &amp; evals</dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onOpenPlayground('enterprise-oauth-gateway')}
                  className="bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#111110] transition-colors hover:bg-[#E8DFD1] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open OAuth Gateway
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlayground('agentic-memory-sampling')}
                  className="border border-[#3D3933] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-[#C4B69F] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Memory &amp; Sampling
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlayground('standard-cluster')}
                  className="border border-[#3D3933] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-[#C4B69F] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Standard Cluster
                </button>
              </div>
            </div>

            <div className="border border-[#2A2825] bg-[#181715] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#2A2825] px-5 py-3 text-xs text-[#C4B69F]">
                <span className="font-mono">mcp.json</span>
                <span>Generated live from cluster graph</span>
              </div>
              <pre className="max-h-[420px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#EDE7DC]">
                {sampleMcpJson}
              </pre>
            </div>
          </div>
        </section>

        {/* Section 04: SEO-Friendly FAQ */}
        <section id="faq" className="bg-[#FFFFFF] py-20 lg:py-24">
          <div className="mx-auto max-w-[920px] px-6 lg:px-10">
            <p className="text-xs font-medium text-[#5C574F]">04. Reference</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#111110]">Frequently asked questions</h2>

            <div className="mt-10 divide-y divide-[#E5DDD0] border-y border-[#E5DDD0]">
              {FAQ_ITEMS.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-medium text-[#111110]">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[#5C574F] transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C574F]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#D9CFC0] bg-[#F5F0E8] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-10">
          <div>
            <p className="text-sm font-semibold text-[#111110]">Monolith MCP</p>
            <p className="mt-1 text-xs text-[#5C574F]">
              Interactive 3D Model Context Protocol server visualizer, evaluator, and config studio.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium text-[#5C574F]">
            <a href="#architecture" className="hover:text-[#111110]">
              Architecture
            </a>
            <a href="#components" className="hover:text-[#111110]">
              Components
            </a>
            <a href="#exports" className="hover:text-[#111110]">
              Exports
            </a>
            <button
              type="button"
              onClick={() => onOpenPlayground()}
              className="text-[#111110] underline decoration-[#B8A890] underline-offset-4 hover:decoration-[#111110] cursor-pointer"
            >
              Open Playground
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
