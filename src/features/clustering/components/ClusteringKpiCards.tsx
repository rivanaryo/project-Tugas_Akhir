import { Activity, Database, Gauge, Layers, Sparkles } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Skeleton } from '../../../components/ui/skeleton';
import type { ClusteringSummary } from '../../../types/clustering';
import {
  formatDecimal,
  formatNumber,
  getModeLabel,
  getSilhouetteBadgeVariant,
} from '../utils/formatters';

interface ClusteringKpiCardsProps {
  summary: ClusteringSummary | undefined;
  isLoading: boolean;
}

export function ClusteringKpiCards({ summary, isLoading }: ClusteringKpiCardsProps) {
  if (isLoading && !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Card key={index}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-2 h-8 w-20" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Card className="min-w-0 border-l-4 border-l-blue-500">
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between gap-2">
            <span>Klaster Optimal (K)</span>
            <Layers className="h-4 w-4 text-blue-400" />
          </CardDescription>
          <CardTitle className="metric-number text-2xl">
            {summary ? `${summary.optimal_k} Klaster` : '—'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="truncate text-xs text-text" title={summary ? getModeLabel(summary.mode) : ''}>
            {summary ? getModeLabel(summary.mode) : 'Menunggu eksekusi model'}
          </p>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-l-4 border-l-emerald-500">
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between gap-2">
            <span>Silhouette Score</span>
            <Sparkles className="h-4 w-4 text-emerald-400" />
          </CardDescription>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="metric-number text-2xl">
              {summary ? formatDecimal(summary.silhouette_score, 4) : '—'}
            </CardTitle>
            {summary?.silhouette_category && (
              <Badge variant={getSilhouetteBadgeVariant(summary.silhouette_category)}>
                {summary.silhouette_category}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-text">Rentang [-1, 1] · semakin tinggi semakin terpisah baik.</p>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-l-4 border-l-amber-500">
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between gap-2">
            <span>Davies-Bouldin Index (DBI)</span>
            <Gauge className="h-4 w-4 text-amber-400" />
          </CardDescription>
          <CardTitle className="metric-number text-2xl">
            {summary ? formatDecimal(summary.dbi_score, 4) : '—'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-text">Semakin rendah (mendekati 0) semakin kompak.</p>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-l-4 border-l-violet-500">
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between gap-2">
            <span>Calinski-Harabasz (CHI)</span>
            <Activity className="h-4 w-4 text-violet-400" />
          </CardDescription>
          <CardTitle className="metric-number text-2xl">
            {summary ? formatNumber(summary.chi_score, 2) : '—'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-text">Rasio varians antar vs dalam klaster (lebih tinggi lebih baik).</p>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-l-4 border-l-cyan-500">
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between gap-2">
            <span>Cakupan Analisis</span>
            <Database className="h-4 w-4 text-cyan-400" />
          </CardDescription>
          <CardTitle className="metric-number text-2xl">
            {summary ? `${formatNumber(summary.total_entities)} Entitas` : '—'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-text">
            {summary
              ? `${formatNumber(summary.total_records)} baris transaksi teragregasi`
              : 'Belum ada transaksi dianalisis'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
