import { useMemo, useState } from 'react';
import { TrendingDown } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import type { ElbowCurvePoint } from '../../../types/clustering';
import { formatDecimal, formatNumber } from '../utils/formatters';

interface ElbowCurveChartProps {
  elbowCurve: ElbowCurvePoint[];
  optimalK: number;
}

type ElbowMetricKey = 'sse' | 'silhouette' | 'dbi' | 'chi';

const METRIC_META: Record<
  ElbowMetricKey,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  sse: {
    label: 'SSE / WCSS',
    shortLabel: 'SSE (Inertia)',
    color: '#3b82f6',
    description: 'Penurunan Within-Cluster Sum of Squares untuk menentukan titik siku (K optimal).',
  },
  silhouette: {
    label: 'Silhouette',
    shortLabel: 'Silhouette Score',
    color: '#10b981',
    description: 'Skor separasi antar klaster di setiap nilai K (puncak tertinggi lebih baik).',
  },
  dbi: {
    label: 'DBI',
    shortLabel: 'Davies-Bouldin',
    color: '#f59e0b',
    description: 'Rasio kemiripan antar klaster (nilai terendah lebih baik).',
  },
  chi: {
    label: 'CHI',
    shortLabel: 'Calinski-Harabasz',
    color: '#8b5cf6',
    description: 'Indeks rasio varians antar-klaster vs dalam-klaster (lebih tinggi lebih baik).',
  },
};

const WIDTH = 560;
const HEIGHT = 320;
const PAD = { top: 24, right: 24, bottom: 42, left: 68 };

function formatAxisCompact(value: number, metric: ElbowMetricKey): string {
  if (metric === 'silhouette' || metric === 'dbi') return value.toFixed(2);
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(0);
}

