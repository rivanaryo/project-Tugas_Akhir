import { useMemo, useState } from 'react';
import { BarChart3, Layers, Ruler } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import type { RunProductionBreakdown } from '../../../types/clustering';
import { formatNumber, normalizeBreakdown, type NormalizedBreakdownRow } from '../utils/formatters';

interface ProductionBreakdownChartsProps {
  breakdown: RunProductionBreakdown | undefined;
}

const BAR_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#f97316',
  '#84cc16',
];

function SizeVerticalChart({ rows }: { rows: NormalizedBreakdownRow[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...rows.map((r) => r.value));

  if (rows.length === 0) {
    return (
      <div className="grid h-56 place-items-center rounded-xl border border-border/70 bg-surface-2/30 text-sm text-text">
        Data distribusi ukuran baju tidak tersedia.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid h-56 items-end gap-3 rounded-xl border border-border/70 bg-bg/60 px-4 pb-3 pt-6" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((row, idx) => {
          const heightPct = Math.max(6, (row.value / maxVal) * 100);
          const color = BAR_COLORS[idx % BAR_COLORS.length];
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={row.label}
              className="group relative flex h-full flex-col items-center justify-end gap-2"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span className="metric-number text-[11px] font-semibold text-text-h">
                {formatNumber(row.value)}
              </span>
              <div className="flex h-full w-full max-w-14 items-end justify-center">
                <div
                  className="w-full rounded-t-lg transition-all duration-300"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: color,
                    opacity: hoveredIdx !== null && !isHovered ? 0.55 : 0.92,
                    boxShadow: isHovered ? `0 0 18px ${color}55` : undefined,
                  }}
                />
              </div>
              <div className="text-center">
                <p className="text-xs font-semibold text-text-h">{row.label}</p>
                <p className="metric-number text-[10px] text-text">{row.percentage.toFixed(1)}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBreakdownBars({ rows }: { rows: NormalizedBreakdownRow[] }) {
  const maxVal = Math.max(1, ...rows.map((r) => r.value));

  if (rows.length === 0) {
    return (
      <div className="grid h-56 place-items-center rounded-xl border border-border/70 bg-surface-2/30 text-sm text-text">
        Data distribusi tidak tersedia.
      </div>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {rows.map((row, idx) => {
        const widthPct = Math.max(2, (row.value / maxVal) * 100);
        const color = BAR_COLORS[idx % BAR_COLORS.length];
        return (
          <div key={row.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-text-h">{row.label}</span>
              <span className="metric-number shrink-0 text-text">
                <strong className="text-text-h">{formatNumber(row.value)}</strong> pcs ·{' '}
                {row.percentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${widthPct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ProductionBreakdownCharts({ breakdown }: ProductionBreakdownChartsProps) {
  const [rightTab, setRightTab] = useState<'material' | 'category'>('material');

  const sizeRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_size, true),
    [breakdown?.by_size]
  );
  const materialRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_material, false),
    [breakdown?.by_material]
  );
  const categoryRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_category, false),
    [breakdown?.by_category]
  );

  const totalSizeQty = sizeRows.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Ruler className="h-5 w-5 text-accent" />
                Distribusi Kuantitas per Ukuran Baju
              </CardTitle>
              <CardDescription>
                Proporsi permintaan ukuran S, M, L, XL, XXL pada dataset terklaster.
              </CardDescription>
            </div>
            {totalSizeQty > 0 && (
              <span className="metric-number rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-semibold text-text-h">
                Total: {formatNumber(totalSizeQty)} pcs
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <SizeVerticalChart rows={sizeRows} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                {rightTab === 'material' ? (
                  <Layers className="h-5 w-5 text-accent" />
                ) : (
                  <BarChart3 className="h-5 w-5 text-accent" />
                )}
                Distribusi Material & Jenis Pakaian
              </CardTitle>
              <CardDescription>
                Komposisi kuantitas produksi berdasarkan bahan kain dan kategori pakaian.
              </CardDescription>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setRightTab('material')}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  rightTab === 'material'
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border bg-surface-2/60 text-text hover:text-text-h'
                }`}
              >
                Material ({materialRows.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('category')}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  rightTab === 'category'
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border bg-surface-2/60 text-text hover:text-text-h'
                }`}
              >
                Jenis Pakaian ({categoryRows.length})
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdownBars
            rows={rightTab === 'material' ? materialRows : categoryRows}
          />
        </CardContent>
      </Card>
    </div>
  );
}
