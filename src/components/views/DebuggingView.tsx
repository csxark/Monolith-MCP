import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CirclePause,
  Download,
  FastForward,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { ALL_MCP_METHODS } from '../../core/mcpEngine';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { FaultType, McpMethod } from '../../core/types';

export const DebuggingView: React.FC = () => {
  const {
    topology,
    activeDebugSession,
    startDebugSession,
    stepDebugSession,
    resumeDebugSession,
    toggleLinkBreakpoint,
    showNotice,
  } = useWorkspace();

  const [targetNodeId, setTargetNodeId] = useState<string>(
    topology.nodes.find((n) => n.kind === 'tool')?.id ?? topology.nodes[0]?.id ?? '',
  );
  const [method, setMethod] = useState<McpMethod>('tools/call');
  const [fault, setFault] = useState<FaultType>('none');

  const targetNode = useMemo(
    () => topology.nodes.find((n) => n.id === targetNodeId) ?? topology.nodes[0],
    [topology.nodes, targetNodeId],
  );

  const launchTrace = () => {
    if (!targetNode) return;
    startDebugSession(targetNode.id, method, targetNode.config.samplePayload ?? {}, fault);
    showNotice(`Debug trace started (${fault === 'none' ? 'normal path' : fault}).`);
  };

  const exportSession = () => {
    if (!activeDebugSession) return;
    const blob = new Blob([JSON.stringify(activeDebugSession, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `debug-session-${activeDebugSession.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported debugging session JSON.');
  };

  const activeStage = activeDebugSession?.stages[activeDebugSession.cursor];

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Execution Diagnostics
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            MCP Debugging Workbench
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Step hop-by-hop through the request lifecycle, toggle link breakpoints, and inject controlled errors, timeouts, or auth failures.
          </p>
        </div>
        <button
          type="button"
          disabled={!activeDebugSession}
          onClick={exportSession}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#111110] hover:bg-[#ECE5D8] disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Export Session JSON
        </button>
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-1 gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-4 md:grid-cols-12">
        <label className="flex flex-col gap-1 md:col-span-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">Target Node</span>
          <select
            value={targetNodeId}
            onChange={(e) => setTargetNodeId(e.target.value)}
            className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-2 text-xs text-[#111110]"
          >
            {topology.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 md:col-span-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">Method</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as McpMethod)}
            className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-2 font-mono text-xs text-[#111110]"
          >
            {ALL_MCP_METHODS.map((m) => (
              <option key={m.method} value={m.method}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 md:col-span-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">Fault Simulation</span>
          <select
            value={fault}
            onChange={(e) => setFault(e.target.value as FaultType)}
            className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-2 font-mono text-xs text-[#111110]"
          >
            <option value="none">None (Healthy Path)</option>
            <option value="error">Upstream Error (-32603)</option>
            <option value="timeout">Timeout + Retry (-32001)</option>
            <option value="auth-failure">Auth Failure 401 (-32003)</option>
          </select>
        </label>

        <div className="flex items-end gap-2 md:col-span-3">
          <button
            type="button"
            onClick={launchTrace}
            className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 bg-[#111110] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2]"
          >
            {activeDebugSession ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {activeDebugSession ? 'Replay' : 'Launch'}
          </button>
          <button
            type="button"
            disabled={!activeDebugSession || activeDebugSession.cursor >= activeDebugSession.stages.length - 1}
            onClick={stepDebugSession}
            className="flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 font-mono text-[11px] uppercase text-[#111110] disabled:opacity-40"
            title="Step forward one hop"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step
          </button>
          <button
            type="button"
            disabled={!activeDebugSession}
            onClick={resumeDebugSession}
            className="flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-2 font-mono text-[11px] uppercase text-[#111110] disabled:opacity-40"
            title="Resume to completion"
          >
            <FastForward className="h-3.5 w-3.5" />
            End
          </button>
        </div>
      </div>

      {/* Request Lifecycle Pipeline */}
      <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E1D3] pb-3">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
            Request Lifecycle Pipeline
          </h2>
          {activeDebugSession && (
            <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#57524A]">
              <span>ID: {activeDebugSession.requestId}</span>
              <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2 py-0.5 uppercase text-[#111110]">
                {activeDebugSession.status}
              </span>
            </div>
          )}
        </div>

        {!activeDebugSession ? (
          <p className="py-10 text-center text-xs text-[#7D776D]">
            Launch a trace to inspect Client → Gateway → MCP Server → Tool → Response hop by hop.
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeDebugSession.stages.map((stage, idx) => {
              const isCurrent = idx === activeDebugSession.cursor;
              const borderClass =
                stage.status === 'error'
                  ? 'border-[#8D3B2B] bg-[#FAF2F0] text-[#8D3B2B]'
                  : stage.status === 'paused'
                    ? 'border-[#9B6A1F] bg-[#FAF5EA] text-[#9B6A1F]'
                    : isCurrent
                      ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
                      : stage.status === 'completed'
                        ? 'border-[#3B6244] bg-[#F2F7F3] text-[#111110]'
                        : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#7D776D]';
              return (
                <React.Fragment key={stage.id}>
                  <div className={`min-w-[140px] border p-3 ${borderClass}`}>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
                      <span>{stage.stageLabel}</span>
                      {stage.breakpointHit && <CirclePause className="h-3.5 w-3.5" />}
                    </div>
                    <div className="mt-1 truncate text-xs font-medium">{stage.nodeName}</div>
                    <div className="mt-1 font-mono text-[10px] tabular-nums opacity-80">
                      +{stage.startedAtOffsetMs}ms · {stage.durationMs}ms
                      {stage.retries > 0 ? ` · ${stage.retries} retry` : ''}
                    </div>
                  </div>
                  {idx < activeDebugSession.stages.length - 1 && (
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#7D776D]" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Active Stage Inspector */}
        <div className="flex flex-col gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-7">
          <h2 className="border-b border-[#E9E1D3] pb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
            Active Stage Inspector {activeStage ? `· ${activeStage.nodeName}` : ''}
          </h2>
          {!activeStage ? (
            <p className="py-8 text-center text-xs text-[#7D776D]">
              No active stage selected.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {activeStage.breakpointHit && (
                <div className="flex items-center gap-2 border border-[#9B6A1F] bg-[#FAF5EA] px-3 py-2 text-xs text-[#9B6A1F]">
                  <CirclePause className="h-4 w-4" />
                  Execution paused on link breakpoint entering {activeStage.nodeName}.
                </div>
              )}
              {activeStage.errorMessage && (
                <div className="border border-[#8D3B2B] bg-[#FAF2F0] px-3 py-2 text-xs text-[#8D3B2B]">
                  {activeStage.errorMessage}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    Request Payload
                  </span>
                  <pre className="mt-1 max-h-60 overflow-auto border border-[#E9E1D3] bg-[#FAF7F2] p-3 font-mono text-[11px] text-[#111110]">
                    {JSON.stringify(activeStage.payload, null, 2)}
                  </pre>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D776D]">
                    Stage Response
                  </span>
                  <pre className="mt-1 max-h-60 overflow-auto border border-[#E9E1D3] bg-[#111110] p-3 font-mono text-[11px] text-[#F1EBE0]">
                    {JSON.stringify(activeStage.response ?? {}, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Breakpoint Manager */}
        <div className="flex flex-col gap-3 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-5">
          <h2 className="border-b border-[#E9E1D3] pb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
            Connection Breakpoints ({topology.links.filter((l) => l.breakpoint).length} active)
          </h2>
          <ul className="max-h-72 divide-y divide-[#E9E1D3] overflow-auto">
            {topology.links.map((link) => {
              const src = topology.nodes.find((n) => n.id === link.sourceId)?.name ?? link.sourceId;
              const dst = topology.nodes.find((n) => n.id === link.targetId)?.name ?? link.targetId;
              return (
                <li key={link.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs text-[#111110]">
                      {src} → {dst}
                    </div>
                    <div className="font-mono text-[10px] text-[#7D776D]">
                      {link.protocol} · {link.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleLinkBreakpoint(link.id)}
                    className={`whitespace-nowrap shrink-0 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${
                      link.breakpoint
                        ? 'border-[#9B6A1F] bg-[#FAF5EA] text-[#9B6A1F]'
                        : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#57524A] hover:bg-[#ECE5D8]'
                    }`}
                  >
                    {link.breakpoint ? 'BP ON' : 'Set BP'}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};
