import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitCompare,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  computeLineDiff,
  generateExportArtifact,
  parseTopologyJson,
  scopeTopology,
  validateExportArtifact,
} from '../../core/exporters';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { ExportArtifactId, ExportEnvironment } from '../../core/types';

const ARTIFACTS: ExportArtifactId[] = [
  'topology.json',
  'mcp.json',
  'manifest.yaml',
  'server.ts',
  '.env.example',
  'Dockerfile',
  'docker-compose.yaml',
  'README.md',
];

export const ExportView: React.FC = () => {
  const { topology, selectedNodeIds, importTopology, showNotice } = useWorkspace();
  const [artifact, setArtifact] = useState<ExportArtifactId>('mcp.json');
  const [env, setEnv] = useState<ExportEnvironment>('local');
  const [scope, setScope] = useState<'full' | 'selected'>('full');
  const [showDiff, setShowDiff] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const effectiveTopology = useMemo(
    () => (scope === 'selected' && selectedNodeIds.length > 0 ? scopeTopology(topology, selectedNodeIds) : topology),
    [scope, selectedNodeIds, topology],
  );

  const content = useMemo(
    () => generateExportArtifact(artifact, effectiveTopology, env),
    [artifact, effectiveTopology, env],
  );
  const localBaseline = useMemo(
    () => generateExportArtifact(artifact, effectiveTopology, 'local'),
    [artifact, effectiveTopology],
  );
  const validation = useMemo(
    () => validateExportArtifact(artifact, content),
    [artifact, content],
  );
  const diffLines = useMemo(
    () => (showDiff ? computeLineDiff(localBaseline, content) : []),
    [showDiff, localBaseline, content],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      showNotice(`Copied ${artifact} to clipboard.`);
    } catch {
      showNotice('Clipboard unavailable in this context.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Downloaded ${artifact}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseTopologyJson(text);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    importTopology(res.topology);
    e.target.value = '';
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Deployment Artifacts
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Export Center
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Generate starter configs for 8 deployment artifacts across local, staging, and production environments with secret-safe placeholders.
          </p>
        </div>
        <span className="border border-[#9B6A1F] bg-[#FAF5EA] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#9B6A1F]">
          Starter Configuration — Review before production
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#D9CFC0] bg-[#FFFFFF] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">Environment</span>
            <select
              value={env}
              onChange={(e) => setEnv(e.target.value as ExportEnvironment)}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
            >
              <option value="local">local</option>
              <option value="staging">staging</option>
              <option value="production">production</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">Scope</span>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as 'full' | 'selected')}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#111110]"
            >
              <option value="full">Full Topology ({topology.nodes.length} nodes)</option>
              <option value="selected" disabled={selectedNodeIds.length === 0}>
                Selected Only ({selectedNodeIds.length} nodes)
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowDiff((v) => !v)}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
              showDiff ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]' : 'border-[#D9CFC0] bg-[#FAF7F2] text-[#111110]'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            Diff vs Local
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FAF7F2] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#111110] hover:bg-[#ECE5D8]">
            <Upload className="h-3.5 w-3.5" />
            Import topology.json
            <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#D9CFC0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#111110] hover:bg-[#ECE5D8]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            Copy
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-[#111110] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#FAF7F2]"
          >
            <Download className="h-3.5 w-3.5" />
            Download {artifact}
          </button>
        </div>
      </div>

      {importError && (
        <div className="border border-[#8D3B2B] bg-[#FAF2F0] px-3 py-2 text-xs text-[#8D3B2B]">
          Import error: {importError}
        </div>
      )}

      {/* Format Tabs */}
      <div className="flex flex-wrap border border-[#D9CFC0] bg-[#FAF7F2]">
        {ARTIFACTS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setArtifact(item)}
            className={`whitespace-nowrap shrink-0 border-r border-[#D9CFC0] px-3.5 py-2 font-mono text-[11px] transition-colors ${
              artifact === item ? 'bg-[#111110] text-[#FAF7F2]' : 'text-[#57524A] hover:bg-[#ECE5D8]'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Validation Status */}
      <div
        className={`flex items-center gap-2 border px-4 py-2.5 text-xs ${
          validation.ok
            ? 'border-[#D9CFC0] bg-[#F2F7F3] text-[#3B6244]'
            : 'border-[#8D3B2B] bg-[#FAF2F0] text-[#8D3B2B]'
        }`}
      >
        {validation.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
        <span>{validation.message}</span>
      </div>

      {/* Preview / Diff */}
      <div className="border border-[#D9CFC0] bg-[#111110] p-4">
        {!showDiff ? (
          <pre className="max-h-[560px] overflow-auto font-mono text-[12px] leading-relaxed text-[#F1EBE0]">
            {content}
          </pre>
        ) : (
          <div className="max-h-[560px] overflow-auto font-mono text-[12px] leading-relaxed">
            {diffLines.map((line, idx) => (
              <div
                key={idx}
                className={
                  line.type === 'added'
                    ? 'bg-[#213826] px-2 text-[#C8E6CE]'
                    : line.type === 'removed'
                      ? 'bg-[#3D1E1A] px-2 text-[#F2C2BA]'
                      : 'px-2 text-[#D9CFC0]'
                }
              >
                <span className="mr-3 inline-block w-3 opacity-60">
                  {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                </span>
                {line.text || ' '}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
