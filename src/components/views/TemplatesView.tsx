import React, { useMemo, useState } from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import { ARCHITECTURE_TEMPLATES } from '../../core/templates';
import { useWorkspace } from '../../context/WorkspaceContext';

export const TemplatesView: React.FC = () => {
  const { loadTemplate, setActiveSection } = useWorkspace();
  const [category, setCategory] = useState<string>('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(ARCHITECTURE_TEMPLATES.map((t) => t.category)))],
    [],
  );

  const visible = useMemo(
    () =>
      category === 'All'
        ? ARCHITECTURE_TEMPLATES
        : ARCHITECTURE_TEMPLATES.filter((t) => t.category === category),
    [category],
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            Reference Architectures
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Architecture Templates ({ARCHITECTURE_TEMPLATES.length})
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Load production-patterned MCP topologies directly into the 3D studio with prewired connections, example requests, and starter evaluation suites.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`whitespace-nowrap shrink-0 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
              category === cat
                ? 'border-[#111110] bg-[#111110] text-[#FAF7F2]'
                : 'border-[#D9CFC0] bg-[#FFFFFF] text-[#57524A] hover:bg-[#ECE5D8]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((tpl) => {
          const preview = tpl.create();
          return (
            <article
              key={tpl.id}
              className="flex flex-col justify-between gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
                    {tpl.category}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[10px] tabular-nums text-[#7D776D]">
                    <Layers className="h-3 w-3" />
                    {preview.nodes.length} nodes · {preview.links.length} links
                  </span>
                </div>
                <h2 className="mt-3 text-base font-medium text-[#111110]">{tpl.label}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57524A]">{tpl.summary}</p>

                <div className="mt-3 border-t border-[#E9E1D3] pt-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7D776D]">
                    Expected Flow
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-[#111110]">
                    {tpl.expectedFlow.map((step, i) => (
                      <React.Fragment key={step}>
                        <span>{step}</span>
                        {i < tpl.expectedFlow.length - 1 && (
                          <ArrowRight className="h-3 w-3 text-[#7D776D]" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E9E1D3] pt-3">
                <span className="font-mono text-[10px] tabular-nums text-[#7D776D]">
                  {tpl.exampleRequests.length} request(s) · {preview.evals.length} eval(s)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    loadTemplate(tpl.id);
                    setActiveSection('studio');
                  }}
                  className="whitespace-nowrap shrink-0 bg-[#111110] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#FAF7F2] hover:bg-[#2B2A27]"
                >
                  Load Editable Template
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