export function ElbowCurveChart({ elbowCurve, optimalK }: ElbowCurveChartProps) {
  const [metric, setMetric] = useState<ElbowMetricKey>('sse');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sortedPoints = useMemo(
    () => [...elbowCurve].sort((a, b) => a.k - b.k),
    [elbowCurve]
  );

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const { yMin, yMax, yTicks } = useMemo(() => {
    if (sortedPoints.length === 0) {
      return { yMin: 0, yMax: 1, yTicks: [0, 0.5, 1] };
    }
    const vals = sortedPoints.map((pt) => pt[metric]);
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (min === max) {
      min = min - 1;
      max = max + 1;
    } else {
      const pad = (max - min) * 0.14;
      min = metric === 'sse' || metric === 'chi' ? Math.max(0, min - pad * 0.4) : min - pad;
      max = max + pad;
    }
    const ticks = Array.from({ length: 5 }, (_, i) => min + ((max - min) / 4) * i);
    return { yMin: min, yMax: max, yTicks: ticks };
  }, [sortedPoints, metric]);

  const toX = (index: number) => {
    if (sortedPoints.length <= 1) return PAD.left + plotW / 2;
    return PAD.left + (index / (sortedPoints.length - 1)) * plotW;
  };
  const toY = (val: number) =>
    PAD.top + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

  const linePath = sortedPoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx)} ${toY(pt[metric])}`)
    .join(' ');

  const areaPath =
    sortedPoints.length > 0
      ? `${linePath} L ${toX(sortedPoints.length - 1)} ${PAD.top + plotH} L ${toX(0)} ${PAD.top + plotH} Z`
      : '';

  const optimalIndex = sortedPoints.findIndex((pt) => pt.k === optimalK);
  const activeMeta = METRIC_META[metric];
  const hoveredPoint = hoveredIdx !== null ? sortedPoints[hoveredIdx] : null;

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingDown className="h-5 w-5 text-accent" />
              Elbow Curve & Validasi K
            </CardTitle>
            <CardDescription>{activeMeta.description}</CardDescription>
          </div>
          <Badge variant="default">K Optimal = {optimalK}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(METRIC_META) as ElbowMetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                metric === key
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-border bg-surface-2/50 text-text hover:text-text-h'
              }`}
            >
              {METRIC_META[key].label}
            </button>
          ))}
        </div>

        {sortedPoints.length === 0 ? (
          <div className="grid h-64 place-items-center rounded-xl border border-border/70 bg-surface-2/30 text-sm text-text">
            Data Elbow Curve tidak tersedia untuk eksekusi ini.
          </div>
        ) : (
          <div className="relative w-full rounded-xl border border-border/70 bg-bg/70 p-2">
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label="Grafik Elbow Curve K-Means"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="elbowAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={activeMeta.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={activeMeta.color} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {yTicks.map((tick, idx) => {
                const y = toY(tick);
                return (
                  <g key={`ey-${idx}`}>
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
                      {formatAxisCompact(tick, metric)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical marker for optimal_k */}
              {optimalIndex !== -1 && (
                <g>
                  <line
                    x1={toX(optimalIndex)}
                    y1={PAD.top}
                    x2={toX(optimalIndex)}
                    y2={PAD.top + plotH}
                    stroke="#3b82f6"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />
                  <rect
                    x={Math.min(Math.max(toX(optimalIndex) - 34, PAD.left), WIDTH - PAD.right - 68)}
                    y={4}
                    width={68}
                    height={16}
                    rx={6}
                    fill="rgba(59, 130, 246, 0.2)"
                    stroke="rgba(59, 130, 246, 0.6)"
                  />
                  <text
                    x={Math.min(Math.max(toX(optimalIndex), PAD.left + 34), WIDTH - PAD.right - 34)}
                    y={15}
                    textAnchor="middle"
                    fill="#93c5fd"
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    Optimal K={optimalK}
                  </text>
                </g>
              )}

              {/* Area and Line */}
              <path d={areaPath} fill="url(#elbowAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke={activeMeta.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* X axis labels & data points */}
              {sortedPoints.map((pt, idx) => {
                const cx = toX(idx);
                const cy = toY(pt[metric]);
                const isOptimal = pt.k === optimalK;
                const isHovered = hoveredIdx === idx;
                return (
                  <g
                    key={pt.k}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  >
                    <line
                      x1={cx}
                      y1={PAD.top}
                      x2={cx}
                      y2={PAD.top + plotH}
                      stroke="rgba(148, 163, 184, 0.08)"
                    />
                    <text
                      x={cx}
                      y={HEIGHT - 20}
                      textAnchor="middle"
                      fill={isOptimal ? '#60a5fa' : '#94a3b8'}
                      fontSize="11"
                      fontWeight={isOptimal ? '700' : '500'}
                    >
                      K={pt.k}
                    </text>

                    {(isOptimal || isHovered) && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill="rgba(59, 130, 246, 0.18)"
                        stroke={isOptimal ? '#60a5fa' : activeMeta.color}
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isOptimal || isHovered ? 5.5 : 4}
                      fill={isOptimal ? '#60a5fa' : activeMeta.color}
                      stroke="#090d16"
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              <text
                x={PAD.left + plotW / 2}
                y={HEIGHT - 4}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="11"
                fontWeight="600"
              >
                Jumlah Klaster (K)
              </text>
            </svg>

            {hoveredPoint && hoveredIdx !== null && (
              <div
                className="pointer-events-none absolute top-3 z-20 w-52 rounded-xl border border-border bg-surface-1/95 p-3 text-xs shadow-default backdrop-blur-md"
                style={{
                  left: hoveredIdx > sortedPoints.length / 2 ? '12px' : undefined,
                  right: hoveredIdx <= sortedPoints.length / 2 ? '12px' : undefined,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-text-h">Evaluasi K = {hoveredPoint.k}</span>
                  {hoveredPoint.k === optimalK && <Badge variant="default">Optimal</Badge>}
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-text">
                  <div className="flex justify-between">
                    <span>SSE (WCSS):</span>
                    <span className="metric-number font-semibold text-text-h">
                      {formatNumber(hoveredPoint.sse, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Silhouette:</span>
                    <span className="metric-number font-semibold text-emerald-400">
                      {formatDecimal(hoveredPoint.silhouette, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>DBI:</span>
                    <span className="metric-number font-semibold text-amber-400">
                      {formatDecimal(hoveredPoint.dbi, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>CHI:</span>
                    <span className="metric-number font-semibold text-violet-400">
                      {formatNumber(hoveredPoint.chi, 2)}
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
