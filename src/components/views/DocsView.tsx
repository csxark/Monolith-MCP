import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { AppSection, DocSlug } from '../../core/types';

interface DocPage {
  slug: DocSlug;
  title: string;
  sectionTarget: AppSection;
  sectionLabel: string;
  metaDescription: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
  faqs: Array<{ q: string; a: string }>;
}

const DOC_PAGES: DocPage[] = [
  {
    slug: 'mcp-playground',
    title: 'MCP Playground Guide',
    sectionTarget: 'requests',
    sectionLabel: 'Open Request Playground',
    metaDescription: 'Learn how to test Model Context Protocol JSON-RPC 2.0 requests with schema validation, parameter autocomplete, and simulated or live Streamable HTTP proxy execution.',
    summary: 'Execute, validate, save, and replay all 19 MCP JSON-RPC 2.0 methods inside an integrated browser workbench.',
    sections: [
      { heading: 'Hybrid Execution Architecture', body: 'Monolith MCP distinguishes simulated runs from live server requests routed through the Express Streamable HTTP proxy. Private, loopback, and cloud metadata addresses are blocked server-side.' },
      { heading: 'Schema Validation & Autocomplete', body: 'Every tool, resource, prompt, and security primitive exposes its JSON Schema fields as one-click autocomplete chips. Missing required properties or mismatched types surface before dispatch.' },
    ],
    faqs: [
      { q: 'Are live proxy calls isolated from the browser?', a: 'Yes. Live Streamable HTTP requests pass through POST /api/mcp/proxy with DNS resolution checks, redirect blocking, 1 MB payload limits, and redacted headers.' },
      { q: 'Can I reuse frequent JSON-RPC payloads?', a: 'Yes. Use Save in the Request Builder to persist reusable request presets in browser localStorage.' },
    ],
  },
  {
    slug: 'mcp-server-visualizer',
    title: '3D MCP Server Visualizer',
    sectionTarget: 'studio',
    sectionLabel: 'Open 3D Studio',
    metaDescription: 'Compose Model Context Protocol topologies in a tactile 3D architectural studio with drag-and-drop nodes, animated JSON-RPC packets, camera presets, and exploded view.',
    summary: 'Design multi-server MCP infrastructures spatially with live connection validation, breakpoint markers, and an accessible 2D SVG fallback.',
    sections: [
      { heading: 'Architectural Canvas & Controls', body: 'Drag any of the 14 spec-aligned primitives or 27 vendor server presets onto the drafting slab. Shift+Click selects multiple nodes to group into clusters, and Focus Selected glides the camera directly to the active module.' },
      { heading: '2D Schematic Accessibility', body: 'Switch between 3D WebGL and the keyboard-navigable 2D SVG schematic at any time without losing selections, links, or validation warnings.' },
    ],
    faqs: [
      { q: 'How are invalid connections surfaced?', a: 'Incompatible pairs, missing auth dependencies, cycles, and orphan modules appear in the validation drawer and tint affected conduits.' },
      { q: 'Does the studio persist automatically?', a: 'Yes. Topology edits save automatically via the cloud-ready localStorage workspace adapter.' },
    ],
  },
  {
    slug: 'mcp-protocol-testing',
    title: 'MCP Protocol Testing & Debugging',
    sectionTarget: 'debugging',
    sectionLabel: 'Open Debugging Workbench',
    metaDescription: 'Debug Model Context Protocol request lifecycles step-by-step with link breakpoints, retry inspection, and controlled fault injection for errors, timeouts, and auth failures.',
    summary: 'Trace every hop from Client through Gateway, MCP Server, and Tool down to the serialized Response envelope.',
    sections: [
      { heading: 'Breakpoints & Stepping', body: 'Attach breakpoints to any link in the topology to inspect request and response envelopes before execution advances to the next node.' },
      { heading: 'Controlled Fault Injection', body: 'Simulate upstream errors (-32603), request timeouts with retry counts (-32001), and OAuth 2.1 authorization failures (-32003) without risking external APIs.' },
    ],
    faqs: [
      { q: 'Can I export a debugging session?', a: 'Yes. Click Export Session JSON to download the complete stage timeline, payloads, errors, and retry counts.' },
    ],
  },
  {
    slug: 'mcp-server-registry',
    title: 'MCP Server Registry & Trust',
    sectionTarget: 'registry',
    sectionLabel: 'Open Server Registry',
    metaDescription: 'Browse verified vendor MCP servers, specification reference primitives, and custom JSON imports with honest trust classifications.',
    summary: 'Search and filter servers by transport, authentication scheme, capability, and verification status before inserting them into your topology.',
    sections: [
      { heading: 'Honest Trust Labels', body: 'Built-in primitives are tagged Spec Reference, established vendor integrations are tagged Verified Vendor, and user-imported JSON definitions are always marked Unverified Custom.' },
      { heading: 'One-Click Topology Insertion', body: 'Inspect install commands and placeholder config JSON, duplicate entries as private presets, or insert any server directly onto the 3D studio.' },
    ],
    faqs: [
      { q: 'Does importing custom JSON run untrusted code?', a: 'No. Imported JSON is strictly validated as static metadata and stored locally as an unverified preset.' },
    ],
  },
  {
    slug: 'mcp-observability',
    title: 'MCP Observability & Telemetry',
    sectionTarget: 'observability',
    sectionLabel: 'Open Observability',
    metaDescription: 'Inspect distributed traces, span waterfalls, correlation IDs, latency percentiles, and structured logs for Model Context Protocol workloads.',
    summary: 'Monitor every simulated and live proxy MCP operation with hop-by-hop waterfalls and searchable component logs.',
    sections: [
      { heading: 'Distributed Trace Waterfalls', body: 'Every request records a trace ID, root span, and per-hop child offsets so you can spot slow gateways, oversized payloads, or failing upstream tools immediately.' },
      { heading: 'Structured Correlation Logs', body: 'Filter logs by severity (debug, info, warn, error), component name, or free-text search matching messages and correlation IDs.' },
    ],
    faqs: [
      { q: 'Are telemetry metrics real or simulated?', a: 'Metrics clearly distinguish deterministic simulated executions from live Express proxy requests.' },
    ],
  },
  {
    slug: 'mcp-evaluation-framework',
    title: 'MCP Evaluation Framework',
    sectionTarget: 'evals',
    sectionLabel: 'Open Evaluations',
    metaDescription: 'Run regression suites across 10 MCP evaluation categories with pass/fail rates, P95/P99 latency metrics, side-by-side run comparisons, and JSON/CSV exports.',
    summary: 'Verify protocol compliance, tool execution correctness, schema validation, error handling, and agent-tool interactions across saved topology versions.',
    sections: [
      { heading: '10 Evaluation Categories', body: 'Create suites covering protocol compliance, tool discovery, execution correctness, schema validation, authentication, error handling, timeouts, context preservation, resource access, and agent-tool interactions.' },
      { heading: 'Comparison & Export', body: 'Compare any two immutable historical runs side by side to detect latency or compliance regressions, then export reports in JSON or CSV.' },
    ],
    faqs: [
      { q: 'How are P95 and P99 latencies computed?', a: 'Percentiles are calculated from the sorted execution durations of all cases in the suite run.' },
    ],
  },
  {
    slug: 'mcp-architecture-templates',
    title: 'MCP Architecture Templates',
    sectionTarget: 'templates',
    sectionLabel: 'Browse 12 Templates',
    metaDescription: 'Start from 12 editable Model Context Protocol reference architectures including Enterprise OAuth Gateway, RAG Knowledge Assistant, Multi-Agent Orchestration, and Playwright automation.',
    summary: 'Load complete topologies with prewired connections, expected request flows, and starter eval cases directly into the 3D studio.',
    sections: [
      { heading: 'Production-Patterned Blueprints', body: 'Choose from Enterprise OAuth Gateway, Agentic Memory & Sampling, Multi-Server MCP, Secure GitHub Agent, Database Analytics, RAG Assistant, Multi-Agent Orchestration, Observability Stack, Slack Automation, Playwright Automation, Hybrid Local/Remote, and Secure Developer Workspace.' },
      { heading: 'Starter Export Configurations', body: 'Every template exports cleanly to topology.json, mcp.json, manifest.yaml, server.ts, .env.example, Dockerfile, docker-compose.yaml, and README.md.' },
    ],
    faqs: [
      { q: 'Can I customize a template after loading?', a: 'Yes. Every loaded template becomes an editable project in your workspace with undo/redo and snapshot versioning.' },
    ],
  },
  {
    slug: 'mcp-security-testing',
    title: 'MCP Security & OAuth 2.1 Testing',
    sectionTarget: 'security',
    sectionLabel: 'Open Security Center',
    metaDescription: 'Configure OAuth 2.1 with PKCE S256, RFC 9728 discovery, RFC 8707 resource indicators, origin allowlists, and test 7 simulated MCP security scenarios.',
    summary: 'Harden MCP topologies against missing credentials, tampered tokens, overly long TTLs, insufficient scopes, cross-resource replay, invalid origins, and unverified servers.',
    sections: [
      { heading: 'Placeholder-Only Secrets', body: 'Monolith MCP never asks for or stores raw API keys. All generated exports and OAuth profiles use explicit placeholders such as ${MCP_AUTH_TOKEN} and ${MCP_OAUTH_CLIENT_ID}.' },
      { heading: 'Plaintext Secret Scanner', body: 'Paste any draft mcp.json or env snippet into the built-in scanner to catch accidentally included provider keys or raw Bearer tokens.' },
    ],
    faqs: [
      { q: 'Which RFC standards are modeled?', a: 'The OAuth 2.1 profile models PKCE S256, RFC 9728 Protected Resource Metadata discovery, and RFC 8707 resource indicator audience binding.' },
    ],
  },
];

