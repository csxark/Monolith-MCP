import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { SidebarRail } from './components/shell/SidebarRail';
import { TopWorkspaceBar } from './components/shell/TopWorkspaceBar';
import { DebuggingView } from './components/views/DebuggingView';
import { DocsView } from './components/views/DocsView';
import { EvaluationsView } from './components/views/EvaluationsView';
import { ExportView } from './components/views/ExportView';
import { LibraryView } from './components/views/LibraryView';
import { ObservabilityView } from './components/views/ObservabilityView';
import { RegistryView } from './components/views/RegistryView';
import { RequestsView } from './components/views/RequestsView';
import { SecurityView } from './components/views/SecurityView';
import { StudioView } from './components/views/StudioView';
import { TemplatesView } from './components/views/TemplatesView';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';

const AppShell: React.FC = () => {
  const { activeSection, setActiveSection, loadTemplate, notice } = useWorkspace();

  const handleOpenPlayground = (presetId?: string) => {
    if (presetId) loadTemplate(presetId);
    setActiveSection('studio');
    window.scrollTo({ top: 0 });
  };

  if (activeSection === 'overview') {
    return (
      <>
        <LandingPage onOpenPlayground={handleOpenPlayground} />
        {notice && (
          <div className="fixed right-5 bottom-5 z-50 border border-[#111110] bg-[#111110] px-4 py-2 font-mono text-[11px] text-[#FAF7F2] shadow-lg">
            {notice}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F1EBE0] text-[#111110]">
      <SidebarRail />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopWorkspaceBar />
        <main className={`min-h-0 flex-1 ${activeSection === 'studio' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {activeSection === 'studio' && <StudioView />}
          {activeSection === 'library' && <LibraryView />}
          {activeSection === 'requests' && <RequestsView />}
          {activeSection === 'debugging' && <DebuggingView />}
          {activeSection === 'evals' && <EvaluationsView />}
          {activeSection === 'observability' && <ObservabilityView />}
          {activeSection === 'security' && <SecurityView />}
          {activeSection === 'registry' && <RegistryView />}
          {activeSection === 'templates' && <TemplatesView />}
          {activeSection === 'export' && <ExportView />}
          {activeSection === 'docs' && <DocsView />}
        </main>
      </div>
      {notice && (
        <div className="fixed right-5 bottom-5 z-50 border border-[#111110] bg-[#111110] px-4 py-2 font-mono text-[11px] text-[#FAF7F2] shadow-lg">
          {notice}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <AppShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
