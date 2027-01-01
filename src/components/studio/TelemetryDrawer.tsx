import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { summarizeTelemetry } from '../../core/mcpEngine';
import type { TelemetrySpan } from '../../core/types';

interface TelemetryDrawerProps {
  spans: TelemetrySpan[];
  onClearSpans: () => void;
  onHighlightPath: (path: string[]) => void;
}

export const TelemetryDrawer: React.FC<TelemetryDrawerProps> = ({ spans, onClearSpans, onHighlightPath }) => {
  const [filter, setFilter] = useState<'all' | 'ok' | 'error'>('all');
  const [expandedSpanId, setExpandedSpanId] = useState<string | null>(null);

  const summary = useMemo(() => summarizeTelemetry(spans), [spans]);
  const filtered = useMemo(
    () => (filter === 'all' ? spans : spans.filter((s) => s.status === filter)),
    [spans, filter],
  );
  const maxHopMs = Math.max(10, ...summary.byNode.map((n) => n.avgMs));

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-px border-b border-[#D9CFC0] bg-[#D9CFC0]">
        <div className="bg-[#FAF7F2] p-3">
          <p className="text-[11px] text-[#5C574F]">Captured calls</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111110]">{summary.totalCalls}</p>
        </div>
        <div className="bg-[#FAF7F2] p-3">
          <p className="text-[11px] text-[#5C574F]">Success rate</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111110]">{summary.successRate}%</p>
        </div>
        <div className="bg-[#FAF7F2] p-3">
          <p className="text-[11px] text-[#5C574F]">Mean / p95</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#111110]">
            {summary.meanLatencyMs} / {summary.p95LatencyMs} ms
          </p>
        </div>
        <div className="bg-[#FAF7F2] p-3">
          <p className="text-[11px] text-[#5C574F]">Est. tokens</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#111110]">{summary.totalTokens}</p>
        </div>
      </div>

      {/* Latency by Node Bar Chart */}
      {summary.byNode.length > 0 && (
        <div className="border-b border-[#E2D9C9] p-4">
          <h3 className="text-xs font-semibold text-[#111110]">Average hop latency (ms)</h3>
          <div className="mt-3 space-y-2">
            {summary.byNode.slice(0, 6).map((item) => {
              const pct = Math.max(6, Math.round((item.avgMs / maxHopMs) * 100));
              return (
                <div key={item.nodeId}>
                  <div className="flex justify-between text-[11px]">
                    <span className="truncate font-medium text-[#2A2825]">{item.nodeName}</span>
                    <span className="font-mono tabular-nums text-[#5C574F]">
                      {item.avgMs}ms · {item.calls}x
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full bg-[#ECE5D8]">
                    <div className="h-full bg-[#111110]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Trace Filter Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E2D9C9] px-4 py-2.5">
        <div className="flex gap-1 bg-[#ECE5D8] p-0.5">
          {(['all', 'ok', 'error'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-2 py-0.5 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                filter === status ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F] hover:text-[#111110]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClearSpans}
          disabled={spans.length === 0}
          className="inline-flex items-center gap-1 text-[11px] text-[#5C574F] hover:text-[#8D3B2B] disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          Clear
        </button>
      </div>

      {/* Trace List */}
      <div className="flex-1 space-y-2 p-4">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#8A7A63]">
            Send a request from the Inspector or run Evals to inspect real JSON-RPC traces.
          </p>
        ) : (
          filtered.map((span) => {
            const isOpen = expandedSpanId === span.id;
            return (
              <div key={span.id} className="border border-[#D9CFC0] bg-[#FFFFFF]">
                <button
                  type="button"
                  onClick={() => {
                    setExpandedSpanId(isOpen ? null : span.id);
                    if (span.path.length > 1) onHighlightPath(span.path);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[#FAF7F2] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[11px] font-semibold text-[#111110]">{span.method}</p>
                    <p className="truncate text-[11px] text-[#5C574F]">{span.targetNodeName}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                    <p className={span.status === 'ok' ? 'font-medium text-[#111110]' : 'font-semibold text-[#8D3B2B]'}>
                      {span.status === 'ok' ? 'OK' : `ERR ${span.errorCode ?? ''}`}
                    </p>
                    <p className="text-[#8A7A63]">
                      {span.durationMs}ms · {span.tokensEstimated}t
                    </p>
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-[#ECE5D8] bg-[#FAF7F2] p-3">
                    {span.hops.length > 0 && (
                      <div>
                        <p className="text-[11px] font-medium text-[#5C574F]">Hop waterfall</p>
                        <div className="mt-1.5 space-y-1">
                          {span.hops.map((hop) => {
                            const leftPct = (hop.offsetMs / Math.max(1, span.durationMs)) * 100;
                            const widthPct = Math.max(8, (hop.durationMs / Math.max(1, span.durationMs)) * 100);
                            return (
                              <div key={`${span.id}-${hop.nodeId}`} className="flex items-center gap-2 text-[10px]">
                                <span className="w-24 truncate text-[#2A2825]">{hop.nodeName}</span>
                                <div className="relative h-2 flex-1 bg-[#E5DDD0]">
                                  <div
                                    className="absolute top-0 h-full bg-[#111110]"
                                    style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                                  />
                                </div>
                                <span className="w-10 text-right font-mono tabular-nums text-[#5C574F]">
                                  {hop.durationMs}ms
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="text-[11px] font-medium text-[#5C574F]">Request JSON</p>
                      <pre className="mt-1 max-h-28 overflow-auto border border-[#E2D9C9] bg-[#FFFFFF] p-2 font-mono text-[10px] text-[#111110]">
                        {JSON.stringify(span.requestJson, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#5C574F]">Response JSON</p>
                      <pre className="mt-1 max-h-32 overflow-auto border border-[#E2D9C9] bg-[#FFFFFF] p-2 font-mono text-[10px] text-[#111110]">
                        {JSON.stringify(span.responseJson, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
