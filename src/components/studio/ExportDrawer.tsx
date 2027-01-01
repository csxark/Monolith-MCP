import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import {
  generateMcpClientJson,
  generateTypeScriptServer,
  generateYamlManifest,
  parseTopologyJson,
  serializeTopology,
} from '../../core/exporters';
import type { McpTopology } from '../../core/types';

interface ExportDrawerProps {
  topology: McpTopology;
  onImportTopology: (topology: McpTopology) => void;
}

type ExportFormat = 'mcp-json' | 'server-ts' | 'manifest-yaml' | 'topology-json';

const FORMAT_META: Record<ExportFormat, { label: string; filename: string; mime: string }> = {
  'mcp-json': { label: 'mcp.json', filename: 'mcp.json', mime: 'application/json' },
  'server-ts': { label: 'server.ts', filename: 'server.ts', mime: 'text/typescript' },
  'manifest-yaml': { label: 'manifest.yaml', filename: 'manifest.yaml', mime: 'text/yaml' },
  'topology-json': { label: 'topology.json', filename: 'topology.json', mime: 'application/json' },
};

export const ExportDrawer: React.FC<ExportDrawerProps> = ({ topology, onImportTopology }) => {
  const [format, setFormat] = useState<ExportFormat>('mcp-json');
  const [copied, setCopied] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const output = useMemo(() => {
    if (format === 'mcp-json') return generateMcpClientJson(topology);
    if (format === 'server-ts') return generateTypeScriptServer(topology);
    if (format === 'manifest-yaml') return generateYamlManifest(topology);
    return serializeTopology(topology);
  }, [format, topology]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const meta = FORMAT_META[format];
    const blob = new Blob([output], { type: meta.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = meta.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    const parsed = parseTopologyJson(importText);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setImportError(null);
    onImportTopology(parsed.topology);
    setShowImport(false);
    setImportText('');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E2D9C9] p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#111110]">Export &amp; Import Config</h3>
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Import
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1 bg-[#ECE5D8] p-1">
          {(Object.keys(FORMAT_META) as ExportFormat[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFormat(key)}
              className={`px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                format === key ? 'bg-[#FFFFFF] font-semibold text-[#111110]' : 'text-[#5C574F] hover:text-[#111110]'
              }`}
            >
              {FORMAT_META[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden p-4">
        {showImport ? (
          <div className="flex flex-1 flex-col space-y-3">
            <p className="text-xs text-[#5C574F]">
              Paste a previously exported <span className="font-mono">topology.json</span> snapshot to restore nodes,
              links, and eval suites.
            </p>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"name":"My Cluster","nodes":[...],"links":[...]}'
              className="flex-1 resize-none border border-[#D9CFC0] bg-[#FFFFFF] p-3 font-mono text-[11px] text-[#111110]"
            />
            {importError && <p className="text-xs font-medium text-[#8D3B2B]">{importError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="border border-[#D9CFC0] px-3 py-1.5 text-xs text-[#5C574F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="bg-[#111110] px-3 py-1.5 text-xs font-medium text-[#FAF7F2] cursor-pointer"
              >
                Load Topology
              </button>
            </div>
          </div>
        ) : (
          <>
            <pre className="flex-1 overflow-auto border border-[#2A2825] bg-[#141311] p-3.5 font-mono text-[11px] leading-relaxed text-[#EDE7DC]">
              {output}
            </pre>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 border border-[#D9CFC0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-1.5 bg-[#111110] px-3 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#2A2825] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
