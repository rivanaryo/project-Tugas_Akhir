import axios from 'axios';
import api from '../../../lib/api';
import type {
  ApiResponseEnvelope,
  BreakdownSource,
  ClusteringDrilldownData,
  ClusteringDrilldownParams,
  ClusteringFiltersResponse,
  ClusteringHistoryItem,
  ClusteringRunData,
  ClusteringRunRequest,
  DominantItem,
  DrilldownCustomer,
} from '../../../types/clustering';
import {
  normalizeDeliveryMethods,
  normalizeDominantItems,
  safeText,
  toFiniteNumber,
} from '../utils/formatters';

const BASE = '/clustering';

function unwrapData<T>(payload: ApiResponseEnvelope<T> | T): T {
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data !== undefined) {
    return (payload as ApiResponseEnvelope<T>).data;
  }
  return payload as T;
}

function unwrapDrilldownPayload(rawResponse: unknown): Record<string, unknown> {
  if (!rawResponse || typeof rawResponse !== 'object') {
    return {};
  }
  const top = rawResponse as Record<string, unknown>;
  // Jika payload sudah memiliki key domain langsung (tanpa envelope { success, data }), jangan unwrap lagi.
  if ('context' in top || 'customers' in top || 'production_breakdown' in top) {
    return top;
  }
  if ('data' in top && top.data && typeof top.data === 'object') {
    const inner = top.data as Record<string, unknown>;
    if ('context' in inner || 'customers' in inner || 'production_breakdown' in inner) {
      return inner;
    }
    if ('data' in inner && inner.data && typeof inner.data === 'object') {
      return inner.data as Record<string, unknown>;
    }
    return inner;
  }
  return top;
}

function coerceArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>);
  }
  return [];
}

function normalizeDrilldownResponse(rawResponse: unknown): ClusteringDrilldownData {
  const root = unwrapDrilldownPayload(rawResponse);
  const rawContext =
    root.context && typeof root.context === 'object'
      ? (root.context as Record<string, unknown>)
      : {};
  const rawBreakdown =
    root.production_breakdown && typeof root.production_breakdown === 'object'
      ? (root.production_breakdown as Record<string, unknown>)
      : {};

  const rawCustomers = coerceArray(root.customers);

  const customers: DrilldownCustomer[] = rawCustomers
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map((cust, idx) => {
      const deliveryList = normalizeDeliveryMethods(cust.metode_pengiriman);
      const dominantItems: DominantItem[] = normalizeDominantItems(cust.dominant_items);
      const rawClusterLabel = cust.cluster_label;
      const clusterLabelNum =
        rawClusterLabel === null || rawClusterLabel === undefined || rawClusterLabel === ''
          ? 0
          : toFiniteNumber(rawClusterLabel, 0);

      return {
        customer_id:
          typeof cust.customer_id === 'string' || typeof cust.customer_id === 'number'
            ? cust.customer_id
            : `cust-${idx}`,
        customer_name: safeText(cust.customer_name, 'Pelanggan'),
        jenjang: safeText(cust.jenjang) || null,
        wilayah: safeText(cust.wilayah) || null,
        zona_wilayah: safeText(cust.zona_wilayah) || null,
        metode_pengiriman: deliveryList.length > 0 ? deliveryList : null,
        cluster_label: clusterLabelNum,
        cluster_name: safeText(cust.cluster_name, `Klaster ${clusterLabelNum}`),
        total_orders: toFiniteNumber(cust.total_orders, 0),
        total_item: toFiniteNumber(cust.total_item, 0),
        grand_total: toFiniteNumber(cust.grand_total, 0),
        last_order_date: safeText(cust.last_order_date) || null,
        dominant_items: dominantItems,
      };
    });

  const rawJenis = (rawBreakdown.by_jenis_pakaian ?? rawBreakdown.by_category ?? []) as BreakdownSource;

  return {
    context: {
      wilayah: safeText(rawContext.wilayah) || null,
      cluster_label:
        rawContext.cluster_label === null ||
        rawContext.cluster_label === undefined ||
        rawContext.cluster_label === ''
          ? null
          : toFiniteNumber(rawContext.cluster_label, 0),
      cluster_name: safeText(rawContext.cluster_name) || null,
      total_customers: toFiniteNumber(rawContext.total_customers, customers.length),
      total_orders: toFiniteNumber(rawContext.total_orders, 0),
      total_item: toFiniteNumber(rawContext.total_item, 0),
      total_omzet: toFiniteNumber(rawContext.total_omzet, 0),
    },
    customers,
    production_breakdown: {
      by_jenis_pakaian: rawJenis ?? [],
      by_category: (rawBreakdown.by_category ?? rawJenis ?? []) as BreakdownSource,
      by_material: (rawBreakdown.by_material ?? []) as BreakdownSource,
      by_gramasi: (rawBreakdown.by_gramasi ?? []) as BreakdownSource,
      by_tipe_lengan: (rawBreakdown.by_tipe_lengan ?? []) as BreakdownSource,
      by_size: (rawBreakdown.by_size ?? []) as BreakdownSource,
    },
  };
}

