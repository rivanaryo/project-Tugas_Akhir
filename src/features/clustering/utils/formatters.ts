import type {
  BreakdownItemObject,
  BreakdownSource,
  ClusteringMode,
  DominantItem,
  DominantItemSummaryValue,
} from '../../../types/clustering';

export interface ClusterPalette {
  stroke: string;
  fill: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
}

const CLUSTER_PALETTES: ClusterPalette[] = [
  {
    stroke: '#3b82f6',
    fill: 'rgba(59, 130, 246, 0.22)',
    bgClass: 'bg-blue-500/10',
    borderClass: 'border-blue-500/40',
    textClass: 'text-blue-400',
    badgeClass: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
  },
  {
    stroke: '#10b981',
    fill: 'rgba(16, 185, 129, 0.22)',
    bgClass: 'bg-emerald-500/10',
    borderClass: 'border-emerald-500/40',
    textClass: 'text-emerald-400',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  {
    stroke: '#f59e0b',
    fill: 'rgba(245, 158, 11, 0.22)',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/40',
    textClass: 'text-amber-400',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  {
    stroke: '#8b5cf6',
    fill: 'rgba(139, 92, 246, 0.22)',
    bgClass: 'bg-violet-500/10',
    borderClass: 'border-violet-500/40',
    textClass: 'text-violet-400',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  },
  {
    stroke: '#ec4899',
    fill: 'rgba(236, 72, 153, 0.22)',
    bgClass: 'bg-pink-500/10',
    borderClass: 'border-pink-500/40',
    textClass: 'text-pink-400',
    badgeClass: 'border-pink-500/30 bg-pink-500/10 text-pink-300',
  },
  {
    stroke: '#06b6d4',
    fill: 'rgba(6, 182, 212, 0.22)',
    bgClass: 'bg-cyan-500/10',
    borderClass: 'border-cyan-500/40',
    textClass: 'text-cyan-400',
    badgeClass: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  },
  {
    stroke: '#f97316',
    fill: 'rgba(249, 115, 22, 0.22)',
    bgClass: 'bg-orange-500/10',
    borderClass: 'border-orange-500/40',
    textClass: 'text-orange-400',
    badgeClass: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  },
  {
    stroke: '#84cc16',
    fill: 'rgba(132, 204, 22, 0.22)',
    bgClass: 'bg-lime-500/10',
    borderClass: 'border-lime-500/40',
    textClass: 'text-lime-400',
    badgeClass: 'border-lime-500/30 bg-lime-500/10 text-lime-300',
  },
];

export function toFiniteNumber(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return fallback;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function safeText(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const joined = value.map((item) => safeText(item)).filter(Boolean).join(', ');
    return joined || fallback;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidate = obj.label ?? obj.name ?? obj.product_name ?? obj.value ?? obj.title;
    if (candidate !== undefined && candidate !== null && typeof candidate !== 'object') {
      return String(candidate);
    }
    return fallback;
  }
  return fallback;
}

export function getClusterPalette(clusterLabel: unknown): ClusterPalette {
  const num = Number(clusterLabel);
  const safeIndex = Number.isFinite(num)
    ? Math.abs(Math.trunc(num)) % CLUSTER_PALETTES.length
    : 0;
  return CLUSTER_PALETTES[safeIndex] ?? CLUSTER_PALETTES[0];
}

export function formatRupiah(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(value: unknown, maximumFractionDigits = 0): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits }).format(num);
}

export function formatDecimal(value: unknown, digits = 3): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(digits);
}

