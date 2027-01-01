import React, { useState } from 'react';
import {
  Copy,
  Download,
  History,
  Menu,
  Plus,
  Redo2,
  Save,
  Undo2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { localStorageAdapter } from '../../core/storage';
import type { AppSection } from '../../core/types';

const SECTION_TITLES: Record<AppSection, string> = {
  overview: 'Overview',
  studio: '3D Studio',
  library: 'Component Library',
  requests: 'Request Playground',
  debugging: 'Debugging Workbench',
  evals: 'Evaluation Engine',
  observability: 'Observability Dashboard',
  security: 'Security Center',
  registry: 'Server Registry',
  templates: 'Architecture Templates',
  export: 'Export Center',
  docs: 'Documentation',
};

export const TopWorkspaceBar: React.FC = () => {
  const {
    state,
    activeWorkspace,
    activeProject,
    activeSection,
    setMobileNavOpen,
    canUndo,
    canRedo,
    undo,
    redo,
    switchWorkspace,
    createWorkspace,
    switchProject,
    createProject,
    duplicateActiveProject,
    saveVersionSnapshot,
    restoreVersionSnapshot,
    importPlatformBundle,
    showNotice,
  } = useWorkspace();

  const [menuOpen, setMenuOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [snapLabel, setSnapLabel] = useState('');

  const savedTime = new Date(state.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handleExportProject = () => {
    const blob = new Blob([localStorageAdapter.exportBundle(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monolith-workspace-${activeProject.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported workspace JSON bundle.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => {
      const res = localStorageAdapter.importBundle(raw);
      if (res.ok) importPlatformBundle(res.state);
      else showNotice(`Import failed: ${res.error}`);
    });
    e.target.value = '';
  };

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#D9CFC0] bg-[#FAF7F2] px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#111110] hover:bg-[#ECE5D8] lg:hidden cursor-pointer"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span className="hidden truncate text-[#8A7A63] sm:inline">{activeWorkspace.name}</span>
          <span className="hidden text-[#C4B69F] sm:inline" aria-hidden="true">/</span>
          <span className="truncate font-semibold text-[#111110]">{activeProject.name}</span>
          <span className="text-[#C4B69F]" aria-hidden="true">/</span>
          <span className="truncate text-[#5C574F]">{SECTION_TITLES[activeSection]}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden font-mono text-[10px] tabular-nums text-[#8A7A63] xl:inline whitespace-nowrap">
          Saved {savedTime} · Hybrid (Sim / Live Proxy)
        </span>

        <div className="flex items-center gap-0.5 border border-[#D9CFC0] bg-[#FFFFFF] p-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="p-1 text-[#111110] hover:bg-[#ECE5D8] disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="p-1 text-[#111110] hover:bg-[#ECE5D8] disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#ECE5D8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Projects</span>
        </button>
      </div>

      {/* Lightweight Workspace & Version Manager Popover */}
      {menuOpen && (
        <div className="absolute top-14 right-4 z-50 w-[340px] max-w-[92vw] border border-[#D9CFC0] bg-[#FAF7F2] p-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-[#E2D9C9] pb-2">
            <h2 className="text-xs font-semibold text-[#111110]">Workspaces &amp; Versions</h2>
            <button type="button" onClick={() => setMenuOpen(false)} className="text-xs text-[#5C574F] hover:text-[#111110] cursor-pointer">
              Close
            </button>
          </div>

          <div className="mt-3 space-y-3 text-xs">
            <div>
              <label className="text-[11px] font-medium text-[#5C574F]">Workspace</label>
              <select
                value={activeWorkspace.id}
                onChange={(e) => switchWorkspace(e.target.value)}
                className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 text-xs text-[#111110]"
              >
                {state.workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>{ws.name} ({ws.projects.length})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#5C574F]">Active Project</label>
              <select
                value={activeProject.id}
                onChange={(e) => switchProject(e.target.value)}
                className="mt-1 w-full border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1.5 text-xs text-[#111110]"
              >
                {activeWorkspace.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New project or workspace name"
                className="min-w-0 flex-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newName.trim()) return;
                  createProject(newName);
                  setNewName('');
                }}
                title="New project"
                className="inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" /> Project
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newName.trim()) return;
                  createWorkspace(newName);
                  setNewName('');
                }}
                title="New workspace"
                className="border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer"
              >
                WS
              </button>
            </div>

            <div className="flex items-center gap-1.5 border-t border-[#E2D9C9] pt-2.5">
              <button
                type="button"
                onClick={duplicateActiveProject}
                className="inline-flex flex-1 items-center justify-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] py-1.5 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" /> Duplicate
              </button>
              <button
                type="button"
                onClick={handleExportProject}
                className="inline-flex flex-1 items-center justify-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] py-1.5 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer"
              >
                <Download className="h-3 w-3" aria-hidden="true" /> Export
              </button>
              <label className="inline-flex flex-1 items-center justify-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] py-1.5 text-[11px] font-medium hover:bg-[#ECE5D8] cursor-pointer">
                <Upload className="h-3 w-3" aria-hidden="true" /> Import
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>

            <div className="border-t border-[#E2D9C9] pt-2.5">
              <p className="text-[11px] font-medium text-[#5C574F]">Snapshots ({activeProject.versions.length})</p>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  type="text"
                  value={snapLabel}
                  onChange={(e) => setSnapLabel(e.target.value)}
                  placeholder="Snapshot label (e.g. v2.1)"
                  className="min-w-0 flex-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveVersionSnapshot(snapLabel);
                    setSnapLabel('');
                  }}
                  className="inline-flex items-center gap-1 bg-[#111110] px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2] cursor-pointer"
                >
                  <Save className="h-3 w-3" aria-hidden="true" /> Save
                </button>
              </div>
              <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">
                {activeProject.versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between border border-[#E2D9C9] bg-[#FFFFFF] px-2 py-1 text-[11px]">
                    <span className="truncate font-medium text-[#111110]">{v.label}</span>
                    <button
                      type="button"
                      onClick={() => restoreVersionSnapshot(v.id)}
                      className="text-[10px] font-medium text-[#5C574F] hover:text-[#111110] cursor-pointer whitespace-nowrap"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E2D9C9] pt-2">
              <p className="text-[11px] font-medium text-[#5C574F]">Recent Activity</p>
              <div className="mt-1 max-h-20 space-y-0.5 overflow-y-auto text-[10px] text-[#8A7A63]">
                {activeProject.activity.slice(0, 6).map((a) => (
                  <p key={a.id} className="truncate">{a.message}</p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
