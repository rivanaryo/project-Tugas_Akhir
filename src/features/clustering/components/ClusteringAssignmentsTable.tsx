import { useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, Eye, MapPin, Search, Table2 } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import type { ClusterAssignment, ClusteringMode, ClusterProfile } from '../../../types/clustering';
import {
  formatNumber,
  formatRecencyScore,
  formatRupiah,
  getClusterPalette,
  normalizeDominantItems,
} from '../utils/formatters';

interface ClusteringAssignmentsTableProps {
  mode: ClusteringMode;
  assignments: ClusterAssignment[];
  profiles: ClusterProfile[];
  activeCluster: number | null;
  onChangeClusterTab: (clusterLabel: number | null) => void;
  onDrilldownRow: (assignment: ClusterAssignment) => void;
  onDrilldownWilayah: (wilayah: string, clusterLabel?: number) => void;
}

type SortField = 'grand_total' | 'total_item' | 'frequency' | 'recency';
type SortDirection = 'asc' | 'desc';

export function ClusteringAssignmentsTable({
  mode,
  assignments,
  profiles,
  activeCluster,
  onChangeClusterTab,
  onDrilldownRow,
  onDrilldownWilayah,
}: ClusteringAssignmentsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('grand_total');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const clusterTabs = useMemo(() => {
    if (profiles.length > 0) {
      return profiles.map((p) => ({
        label: p.cluster_label,
        name: p.cluster_name,
        count: p.member_count,
      }));
    }
    const map = new Map<number, { label: number; name: string; count: number }>();
    for (const item of assignments) {
      const existing = map.get(item.cluster_label);
      if (existing) existing.count += 1;
      else map.set(item.cluster_label, { label: item.cluster_label, name: item.cluster_name, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label - b.label);
  }, [profiles, assignments]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = assignments.filter((item) => {
      if (activeCluster !== null && item.cluster_label !== activeCluster) {
        return false;
      }
      if (!q) return true;
      const itemsText = normalizeDominantItems(item.dominant_items)
        .map((d) => `${d.product_name} ${d.material ?? ''}`)
        .join(' ')
        .toLowerCase();
      return (
        item.entity_name.toLowerCase().includes(q) ||
        (item.wilayah ?? '').toLowerCase().includes(q) ||
        (item.jenjang ?? '').toLowerCase().includes(q) ||
        item.cluster_name.toLowerCase().includes(q) ||
        itemsText.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const valA = a[sortField] ?? -Infinity;
      const valB = b[sortField] ?? -Infinity;
      if (valA === valB) return 0;
      const cmp = valA > valB ? 1 : -1;
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [assignments, activeCluster, searchQuery, sortField, sortDirection]);

  const totalItems = filteredAndSorted.length;
  const lastPage = Math.max(1, Math.ceil(totalItems / perPage));
  const safePage = Math.min(page, lastPage);
  const paginatedRows = filteredAndSorted.slice((safePage - 1) * perPage, safePage * perPage);
  const from = totalItems === 0 ? 0 : (safePage - 1) * perPage + 1;
  const to = totalItems === 0 ? 0 : Math.min(safePage * perPage, totalItems);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setPage(1);
  };

  const showWilayahColumn = mode !== 'wilayah';

  const entityHeaderLabel =
    mode === 'wilayah'
      ? 'Wilayah'
      : mode === 'produksi'
        ? 'Produk / Varian'
        : 'Pelanggan / Sekolah';

  return (
    <Card>
      <CardHeader className="space-y-4 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Table2 className="h-5 w-5 text-accent" />
              Daftar Entitas & Keanggotaan Klaster
            </CardTitle>
            <CardDescription>
              Klik nama wilayah atau tombol Detail Drill-Down untuk menelusuri pelanggan loyal dan komposisi produk pada segmen terkait.
            </CardDescription>
          </div>
          <Badge variant="secondary" className="metric-number self-start">
            {formatNumber(totalItems)} / {formatNumber(assignments.length)} entitas
          </Badge>
        </div>

        {/* Cluster Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeClusterTab(null);
              setPage(1);
            }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeCluster === null
                ? 'border-accent bg-accent text-white shadow-sm'
                : 'border-border bg-surface-2/60 text-text hover:text-text-h'
            }`}
          >
            Semua Klaster ({assignments.length})
          </button>
          {clusterTabs.map((tab) => {
            const palette = getClusterPalette(tab.label);
            const active = activeCluster === tab.label;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  onChangeClusterTab(active ? null : tab.label);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-accent bg-surface-2 text-text-h ring-1 ring-accent/40'
                    : 'border-border bg-surface-2/40 text-text hover:text-text-h'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: palette.stroke }}
                />
                <span>{tab.name}</span>
                <span className="metric-number opacity-75">({tab.count})</span>
              </button>
            );
          })}
        </div>

        {/* Search & Page Size */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-text" />
            <Input
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Cari nama sekolah, wilayah, jenjang, atau produk dominan..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-text whitespace-nowrap">Baris per halaman:</span>
            <Select
              aria-label="Baris per halaman"
              className="h-9 w-24 text-xs"
              value={String(perPage)}
              onChange={(event) => {
                setPerPage(Number(event.target.value));
                setPage(1);
              }}
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead className="bg-surface-2">
              <tr>
                <th className="table-head px-4 py-3 font-semibold text-text-h">
                  {entityHeaderLabel}
                </th>
                {showWilayahColumn && (
                  <th className="table-head px-4 py-3 font-semibold text-text-h">Wilayah</th>
                )}
                <th className="table-head px-4 py-3 font-semibold text-text-h">Klaster</th>
                <th className="table-head px-4 py-3 text-right font-semibold text-text-h">
                  <button
                    type="button"
                    onClick={() => handleSort('grand_total')}
                    className="inline-flex items-center gap-1 hover:text-accent"
                  >
                    Grand Total
                    <ArrowDownUp className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="table-head px-4 py-3 text-right font-semibold text-text-h">
                  <button
                    type="button"
                    onClick={() => handleSort('total_item')}
                    className="inline-flex items-center gap-1 hover:text-accent"
                  >
                    Total Item
                    <ArrowDownUp className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="table-head px-4 py-3 text-right font-semibold text-text-h">
                  <button
                    type="button"
                    onClick={() => handleSort('frequency')}
                    className="inline-flex items-center gap-1 hover:text-accent"
                  >
                    Freq / Recency
                    <ArrowDownUp className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="table-head px-4 py-3 font-semibold text-text-h">Item Dominan</th>
                <th className="table-head px-4 py-3 text-right font-semibold text-text-h">Aksi</th>
              </tr>
            </thead>
            <tbody className="bg-surface-1">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={showWilayahColumn ? 8 : 7} className="px-4 py-8 text-center text-text">
                    Tidak ada data entitas yang sesuai dengan pencarian atau filter klaster.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const palette = getClusterPalette(row.cluster_label);
                  const dominant = normalizeDominantItems(row.dominant_items);
                  const regionName = row.wilayah || (mode === 'wilayah' ? row.entity_name : null);

                  return (
                    <tr
                      key={`${row.entity_id}-${row.entity_name}`}
                      className="border-t border-border/80 transition-colors hover:bg-surface-2/60"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-text-h">{row.entity_name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text">
                          <span className="font-mono text-[11px] opacity-80">
                            ID: {String(row.entity_id)}
                          </span>
                          {row.jenjang && (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              {row.jenjang}
                            </Badge>
                          )}
                        </div>
                      </td>

                      {showWilayahColumn && (
                        <td className="px-4 py-3">
                          {regionName ? (
                            <button
                              type="button"
                              onClick={() => onDrilldownWilayah(regionName, row.cluster_label)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-2/70 px-2.5 py-1 text-xs font-medium text-text-h transition-colors hover:border-accent hover:text-accent"
                              title={`Lihat drill-down wilayah ${regionName}`}
                            >
                              <MapPin className="h-3 w-3 text-accent" />
                              {regionName}
                            </button>
                          ) : (
                            <span className="text-xs text-text">—</span>
                          )}
                        </td>
                      )}

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${palette.badgeClass}`}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: palette.stroke }}
                          />
                          {row.cluster_name}
                        </span>
                      </td>

                      <td className="metric-number whitespace-nowrap px-4 py-3 text-right font-semibold text-text-h">
                        {formatRupiah(row.grand_total)}
                      </td>

                      <td className="metric-number whitespace-nowrap px-4 py-3 text-right font-semibold text-text-h">
                        {formatNumber(row.total_item)} pcs
                      </td>

                      <td className="metric-number whitespace-nowrap px-4 py-3 text-right text-xs text-text">
                        <div>
                          {row.frequency !== null && row.frequency !== undefined
                            ? `${formatNumber(row.frequency)}x order`
                            : '—'}
                        </div>
                        <div className="text-[11px] opacity-80">
                          {row.recency !== null && row.recency !== undefined
                            ? `Recency: ${formatRecencyScore(row.recency)}`
                            : ''}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {dominant.length === 0 ? (
                          <span className="text-xs text-text">—</span>
                        ) : (
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {dominant.slice(0, 2).map((item, idx) => (
                              <span
                                key={`${item.product_name}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface-2/60 px-2 py-0.5 text-[11px] text-text-h"
                              >
                                <span className="truncate max-w-36">{item.product_name}</span>
                                {item.quantity > 0 && (
                                  <span className="metric-number text-accent">
                                    ({formatNumber(item.quantity)})
                                  </span>
                                )}
                              </span>
                            ))}
                            {dominant.length > 2 && (
                              <span className="px-1 text-[11px] text-text">
                                +{dominant.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => onDrilldownRow(row)}
                          className="whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat Detail Drill-Down
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text">
            Menampilkan {from}-{to} dari {totalItems} entitas
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage(Math.max(1, safePage - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Sebelumnya
            </Button>
            <span className="metric-number text-xs text-text-h">
              Halaman {safePage} / {lastPage}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage >= lastPage}
              onClick={() => setPage(Math.min(lastPage, safePage + 1))}
            >
              Selanjutnya
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
