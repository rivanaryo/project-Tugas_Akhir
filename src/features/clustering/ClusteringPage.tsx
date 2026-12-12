import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Network, RefreshCw, RotateCcw, ServerCrash } from 'lucide-react';
import { toast } from 'sonner';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../../components/ui/breadcrumb';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import type {
  ClusterAssignment,
  ClusteringDrilldownParams,
  ClusteringRunData,
  ClusteringRunRequest,
  ClusterProfile,
} from '../../types/clustering';
import {
  ClusteringAssignmentsTable,
} from './components/ClusteringAssignmentsTable';
import { ClusteringDrilldownModal } from './components/ClusteringDrilldownModal';
import {
  ClusteringFilterPanel,
  type ClusteringFilterState,
} from './components/ClusteringFilterPanel';
import { ClusteringHistoryModal } from './components/ClusteringHistoryModal';
import { ClusteringKpiCards } from './components/ClusteringKpiCards';
import { ClusterProfilesGrid } from './components/ClusterProfilesGrid';
import { CorrelationAndSpatialSection } from './components/CorrelationAndSpatialSection';
import { ElbowCurveChart } from './components/ElbowCurveChart';
import { PcaScatterChart } from './components/PcaScatterChart';
import { ProductionBreakdownCharts } from './components/ProductionBreakdownCharts';
import {
  clusteringService,
  getClusteringErrorInfo,
  type ClusteringErrorInfo,
} from './services/clustering.service';

const INITIAL_FILTER_STATE: ClusteringFilterState = {
  mode: 'pelanggan',
  periode_from: '',
  periode_to: '',
  wilayah: [],
  jenjang: [],
  jenis_pakaian: [],
  material: [],
  gramasi: [],
  ukuran: [],
  n_clusters: null,
  save_history: true,
};

function buildRunPayload(state: ClusteringFilterState): ClusteringRunRequest {
  return {
    mode: state.mode,
    periode_from: state.periode_from || null,
    periode_to: state.periode_to || null,
    wilayah: state.wilayah,
    jenjang: state.jenjang,
    jenis_pakaian: state.jenis_pakaian,
    material: state.material,
    gramasi: state.gramasi.map(Number).filter((n) => Number.isFinite(n)),
    ukuran: state.ukuran,
    n_clusters: state.n_clusters,
    save_history: state.save_history,
  };
}