export function formatRecencyScore(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateId(value: unknown): string {
  const str = safeText(value).trim();
  if (!str) return '—';
  const parsed = new Date(str.length === 10 ? `${str}T00:00:00Z` : str);
  if (Number.isNaN(parsed.getTime())) return str;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimeId(value: unknown): string {
  const str = safeText(value).trim();
  if (!str) return '—';
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function getModeLabel(mode: ClusteringMode): string {
  switch (mode) {
    case 'wilayah':
      return 'Tingkat 1: Klaster Wilayah & Total Penjualan';
    case 'pelanggan':
      return 'Tingkat 2: Segmentasi Pelanggan Loyal (RFM)';
    case 'produksi':
      return 'Tingkat 3: Clustering Produk & Produksi';
  }
}

export function getSilhouetteBadgeVariant(category: unknown): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
  const normalized = safeText(category).toLowerCase();
  if (normalized.includes('kuat') || normalized.includes('strong') || normalized.includes('baik') || normalized.includes('good')) {
    return 'success';
  }
  if (normalized.includes('sedang') || normalized.includes('cukup') || normalized.includes('reasonable') || normalized.includes('moderate')) {
    return 'info';
  }
  if (normalized.includes('lemah') || normalized.includes('weak')) {
    return 'warning';
  }
  if (normalized.includes('buruk') || normalized.includes('poor') || normalized.includes('tidak')) {
    return 'danger';
  }
  return 'secondary';
}

export function normalizeDeliveryMethods(method: unknown): string[] {
  if (method === null || method === undefined) return [];
  const rawList: string[] = [];

  if (Array.isArray(method)) {
    for (const item of method) {
      const text = safeText(item).trim();
      if (text) rawList.push(text);
    }
  } else if (typeof method === 'string') {
    for (const part of method.split(',')) {
      const text = part.trim();
      if (text) rawList.push(text);
    }
  } else {
    const text = safeText(method).trim();
    if (text) rawList.push(text);
  }

  return Array.from(new Set(rawList));
}

export function getDeliveryBadgeClasses(method: unknown): string {
  const normalized = safeText(method).trim().toUpperCase();
  if (normalized === 'MANDIRI') {
    return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';
  }
  if (normalized === 'LALAMOVE') {
    return 'border-amber-500/35 bg-amber-500/10 text-amber-300';
  }
  if (normalized === 'INDAH') {
    return 'border-sky-500/35 bg-sky-500/10 text-sky-300';
  }
  return 'border-slate-600 bg-slate-900/60 text-slate-300';
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];

export interface NormalizedBreakdownRow {
  label: string;
  value: number;
  percentage: number;
}

function extractNumericValue(item: BreakdownItemObject): number {
  const candidate =
    item.total_item ??
    item.quantity ??
    item.qty ??
    item.count ??
    item.value ??
    item.total_omzet ??
    0;
  return toFiniteNumber(candidate, 0);
}

function extractLabel(item: BreakdownItemObject, index: number): string {
  const raw =
    item.label ??
    item.name ??
    item.key ??
    item.size ??
    item.material ??
    item.category ??
    item.jenis_pakaian ??
    item.tipe_lengan ??
    (item.gramasi !== undefined && item.gramasi !== null ? `${safeText(item.gramasi)} gsm` : undefined);
  const str = safeText(raw).trim();
  return str || `Item ${index + 1}`;
}

export function normalizeBreakdown(source: BreakdownSource, sortBySizeOrder = false): NormalizedBreakdownRow[] {
  if (!source || typeof source !== 'object') return [];

  let rawRows: Array<{ label: string; value: number }>;

  if (Array.isArray(source)) {
    rawRows = source
      .filter((item): item is BreakdownItemObject => item !== null && item !== undefined)
      .map((item, idx) => {
        if (typeof item !== 'object') {
          return { label: safeText(item, `Item ${idx + 1}`), value: 0 };
        }
        return {
          label: extractLabel(item, idx),
          value: extractNumericValue(item),
        };
      });
  } else {
    rawRows = Object.entries(source).map(([key, val]) => {
      if (typeof val === 'number' || typeof val === 'string') {
        return { label: key, value: toFiniteNumber(val, 0) };
      }
      if (val && typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        const candidate =
          obj.total_item ??
          obj.quantity ??
          obj.qty ??
          obj.count ??
          obj.value ??
          obj.total_omzet ??
          0;
        return { label: key, value: toFiniteNumber(candidate, 0) };
      }
      return { label: key, value: 0 };
    });
  }

  rawRows = rawRows.filter((row) => row.value > 0 || row.label.trim().length > 0);

  if (sortBySizeOrder) {
    rawRows.sort((a, b) => {
      const idxA = SIZE_ORDER.indexOf(a.label.trim().toUpperCase());
      const idxB = SIZE_ORDER.indexOf(b.label.trim().toUpperCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return b.value - a.value;
    });
  } else {
    rawRows.sort((a, b) => b.value - a.value);
  }

  const total = rawRows.reduce((sum, item) => sum + Math.max(0, toFiniteNumber(item.value, 0)), 0);

  return rawRows.map((row) => {
    const val = toFiniteNumber(row.value, 0);
    return {
      label: safeText(row.label, 'Lainnya'),
      value: val,
      percentage: total > 0 ? (val / total) * 100 : 0,
    };
  });
}

export function normalizeDominantItems(items: unknown): DominantItem[] {
  if (!items) return [];

  let list: unknown[] = [];
  if (Array.isArray(items)) {
    list = items;
  } else if (typeof items === 'object') {
    const obj = items as Record<string, unknown>;
    if ('product_name' in obj) {
      list = [obj];
    } else {
      list = Object.values(obj);
    }
  } else if (typeof items === 'string') {
    const trimmed = items.trim();
    return trimmed ? [{ product_name: trimmed, quantity: 0 }] : [];
  }

  return list
    .filter((entry) => entry !== null && entry !== undefined)
    .map((entry) => {
      if (typeof entry === 'string') {
        return { product_name: entry, quantity: 0 };
      }
      if (typeof entry !== 'object') {
        return { product_name: safeText(entry, 'Produk'), quantity: 0 };
      }
      const item = entry as Record<string, unknown>;
      const rawGramasi = item.gramasi;
      const gramasiValue =
        rawGramasi === null || rawGramasi === undefined || rawGramasi === ''
          ? null
          : typeof rawGramasi === 'number' || typeof rawGramasi === 'string'
            ? rawGramasi
            : safeText(rawGramasi, '');

      const rawOmzet = item.total_omzet ?? item.total_amount;
      const omzetNum = rawOmzet === null || rawOmzet === undefined || rawOmzet === ''
        ? null
        : toFiniteNumber(rawOmzet, 0);

      return {
        product_name: safeText(item.product_name, 'Produk'),
        jenis_pakaian: safeText(item.jenis_pakaian) || null,
        material: safeText(item.material) || null,
        gramasi: gramasiValue,
        tipe_lengan: safeText(item.tipe_lengan) || null,
        size: safeText(item.size) || null,
        quantity: toFiniteNumber(item.quantity ?? item.total_item ?? item.qty, 0),
        total_amount: omzetNum,
        total_omzet: omzetNum,
      };
    });
}

export function formatDominantItemSummary(summary: DominantItemSummaryValue): string {
  if (!summary) return 'Belum ada ringkasan item dominan';
  if (typeof summary === 'string') return summary;
  if (Array.isArray(summary)) {
    const formatted = summary
      .slice(0, 3)
      .map((item) => {
        if (typeof item === 'string') return item;
        if (!item || typeof item !== 'object') return safeText(item);
        const details = [
          safeText(item.material),
          item.gramasi ? `${safeText(item.gramasi)}gsm` : '',
          safeText(item.tipe_lengan),
        ]
          .filter(Boolean)
          .join(' · ');
        const qtyVal = toFiniteNumber(item.quantity, 0);
        const qty = qtyVal > 0 ? ` (${formatNumber(qtyVal)} pcs)` : '';
        return `${safeText(item.product_name, 'Produk')}${details ? ` [${details}]` : ''}${qty}`;
      })
      .filter(Boolean)
      .join(', ');
    return formatted || 'Belum ada ringkasan item dominan';
  }
  if (typeof summary === 'object') {
    if ('product_name' in summary) {
      const item = summary as DominantItem;
      const details = [
        safeText(item.material),
        item.gramasi ? `${safeText(item.gramasi)}gsm` : '',
        safeText(item.tipe_lengan),
      ]
        .filter(Boolean)
        .join(' · ');
      return `${safeText(item.product_name, 'Produk')}${details ? ` (${details})` : ''}`;
    }
    const entries = Object.entries(summary as Record<string, unknown>)
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${safeText(v, '-')}`);
    return entries.join(' · ') || 'Belum ada ringkasan item dominan';
  }
  return safeText(summary, 'Belum ada ringkasan item dominan');
}
