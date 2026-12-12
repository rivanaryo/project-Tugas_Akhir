import { ArrowRight, Users2 } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import type { ClusterProfile } from '../../../types/clustering';
import {
  formatDecimal,
  formatDominantItemSummary,
  formatNumber,
  formatRecencyScore,
  formatRupiah,
  getClusterPalette,
} from '../utils/formatters';

interface ClusterProfilesGridProps {
  profiles: ClusterProfile[];
  onDrilldownCluster: (profile: ClusterProfile) => void;
}

export function ClusterProfilesGrid({ profiles, onDrilldownCluster }: ClusterProfilesGridProps) {
  if (profiles.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users2 className="h-5 w-5 text-accent" />
          Ringkasan Profil Klaster ({profiles.length} Segmen)
        </CardTitle>
        <CardDescription>
          Klik kartu klaster mana saja untuk membuka analitik bertingkat (Multi-Level Drill-Down) pelanggan dan breakdown produksinya.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {profiles.map((profile) => {
            const palette = getClusterPalette(profile.cluster_label);
            const summaryText = formatDominantItemSummary(profile.dominant_item_summary);

            return (
              <button
                key={profile.cluster_label}
                type="button"
                onClick={() => onDrilldownCluster(profile)}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-surface-2/40 p-4 text-left transition-all hover:border-accent/60 hover:bg-surface-2/80"
                style={{ borderTopWidth: '3px', borderTopColor: palette.stroke }}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: palette.stroke }}
                        />
                        <span className="text-xs font-medium uppercase tracking-wider text-text">
                          Klaster {profile.cluster_label}
                        </span>
                      </div>
                      <h4 className="text-base font-semibold text-text-h group-hover:text-accent">
                        {profile.cluster_name}
                      </h4>
                    </div>
                    <Badge variant="secondary" className="metric-number shrink-0">
                      {formatNumber(profile.member_count)} anggota
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border/70 bg-surface-1/80 p-3 text-xs">
                    <div>
                      <p className="text-[11px] text-text">Rata-rata Grand Total</p>
                      <p className="metric-number mt-0.5 font-semibold text-text-h">
                        {formatRupiah(profile.avg_grand_total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-text">Rata-rata Total Item</p>
                      <p className="metric-number mt-0.5 font-semibold text-text-h">
                        {formatNumber(profile.avg_total_item, 1)} pcs
                      </p>
                    </div>
                    {profile.avg_frequency !== null && profile.avg_frequency !== undefined && (
                      <div>
                        <p className="text-[11px] text-text">Rata-rata Frekuensi</p>
                        <p className="metric-number mt-0.5 font-semibold text-text-h">
                          {formatDecimal(profile.avg_frequency, 1)}x order
                        </p>
                      </div>
                    )}
                    {profile.avg_recency !== null && profile.avg_recency !== undefined && (
                      <div>
                        <p className="text-[11px] text-text">Rata-rata Recency</p>
                        <p className="metric-number mt-0.5 font-semibold text-text-h">
                          Skor {formatRecencyScore(profile.avg_recency)}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/50 bg-bg/50 px-3 py-2 text-xs">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-text">
                      Dominant Item Summary
                    </span>
                    <p className="mt-0.5 line-clamp-2 text-text-h">{summaryText}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-semibold text-accent">
                  <span>Lihat Detail Drill-Down</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
