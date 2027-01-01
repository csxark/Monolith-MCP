import React, { useState } from 'react';
import { Check, Play, Plus, Trash2, X } from 'lucide-react';
import type { EvalCase, EvalResult, McpMethod, McpTopology } from '../../core/types';

interface EvalsDrawerProps {
  topology: McpTopology;
  results: EvalResult[];
  onRunAll: () => void;
  onRunOne: (evalCase: EvalCase) => void;
  onAddEval: (evalCase: EvalCase) => void;
  onDeleteEval: (evalId: string) => void;
  onHighlightPath: (path: string[]) => void;
}

export const EvalsDrawer: React.FC<EvalsDrawerProps> = ({
  topology,
  results,
  onRunAll,
  onRunOne,
  onAddEval,
  onDeleteEval,
  onHighlightPath,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [targetNodeId, setTargetNodeId] = useState(topology.nodes[0]?.id ?? '');
  const [method, setMethod] = useState<McpMethod>('tools/call');
  const [expectStatus, setExpectStatus] = useState<'ok' | 'error'>('ok');
  const [maxLatencyMs, setMaxLatencyMs] = useState(200);
  const [payloadText, setPayloadText] = useState('{\n  "path": "README.md"\n}');
  const [formError, setFormError] = useState<string | null>(null);

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Enter a name for the evaluation case.');
      return;
    }
    try {
      const parsed = JSON.parse(payloadText) as Record<string, unknown>;
      onAddEval({
        id: `eval-${Math.random().toString(36).slice(2, 7)}`,
        name: name.trim(),
        description: `Custom assertion targeting ${targetNodeId}`,
        targetNodeId: targetNodeId || topology.nodes[0]?.id || '',
        method,
        payload: parsed,
        expectStatus,
        maxLatencyMs: Math.max(20, Number(maxLatencyMs) || 200),
      });
      setName('');
      setFormError(null);
      setShowAddForm(false);
    } catch {
      setFormError('Payload must be valid JSON.');
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header & Summary */}
      <div className="border-b border-[#E2D9C9] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#111110]">Evaluation Suite</h3>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#5C574F]">
              {topology.evals.length} cases · {passedCount} passed · {failedCount} failed
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] font-medium text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            New
          </button>
        </div>

        <button
          type="button"
          onClick={onRunAll}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#2A2825] cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Run All Evals
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {showAddForm && (
          <form onSubmit={handleSubmit} className="space-y-2.5 border border-[#111110] bg-[#FFFFFF] p-3">
            <p className="text-xs font-semibold text-[#111110]">Add custom assertion</p>
            <input
              type="text"
              placeholder="e.g. Tool handles query parameter"
              aria-label="Eval name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-[#D9CFC0] px-2.5 py-1.5 text-xs text-[#111110]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Target node"
                value={targetNodeId}
                onChange={(e) => setTargetNodeId(e.target.value)}
                className="border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 text-[11px] text-[#111110]"
              >
                {topology.nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="RPC method"
                value={method}
                onChange={(e) => setMethod(e.target.value as McpMethod)}
                className="border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] text-[#111110]"
              >
                <option value="tools/call">tools/call</option>
                <option value="resources/read">resources/read</option>
                <option value="prompts/get">prompts/get</option>
                <option value="initialize">initialize</option>
                <option value="sampling/createMessage">sampling/createMessage</option>
                <option value="roots/list">roots/list</option>
                <option value="elicitation/create">elicitation/create</option>
                <option value="registry/search">registry/search</option>
                <option value="oauth/token">oauth/token</option>
                <option value="memory/search">memory/search</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Expected status"
                value={expectStatus}
                onChange={(e) => setExpectStatus(e.target.value as 'ok' | 'error')}
                className="border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 text-[11px] text-[#111110]"
              >
                <option value="ok">Expect OK</option>
                <option value="error">Expect Error</option>
              </select>
              <input
                type="number"
                aria-label="Max latency ms"
                min={20}
                value={maxLatencyMs}
                onChange={(e) => setMaxLatencyMs(Number(e.target.value))}
                className="border border-[#D9CFC0] px-2 py-1.5 font-mono text-[11px] tabular-nums text-[#111110]"
              />
            </div>
            <textarea
              rows={3}
              aria-label="Eval payload JSON"
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full border border-[#D9CFC0] p-2 font-mono text-[11px] text-[#111110]"
            />
            {formError && <p className="text-[11px] font-medium text-[#8D3B2B]">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="border border-[#D9CFC0] px-3 py-1 text-xs text-[#5C574F] hover:text-[#111110] cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="bg-[#111110] px-3 py-1 text-xs font-medium text-[#FAF7F2] cursor-pointer">
                Save Eval
              </button>
            </div>
          </form>
        )}

        {topology.evals.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#8A7A63]">No evaluation cases defined yet.</p>
        ) : (
          topology.evals.map((ev) => {
            const res = results.find((r) => r.evalId === ev.id);
            const target = topology.nodes.find((n) => n.id === ev.targetNodeId);
            return (
              <div key={ev.id} className="border border-[#D9CFC0] bg-[#FFFFFF] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {res ? (
                        res.passed ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#111110]" aria-label="Passed" />
                        ) : (
                          <X className="h-3.5 w-3.5 shrink-0 text-[#8D3B2B]" aria-label="Failed" />
                        )
                      ) : null}
                      <h4 className="truncate text-xs font-semibold text-[#111110]">{ev.name}</h4>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#8A7A63]">
                      {ev.method} · {target?.name ?? ev.targetNodeId} · &le;{ev.maxLatencyMs}ms
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onRunOne(ev)}
                      aria-label={`Run ${ev.name}`}
                      className="border border-[#D9CFC0] p-1 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEval(ev.id)}
                      aria-label={`Delete ${ev.name}`}
                      className="border border-[#D9CFC0] p-1 text-[#5C574F] hover:border-[#8D3B2B] hover:text-[#8D3B2B] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {res && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#ECE5D8] pt-2 text-[11px]">
                    <span className={res.passed ? 'text-[#2A2825]' : 'font-medium text-[#8D3B2B]'}>{res.message}</span>
                    {res.path.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onHighlightPath(res.path)}
                        className="shrink-0 font-medium text-[#5C574F] underline decoration-[#C4B69F] underline-offset-2 hover:text-[#111110] cursor-pointer"
                      >
                        Trace
                      </button>
                    )}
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