export interface ClusteringErrorInfo {
  status: number | null;
  kind: 'validation' | 'service_unavailable' | 'network' | 'generic';
  title: string;
  message: string;
  details: string[];
}

export function getClusteringErrorInfo(error: unknown): ClusteringErrorInfo {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const responseData = error.response?.data as
      | {
          message?: string;
          error?: string;
          errors?: Record<string, string[] | string>;
        }
      | undefined;

    const details: string[] = [];
    if (responseData?.errors && typeof responseData.errors === 'object') {
      for (const [field, msgs] of Object.entries(responseData.errors)) {
        if (Array.isArray(msgs)) {
          details.push(`${field}: ${msgs.join(', ')}`);
        } else if (typeof msgs === 'string') {
          details.push(`${field}: ${msgs}`);
        }
      }
    }

    const serverMsg =
      (typeof responseData?.message === 'string' && responseData.message.trim()) ||
      (typeof responseData?.error === 'string' && responseData.error.trim()) ||
      '';

    if (status === 422) {
      return {
        status: 422,
        kind: 'validation',
        title: 'Kombinasi Filter Tidak Memenuhi Syarat Klasterisasi (HTTP 422)',
        message:
          serverMsg ||
          'Data hasil filter terlalu sedikit untuk dikelompokkan (minimal 3 entitas diperlukan). Longgarkan atau reset beberapa filter lalu jalankan ulang.',
        details,
      };
    }

    if (status === 503) {
      return {
        status: 503,
        kind: 'service_unavailable',
        title: 'Layanan Python K-Means Tidak Tersedia (HTTP 503)',
        message:
          serverMsg ||
          'Microservice Python analitik clustering belum aktif atau sedang tidak dapat dijangkau oleh backend Laravel. Pastikan service Python berjalan lalu coba lagi.',
        details,
      };
    }

    if (!error.response) {
      return {
        status: null,
        kind: 'network',
        title: 'Koneksi ke Server Gagal',
        message: 'Tidak dapat terhubung ke backend Laravel. Periksa server API dan jaringan Anda.',
        details: [],
      };
    }

    return {
      status,
      kind: 'generic',
      title: `Permintaan Gagal${status ? ` (HTTP ${status})` : ''}`,
      message: serverMsg || 'Terjadi kesalahan saat memproses analisis K-Means Clustering.',
      details,
    };
  }

  return {
    status: null,
    kind: 'generic',
    title: 'Terjadi Kesalahan',
    message: error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.',
    details: [],
  };
}

function cleanRunRequest(request: ClusteringRunRequest): ClusteringRunRequest {
  const payload: ClusteringRunRequest = {
    mode: request.mode,
    n_clusters: request.n_clusters ?? null,
    save_history: Boolean(request.save_history),
  };

  if (request.periode_from) payload.periode_from = request.periode_from;
  else if (request.periode_from === null) payload.periode_from = null;

  if (request.periode_to) payload.periode_to = request.periode_to;
  else if (request.periode_to === null) payload.periode_to = null;

  if (request.wilayah?.length) payload.wilayah = request.wilayah;
  if (request.jenjang?.length) payload.jenjang = request.jenjang;
  if (request.jenis_pakaian?.length) payload.jenis_pakaian = request.jenis_pakaian;
  if (request.material?.length) payload.material = request.material;
  if (request.gramasi?.length) payload.gramasi = request.gramasi;
  if (request.ukuran?.length) payload.ukuran = request.ukuran;

  return payload;
}

