import { useMemo, useState } from 'react';
import { ScatterChart } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import type { ClusterAssignment, PcaExplainedVariance } from '../../../types/clustering';
import { formatNumber, formatRupiah, getClusterPalette } from '../utils/formatters';

interface PcaScatterChartProps {
  assignments: ClusterAssignment[];
  variance: PcaExplainedVariance | undefined;
  activeCluster: number | null;
  onToggleCluster: (clusterLabel: number | null) => void;
  onSelectAssignment?: (assignment: ClusterAssignment) => void;
}

const WIDTH = 680;
const HEIGHT = 360;
const PAD = { top: 20, right: 24, bottom: 44, left: 56 };

function computeBounds(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: -1, max: 1 };
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const delta = Math.abs(min) > 0 ? Math.abs(min) * 0.25 : 1;
    return { min: min - delta, max: max + delta };
  }
  const span = max - min;
  const padding = span * 0.12;
  min -= padding;
  max += padding;
  return { min, max };
}

function buildTicks(min: number, max: number, count = 5): number[] {
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, idx) => min + step * idx);
}

export function PcaScatterChart({
  assignments,
  variance,
  activeCluster,
  onToggleCluster,
  onSelectAssignment,
}: PcaScatterChartProps) {
  const [hovered, setHovered] = useState<{
    item: ClusterAssignment;
    xPct: number;
    yPct: number;
  } | null>(null);

  const clusters = useMemo(() => {
    const map = new Map<number, { label: number; name: string; count: number }>();
    for (const item of assignments) {
      const existing = map.get(item.cluster_label);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(item.cluster_label, {
          label: item.cluster_label,
          name: item.cluster_name,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label - b.label);
  }, [assignments]);

  const { xBounds, yBounds, xTicks, yTicks } = useMemo(() => {
    const xs = assignments.map((a) => a.pca_x).filter((n) => Number.isFinite(n));
    const ys = assignments.map((a) => a.pca_y).filter((n) => Number.isFinite(n));
    const xb = computeBounds(xs);
    const yb = computeBounds(ys);
    return {
      xBounds: xb,
      yBounds: yb,
      xTicks: buildTicks(xb.min, xb.max, 5),
      yTicks: buildTicks(yb.min, yb.max, 5),
    };
  }, [assignments]);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const toX = (val: number) =>
    PAD.left + ((val - xBounds.min) / (xBounds.max - xBounds.min)) * plotW;
  const toY = (val: number) =>
    PAD.top + plotH - ((val - yBounds.min) / (yBounds.max - yBounds.min)) * plotH;

  const zeroX = xBounds.min <= 0 && xBounds.max >= 0 ? toX(0) : null;
  const zeroY = yBounds.min <= 0 && yBounds.max >= 0 ? toY(0) : null;

  const pc1Pct = variance ? `${(variance.pc1 * (variance.pc1 <= 1 ? 100 : 1)).toFixed(1)}%` : '—';
  const pc2Pct = variance ? `${(variance.pc2 * (variance.pc2 <= 1 ? 100 : 1)).toFixed(1)}%` : '—';
  const totalPct = variance
    ? `${(variance.total * (variance.total <= 1 ? 100 : 1)).toFixed(1)}%`
    : '—';

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ScatterChart className="h-5 w-5 text-accent" />
              Proyeksi PCA 2D Klaster
            </CardTitle>
            <CardDescription>
              Pemetaan sebaran entitas ke bidang Principal Component 1 & 2 (hover titik untuk detail, klik untuk drill-down).
            </CardDescription>
          </div>
          {variance && (
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="info">PC1: {pc1Pct}</Badge>
              <Badge variant="info">PC2: {pc2Pct}</Badge>
              <Badge variant="default">Total Varians: {totalPct}</Badge>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        {clusters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleCluster(null)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                activeCluster === null
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-border bg-surface-2/60 text-text hover:text-text-h'
              }`}
            >
              Semua ({assignments.length})
            </button>
            {clusters.map((c) => {
              const palette = getClusterPalette(c.label);
              const isSelected = activeCluster === c.label;
              return (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => onToggleCluster(isSelected ? null : c.label)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-accent bg-surface-2 text-text-h ring-1 ring-accent/40'
                      : 'border-border bg-surface-2/40 text-text hover:text-text-h'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: palette.stroke }}
                  />
                  <span>{c.name}</span>
                  <span className="opacity-70">({c.count})</span>
                </button>
              );
            })}
          </div>
        )}

        {assignments.length === 0 ? (
          <div className="grid h-72 place-items-center rounded-xl border border-border/70 bg-surface-2/30 text-sm text-text">
            Belum ada titik PCA untuk ditampilkan.
          </div>
        ) : (
          <div className="relative w-full rounded-xl border border-border/70 bg-bg/70 p-2">
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label="Scatterplot Proyeksi PCA 2D"
              onMouseLeave={() => setHovered(null)}
            >
              {/* Grid lines */}
              {xTicks.map((tick, idx) => {
                const x = toX(tick);
                return (
                  <g key={`x-${idx}`}>
                    <line
                      x1={x}
                      y1={PAD.top}
                      x2={x}
                      y2={PAD.top + plotH}
                      stroke="rgba(148, 163, 184, 0.1)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={x}
                      y={HEIGHT - 22}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {yTicks.map((tick, idx) => {
                const y = toY(tick);
                return (
                  <g key={`y-${idx}`}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={PAD.left + plotW}
                      y2={y}
                      stroke="rgba(148, 163, 184, 0.1)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Zero reference axes */}
              {zeroX !== null && (
                <line
                  x1={zeroX}
                  y1={PAD.top}
                  x2={zeroX}
                  y2={PAD.top + plotH}
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth={1}
                />
              )}
              {zeroY !== null && (
                <line
                  x1={PAD.left}
                  y1={zeroY}
                  x2={PAD.left + plotW}
                  y2={zeroY}
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth={1}
                />
              )}

              {/* Axis frame */}
              <rect
                x={PAD.left}
                y={PAD.top}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="rgba(148, 163, 184, 0.2)"
              />

              {/* Axis labels */}
              <text
                x={PAD.left + plotW / 2}
                y={HEIGHT - 5}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="11"
                fontWeight="600"
              >
                PC1 ({pc1Pct})
              </text>
              <text
                x={16}
                y={PAD.top + plotH / 2}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="11"
                fontWeight="600"
                transform={`rotate(-90 16 ${PAD.top + plotH / 2})`}
              >
                PC2 ({pc2Pct})
              </text>

              {/* Scatter points */}
              {assignments.map((item) => {
                const cx = toX(item.pca_x);
                const cy = toY(item.pca_y);
                const palette = getClusterPalette(item.cluster_label);
                const isDimmed =
                  activeCluster !== null && item.cluster_label !== activeCluster;
                const isHovered = hovered?.item.entity_id === item.entity_id;

                return (
                  <g
                    key={`${item.entity_id}-${item.cluster_label}`}
                    className={onSelectAssignment ? 'cursor-pointer' : ''}
                    onMouseEnter={() =>
                      setHovered({
                        item,
                        xPct: (cx / WIDTH) * 100,
                        yPct: (cy / HEIGHT) * 100,
                      })
                    }
                    onClick={() => onSelectAssignment?.(item)}
                  >
                    {isHovered && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={11}
                        fill={palette.fill}
                        stroke={palette.stroke}
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6.5 : 5}
                      fill={palette.stroke}
                      fillOpacity={isDimmed ? 0.16 : 0.85}
                      stroke="#090d16"
                      strokeWidth={1.2}
                    />
                  </g>
                );
              })}
            </svg>

            {hovered && (
              <div
                className="pointer-events-none absolute z-20 w-64 rounded-xl border border-border bg-surface-1/95 p-3 text-xs shadow-default backdrop-blur-md"
                style={{
                  left: hovered.xPct > 60 ? undefined : `${Math.min(hovered.xPct + 2, 70)}%`,
                  right: hovered.xPct > 60 ? `${Math.min(100 - hovered.xPct + 2, 70)}%` : undefined,
                  top: hovered.yPct > 62 ? undefined : `${Math.max(hovered.yPct - 4, 4)}%`,
                  bottom: hovered.yPct > 62 ? `${Math.max(100 - hovered.yPct - 4, 6)}%` : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-text-h">{hovered.item.entity_name}</p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${getClusterPalette(hovered.item.cluster_label).badgeClass}`}
                  >
                    {hovered.item.cluster_name}
                  </span>
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-text">
                  {hovered.item.wilayah && (
                    <div className="flex justify-between gap-2">
                      <span>Wilayah:</span>
                      <span className="font-medium text-text-h">{hovered.item.wilayah}</span>
                    </div>
                  )}
                  {hovered.item.jenjang && (
                    <div className="flex justify-between gap-2">
                      <span>Jenjang:</span>
                      <span className="font-medium text-text-h">{hovered.item.jenjang}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span>Grand Total:</span>
                    <span className="metric-number font-semibold text-text-h">
                      {formatRupiah(hovered.item.grand_total)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Total Item:</span>
                    <span className="metric-number font-semibold text-text-h">
                      {formatNumber(hovered.item.total_item)} pcs
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-border/60 pt-1 text-[10px] text-text/80">
                    <span>PCA:</span>
                    <span className="font-mono">
                      ({hovered.item.pca_x.toFixed(2)}, {hovered.item.pca_y.toFixed(2)})
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
