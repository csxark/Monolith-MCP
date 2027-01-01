import React, { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { summarizeTelemetry } from '../../core/mcpEngine';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { LogLevel } from '../../core/types';

export const ObservabilityView: React.FC = () => {
  const { spans, logs, clearTelemetry } = useWorkspace();
  const [tab, setTab] = useState<'traces' | 'logs'>('traces');
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(spans[0]?.id ?? null);
  const [logQuery, setLogQuery] = useState('');
  const [logLevel, setLogLevel] = useState<'all' | LogLevel>('all');
  const [componentFilter, setComponentFilter] = useState<string>('all');

  const summary = useMemo(() => summarizeTelemetry(spans), [spans]);
  const selectedSpan = spans.find((s) => s.id === selectedSpanId) ?? spans[0];

  const uniqueComponents = useMemo(
    () => Array.from(new Set(logs.map((l) => l.componentName))).sort(),
    [logs],
  );

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (logLevel !== 'all' && l.level !== logLevel) return false;
      if (componentFilter !== 'all' && l.componentName !== componentFilter) return false;
      if (!q) return true;
      return (
        l.message.toLowerCase().includes(q) ||
        l.correlationId.toLowerCase().includes(q) ||
        l.componentName.toLowerCase().includes(q)
      );
    });
  }, [logs, logLevel, componentFilter, logQuery]);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Distributed Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Observability &amp; Structured Logs
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Inspect hop-by-hop span waterfalls, correlation IDs, token counts, and searchable component logs across simulated and live proxy calls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
            SIMULATED / LIVE PROXY
          </span>
          <button
            type="button"
            onClick={clearTelemetry}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#111110] hover:bg-[#ECE5D8]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: 'Total Calls', value: String(summary.totalCalls) },
          { label: 'Succeeded', value: String(summary.successCount) },
          { label: 'Failed', value: String(summary.failureCount) },
          { label: 'Avg Latency', value: `${summary.meanLatencyMs}ms` },
          { label: 'P99 Latency', value: `${summary.p99LatencyMs}ms` },
          { label: 'Req / Min', value: String(summary.requestsPerMinute) },
          { label: 'Total Tokens', value: String(summary.totalTokens) },
        ].map((kpi) => (
          <div key={kpi.label} className="border border-[#D9CFC0] bg-[#FFFFFF] p-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">{kpi.label}</div>
            <div className="mt-1 font-mono text-lg font-medium tabular-nums text-[#111110]">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Sub-Tabs */}
      <div className="flex w-fit border border-[#D9CFC0] bg-[#FAF7F2]">
        <button
          type="button"
          onClick={() => setTab('traces')}
          className={`whitespace-nowrap shrink-0 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] ${
            tab === 'traces' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#57524A] hover:bg-[#ECE5D8]'
          }`}
        >
          Distributed Traces ({spans.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`whitespace-nowrap shrink-0 border-l border-[#D9CFC0] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] ${
            tab === 'logs' ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#57524A] hover:bg-[#ECE5D8]'
          }`}
        >
          Structured Logs ({logs.length})
        </button>
      </div>

      {tab === 'traces' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-4 lg:col-span-5">
            <h2 className="border-b border-[#E9E1D3] pb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
              Recent Spans
            </h2>
            {spans.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#7D776D]">
                No spans captured yet. Send a request or run an evaluation suite.
              </p>
            ) : (
              <ul className="mt-2 max-h-[460px] divide-y divide-[#E9E1D3] overflow-auto">
                {spans.map((span) => (
                  <li key={span.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSpanId(span.id)}
                      className={`flex w-full items-center justify-between gap-2 px-2 py-2.5 text-left ${
                        selectedSpan?.id === span.id ? 'bg-[#ECE5D8]' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11px] font-medium text-[#111110]">
                          {span.method}
                        </div>
                        <div className="truncate text-[11px] text-[#57524A]">
                          {span.targetNodeName} · {span.traceId ?? span.id}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[10px] tabular-nums">
                        <div className={span.status === 'ok' ? 'text-[#3B6244]' : 'text-[#8D3B2B]'}>
                          {span.status.toUpperCase()}
                        </div>
                        <div className="text-[#7D776D]">{span.durationMs}ms</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E1D3] pb-3">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Hop-by-Hop Waterfall
              </h2>
              {selectedSpan && (
                <div className="flex items-center gap-2 font-mono text-[10px] text-[#57524A]">
                  <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2 py-0.5 uppercase">
                    {selectedSpan.source === 'live-proxy' ? 'LIVE PROXY' : 'SIMULATED'}
                  </span>
                  <span className="tabular-nums">{selectedSpan.durationMs}ms total</span>
                </div>
              )}
            </div>

            {!selectedSpan ? (
              <p className="py-10 text-center text-xs text-[#7D776D]">
                Select a trace span to view its waterfall and payloads.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  {selectedSpan.hops.map((hop) => {
                    const total = Math.max(1, selectedSpan.durationMs);
                    const leftPct = Math.min(92, (hop.offsetMs / total) * 100);
                    const widthPct = Math.max(4, (hop.durationMs / total) * 100);
                    return (
                      <div key={hop.spanId ?? hop.nodeId} className="grid grid-cols-12 items-center gap-2">
                        <div className="col-span-4 truncate text-xs text-[#111110]">
                          <span className="font-medium">{hop.nodeName}</span>
                          <span className="ml-1.5 font-mono text-[10px] text-[#7D776D]">{hop.kind}</span>
                        </div>
                        <div className="relative col-span-6 h-5 border border-[#E9E1D3] bg-[#FAF7F2]">
                          <div
                            className={`absolute top-0 bottom-0 ${hop.status === 'error' ? 'bg-[#8D3B2B]' : 'bg-[#111110]'}`}
                            style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                          />
                        </div>
                        <div className="col-span-2 text-right font-mono text-[10px] tabular-nums text-[#57524A]">
                          {hop.durationMs}ms
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      Request Envelope
                    </span>
                    <pre className="mt-1 max-h-56 overflow-auto border border-[#E9E1D3] bg-[#FAF7F2] p-3 font-mono text-[10px] text-[#111110]">
                      {JSON.stringify(selectedSpan.requestJson, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                      Response Payload
                    </span>
                    <pre className="mt-1 max-h-56 overflow-auto border border-[#E9E1D3] bg-[#111110] p-3 font-mono text-[10px] text-[#F1EBE0]">
                      {JSON.stringify(selectedSpan.responseJson, null, 2)}
                    </pre>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#E9E1D3] pb-4">
            <label className="relative flex min-w-[220px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#7D776D]" />
              <input
                type="text"
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder="Search message, component, or correlation ID..."
                className="w-full border border-[#D9CFC0] bg-[#FAF7F2] py-1.5 pl-8 pr-3 text-xs text-[#111110] outline-none focus:border-[#111110]"
              />
            </label>
            <select
              value={logLevel}
              onChange={(e) => setLogLevel(e.target.value as 'all' | LogLevel)}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
            >
              <option value="all">All Levels</option>
              <option value="debug">debug</option>
              <option value="info">info</option>
              <option value="warn">warn</option>
              <option value="error">error</option>
            </select>
            <select
              value={componentFilter}
              onChange={(e) => setComponentFilter(e.target.value)}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#111110]"
            >
              <option value="all">All Components</option>
              {uniqueComponents.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 max-h-[460px] overflow-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="sticky top-0 border-b border-[#E9E1D3] bg-[#FAF7F2] text-[10px] uppercase text-[#7D776D]">
                <tr>
                  <th className="px-2 py-2">Time</th>
                  <th className="px-2 py-2">Level</th>
                  <th className="px-2 py-2">Component</th>
                  <th className="px-2 py-2">Correlation</th>
                  <th className="px-2 py-2">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E1D3]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF7F2]">
                    <td className="whitespace-nowrap px-2 py-2 tabular-nums text-[#7D776D]">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">
                      <span
                        className={`uppercase ${
                          log.level === 'error'
                            ? 'text-[#8D3B2B]'
                            : log.level === 'warn'
                              ? 'text-[#9B6A1F]'
                              : log.level === 'info'
                                ? 'text-[#3B6244]'
                                : 'text-[#7D776D]'
                        }`}
                      >
                        {log.level}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-[#111110]">{log.componentName}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-[#7D776D]">{log.correlationId}</td>
                    <td className="px-2 py-2 text-[#111110]">{log.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
