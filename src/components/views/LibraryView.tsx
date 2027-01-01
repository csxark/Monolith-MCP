import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ComponentsDrawer } from '../studio/ComponentsDrawer';

export const LibraryView: React.FC = () => {
  const { addNodeFromPayload, setActiveSection } = useWorkspace();

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F1EBE0]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9CFC0] bg-[#FAF7F2] px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#111110]">MCP Component Library</h1>
          <p className="mt-1 text-xs text-[#5C574F]">
            14 spec-aligned primitives and 27 AI-lab &amp; ecosystem server presets ready to place on your 3D topology.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('studio')}
          className="inline-flex items-center gap-1.5 bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#2A2825] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open 3D Studio
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="mx-auto min-h-0 w-full max-w-5xl flex-1 overflow-hidden bg-[#FAF7F2] border-x border-[#D9CFC0]">
        <ComponentsDrawer
          onAddComponent={(payload) => {
            addNodeFromPayload(payload);
            setActiveSection('studio');
          }}
        />
      </div>
    </div>
  );
};