export const clusteringService = {
  getFilters: async (): Promise<ClusteringFiltersResponse> => {
    const response = await api.get<ApiResponseEnvelope<ClusteringFiltersResponse> | ClusteringFiltersResponse>(
      `${BASE}/filters`
    );
    return unwrapData(response.data);
  },

  runClustering: async (request: ClusteringRunRequest): Promise<ClusteringRunData> => {
    const payload = cleanRunRequest(request);
    const response = await api.post<ApiResponseEnvelope<ClusteringRunData> | ClusteringRunData>(
      `${BASE}/run`,
      payload
    );
    return unwrapData(response.data);
  },

  getDrilldown: async (params: ClusteringDrilldownParams): Promise<ClusteringDrilldownData> => {
    const query: Record<string, string | number> = {};
    if (params.run_id !== undefined && params.run_id !== null && String(params.run_id) !== '') {
      query.run_id = params.run_id;
    }
    if (params.wilayah) query.wilayah = params.wilayah;
    if (params.cluster_label !== undefined && params.cluster_label !== null) {
      query.cluster_label = params.cluster_label;
    }
    if (params.customer_id !== undefined && params.customer_id !== null && String(params.customer_id) !== '') {
      query.customer_id = params.customer_id;
    }
    if (params.periode_from) query.periode_from = params.periode_from;
    if (params.periode_to) query.periode_to = params.periode_to;

    const response = await api.get<ApiResponseEnvelope<ClusteringDrilldownData> | ClusteringDrilldownData>(
      `${BASE}/drilldown`,
      { params: query }
    );
    return normalizeDrilldownResponse(response.data);
  },

  getHistory: async (): Promise<ClusteringHistoryItem[]> => {
    const response = await api.get<
      ApiResponseEnvelope<ClusteringHistoryItem[] | { data: ClusteringHistoryItem[] }> | ClusteringHistoryItem[]
    >(`${BASE}/history`);
    const unwrapped = unwrapData(response.data);
    if (Array.isArray(unwrapped)) return unwrapped;
    if (unwrapped && typeof unwrapped === 'object' && 'data' in unwrapped && Array.isArray(unwrapped.data)) {
      return unwrapped.data;
    }
    return [];
  },

  getHistoryById: async (id: string | number): Promise<ClusteringRunData> => {
    const response = await api.get<
      ApiResponseEnvelope<ClusteringRunData | { result?: ClusteringRunData; payload?: ClusteringRunData }> | ClusteringRunData
    >(`${BASE}/history/${id}`);
    const unwrapped = unwrapData(response.data);
    if (unwrapped && typeof unwrapped === 'object' && 'summary' in unwrapped) {
      return unwrapped;
    }
    if (unwrapped && typeof unwrapped === 'object' && 'result' in unwrapped && unwrapped.result) {
      return unwrapped.result;
    }
    if (unwrapped && typeof unwrapped === 'object' && 'payload' in unwrapped && unwrapped.payload) {
      return unwrapped.payload;
    }
    return unwrapped as ClusteringRunData;
  },

  exportCsv: async (id: string | number): Promise<{ blob: Blob; filename: string }> => {
    const response = await api.get(`${BASE}/export/${id}`, {
      responseType: 'blob',
    });

    const contentDisposition = response.headers['content-disposition'] as string | undefined;
    let filename = `clustering-run-${id}.csv`;
    if (contentDisposition) {
      const match = /filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i.exec(contentDisposition);
      if (match?.[1]) {
        filename = decodeURIComponent(match[1]);
      }
    }

    return {
      blob: response.data as Blob,
      filename,
    };
  },
};
