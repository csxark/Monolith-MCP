import React from 'react';
import type { HealthStatus, McpLink, McpNode, TopologyValidationReport } from '../../core/types';

interface Topology2DFallbackProps {
  nodes: McpNode[];
  links: McpLink[];
  validation: TopologyValidationReport;
  selectedNodeIds: string[];
  highlightedPath: string[];
  onSelectNode: (nodeId: string, additive?: boolean) => void;
  onToggleBreakpoint?: (linkId: string) => void;
}

const STATE_STROKE: Record<HealthStatus, string> = {
  healthy: '#3B6244',
  warning: '#9B6A1F',
  error: '#8D3B2B',
  inactive: '#9E9689',
};

export const Topology2DFallback: React.FC<Topology2DFallbackProps> = ({
  nodes,
  links,
  validation,
  selectedNodeIds,
  highlightedPath,
  onSelectNode,
  onToggleBreakpoint,
}) => {
  const width = 920;
  const height = 560;
  const mapX = (x: number) => width / 2 + x * 62;
  const mapY = (z: number) => height / 2 + z * 58;

  const activePairs = new Set<string>();
  for (let i = 0; i < highlightedPath.length - 1; i++) {
    activePairs.add(`${highlightedPath[i]}->${highlightedPath[i + 1]}`);
    activePairs.add(`${highlightedPath[i + 1]}->${highlightedPath[i]}`);
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div
      className="flex h-full w-full flex-col bg-[#F1EBE0] p-4"
      role="region"
      aria-label="Accessible 2D MCP topology schematic"
    >
      <div className="mb-2 flex items-center justify-between text-xs text-[#5C574F]">
        <span>2D Architectural Schematic (Keyboard &amp; Screen-Reader Friendly)</span>
        <span className="font-mono text-[11px] tabular-nums">
          {nodes.length} nodes · {links.length} links
        </span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-auto border border-[#D9CFC0] bg-[#FAF7F2]">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-full min-h-[380px] w-full min-w-[680px]">
          <defs>
            <pattern id="grid-2d" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#E8DFCF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill="url(#grid-2d)" />

          {links.map((link) => {
            const src = nodeMap.get(link.sourceId);
            const dst = nodeMap.get(link.targetId);
            if (!src || !dst) return null;
            const x1 = mapX(src.position.x);
            const y1 = mapY(src.position.z);
            const x2 = mapX(dst.position.x);
            const y2 = mapY(dst.position.z);
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const lState = validation.linkStates[link.id] ?? (link.enabled ? 'healthy' : 'inactive');
            const isHighlighted = activePairs.has(`${link.sourceId}->${link.targetId}`);
            return (
              <g key={link.id}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isHighlighted ? '#111110' : STATE_STROKE[lState]}
                  strokeWidth={isHighlighted ? 3 : 1.75}
                  strokeDasharray={!link.enabled ? '5 4' : link.breakpoint ? '6 3' : undefined}
                />
                <g
                  transform={`translate(${mx}, ${my})`}
                  onClick={() => onToggleBreakpoint?.(link.id)}
                  className={onToggleBreakpoint ? 'cursor-pointer' : ''}
                >
                  <rect
                    x={-28}
                    y={-10}
                    width={56}
                    height={20}
                    fill={link.breakpoint ? '#9B6A1F' : '#FFFFFF'}
                    stroke="#D9CFC0"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={link.breakpoint ? '#FFFFFF' : '#5C574F'}
                  >
                    {link.breakpoint ? 'BP' : link.label.slice(0, 8)}
                  </text>
                </g>
              </g>
            );
          })}

          {nodes.map((node) => {
            const cx = mapX(node.position.x);
            const cy = mapY(node.position.z);
            const selected = selectedNodeIds.includes(node.id);
            const nState = validation.nodeStates[node.id] ?? (node.enabled ? 'healthy' : 'inactive');
            return (
              <g
                key={node.id}
                transform={`translate(${cx - 64}, ${cy - 26})`}
                role="button"
                tabIndex={0}
                aria-label={`${node.name} (${node.kind}), status ${nState}`}
                onClick={(e) => onSelectNode(node.id, e.shiftKey)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNode(node.id, e.shiftKey);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  width={128}
                  height={52}
                  fill={selected ? '#111110' : '#FFFFFF'}
                  stroke={selected ? '#111110' : STATE_STROKE[nState]}
                  strokeWidth={selected ? 2.5 : 1.5}
                />
                <text
                  x={10}
                  y={20}
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill={selected ? '#FAF7F2' : '#111110'}
                >
                  {node.name.length > 16 ? `${node.name.slice(0, 15)}…` : node.name}
                </text>
                <text
                  x={10}
                  y={38}
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={selected ? '#D9CFC0' : '#8A7A63'}
                >
                  {node.kind} · {nState}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-[#5C574F]">
        <span>Healthy (green border)</span>
        <span>Warning (ochre border)</span>
        <span>Error (rust border)</span>
        <span>Inactive (dashed)</span>
        <span>Click any link label to toggle a debug breakpoint</span>
      </div>
    </div>
  );
};
