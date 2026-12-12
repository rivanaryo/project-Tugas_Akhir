import { useQuery } from '@tanstack/react-query';
import { Download, History, Loader2, Play, RefreshCw } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';
import { Skeleton } from '../../../components/ui/skeleton';
import type { ClusteringHistoryItem } from '../../../types/clustering';
import { clusteringService, getClusteringErrorInfo } from '../services/clustering.service';
import {
  formatDateId,
  formatDateTimeId,
  formatDecimal,
  formatNumber,
  getModeLabel,
  getSilhouetteBadgeVariant,
} from '../utils/formatters';

interface ClusteringHistoryModalProps {
  open: boolean;
  onClose: () => void;
  onLoadRun: (id: string | number) => void;
  onExportRun: (id: string | number) => void;
  loadingRunId: string | number | null;
  exportingRunId: string | number | null;
}

export function ClusteringHistoryModal({
  open,
  onClose,
  onLoadRun,
  onExportRun,
  loadingRunId,
  exportingRunId,
}: ClusteringHistoryModalProps) {
  const historyQuery = useQuery({
    queryKey: ['clustering', 'history'],
    queryFn: clusteringService.getHistory,
    enabled: open,
    refetchOnWindowFocus: false,
  });

  const items = historyQuery.data ?? [];
  const errorInfo = historyQuery.isError ? getClusteringErrorInfo(historyQuery.error) : null;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-4xl overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-accent" />
            Riwayat Analisis K-Means Clustering
          </DialogTitle>
          <DialogDescription>
            Muat ulang hasil klasterisasi yang pernah disimpan atau unduh file CSV-nya.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3">
          {historyQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : errorInfo ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-300"
            >
              <p className="font-semibold">{errorInfo.title}</p>
              <p className="mt-1 text-xs">{errorInfo.message}</p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => void historyQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-border/70 bg-surface-2/30 px-4 py-10 text-center text-sm text-text">
              Belum ada riwayat klasterisasi yang tersimpan. Centang &ldquo;Simpan ke Riwayat Analisis&rdquo; saat menjalankan K-Means++.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item: ClusteringHistoryItem) => {
                const runId = item.run_id ?? item.id;
                const optimalK = item.optimal_k ?? item.summary?.optimal_k;
                const silhouette = item.silhouette_score ?? item.summary?.silhouette_score;
                const silhouetteCat = item.silhouette_category ?? item.summary?.silhouette_category;
                const dbi = item.dbi_score ?? item.summary?.dbi_score;
                const entities = item.total_entities ?? item.summary?.total_entities;
                const records = item.total_records ?? item.summary?.total_records;
                const isLoadingThis = loadingRunId === runId;
                const isExportingThis = exportingRunId === runId;

                return (
                  <div
                    key={String(item.id)}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface-2/40 p-4 transition-colors hover:border-accent/40 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default" className="font-mono">
                          #{String(runId)}
                        </Badge>
                        <span className="text-sm font-semibold text-text-h">
                          {getModeLabel(item.mode)}
                        </span>
                        {silhouetteCat && (
                          <Badge variant={getSilhouetteBadgeVariant(silhouetteCat)}>
                            {silhouetteCat}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text">
                        <span>Dijalankan: {formatDateTimeId(item.created_at)}</span>
                        {(item.periode_from || item.periode_to) && (
                          <span>
                            Periode: {formatDateId(item.periode_from)} – {formatDateId(item.periode_to)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-text-h">
                        {optimalK !== undefined && (
                          <span className="metric-number">
                            K = <strong>{optimalK}</strong>
                          </span>
                        )}
                        {silhouette !== undefined && (
                          <span className="metric-number">
                            Silhouette: <strong>{formatDecimal(silhouette, 4)}</strong>
                          </span>
                        )}
                        {dbi !== undefined && (
                          <span className="metric-number">
                            DBI: <strong>{formatDecimal(dbi, 4)}</strong>
                          </span>
                        )}
                        {entities !== undefined && (
                          <span className="metric-number">
                            Entitas: <strong>{formatNumber(entities)}</strong>
                          </span>
                        )}
                        {records !== undefined && (
                          <span className="metric-number text-text">
                            ({formatNumber(records)} baris)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isLoadingThis || loadingRunId !== null}
                        onClick={() => onLoadRun(runId)}
                      >
                        {isLoadingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {isLoadingThis ? 'Memuat...' : 'Muat Hasil'}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isExportingThis}
                        onClick={() => onExportRun(runId)}
                      >
                        {isExportingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        CSV
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
