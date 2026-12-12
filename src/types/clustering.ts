export type ClusteringMode = 'wilayah' | 'pelanggan' | 'produksi';

export interface ClusteringModeOption {
  value: ClusteringMode;
  label: string;
}

export interface ClusteringPeriodsMeta {
  min_date: string | null;
  max_date: string | null;
  years: number[];
}

export interface ClusteringFiltersResponse {
  modes: ClusteringModeOption[];
  periods: ClusteringPeriodsMeta;
  wilayah: string[];
  zona_wilayah: string[];
  jenjang: string[];
  jenis_pakaian: string[];
  materials: string[];
  gramasi: number[];
  sizes: string[];
  metode_pengiriman: string[];
}

export interface ClusteringRunRequest {
  mode: ClusteringMode;
  periode_from?: string | null;
  periode_to?: string | null;
  wilayah?: string[];
  jenjang?: string[];
  jenis_pakaian?: string[];
  material?: string[];
  gramasi?: number[];
  ukuran?: string[];
  n_clusters?: number | null;
  save_history?: boolean;
}

export interface ClusteringSummary {
  mode: ClusteringMode;
  total_records: number;
  total_entities: number;
  optimal_k: number;
  silhouette_score: number;
  silhouette_category: string;
  dbi_score: number;
  chi_score: number;
}

export interface ElbowCurvePoint {
  k: number;
  sse: number;
  silhouette: number;
  dbi: number;
  chi: number;
}

export interface PcaExplainedVariance {
  pc1: number;
  pc2: number;
  total: number;
}

export interface DominantItem {
  product_name: string;
  jenis_pakaian?: string | null;
  material?: string | null;
  gramasi?: number | string | null;
  tipe_lengan?: string | null;
  size?: string | null;
  quantity: number;
  total_amount?: number | null;
  total_omzet?: number | null;
}

export type DominantItemSummaryValue =
  | string
  | DominantItem
  | DominantItem[]
  | Record<string, unknown>
  | null;

export interface ClusterProfile {
  cluster_label: number;
  cluster_name: string;
  member_count: number;
  avg_recency: number | null;
  avg_frequency: number | null;
  avg_grand_total: number;
  avg_total_item: number;
  feature_means: Record<string, number>;
  dominant_item_summary: DominantItemSummaryValue;
}

export interface ClusterAssignment {
  entity_id: string | number;
  entity_name: string;
  wilayah: string | null;
  jenjang: string | null;
  cluster_label: number;
  cluster_name: string;
  pca_x: number;
  pca_y: number;
  recency: number | null;
  frequency: number | null;
  grand_total: number;
  total_item: number;
  dominant_items: DominantItem[] | string[] | null;
  metadata: Record<string, unknown> | null;
}

export interface BreakdownItemObject {
  label?: string;
  name?: string;
  key?: string;
  size?: string;
  material?: string;
  category?: string;
  jenis_pakaian?: string;
  gramasi?: string | number;
  tipe_lengan?: string;
  quantity?: number;
  qty?: number;
  total_item?: number;
  count?: number;
  value?: number;
  total_omzet?: number;
  percentage?: number;
}

export type BreakdownSource =
  | Record<string, number | { quantity?: number; total_item?: number; count?: number; value?: number; total_omzet?: number }>
  | BreakdownItemObject[]
  | null
  | undefined;

export interface RunProductionBreakdown {
  by_size: BreakdownSource;
  by_material: BreakdownSource;
  by_category: BreakdownSource;
}

export interface CorrelationMatrix {
  features: string[];
  matrix: number[][];
}

export interface SpatialStats {
  applicable: boolean;
  chi2: number | null;
  p_value: number | null;
  dof: number | null;
  cramers_v: number | null;
  significant: boolean | null;
  contingency: Record<string, Record<string, number>> | number[][] | null;
}

export interface ClusteringRunData {
  run_id: string | number | null;
  saved: boolean;
  summary: ClusteringSummary;
  elbow_curve: ElbowCurvePoint[];
  pca_explained_variance: PcaExplainedVariance;
  cluster_profiles: ClusterProfile[];
  assignments: ClusterAssignment[];
  production_breakdown: RunProductionBreakdown;
  correlation_matrix: CorrelationMatrix;
  spatial_stats: SpatialStats;
}

export interface ClusteringDrilldownParams {
  run_id?: string | number | null;
  wilayah?: string | null;
  cluster_label?: number | null;
  customer_id?: string | number | null;
  periode_from?: string | null;
  periode_to?: string | null;
}

export interface DrilldownContext {
  wilayah: string | null;
  cluster_label?: number | null;
  cluster_name?: string | null;
  total_customers: number;
  total_orders: number;
  total_item: number;
  total_omzet: number;
}

export interface DrilldownCustomer {
  customer_id: string | number;
  customer_name: string;
  jenjang: string | null;
  wilayah: string | null;
  zona_wilayah: string | null;
  metode_pengiriman: string[] | string | null;
  cluster_label: number;
  cluster_name: string;
  total_orders: number;
  total_item: number;
  grand_total: number;
  last_order_date: string | null;
  dominant_items: DominantItem[] | string[] | null;
}

export interface DrilldownProductionBreakdown {
  by_jenis_pakaian?: BreakdownSource;
  by_category?: BreakdownSource;
  by_material?: BreakdownSource;
  by_gramasi?: BreakdownSource;
  by_tipe_lengan?: BreakdownSource;
  by_size?: BreakdownSource;
}

export interface ClusteringDrilldownData {
  context: DrilldownContext;
  customers: DrilldownCustomer[];
  production_breakdown: DrilldownProductionBreakdown;
}

export interface ClusteringHistoryItem {
  id: string | number;
  run_id?: string | number;
  mode: ClusteringMode;
  created_at: string;
  periode_from?: string | null;
  periode_to?: string | null;
  optimal_k?: number;
  total_records?: number;
  total_entities?: number;
  silhouette_score?: number;
  silhouette_category?: string;
  dbi_score?: number;
  chi_score?: number;
  filters?: Record<string, unknown> | null;
  summary?: Partial<ClusteringSummary> | null;
}

export interface ApiResponseEnvelope<T> {
  success?: boolean;
  message?: string;
  data: T;
}
