import React, { useMemo, useState } from 'react';
import { GripVertical, Plus, Search, X } from 'lucide-react';
import { COMPONENT_CATALOG } from '../../core/catalog';
import type { ComponentCategory } from '../../core/types';
import type { DragPayload } from '../../scene/McpSceneCanvas';

interface ComponentsDrawerProps {
  onAddComponent: (payload: DragPayload) => void;
}

const CATEGORIES: Array<'All' | ComponentCategory> = ['All', 'Core', 'Primitives', 'Security', 'Operations'];

export const ComponentsDrawer: React.FC<ComponentsDrawerProps> = ({ onAddComponent }) => {
  const [category, setCategory] = useState<'All' | ComponentCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((tpl) => {
      const catMatch = category === 'All' || tpl.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      const inTitle =
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.specRef.toLowerCase().includes(q);
      const inVariant = tpl.variants?.some(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          (v.vendor?.toLowerCase().includes(q) ?? false),
      );
      return inTitle || Boolean(inVariant);
    });
  }, [category, query]);

  const totalVariants = useMemo(
    () => COMPONENT_CATALOG.reduce((acc, item) => acc + (item.variants?.length ?? 0), 0),
    [],
  );

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, payload: DragPayload) => {
    e.dataTransfer.setData('application/x-monolith-mcp', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E2D9C9] px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#111110]">MCP Component Library</p>
          <span className="font-mono text-[10px] tabular-nums text-[#8A7A63]">
            {COMPONENT_CATALOG.length} primitives · {totalVariants} presets
          </span>
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A7A63]" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search MCP components"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search GitHub, OAuth, Playwright, Vector…"
            className="w-full border border-[#D9CFC0] bg-[#FFFFFF] py-1.5 pr-7 pl-8 text-xs text-[#111110] placeholder:text-[#9B8E7A] focus:border-[#111110] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[#8A7A63] hover:text-[#111110] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex gap-0.5 overflow-x-auto bg-[#ECE5D8] p-0.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`flex-1 px-1.5 py-1 text-[10px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                category === cat ? 'bg-[#FFFFFF] text-[#111110]' : 'text-[#5C574F] hover:text-[#111110]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#8A7A63]">No MCP components match &ldquo;{query}&rdquo;.</p>
        ) : (
          filtered.map((tpl) => {
            const q = query.trim().toLowerCase();
            const matchingVariants =
              q && tpl.variants
                ? tpl.variants.filter(
                    (v) =>
                      v.name.toLowerCase().includes(q) ||
                      v.description.toLowerCase().includes(q) ||
                      (v.vendor?.toLowerCase().includes(q) ?? false),
                  )
                : tpl.variants;
            const visibleVariants = matchingVariants && matchingVariants.length > 0 ? matchingVariants : tpl.variants;

            return (
              <div key={tpl.kind} className="border border-[#D9CFC0] bg-[#FFFFFF]">
                <div
                  draggable
                  onDragStart={(e) => handleDragStart(e, { kind: tpl.kind })}
                  className="flex cursor-grab items-start gap-2.5 p-3 active:cursor-grabbing"
                >
                  <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-[#B8A890]" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-[#111110]">{tpl.title}</h3>
                      <button
                        type="button"
                        onClick={() => onAddComponent({ kind: tpl.kind })}
                        aria-label={`Add ${tpl.title}`}
                        className="inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-medium text-[#111110] transition-colors hover:border-[#111110] hover:bg-[#111110] hover:text-[#FAF7F2] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C574F]">{tpl.description}</p>
                    <p className="mt-1.5 font-mono text-[10px] text-[#8A7A63]">
                      {tpl.specRef} · {tpl.defaultConfig.transport} · {tpl.defaultConfig.baseLatencyMs}ms
                    </p>
                  </div>
                </div>

                {visibleVariants && visibleVariants.length > 0 && (
                  <div className="border-t border-[#ECE5D8] bg-[#FAF7F2] px-3 py-2">
                    <p className="text-[11px] font-medium text-[#5C574F]">
                      AI lab &amp; ecosystem servers ({visibleVariants.length})
                    </p>
                    <div className="mt-1.5 space-y-1">
                      {visibleVariants.map((variant) => {
                        const originalIndex = tpl.variants!.findIndex((orig) => orig.name === variant.name);
                        return (
                          <div
                            key={variant.name}
                            draggable
                            onDragStart={(e) => handleDragStart(e, { kind: tpl.kind, variantIndex: originalIndex })}
                            className="flex cursor-grab items-center justify-between gap-2 border border-[#E2D9C9] bg-[#FFFFFF] px-2.5 py-1.5 text-xs active:cursor-grabbing"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#111110]">{variant.name}</p>
                              <p className="truncate font-mono text-[10px] text-[#8A7A63]">
                                {variant.vendor ? `${variant.vendor} · ` : ''}
                                {variant.subtitle}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAddComponent({ kind: tpl.kind, variantIndex: originalIndex })}
                              aria-label={`Add ${variant.name}`}
                              className="text-[11px] font-medium text-[#5C574F] hover:text-[#111110] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              + Add
                            </button>
                          </div>
                        );
                      })}
                    </div>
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