export function ClusteringPage() {
  const queryClient = useQueryClient();
  const [filterState, setFilterState] = useState<ClusteringFilterState>(INITIAL_FILTER_STATE);
  const [hasManualOverride, setHasManualOverride] = useState(false);
  const [manualResult, setManualResult] = useState<ClusteringRunData | null>(null);
  const [manualError, setManualError] = useState<ClusteringErrorInfo | null>(null);
  const [activeCluster, setActiveCluster] = useState<number | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | number | null>(null);
  const [exportingRunId, setExportingRunId] = useState<string | number | null>(null);
  const [drilldownState, setDrilldownState] = useState<{
    open: boolean;
    params: ClusteringDrilldownParams | null;
    title: string;
  }>({
    open: false,
    params: null,
    title: '',
  });

  const filtersQuery = useQuery({
    queryKey: ['clustering', 'filters'],
    queryFn: clusteringService.getFilters,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const initialRunQuery = useQuery({
    queryKey: ['clustering', 'initial-run'],
    queryFn: () =>
      clusteringService.runClustering({
        mode: 'pelanggan',
        n_clusters: null,
        save_history: false,
      }),
    enabled: !filtersQuery.isPending,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const runMutation = useMutation({
    mutationFn: (payload: ClusteringRunRequest) => clusteringService.runClustering(payload),
  });

  const runResult = hasManualOverride ? manualResult : (initialRunQuery.data ?? null);
  const runError = hasManualOverride
    ? manualError
    : initialRunQuery.isError
      ? getClusteringErrorInfo(initialRunQuery.error)
      : null;

  const executeRun = async (payload: ClusteringRunRequest) => {
    setHasManualOverride(true);
    setManualError(null);
    try {
      const data = await runMutation.mutateAsync(payload);
      setManualResult(data);
      setActiveCluster(null);
      if (payload.save_history) {
        void queryClient.invalidateQueries({ queryKey: ['clustering', 'history'] });
      }
      toast.success(
        `Klasterisasi selesai (${data.summary.optimal_k} klaster · ${data.summary.total_entities} entitas).`
      );
    } catch (error) {
      const info = getClusteringErrorInfo(error);
      setManualError(info);
      toast.error(info.title);
    }
  };

  const handleManualRun = () => {
    if (
      filterState.periode_from &&
      filterState.periode_to &&
      filterState.periode_from > filterState.periode_to
    ) {
      toast.error('Tanggal awal periode tidak boleh melebihi tanggal akhir.');
      return;
    }
    void executeRun(buildRunPayload(filterState));
  };

  const handleResetFilters = () => {
    setFilterState(INITIAL_FILTER_STATE);
    setManualError(null);
    setActiveCluster(null);
  };

  const handleResetAndRun = () => {
    setFilterState(INITIAL_FILTER_STATE);
    void executeRun({ mode: 'pelanggan', n_clusters: null, save_history: false });
  };

  const handleExportCsv = async (targetRunId?: string | number | null) => {
    const id = targetRunId ?? runResult?.run_id;
    if (id === null || id === undefined || String(id) === '') {
      toast.error('Belum ada Run ID tersimpan untuk diekspor.');
      return;
    }
    setExportingRunId(id);
    try {
      const { blob, filename } = await clusteringService.exportCsv(id);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
      toast.success(`File ${filename} berhasil diunduh.`);
    } catch (error) {
      const info = getClusteringErrorInfo(error);
      toast.error(info.message || 'Gagal mengekspor CSV.');
    } finally {
      setExportingRunId(null);
    }
  };

  const handleLoadHistoryRun = async (id: string | number) => {
    setLoadingHistoryId(id);
    try {
      const loaded = await clusteringService.getHistoryById(id);
      setHasManualOverride(true);
      setManualResult(loaded);
      setManualError(null);
      setActiveCluster(null);
      setFilterState((prev) => ({
        ...prev,
        mode: loaded.summary?.mode ?? prev.mode,
      }));
      setIsHistoryOpen(false);
      toast.success(`Riwayat analisis #${String(id)} berhasil dimuat.`);
    } catch (error) {
      const info = getClusteringErrorInfo(error);
      toast.error(info.message || 'Gagal memuat riwayat analisis.');
    } finally {
      setLoadingHistoryId(null);
    }
  };

  const openDrilldownCluster = (profile: ClusterProfile) => {
    setDrilldownState({
      open: true,
      title: `Drill-Down Segmen: ${profile.cluster_name}`,
      params: {
        run_id: runResult?.run_id,
        cluster_label: profile.cluster_label,
        periode_from: filterState.periode_from || null,
        periode_to: filterState.periode_to || null,
      },
    });
  };

  const openDrilldownWilayah = (wilayah: string, clusterLabel?: number) => {
    setDrilldownState({
      open: true,
      title: `Drill-Down Wilayah: ${wilayah}`,
      params: {
        run_id: runResult?.run_id,
        wilayah,
        cluster_label: clusterLabel ?? null,
        periode_from: filterState.periode_from || null,
        periode_to: filterState.periode_to || null,
      },
    });
  };

  const openDrilldownRow = (row: ClusterAssignment) => {
    const activeMode = runResult?.summary.mode ?? filterState.mode;
    if (activeMode === 'wilayah') {
      const region = row.wilayah || row.entity_name;
      setDrilldownState({
        open: true,
        title: `Drill-Down Wilayah: ${region}`,
        params: {
          run_id: runResult?.run_id,
          wilayah: region,
          cluster_label: row.cluster_label,
          periode_from: filterState.periode_from || null,
          periode_to: filterState.periode_to || null,
        },
      });
      return;
    }

    if (activeMode === 'pelanggan') {
      setDrilldownState({
        open: true,
        title: `Drill-Down Pelanggan: ${row.entity_name}`,
        params: {
          run_id: runResult?.run_id,
          customer_id: row.entity_id,
          wilayah: row.wilayah,
          cluster_label: row.cluster_label,
          periode_from: filterState.periode_from || null,
          periode_to: filterState.periode_to || null,
        },
      });
      return;
    }

    setDrilldownState({
      open: true,
      title: `Drill-Down Segmen: ${row.cluster_name}`,
      params: {
        run_id: runResult?.run_id,
        cluster_label: row.cluster_label,
        wilayah: row.wilayah,
        periode_from: filterState.periode_from || null,
        periode_to: filterState.periode_to || null,
      },
    });
  };

  const filtersErrorMsg = filtersQuery.isError
    ? getClusteringErrorInfo(filtersQuery.error).message
    : null;

  const isRunning = runMutation.isPending || (!hasManualOverride && initialRunQuery.isFetching);
  const isInitialLoading =
    !hasManualOverride && (filtersQuery.isPending || initialRunQuery.isPending) && !runResult && !runError;
  const canExportCurrent = Boolean(runResult?.run_id !== null && runResult?.run_id !== undefined && String(runResult.run_id) !== '');

  return (
    <div className="space-y-6" aria-busy={isRunning}>
      {/* Page Header */}
      <div className="space-y-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/dashboard">Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>K-Means Clustering</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-bold text-text-h">
              <Network className="h-6 w-6 text-accent" />
              Analitik K-Means Clustering Bertingkat
            </h1>
            <p className="mt-1 text-sm text-text">
              Segmentasi wilayah penjualan, pelanggan sekolah loyal (RFM &amp; Grand Total), dan profil kebutuhan produksi konveksi dengan validasi Elbow, Silhouette, DBI &amp; CHI.
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Parameter Panel */}
      <ClusteringFilterPanel
        filtersMeta={filtersQuery.data}
        isFiltersLoading={filtersQuery.isLoading}
        filtersError={filtersErrorMsg}
        value={filterState}
        onChange={setFilterState}
        onRun={handleManualRun}
        onReset={handleResetFilters}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onExportCsv={() => void handleExportCsv()}
        isRunning={isRunning}
        isExporting={exportingRunId !== null && exportingRunId === runResult?.run_id}
        canExport={canExportCurrent}
        activeRunId={runResult?.run_id ?? null}
      />

      {/* Alert Banner for 422 / 503 / Network Errors */}
      {runError && (
        <div
          role="alert"
          className={`rounded-2xl border p-4 text-sm ${
            runError.kind === 'validation'
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              {runError.kind === 'service_unavailable' ? (
                <ServerCrash className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              ) : (
                <AlertCircle
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    runError.kind === 'validation' ? 'text-amber-400' : 'text-rose-400'
                  }`}
                />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-text-h">{runError.title}</p>
                <p className="text-xs leading-relaxed opacity-95">{runError.message}</p>
                {runError.details.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs opacity-90">
                    {runError.details.map((detail, idx) => (
                      <li key={idx}>{detail}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {runError.kind === 'validation' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={isRunning}
                  onClick={handleResetAndRun}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset &amp; Jalankan Default
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={isRunning}
                  onClick={handleManualRun}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Lagi
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KPI Metrics Cards */}
      <ClusteringKpiCards summary={runResult?.summary} isLoading={isInitialLoading} />

      {/* Main Analytics Content */}
      {isInitialLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Skeleton className="h-96 w-full rounded-2xl" />
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 w-full rounded-2xl" />
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      ) : runResult ? (
        <div className={`space-y-6 transition-opacity ${isRunning ? 'opacity-65' : 'opacity-100'}`}>
          {/* PCA Scatterplot & Elbow Curve */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <PcaScatterChart
              assignments={Array.isArray(runResult.assignments) ? runResult.assignments : []}
              variance={runResult.pca_explained_variance}
              activeCluster={activeCluster}
              onToggleCluster={setActiveCluster}
              onSelectAssignment={openDrilldownRow}
            />

            <ElbowCurveChart
              elbowCurve={Array.isArray(runResult.elbow_curve) ? runResult.elbow_curve : []}
              optimalK={runResult.summary?.optimal_k ?? 0}
            />
          </div>

          {/* Cluster Profiles (Clickable for Multi-Level Drill-Down) */}
          <ClusterProfilesGrid
            profiles={Array.isArray(runResult.cluster_profiles) ? runResult.cluster_profiles : []}
            onDrilldownCluster={openDrilldownCluster}
          />

          {/* Production Breakdown Charts */}
          <ProductionBreakdownCharts breakdown={runResult.production_breakdown} />

          {/* Correlation Matrix & Spatial Chi-Square Stats */}
          <CorrelationAndSpatialSection
            correlation={runResult.correlation_matrix}
            spatial={runResult.spatial_stats}
          />

          {/* Assignments Data Table */}
          <ClusteringAssignmentsTable
            mode={runResult.summary?.mode ?? filterState.mode}
            assignments={Array.isArray(runResult.assignments) ? runResult.assignments : []}
            profiles={Array.isArray(runResult.cluster_profiles) ? runResult.cluster_profiles : []}
            activeCluster={activeCluster}
            onChangeClusterTab={setActiveCluster}
            onDrilldownRow={openDrilldownRow}
            onDrilldownWilayah={openDrilldownWilayah}
          />
        </div>
      ) : !runError ? (
        <div className="rounded-2xl border border-border bg-surface-1/80 p-10 text-center text-sm text-text">
          Klik <strong className="text-text-h">Jalankan K-Means++</strong> untuk memulai analisis klasterisasi.
        </div>
      ) : null}

      {/* Multi-Level Drill-Down Modal */}
      <ClusteringDrilldownModal
        open={drilldownState.open}
        params={drilldownState.params}
        contextTitle={drilldownState.title}
        onUpdateParams={(nextParams) =>
          setDrilldownState((prev) => {
            let nextTitle = prev.title;
            if (nextParams.wilayah && !nextParams.customer_id) {
              nextTitle = `Drill-Down Wilayah: ${nextParams.wilayah}`;
            } else if (
              nextParams.cluster_label !== undefined &&
              nextParams.cluster_label !== null &&
              !nextParams.customer_id
            ) {
              const matched = runResult?.cluster_profiles?.find(
                (p) => p.cluster_label === nextParams.cluster_label
              );
              nextTitle = `Drill-Down Segmen: ${matched?.cluster_name ?? `Klaster ${nextParams.cluster_label}`}`;
            }
            return {
              ...prev,
              params: nextParams,
              title: nextTitle,
            };
          })
        }
        onClose={() => setDrilldownState((prev) => ({ ...prev, open: false }))}
      />

      {/* Saved Runs History Modal */}
      <ClusteringHistoryModal
        open={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onLoadRun={(id) => void handleLoadHistoryRun(id)}
        onExportRun={(id) => void handleExportCsv(id)}
        loadingRunId={loadingHistoryId}
        exportingRunId={exportingRunId}
      />
    </div>
  );
}
