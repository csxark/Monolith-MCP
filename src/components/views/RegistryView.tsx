import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { buildBaseRegistryEntries, validateCustomRegistryEntry } from '../../core/registryData';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { RegistryEntry, RegistryTrust } from '../../core/types';

export const RegistryView: React.FC = () => {
  const {
    state,
    addNodeFromPayload,
    addCustomRegistryEntry,
    deleteCustomRegistryEntry,
    setActiveSection,
    showNotice,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [transportFilter, setTransportFilter] = useState('all');
  const [authFilter, setAuthFilter] = useState('all');
  const [trustFilter, setTrustFilter] = useState<'all' | RegistryTrust>('all');
  const [selectedEntry, setSelectedEntry] = useState<RegistryEntry | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState(
    JSON.stringify(
      {
        name: 'Internal Billing MCP',
        kind: 'tool',
        category: 'Primitives',
        vendor: 'Internal Team',
        transport: 'streamable-http',
        authType: 'oauth2.1-pkce',
        description: 'Custom read-only invoice lookup tool.',
        configExample: { transport: 'streamable-http', url: 'https://mcp.example.com/billing' },
      },
      null,
      2,
    ),
  );
  const [importError, setImportError] = useState<string | null>(null);

  const allEntries = useMemo(
    () => [...state.customRegistry, ...buildBaseRegistryEntries()],
    [state.customRegistry],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (transportFilter !== 'all' && entry.transport !== transportFilter) return false;
      if (authFilter !== 'all' && entry.authType !== authFilter) return false;
      if (trustFilter !== 'all' && entry.trust !== trustFilter) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.vendor.toLowerCase().includes(q) ||
        entry.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [allEntries, query, transportFilter, authFilter, trustFilter]);

  const handleImport = () => {
    const res = validateCustomRegistryEntry(importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    addCustomRegistryEntry(res.entry);
    setImportOpen(false);
    setSelectedEntry(res.entry);
  };

  const handleDuplicate = (entry: RegistryEntry) => {
    const copy: RegistryEntry = {
      ...structuredClone(entry),
      id: `reg-custom-${Date.now()}`,
      name: `${entry.name} (Private)`,
      trust: 'community-unverified',
      isCustom: true,
    };
    addCustomRegistryEntry(copy);
  };

  const exportEntry = (entry: RegistryEntry) => {
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${entry.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const trustBadge = (trust: RegistryTrust) => {
    if (trust === 'spec-reference') return 'SPEC REFERENCE';
    if (trust === 'verified-vendor') return 'VERIFIED VENDOR';
    return 'UNVERIFIED CUSTOM';
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Ecosystem Catalog
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            MCP Server Registry
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Browse {allEntries.length} spec-aligned primitives, vendor servers, and custom imports with honest trust classifications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2]"
        >
          <Upload className="h-3.5 w-3.5" />
          Import Custom JSON
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 border border-[#D9CFC0] bg-[#FFFFFF] p-4">
        <label className="relative flex min-w-[220px] flex-1 items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#7D776D]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search servers, vendors, or capabilities..."
            className="w-full border border-[#D9CFC0] bg-[#FAF7F2] py-1.5 pl-8 pr-3 text-xs text-[#111110] outline-none focus:border-[#111110]"
          />
        </label>
        <select
          value={transportFilter}
          onChange={(e) => setTransportFilter(e.target.value)}
          className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
        >
          <option value="all">All Transports</option>
          <option value="stdio">stdio</option>
          <option value="streamable-http">streamable-http</option>
          <option value="sse">sse</option>
        </select>
        <select
          value={authFilter}
          onChange={(e) => setAuthFilter(e.target.value)}
          className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
        >
          <option value="all">All Auth</option>
          <option value="none">none</option>
          <option value="oauth2.1-pkce">oauth2.1-pkce</option>
        </select>
        <select
          value={trustFilter}
          onChange={(e) => setTrustFilter(e.target.value as 'all' | RegistryTrust)}
          className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
        >
          <option value="all">All Trust Levels</option>
          <option value="spec-reference">Spec Reference</option>
          <option value="verified-vendor">Verified Vendor</option>
          <option value="community-unverified">Unverified Custom</option>
        </select>
      </div>

      {/* Grid + Detail Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
          {filtered.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setSelectedEntry(entry)}
              className={`flex flex-col justify-between gap-3 border p-4 text-left transition-colors ${
                selectedEntry?.id === entry.id
                  ? 'border-[#111110] bg-[#ECE5D8]'
                  : 'border-[#D9CFC0] bg-[#FFFFFF] hover:bg-[#FAF7F2]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-[#111110]">{entry.name}</div>
                  <span
                    className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] ${
                      entry.trust === 'community-unverified'
                        ? 'border-[#9B6A1F] bg-[#FAF5EA] text-[#9B6A1F]'
                        : 'border-[#D9CFC0] bg-[#F1EBE0] text-[#57524A]'
                    }`}
                  >
                    {trustBadge(entry.trust)}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-[#7D776D]">
                  {entry.vendor} · {entry.transport} · {entry.category}
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-[#57524A]">{entry.description}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {entry.capabilities.slice(0, 3).map((cap) => (
                  <span key={cap} className="border border-[#E9E1D3] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-[10px] text-[#57524A]">
                    {cap}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>

        <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-4 lg:self-start">
          {!selectedEntry ? (
            <p className="py-12 text-center text-xs text-[#7D776D]">
              Select any server entry to inspect install commands, compatibility, and configuration JSON.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="border-b border-[#E9E1D3] pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">
                  {trustBadge(selectedEntry.trust)} · v{selectedEntry.version}
                </span>
                <h2 className="mt-1 text-lg font-medium text-[#111110]">{selectedEntry.name}</h2>
                <p className="mt-1 text-xs text-[#57524A]">{selectedEntry.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                <div className="border border-[#E9E1D3] bg-[#FAF7F2] p-2">
                  <div className="text-[#7D776D]">TRANSPORT</div>
                  <div className="mt-0.5 text-[#111110]">{selectedEntry.transport}</div>
                </div>
                <div className="border border-[#E9E1D3] bg-[#FAF7F2] p-2">
                  <div className="text-[#7D776D]">AUTH</div>
                  <div className="mt-0.5 text-[#111110]">{selectedEntry.authType}</div>
                </div>
              </div>

              <div>
                <span className="font-mono text-[10px] uppercase text-[#7D776D]">Install Command</span>
                <pre className="mt-1 overflow-auto border border-[#E9E1D3] bg-[#FAF7F2] p-2.5 font-mono text-[11px] text-[#111110]">
                  {selectedEntry.installCommand}
                </pre>
              </div>

              <div>
                <span className="font-mono text-[10px] uppercase text-[#7D776D]">Configuration Example</span>
                <pre className="mt-1 max-h-40 overflow-auto border border-[#E9E1D3] bg-[#111110] p-2.5 font-mono text-[10px] text-[#F1EBE0]">
                  {JSON.stringify(selectedEntry.configExample, null, 2)}
                </pre>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    addNodeFromPayload({ kind: selectedEntry.kind, customEntry: selectedEntry });
                    setActiveSection('studio');
                  }}
                  className="flex items-center justify-center gap-2 bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add to 3D Studio
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(selectedEntry)}
                    className="flex items-center justify-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                  >
                    <Copy className="h-3 w-3" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportEntry(selectedEntry);
                      showNotice('Exported server JSON.');
                    }}
                    className="flex items-center justify-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-1.5 font-mono text-[10px] uppercase text-[#111110] hover:bg-[#ECE5D8]"
                  >
                    <Download className="h-3 w-3" /> Export
                  </button>
                </div>
                {selectedEntry.isCustom && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteCustomRegistryEntry(selectedEntry.id);
                      setSelectedEntry(null);
                    }}
                    className="flex items-center justify-center gap-1 border border-[#8D3B2B] bg-[#FAF2F0] px-2 py-1.5 font-mono text-[10px] uppercase text-[#8D3B2B]"
                  >
                    <Trash2 className="h-3 w-3" /> Remove Custom Entry
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg border border-[#111110] bg-[#FFFFFF] p-5">
            <div className="flex items-center justify-between border-b border-[#E9E1D3] pb-3">
              <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#111110]">
                Import Custom MCP Server JSON
              </h2>
              <button type="button" onClick={() => setImportOpen(false)} aria-label="Close modal">
                <X className="h-4 w-4 text-[#57524A]" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[#57524A]">
              Imported entries are automatically tagged <strong className="font-medium text-[#9B6A1F]">UNVERIFIED CUSTOM</strong> until audited.
            </p>
            <textarea
              rows={10}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="mt-3 w-full border border-[#D9CFC0] bg-[#FAF7F2] p-3 font-mono text-xs text-[#111110]"
            />
            {importError && (
              <p className="mt-2 text-xs text-[#8D3B2B]">{importError}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="border border-[#D9CFC0] px-4 py-2 font-mono text-[11px] uppercase text-[#57524A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase text-[#FAF7F2]"
              >
                Validate &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
