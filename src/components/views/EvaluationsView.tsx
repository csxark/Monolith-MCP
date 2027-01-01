import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Play,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ALL_MCP_METHODS, exportEvalRunCsv } from '../../core/mcpEngine';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { EvalCategory, McpMethod } from '../../core/types';

const EVAL_CATEGORIES: Array<{ value: EvalCategory; label: string }> = [
  { value: 'protocol-compliance', label: 'Protocol compliance' },
  { value: 'tool-discovery', label: 'Tool discovery' },
  { value: 'tool-execution', label: 'Tool execution correctness' },
  { value: 'schema-validation', label: 'Schema validation' },
  { value: 'auth-authorization', label: 'Authentication & authorization' },
  { value: 'error-handling', label: 'Error handling' },
  { value: 'timeout-retry', label: 'Timeout & retry handling' },
  { value: 'context-preservation', label: 'Context preservation' },
  { value: 'resource-access', label: 'Resource access' },
  { value: 'agent-tool-interaction', label: 'Agent-tool interaction' },
];

export const EvaluationsView: React.FC = () => {
  const {
    state,
    topology,
    runSuite,
    createSuite,
    addCaseToSuite,
    deleteCaseFromSuite,
    showNotice,
  } = useWorkspace();

  const [selectedSuiteId, setSelectedSuiteId] = useState<string>(state.evalSuites[0]?.id ?? '');
  const [newSuiteName, setNewSuiteName] = useState('');
  const [caseName, setCaseName] = useState('');
  const [caseCategory, setCaseCategory] = useState<EvalCategory>('protocol-compliance');
  const [caseTargetId, setCaseTargetId] = useState(topology.nodes[0]?.id ?? '');
  const [caseMethod, setCaseMethod] = useState<McpMethod>('tools/list');
  const [caseExpect, setCaseExpect] = useState<'ok' | 'error'>('ok');
  const [caseMaxMs, setCaseMaxMs] = useState(250);
  const [compareAId, setCompareAId] = useState('');
  const [compareBId, setCompareBId] = useState('');

  const activeSuite = useMemo(
    () => state.evalSuites.find((s) => s.id === selectedSuiteId) ?? state.evalSuites[0],
    [state.evalSuites, selectedSuiteId],
  );

  const latestRun = state.evalRuns[0];
  const runA = state.evalRuns.find((r) => r.id === compareAId) ?? state.evalRuns[0];
  const runB = state.evalRuns.find((r) => r.id === compareBId) ?? state.evalRuns[1];

  const downloadText = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSuite = () => {
    if (!newSuiteName.trim()) return;
    createSuite(newSuiteName.trim(), 'Custom MCP regression suite.');
    setNewSuiteName('');
  };

  const handleAddCase = () => {
    if (!activeSuite || !caseName.trim()) return;
    const node = topology.nodes.find((n) => n.id === caseTargetId) ?? topology.nodes[0];
    if (!node) return;
    addCaseToSuite(activeSuite.id, {
      id: `eval-${Date.now()}`,
      name: caseName.trim(),
      description: `Validates ${caseMethod} on ${node.name}.`,
      category: caseCategory,
      targetNodeId: node.id,
      method: caseMethod,
      payload: caseExpect === 'error' ? {} : node.config.samplePayload ?? {},
      expectStatus: caseExpect,
      maxLatencyMs: caseMaxMs,
    });
    setCaseName('');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Regression &amp; Compliance
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Evaluation Engine
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#57524A]">
            Manage reusable test suites across all 10 MCP categories, compute P95/P99 latency metrics, compare runs, and export JSON or CSV reports.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
            SIMULATED METRICS
          </span>
          <button
            type="button"
            disabled={!activeSuite}
            onClick={() => activeSuite && runSuite(activeSuite.id)}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2] disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Run Active Suite
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: 'Pass Rate', value: latestRun ? `${latestRun.metrics.passRate}%` : '—' },
          { label: 'Fail Rate', value: latestRun ? `${latestRun.metrics.failRate}%` : '—' },
          { label: 'Avg Latency', value: latestRun ? `${latestRun.metrics.avgLatencyMs}ms` : '—' },
          { label: 'P95 Latency', value: latestRun ? `${latestRun.metrics.p95LatencyMs}ms` : '—' },
          { label: 'P99 Latency', value: latestRun ? `${latestRun.metrics.p99LatencyMs}ms` : '—' },
          { label: 'Errors', value: latestRun ? String(latestRun.metrics.errorCount) : '—' },
          { label: 'Tool Success', value: latestRun ? `${latestRun.metrics.toolSuccessRate}%` : '—' },
          { label: 'Compliance', value: latestRun ? `${latestRun.metrics.complianceScore}%` : '—' },
        ].map((kpi) => (
          <div key={kpi.label} className="border border-[#D9CFC0] bg-[#FFFFFF] p-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">{kpi.label}</div>
            <div className="mt-1 font-mono text-lg font-medium tabular-nums text-[#111110]">{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Suites & Cases */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E1D3] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {state.evalSuites.map((suite) => (
                  <button
                    key={suite.id}
                    type="button"
                    onClick={() => setSelectedSuiteId(suite.id)}
                    className={`whitespace-nowrap shrink-0 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
                      activeSuite?.id === suite.id
                        ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
                        : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#57524A] hover:bg-[#ECE5D8]'
                    }`}
                  >
                    {suite.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSuiteName}
                  onChange={(e) => setNewSuiteName(e.target.value)}
                  placeholder="New suite name"
                  className="w-36 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#111110]"
                />
                <button
                  type="button"
                  onClick={handleCreateSuite}
                  className="flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                >
                  <Plus className="h-3 w-3" />
                  Suite
                </button>
              </div>
            </div>

            {activeSuite && (
              <>
                <p className="mt-3 text-xs text-[#57524A]">
                  {activeSuite.description} · {(activeSuite.cases.length || topology.evals.length)} case(s) active.
                </p>

                <ul className="mt-3 divide-y divide-[#E9E1D3]">
                  {(activeSuite.cases.length ? activeSuite.cases : topology.evals).map((c) => (
                    <li key={c.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#111110]">{c.name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#7D776D]">
                          <span className="border border-[#E9E1D3] bg-[#FAF7F2] px-1.5 py-0.5 uppercase">
                            {c.category ?? 'protocol-compliance'}
                          </span>
                          <span>{c.method}</span>
                          <span>expect: {c.expectStatus}</span>
                          <span className="tabular-nums">≤ {c.maxLatencyMs}ms</span>
                        </div>
                      </div>
                      {activeSuite.cases.length > 0 && (
                        <button
                          type="button"
                          onClick={() => deleteCaseFromSuite(activeSuite.id, c.id)}
                          className="p-1 text-[#7D776D] hover:text-[#8D3B2B]"
                          aria-label={`Delete ${c.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                {/* Add Case Form */}
                <div className="mt-4 border-t border-[#E9E1D3] pt-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    Add Evaluation Case
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={caseName}
                      onChange={(e) => setCaseName(e.target.value)}
                      placeholder="Case title"
                      className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#111110] sm:col-span-2"
                    />
                    <select
                      value={caseCategory}
                      onChange={(e) => setCaseCategory(e.target.value as EvalCategory)}
                      className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 text-xs text-[#111110]"
                    >
                      {EVAL_CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={caseTargetId}
                      onChange={(e) => setCaseTargetId(e.target.value)}
                      className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 text-xs text-[#111110]"
                    >
                      {topology.nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={caseMethod}
                      onChange={(e) => setCaseMethod(e.target.value as McpMethod)}
                      className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 font-mono text-xs text-[#111110]"
                    >
                      {ALL_MCP_METHODS.map((m) => (
                        <option key={m.method} value={m.method}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <select
                        value={caseExpect}
                        onChange={(e) => setCaseExpect(e.target.value as 'ok' | 'error')}
                        className="flex-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 font-mono text-xs text-[#111110]"
                      >
                        <option value="ok">ok</option>
                        <option value="error">error</option>
                      </select>
                      <input
                        type="number"
                        min={10}
                        max={10000}
                        value={caseMaxMs}
                        onChange={(e) => setCaseMaxMs(Number(e.target.value) || 250)}
                        className="w-20 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 font-mono text-xs tabular-nums text-[#111110]"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCase}
                    className="mt-2.5 flex items-center gap-1.5 border border-[#111110] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#111110] hover:bg-[#ECE5D8]"
                  >
                    <Plus className="h-3 w-3" />
                    Add Case
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* History & Comparison */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
            <div className="flex items-center justify-between border-b border-[#E9E1D3] pb-2.5">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Run History ({state.evalRuns.length})
              </h2>
              {latestRun && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      downloadText(`eval-${latestRun.id}.json`, JSON.stringify(latestRun, null, 2), 'application/json');
                      showNotice('Exported eval run JSON.');
                    }}
                    className="flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                  >
                    <Download className="h-3 w-3" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadText(`eval-${latestRun.id}.csv`, exportEvalRunCsv(latestRun), 'text/csv');
                      showNotice('Exported eval run CSV.');
                    }}
                    className="flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                  >
                    <Download className="h-3 w-3" />
                    CSV
                  </button>
                </div>
              )}
            </div>

            {state.evalRuns.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#7D776D]">
                Run the active suite to record evaluation metrics and execution history.
              </p>
            ) : (
              <ul className="mt-2 max-h-60 divide-y divide-[#E9E1D3] overflow-auto">
                {state.evalRuns.map((run) => (
                  <li key={run.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#111110]">{run.suiteName}</div>
                      <div className="font-mono text-[10px] text-[#7D776D]">
                        {new Date(run.executedAt).toLocaleTimeString()} · {run.topologyName}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[10px] tabular-nums text-[#111110]">
                      {run.metrics.passed}/{run.metrics.total} · {run.metrics.p95LatencyMs}ms P95
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Side-by-Side Comparison */}
          {state.evalRuns.length >= 2 && runA && runB && (
            <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
              <h2 className="border-b border-[#E9E1D3] pb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Run Comparison
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <select
                  value={runA.id}
                  onChange={(e) => setCompareAId(e.target.value)}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1 text-[11px]"
                >
                  {state.evalRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      A: {r.suiteName} ({new Date(r.executedAt).toLocaleTimeString()})
                    </option>
                  ))}
                </select>
                <select
                  value={runB.id}
                  onChange={(e) => setCompareBId(e.target.value)}
                  className="border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1 text-[11px]"
                >
                  {state.evalRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      B: {r.suiteName} ({new Date(r.executedAt).toLocaleTimeString()})
                    </option>
                  ))}
                </select>
              </div>
              <table className="mt-3 w-full text-left font-mono text-[11px] tabular-nums">
                <thead className="border-b border-[#E9E1D3] text-[10px] uppercase text-[#7D776D]">
                  <tr>
                    <th className="py-1.5">Metric</th>
                    <th className="py-1.5">Run A</th>
                    <th className="py-1.5">Run B</th>
                    <th className="py-1.5">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E1D3]">
                  {[
                    { label: 'Pass Rate', a: runA.metrics.passRate, b: runB.metrics.passRate, unit: '%' },
                    { label: 'Avg Latency', a: runA.metrics.avgLatencyMs, b: runB.metrics.avgLatencyMs, unit: 'ms' },
                    { label: 'P95 Latency', a: runA.metrics.p95LatencyMs, b: runB.metrics.p95LatencyMs, unit: 'ms' },
                    { label: 'Compliance', a: runA.metrics.complianceScore, b: runB.metrics.complianceScore, unit: '%' },
                  ].map((row) => (
                    <tr key={row.label}>
                      <td className="py-1.5 text-[#57524A]">{row.label}</td>
                      <td className="py-1.5">{row.a}{row.unit}</td>
                      <td className="py-1.5">{row.b}{row.unit}</td>
                      <td className="py-1.5 text-[#111110]">
                        {row.a - row.b > 0 ? `+${row.a - row.b}` : row.a - row.b}
                        {row.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Latest Case Results */}
          {latestRun && (
            <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
              <h2 className="border-b border-[#E9E1D3] pb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Latest Run Details
              </h2>
              <ul className="mt-2 max-h-64 divide-y divide-[#E9E1D3] overflow-auto">
                {latestRun.results.map((r) => (
                  <li key={`${latestRun.id}-${r.evalId}`} className="flex items-start gap-2 py-2.5 text-xs">
                    {r.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B6244]" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8D3B2B]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-[#111110]">{r.evalName}</span>
                        <span className="font-mono text-[10px] tabular-nums text-[#7D776D]">{r.latencyMs}ms</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#57524A]">{r.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
