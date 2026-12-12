import { Component, useMemo, type ErrorInfo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Layers,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  Users2,
} from 'lucide-react';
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
import type { ClusteringDrilldownParams } from '../../../types/clustering';
import { clusteringService, getClusteringErrorInfo } from '../services/clustering.service';
import {
  formatDateId,
  formatNumber,
  formatRupiah,
  getClusterPalette,
  getDeliveryBadgeClasses,
  normalizeBreakdown,
  normalizeDeliveryMethods,
  normalizeDominantItems,
  safeText,
  toFiniteNumber,
  type NormalizedBreakdownRow,
} from '../utils/formatters';

interface ClusteringDrilldownModalProps {
  open: boolean;
  params: ClusteringDrilldownParams | null;
  contextTitle?: string;
  onUpdateParams: (next: ClusteringDrilldownParams) => void;
  onClose: () => void;
}

interface ErrorBoundaryProps {
  resetKey: string;
  onClose: () => void;
  onRetry: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class DrilldownErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : 'Terjadi kesalahan saat merender detail drill-down.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ClusteringDrilldownModal render error:', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onRetry();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div className="space-y-2">
              <p className="font-semibold text-text-h">
                Gagal menampilkan data detail drill-down
              </p>
              <p className="text-xs text-rose-200/90">{this.state.errorMessage}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" size="sm" variant="secondary" onClick={this.handleRetry}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Lagi
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={this.props.onClose}>
                  Tutup
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const LOCAL_BAR_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899'];

function BreakdownMiniCard({
  title,
  rows,
  emptyLabel = 'Belum ada data',
}: {
  title: string;
  rows: NormalizedBreakdownRow[];
  emptyLabel?: string;
}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const max = Math.max(1, ...safeRows.map((r) => toFiniteNumber(r?.value, 0)));

  return (
    <div className="rounded-xl border border-border/80 bg-surface-2/35 p-4">
      <h5 className="text-xs font-semibold uppercase tracking-wider text-text-h">{title}</h5>
      {safeRows.length === 0 ? (
        <p className="mt-3 text-xs text-text">{emptyLabel}</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {safeRows.slice(0, 8).map((row, idx) => {
            const val = toFiniteNumber(row?.value, 0);
            const pct = toFiniteNumber(row?.percentage, 0);
            const label = safeText(row?.label, `Item ${idx + 1}`);
            return (
              <div key={`${label}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-text-h">{label}</span>
                  <span className="metric-number shrink-0 text-text">
                    <strong className="text-text-h">{formatNumber(val)}</strong> (
                    {pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-1">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(3, Math.min(100, (val / max) * 100))}%`,
                      backgroundColor: LOCAL_BAR_COLORS[idx % LOCAL_BAR_COLORS.length],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DrilldownModalInner({
  params,
  contextTitle,
  onUpdateParams,
}: Omit<ClusteringDrilldownModalProps, 'open' | 'onClose'>) {
  const query = useQuery({
    queryKey: ['clustering', 'drilldown', params],
    queryFn: () => clusteringService.getDrilldown(params ?? {}),
    enabled: params !== null,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const data = query.data;
  const errorInfo = query.isError ? getClusteringErrorInfo(query.error) : null;

  const rankedCustomers = useMemo(() => {
    const rawList = data?.customers;
    const list = Array.isArray(rawList) ? rawList : [];
    return [...list].sort((a, b) => {
      const grandDiff = toFiniteNumber(b?.grand_total, 0) - toFiniteNumber(a?.grand_total, 0);
      if (grandDiff !== 0) return grandDiff;
      return toFiniteNumber(b?.total_item, 0) - toFiniteNumber(a?.total_item, 0);
    });
  }, [data?.customers]);

  const breakdown = data?.production_breakdown;

  const sleeveRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_tipe_lengan ?? [], false),
    [breakdown?.by_tipe_lengan]
  );
  const materialRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_material ?? [], false),
    [breakdown?.by_material]
  );
  const sizeRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_size ?? [], true),
    [breakdown?.by_size]
  );
  const jenisRows = useMemo(
    () =>
      normalizeBreakdown(
        breakdown?.by_jenis_pakaian ?? breakdown?.by_category ?? [],
        false
      ),
    [breakdown?.by_jenis_pakaian, breakdown?.by_category]
  );
  const gramasiRows = useMemo(
    () => normalizeBreakdown(breakdown?.by_gramasi ?? [], false),
    [breakdown?.by_gramasi]
  );

  const contextWilayah = safeText(data?.context?.wilayah) || safeText(params?.wilayah);
  const contextClusterName = safeText(data?.context?.cluster_name);
  const hasClusterLabel =
    params?.cluster_label !== undefined && params?.cluster_label !== null;

  return (
    <>
      <DialogHeader className="pr-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">Multi-Level Drill-Down</Badge>
          {contextWilayah && (
            <Badge variant="info" className="gap-1">
              <MapPin className="h-3 w-3" />
              {contextWilayah}
            </Badge>
          )}
          {(contextClusterName || hasClusterLabel) && (
            <Badge variant="secondary">
              {contextClusterName || `Klaster ${String(params?.cluster_label ?? '')}`}
            </Badge>
          )}
        </div>
        <DialogTitle className="mt-1">
          {safeText(contextTitle, 'Detail Analitik Bertingkat Wilayah & Pelanggan Loyal')}
        </DialogTitle>
        <DialogDescription>
          Ranking pelanggan berdasarkan nilai transaksi &amp; kuantitas item terbesar beserta preferensi pengiriman dan spesifikasi produksi lokal.
        </DialogDescription>
      </DialogHeader>

      {params &&
        (params.customer_id || (params.wilayah && hasClusterLabel)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-surface-2/40 px-3 py-2 text-xs">
            <span className="font-medium text-text">Ubah Tingkat Drill-Down:</span>
            {params.customer_id && params.wilayah && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  onUpdateParams({
                    run_id: params.run_id,
                    wilayah: params.wilayah,
                    periode_from: params.periode_from,
                    periode_to: params.periode_to,
                  })
                }
              >
                Semua Pelanggan di {params.wilayah}
              </Button>
            )}
            {params.customer_id && hasClusterLabel && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  onUpdateParams({
                    run_id: params.run_id,
                    cluster_label: params.cluster_label,
                    periode_from: params.periode_from,
                    periode_to: params.periode_to,
                  })
                }
              >
                Semua Pelanggan di Klaster Ini
              </Button>
            )}
            {!params.customer_id && params.wilayah && hasClusterLabel && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  onUpdateParams({
                    run_id: params.run_id,
                    wilayah: params.wilayah,
                    periode_from: params.periode_from,
                    periode_to: params.periode_to,
                  })
                }
              >
                Seluruh Klaster di {params.wilayah}
              </Button>
            )}
          </div>
        )}

      <div className="mt-4 space-y-6">
        {query.isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-64 w-full rounded-xl" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
          </div>
        ) : errorInfo ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div className="space-y-2">
                <p className="font-semibold">{errorInfo.title}</p>
                <p className="text-xs text-rose-200/90">{errorInfo.message}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Muat Ulang
                </Button>
              </div>
            </div>
          </div>
        ) : data ? (
          <>
            {/* Summary Context Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between text-xs text-text">
                  <span>Total Pelanggan</span>
                  <Users2 className="h-4 w-4 text-blue-400" />
                </div>
                <p className="metric-number mt-1.5 text-xl font-bold text-text-h">
                  {formatNumber(data.context?.total_customers ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between text-xs text-text">
                  <span>Total Order</span>
                  <ShoppingBag className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="metric-number mt-1.5 text-xl font-bold text-text-h">
                  {formatNumber(data.context?.total_orders ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between text-xs text-text">
                  <span>Total Item</span>
                  <Package className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="metric-number mt-1.5 text-xl font-bold text-text-h">
                  {formatNumber(data.context?.total_item ?? 0)} pcs
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between text-xs text-text">
                  <span>Total Omzet</span>
                  <Award className="h-4 w-4 text-amber-400" />
                </div>
                <p className="metric-number mt-1.5 break-words text-lg font-bold text-text-h">
                  {formatRupiah(data.context?.total_omzet ?? 0)}
                </p>
              </div>
            </div>

            {/* Ranked Loyal Customers */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-text-h">
                  <Award className="h-4 w-4 text-accent" />
                  Daftar Pelanggan Loyal ({rankedCustomers.length})
                </h4>
                <span className="text-xs text-text">
                  Diurutkan dari Grand Total &amp; Item terbanyak
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border/80">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead className="bg-surface-2">
                    <tr>
                      <th className="table-head px-3 py-2.5 font-semibold text-text-h">Rank</th>
                      <th className="table-head px-3 py-2.5 font-semibold text-text-h">
                        Pelanggan &amp; Wilayah
                      </th>
                      <th className="table-head px-3 py-2.5 font-semibold text-text-h">
                        Klaster &amp; Kirim
                      </th>
                      <th className="table-head px-3 py-2.5 text-right font-semibold text-text-h">
                        Order / Item
                      </th>
                      <th className="table-head px-3 py-2.5 text-right font-semibold text-text-h">
                        Grand Total
                      </th>
                      <th className="table-head px-3 py-2.5 font-semibold text-text-h">
                        Item Dominan (Produk · Bahan · Lengan)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-surface-1">
                    {rankedCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-text">
                          Tidak ada pelanggan pada cakupan drill-down ini.
                        </td>
                      </tr>
                    ) : (
                      rankedCustomers.map((cust, idx) => {
                        const palette = getClusterPalette(cust?.cluster_label);
                        const items = normalizeDominantItems(cust?.dominant_items);
                        const deliveryMethods = normalizeDeliveryMethods(cust?.metode_pengiriman);
                        const custName = safeText(cust?.customer_name, 'Pelanggan');
                        const custJenjang = safeText(cust?.jenjang);
                        const custWilayah = safeText(cust?.wilayah);
                        const custZona = safeText(cust?.zona_wilayah);
                        const custClusterName = safeText(
                          cust?.cluster_name,
                          `Klaster ${toFiniteNumber(cust?.cluster_label, 0)}`
                        );
                        const lastOrder = safeText(cust?.last_order_date);

                        return (
                          <tr
                            key={`${String(cust?.customer_id ?? idx)}-${idx}`}
                            className="border-t border-border/80 align-top hover:bg-surface-2/50"
                          >
                            <td className="metric-number px-3 py-3 font-bold text-accent">
                              #{idx + 1}
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-text-h">{custName}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text">
                                {custJenjang && (
                                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                    {custJenjang}
                                  </Badge>
                                )}
                                {custWilayah && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateParams({
                                        run_id: params?.run_id,
                                        wilayah: custWilayah,
                                        periode_from: params?.periode_from,
                                        periode_to: params?.periode_to,
                                      })
                                    }
                                    className="inline-flex items-center gap-0.5 text-accent hover:underline"
                                  >
                                    <MapPin className="h-3 w-3" />
                                    {custWilayah}
                                  </button>
                                )}
                                {custZona && <span>· {custZona}</span>}
                              </div>
                              {lastOrder && (
                                <p className="mt-1 text-[10px] text-text/80">
                                  Order terakhir: {formatDateId(lastOrder)}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-col items-start gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${palette.badgeClass}`}
                                >
                                  {custClusterName}
                                </span>
                                {deliveryMethods.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {deliveryMethods.map((method) => (
                                      <span
                                        key={method}
                                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${getDeliveryBadgeClasses(method)}`}
                                      >
                                        <Truck className="h-2.5 w-2.5" />
                                        {method}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="metric-number whitespace-nowrap px-3 py-3 text-right">
                              <div className="font-semibold text-text-h">
                                {formatNumber(toFiniteNumber(cust?.total_orders, 0))} order
                              </div>
                              <div className="text-[11px] text-text">
                                {formatNumber(toFiniteNumber(cust?.total_item, 0))} pcs
                              </div>
                            </td>
                            <td className="metric-number whitespace-nowrap px-3 py-3 text-right font-semibold text-text-h">
                              {formatRupiah(toFiniteNumber(cust?.grand_total, 0))}
                            </td>
                            <td className="px-3 py-3">
                              {items.length === 0 ? (
                                <span className="text-text">—</span>
                              ) : (
                                <div className="space-y-1.5">
                                  {items.slice(0, 4).map((item, itemIdx) => {
                                    const itemOmzet = item.total_omzet ?? item.total_amount;
                                    const detailParts = [
                                      safeText(item.jenis_pakaian),
                                      safeText(item.material),
                                      item.gramasi !== null &&
                                      item.gramasi !== undefined &&
                                      safeText(item.gramasi) !== ''
                                        ? `${safeText(item.gramasi)} gsm`
                                        : '',
                                      safeText(item.tipe_lengan)
                                        ? `Lengan ${safeText(item.tipe_lengan)}`
                                        : '',
                                    ].filter(Boolean);

                                    return (
                                      <div
                                        key={`${safeText(item.product_name, 'item')}-${itemIdx}`}
                                        className="rounded-lg border border-border/60 bg-surface-2/50 px-2.5 py-1.5"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-medium text-text-h">
                                            {safeText(item.product_name, 'Produk')}
                                          </span>
                                          <span className="metric-number shrink-0 font-semibold text-accent">
                                            {formatNumber(toFiniteNumber(item.quantity, 0))} pcs
                                          </span>
                                        </div>
                                        {(detailParts.length > 0 ||
                                          (itemOmzet !== null && itemOmzet !== undefined)) && (
                                          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-text">
                                            <span>{detailParts.join(' · ')}</span>
                                            {itemOmzet !== null && itemOmzet !== undefined && (
                                              <span className="metric-number text-text-h/85">
                                                {formatRupiah(toFiniteNumber(itemOmzet, 0))}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Local Production Breakdown */}
            <div className="space-y-3">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-text-h">
                <Layers className="h-4 w-4 text-accent" />
                Breakdown Produksi Lokal (Hasil Drill-Down)
              </h4>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <BreakdownMiniCard
                  title="Tipe Lengan (125cm vs 150cm)"
                  rows={sleeveRows}
                />
                <BreakdownMiniCard title="Komposisi Material" rows={materialRows} />
                <BreakdownMiniCard title="Distribusi Ukuran Baju" rows={sizeRows} />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <BreakdownMiniCard title="Jenis Pakaian" rows={jenisRows} />
                <BreakdownMiniCard title="Gramasi Kain" rows={gramasiRows} />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}

export function ClusteringDrilldownModal({
  open,
  params,
  contextTitle,
  onUpdateParams,
  onClose,
}: ClusteringDrilldownModalProps) {
  const queryClient = useQueryClient();
  const resetKey = `${open ? 'open' : 'closed'}-${JSON.stringify(params ?? {})}`;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DrilldownErrorBoundary
          resetKey={resetKey}
          onClose={onClose}
          onRetry={() => {
            void queryClient.invalidateQueries({ queryKey: ['clustering', 'drilldown'] });
            if (params) {
              onUpdateParams({ ...params });
            }
          }}
        >
          {open && (
            <DrilldownModalInner
              params={params}
              contextTitle={contextTitle}
              onUpdateParams={onUpdateParams}
            />
          )}
        </DrilldownErrorBoundary>
      </DialogContent>
    </Dialog>
  );
}
