import { Download, History, Loader2, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { cn } from '../../../lib/utils';
import type { ClusteringFiltersResponse, ClusteringMode } from '../../../types/clustering';
import { MultiSelectDropdown } from './MultiSelectDropdown';

export interface ClusteringFilterState {
  mode: ClusteringMode;
  periode_from: string;
  periode_to: string;
  wilayah: string[];
  jenjang: string[];
  jenis_pakaian: string[];
  material: string[];
  gramasi: string[];
  ukuran: string[];
  n_clusters: number | null;
  save_history: boolean;
}

const DEFAULT_MODES: Array<{ value: ClusteringMode; label: string }> = [
  { value: 'wilayah', label: 'Tingkat 1: Klaster Wilayah & Total Penjualan' },
  { value: 'pelanggan', label: 'Tingkat 2: Segmentasi Pelanggan Loyal (RFM & Grand Total)' },
  { value: 'produksi', label: 'Tingkat 3: Clustering Produk & Produksi' },
];

interface ClusteringFilterPanelProps {
  filtersMeta: ClusteringFiltersResponse | undefined;
  isFiltersLoading: boolean;
  filtersError: string | null;
  value: ClusteringFilterState;
  onChange: (updater: (prev: ClusteringFilterState) => ClusteringFilterState) => void;
  onRun: () => void;
  onReset: () => void;
  onOpenHistory: () => void;
  onExportCsv: () => void;
  isRunning: boolean;
  isExporting: boolean;
  canExport: boolean;
  activeRunId: string | number | null;
}

export function ClusteringFilterPanel({
  filtersMeta,
  isFiltersLoading,
  filtersError,
  value,
  onChange,
  onRun,
  onReset,
  onOpenHistory,
  onExportCsv,
  isRunning,
  isExporting,
  canExport,
  activeRunId,
}: ClusteringFilterPanelProps) {
  const modeOptions = filtersMeta?.modes?.length ? filtersMeta.modes : DEFAULT_MODES;
  const years = filtersMeta?.periods?.years?.length
    ? filtersMeta.periods.years
    : [2024, 2025, 2026];

  const activeYearShortcut = (() => {
    if (!value.periode_from && !value.periode_to) return 'all';
    for (const yr of years) {
      if (value.periode_from === `${yr}-01-01` && value.periode_to === `${yr}-12-31`) {
        return String(yr);
      }
    }
    return 'custom';
  })();

  const applyYearShortcut = (year: number | 'all') => {
    if (year === 'all') {
      onChange((prev) => ({ ...prev, periode_from: '', periode_to: '' }));
      return;
    }
    onChange((prev) => ({
      ...prev,
      periode_from: `${year}-01-01`,
      periode_to: `${year}-12-31`,
    }));
  };

  const activeFilterCount =
    (value.periode_from ? 1 : 0) +
    (value.periode_to ? 1 : 0) +
    (value.wilayah.length > 0 ? 1 : 0) +
    (value.jenjang.length > 0 ? 1 : 0) +
    (value.jenis_pakaian.length > 0 ? 1 : 0) +
    (value.material.length > 0 ? 1 : 0) +
    (value.gramasi.length > 0 ? 1 : 0) +
    (value.ukuran.length > 0 ? 1 : 0) +
    (value.n_clusters !== null ? 1 : 0);

  return (
    <Card className="border-border/80">
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <SlidersHorizontal className="h-5 w-5 text-accent" />
              Parameter & Filter Klasterisasi K-Means++
            </CardTitle>
            <CardDescription>
              Atur tingkat analisis, rentang periode, serta filter opsional wilayah, jenjang, produk, material, dan ukuran baju.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeFilterCount > 0 && (
              <Badge variant="info">{activeFilterCount} filter aktif</Badge>
            )}
            {activeRunId !== null && activeRunId !== '' && (
              <Badge variant="secondary" className="font-mono">
                Run #{String(activeRunId)}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {filtersError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300"
          >
            Opsi filter server gagal dimuat ({filtersError}). Anda tetap dapat menjalankan klasterisasi dengan mode default.
          </div>
        )}

        {/* Baris Utama: Mode Klastering + Jumlah Klaster (K) + Periode */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
          <div className="space-y-2 xl:col-span-4">
            <Label htmlFor="clustering-mode">Mode Klastering</Label>
            <Select
              id="clustering-mode"
              value={value.mode}
              disabled={isRunning}
              onChange={(event) =>
                onChange((prev) => ({
                  ...prev,
                  mode: event.target.value as ClusteringMode,
                }))
              }
            >
              {modeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2 xl:col-span-3">
            <Label htmlFor="clustering-k">Jumlah Klaster (K)</Label>
            <Select
              id="clustering-k"
              value={value.n_clusters === null ? 'auto' : String(value.n_clusters)}
              disabled={isRunning}
              onChange={(event) => {
                const raw = event.target.value;
                onChange((prev) => ({
                  ...prev,
                  n_clusters: raw === 'auto' ? null : Number(raw),
                }));
              }}
            >
              <option value="auto">Otomatis (Elbow Method)</option>
              {[2, 3, 4, 5, 6, 7, 8].map((k) => (
                <option key={k} value={k}>
                  Manual: K = {k} Klaster
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2 md:col-span-2 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="clustering-date-from">Rentang Periode</Label>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => applyYearShortcut('all')}
                  className={cn(
                    'rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors',
                    activeYearShortcut === 'all'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-text hover:text-text-h'
                  )}
                >
                  Semua
                </button>
                {years.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    disabled={isRunning}
                    onClick={() => applyYearShortcut(yr)}
                    className={cn(
                      'rounded-lg border px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors',
                      activeYearShortcut === String(yr)
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border bg-surface-2 text-text hover:text-text-h'
                    )}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                id="clustering-date-from"
                type="date"
                aria-label="Periode dari"
                value={value.periode_from}
                min={filtersMeta?.periods?.min_date ?? undefined}
                max={value.periode_to || filtersMeta?.periods?.max_date || undefined}
                disabled={isRunning}
                onChange={(event) =>
                  onChange((prev) => ({ ...prev, periode_from: event.target.value }))
                }
              />
              <Input
                id="clustering-date-to"
                type="date"
                aria-label="Periode sampai"
                value={value.periode_to}
                min={value.periode_from || filtersMeta?.periods?.min_date || undefined}
                max={filtersMeta?.periods?.max_date ?? undefined}
                disabled={isRunning}
                onChange={(event) =>
                  onChange((prev) => ({ ...prev, periode_to: event.target.value }))
                }
              />
            </div>
          </div>
        </div>

        {/* Baris Filter Opsional Multi-Select */}
        {isFiltersLoading && !filtersMeta ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-11 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-2">
              <Label htmlFor="filter-wilayah">Wilayah</Label>
              <MultiSelectDropdown
                id="filter-wilayah"
                label="Wilayah"
                placeholder="Semua wilayah"
                options={(filtersMeta?.wilayah ?? []).map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={value.wilayah}
                disabled={isRunning}
                onChange={(next) => onChange((prev) => ({ ...prev, wilayah: next }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filter-jenjang">Jenjang</Label>
              <MultiSelectDropdown
                id="filter-jenjang"
                label="Jenjang"
                placeholder="Semua jenjang"
                options={(filtersMeta?.jenjang ?? []).map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={value.jenjang}
                disabled={isRunning}
                searchable={false}
                onChange={(next) => onChange((prev) => ({ ...prev, jenjang: next }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filter-jenis-pakaian">Jenis Pakaian</Label>
              <MultiSelectDropdown
                id="filter-jenis-pakaian"
                label="Jenis Pakaian"
                placeholder="Semua jenis"
                options={(filtersMeta?.jenis_pakaian ?? []).map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={value.jenis_pakaian}
                disabled={isRunning}
                onChange={(next) => onChange((prev) => ({ ...prev, jenis_pakaian: next }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filter-material">Material Kain</Label>
              <MultiSelectDropdown
                id="filter-material"
                label="Material"
                placeholder="Semua material"
                options={(filtersMeta?.materials ?? []).map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={value.material}
                disabled={isRunning}
                onChange={(next) => onChange((prev) => ({ ...prev, material: next }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filter-gramasi">Gramasi (GSM)</Label>
              <MultiSelectDropdown
                id="filter-gramasi"
                label="Gramasi"
                placeholder="Semua gramasi"
                options={(filtersMeta?.gramasi ?? []).map((item) => ({
                  value: String(item),
                  label: `${item} GSM`,
                }))}
                selected={value.gramasi}
                disabled={isRunning}
                searchable={false}
                onChange={(next) => onChange((prev) => ({ ...prev, gramasi: next }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filter-ukuran">Ukuran Baju</Label>
              <MultiSelectDropdown
                id="filter-ukuran"
                label="Ukuran Baju"
                placeholder="Semua ukuran"
                options={(filtersMeta?.sizes ?? []).map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={value.ukuran}
                disabled={isRunning}
                searchable={false}
                onChange={(next) => onChange((prev) => ({ ...prev, ukuran: next }))}
              />
            </div>
          </div>
        )}

        {/* Baris Aksi */}
        <div className="flex flex-col gap-3 border-t border-border/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={onRun} disabled={isRunning}>
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghitung Klaster...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Jalankan K-Means++
                </>
              )}
            </Button>

            <Button type="button" variant="secondary" onClick={onReset} disabled={isRunning}>
              <RotateCcw className="h-4 w-4" />
              Reset Filter
            </Button>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-surface-2/50 px-3 py-2 text-xs text-text-h select-none">
              <input
                type="checkbox"
                checked={value.save_history}
                disabled={isRunning}
                onChange={(event) =>
                  onChange((prev) => ({ ...prev, save_history: event.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-border accent-accent"
              />
              <span>Simpan ke Riwayat Analisis</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" onClick={onOpenHistory} disabled={isRunning}>
              <History className="h-4 w-4" />
              Riwayat Analisis
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={onExportCsv}
              disabled={!canExport || isExporting || isRunning}
              title={
                canExport
                  ? 'Unduh hasil klasterisasi dalam format CSV'
                  : 'Jalankan analisis dengan "Simpan ke Riwayat Analisis" untuk mengaktifkan Export CSV'
              }
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isExporting ? 'Mengunduh...' : 'Export CSV'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