export const DocsView: React.FC = () => {
  const { activeDocSlug, setActiveDocSlug, setActiveSection } = useWorkspace();
  const page = DOC_PAGES.find((p) => p.slug === activeDocSlug) ?? DOC_PAGES[0];

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${page.title} — Monolith MCP`;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', page.metaDescription);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${window.location.origin}/?section=docs&doc=${page.slug}`);

    const ldId = 'monolith-doc-jsonld';
    document.getElementById(ldId)?.remove();
    const script = document.createElement('script');
    script.id = ldId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: page.title,
      description: page.metaDescription,
      url: `${window.location.origin}/?section=docs&doc=${page.slug}`,
      mainEntity: page.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
    document.head.appendChild(script);

    return () => {
      document.title = prevTitle;
      document.getElementById(ldId)?.remove();
    };
  }, [page]);

  return (
    <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 p-6 lg:grid-cols-12">
      {/* Left Docs Index */}
      <aside className="flex flex-col gap-1 border border-[#D9CFC0] bg-[#FFFFFF] p-4 lg:col-span-3 lg:self-start">
        <div className="mb-2 flex items-center gap-2 border-b border-[#E9E1D3] pb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
          <BookOpen className="h-3.5 w-3.5" />
          Documentation (8)
        </div>
        {DOC_PAGES.map((item) => (
          <button
            key={item.slug}
            type="button"
            onClick={() => setActiveDocSlug(item.slug)}
            className={`px-3 py-2 text-left text-xs transition-colors ${
              item.slug === page.slug
                ? 'bg-[#111110] font-medium text-[#FAF7F2]'
                : 'text-[#57524A] hover:bg-[#ECE5D8] hover:text-[#111110]'
            }`}
          >
            {item.title}
          </button>
        ))}
      </aside>

      {/* Main Article */}
      <article className="flex flex-col gap-6 border border-[#D9CFC0] bg-[#FFFFFF] p-7 lg:col-span-9">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">
          <button type="button" onClick={() => setActiveSection('overview')} className="hover:text-[#111110]">
            Monolith MCP
          </button>
          <ChevronRight className="h-3 w-3" />
          <span>Docs</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#111110]">{page.slug}</span>
        </nav>

        <header className="border-b border-[#E9E1D3] pb-5">
          <h1 className="text-3xl font-medium tracking-tight text-[#111110]">{page.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57524A]">{page.summary}</p>
          <button
            type="button"
            onClick={() => setActiveSection(page.sectionTarget)}
            className="mt-4 inline-flex items-center gap-2 bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2]"
          >
            {page.sectionLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </header>

        <div className="space-y-5">
          {page.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-lg font-medium text-[#111110]">{sec.heading}</h2>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#57524A]">{sec.body}</p>
            </section>
          ))}
        </div>

        <section className="border-t border-[#E9E1D3] pt-5">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
            Frequently Asked Questions
          </h2>
          <dl className="mt-3 divide-y divide-[#E9E1D3]">
            {page.faqs.map((faq) => (
              <div key={faq.q} className="py-3">
                <dt className="text-sm font-medium text-[#111110]">{faq.q}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#57524A]">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <footer className="border-t border-[#E9E1D3] pt-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">
            Related Guides
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {DOC_PAGES.filter((p) => p.slug !== page.slug)
              .slice(0, 4)
              .map((rel) => (
                <button
                  key={rel.slug}
                  type="button"
                  onClick={() => setActiveDocSlug(rel.slug)}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-1.5 text-xs text-[#111110] hover:bg-[#ECE5D8]"
                >
                  {rel.title}
                </button>
              ))}
          </div>
        </footer>
      </article>
    </div>
  );
};
