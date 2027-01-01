import React from 'react';
import {
  Activity,
  BookOpen,
  Box,
  Bug,
  ClipboardCheck,
  Code2,
  Database,
  Home,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  PlusSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { AppSection } from '../../core/types';

interface NavGroup {
  label: string;
  items: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Studio',
    items: [
      { id: 'overview', label: 'Overview', icon: Home },
      { id: 'studio', label: '3D Studio', icon: Box },
      { id: 'library', label: 'Component Library', icon: PlusSquare },
    ],
  },
  {
    label: 'Build & Debug',
    items: [
      { id: 'requests', label: 'Request Playground', icon: Send },
      { id: 'debugging', label: 'Debugging', icon: Bug },
    ],
  },
  {
    label: 'Assure & Secure',
    items: [
      { id: 'evals', label: 'Evaluations', icon: ClipboardCheck },
      { id: 'observability', label: 'Observability', icon: Activity },
      { id: 'security', label: 'Security Center', icon: ShieldCheck },
    ],
  },
  {
    label: 'Ship & Learn',
    items: [
      { id: 'registry', label: 'Server Registry', icon: Database },
      { id: 'templates', label: 'Architecture Templates', icon: LayoutGrid },
      { id: 'export', label: 'Export Center', icon: Code2 },
      { id: 'docs', label: 'Documentation', icon: BookOpen },
    ],
  },
];

export const SidebarRail: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    validation,
    spans,
  } = useWorkspace();

  const issueCount = validation.issues.length;

  const renderContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-[#FAF7F2] text-[#111110]">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#D9CFC0] px-3">
        {!collapsed && (
          <button
            type="button"
            onClick={() => {
              setActiveSection('overview');
              if (isMobile) setMobileNavOpen(false);
            }}
            className="text-sm font-semibold tracking-tight text-[#111110] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Monolith MCP
          </button>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="border border-[#D9CFC0] bg-[#FFFFFF] p-1.5 text-[#111110] hover:bg-[#ECE5D8] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="mx-auto flex items-center justify-center p-1.5 text-[#5C574F] hover:bg-[#ECE5D8] hover:text-[#111110] cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" /> : <PanelLeftClose className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>

      {/* Grouped 12-Section Links */}
      <nav aria-label="Platform sections" className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#8A7A63] whitespace-nowrap">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const meta =
                  item.id === 'studio' && issueCount > 0
                    ? String(issueCount)
                    : item.id === 'observability' && spans.length > 0
                      ? String(spans.length)
                      : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      if (isMobile) setMobileNavOpen(false);
                    }}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#111110] text-[#FAF7F2]'
                        : 'text-[#5C574F] hover:bg-[#ECE5D8] hover:text-[#111110]'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>}
                    {!collapsed && meta && (
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? 'text-[#D9CFC0]' : 'text-[#8A7A63]'
                        }`}
                      >
                        {meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Quiet Footer Summary */}
      {!collapsed && (
        <div className="shrink-0 border-t border-[#D9CFC0] px-3.5 py-2.5 text-[11px] text-[#8A7A63]">
          <p className="truncate font-medium text-[#5C574F]">Local Storage · Cloud-Ready</p>
          <p className="font-mono text-[10px] tabular-nums">
            {issueCount === 0 ? 'Topology valid' : `${issueCount} validation note${issueCount === 1 ? '' : 's'}`}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        className={`hidden shrink-0 border-r border-[#D9CFC0] transition-[width] duration-150 lg:block ${
          sidebarCollapsed ? 'w-14' : 'w-[240px]'
        }`}
      >
        {renderContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-[#111110]/40"
          />
          <aside className="absolute inset-y-0 left-0 w-[260px] border-r border-[#D9CFC0]">
            {renderContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
