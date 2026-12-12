import { Grid3X3, MapPin } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import type { CorrelationMatrix, SpatialStats } from '../../../types/clustering';
import { formatDecimal } from '../utils/formatters';

interface CorrelationAndSpatialSectionProps {
  correlation: CorrelationMatrix | undefined;
  spatial: SpatialStats | undefined;
}

function correlationCellStyle(val: number): string {
  if (!Number.isFinite(val)) return 'bg-surface-2 text-text';
  if (val >= 0.7) return 'bg-blue-500/35 text-blue-100';
  if (val >= 0.35) return 'bg-blue-500/20 text-blue-200';
  if (val <= -0.7) return 'bg-rose-500/35 text-rose-100';
  if (val <= -0.35) return 'bg-rose-500/20 text-rose-200';
  return 'bg-surface-2/60 text-text';
}

export function CorrelationAndSpatialSection({
  correlation,
  spatial,
}: CorrelationAndSpatialSectionProps) {
  const hasCorrelation =
    Boolean(correlation?.features?.length) && Boolean(correlation?.matrix?.length);
  const hasSpatial = Boolean(spatial?.applicable);

  if (!hasCorrelation && !hasSpatial) return null;

  return (
    <div className={`grid grid-cols-1 gap-6 ${hasCorrelation && hasSpatial ? 'lg:grid-cols-2' : ''}`}>
      {hasCorrelation && correlation && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Grid3X3 className="h-5 w-5 text-accent" />
              Matriks Korelasi Fitur
            </CardTitle>
            <CardDescription>
              Korelasi Pearson antar fitur numerik yang digunakan dalam klasterisasi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full border-collapse text-center text-xs">
                <thead className="bg-surface-2">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-text-h">Fitur</th>
                    {correlation.features.map((feat) => (
                      <th key={feat} className="px-2.5 py-2 font-semibold text-text-h whitespace-nowrap">
                        {feat}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {correlation.features.map((rowFeat, rIdx) => (
                    <tr key={rowFeat} className="border-t border-border/70">
                      <td className="bg-surface-2/60 px-3 py-2 text-left font-medium text-text-h whitespace-nowrap">
                        {rowFeat}
                      </td>
                      {correlation.features.map((colFeat, cIdx) => {
                        const val = correlation.matrix[rIdx]?.[cIdx] ?? 0;
                        return (
                          <td
                            key={`${rowFeat}-${colFeat}`}
                            className={`metric-number px-2.5 py-2 font-medium ${correlationCellStyle(val)}`}
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {hasSpatial && spatial && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MapPin className="h-5 w-5 text-accent" />
                  Uji Independensi Spasial (Chi-Square)
                </CardTitle>
                <CardDescription>
                  Menguji asosiasi antara distribusi wilayah dengan keanggotaan klaster.
                </CardDescription>
              </div>
              {spatial.significant !== null && (
                <Badge variant={spatial.significant ? 'success' : 'warning'}>
                  {spatial.significant ? 'Asosiasi Signifikan' : 'Tidak Signifikan'}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border/70 bg-surface-2/40 p-3">
                <p className="text-[11px] text-text">Chi-Square (χ²)</p>
                <p className="metric-number mt-1 text-base font-semibold text-text-h">
                  {formatDecimal(spatial.chi2, 2)}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-surface-2/40 p-3">
                <p className="text-[11px] text-text">p-value</p>
                <p className="metric-number mt-1 text-base font-semibold text-text-h">
                  {spatial.p_value !== null ? spatial.p_value.toExponential(2) : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-surface-2/40 p-3">
                <p className="text-[11px] text-text">Degrees of Freedom</p>
                <p className="metric-number mt-1 text-base font-semibold text-text-h">
                  {spatial.dof ?? '—'}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-surface-2/40 p-3">
                <p className="text-[11px] text-text">Cramér&apos;s V</p>
                <p className="metric-number mt-1 text-base font-semibold text-text-h">
                  {formatDecimal(spatial.cramers_v, 3)}
                </p>
              </div>
            </div>

            {spatial.contingency && !Array.isArray(spatial.contingency) && (
              <div className="overflow-x-auto rounded-xl border border-border/70">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-surface-2">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-text-h">Wilayah / Grup</th>
                      {Object.keys(Object.values(spatial.contingency)[0] ?? {}).map((col) => (
                        <th key={col} className="px-3 py-2 text-right font-semibold text-text-h">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(spatial.contingency)
                      .slice(0, 8)
                      .map(([rowKey, cols]) => (
                        <tr key={rowKey} className="border-t border-border/70 bg-surface-1">
                          <td className="px-3 py-2 font-medium text-text-h">{rowKey}</td>
                          {Object.values(cols).map((count, i) => (
                            <td key={i} className="metric-number px-3 py-2 text-right text-text">
                              {count}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
