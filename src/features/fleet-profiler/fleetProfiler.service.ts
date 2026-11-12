import axios from 'axios';
import api from '../../lib/api';
import { workspaceSchema, type FleetWorkspace, type LoadPredictionPayload } from './fleetProfile';

export const FLEET_WORKSPACE_QUERY_KEY = ['fleet-profiler', 'workspace'] as const;

interface ApiSuccess<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface PaginatedMeta {
  total?: number;
  per_page?: number;
  current_page?: number;
  last_page?: number;
}

interface PredictionRecord {
  id: string;
  mode?: string;
  spk_number?: string;
  created_at?: string;
  prediction?: LoadPredictionPayload | null;
  payload?: LoadPredictionPayload | null;
}

export interface FleetDelivery {
  id: string;
  delivery_number: string;
  delivery_date?: string | null;
  status?: number | string | null;
  customer?: string | null;
  items_count?: number;
  total_qty?: number;
  ready?: boolean;
}

export interface ComputePredictionParams {
  generations?: number;
  population_size?: number;
  seed?: number;
  max_seconds?: number;
}

const BASE = '/fleet-profiler';

const unwrapPrediction = (record: PredictionRecord | null | undefined): LoadPredictionPayload | null => {
  return record?.prediction ?? record?.payload ?? null;
};

export const fleetApiErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    if (data?.errors) {
      return Object.entries(data.errors).slice(0, 6).map(([path, messages]) => `${path}: ${messages.join(', ')}`).join('\n');
    }
    if (typeof data?.message === 'string' && data.message) return data.message;
  }
  return '';
};

export const fleetProfilerService = {
  getWorkspace: async (): Promise<FleetWorkspace> => {
    const response = await api.get<FleetWorkspace>(`${BASE}/workspace`);
    return workspaceSchema.parse(response.data);
  },

  saveWorkspace: async (workspace: FleetWorkspace): Promise<FleetWorkspace> => {
    const response = await api.put<FleetWorkspace>(`${BASE}/workspace`, workspace);
    return workspaceSchema.parse(response.data);
  },

  importWorkspace: async (payload: unknown): Promise<FleetWorkspace> => {
    const response = await api.post<FleetWorkspace>(`${BASE}/workspace/import`, payload);
    return workspaceSchema.parse(response.data);
  },

  listDeliveries: async (search?: string): Promise<{ deliveries: FleetDelivery[]; meta?: PaginatedMeta }> => {
    const response = await api.get<ApiSuccess<FleetDelivery[]>>(`${BASE}/deliveries`, { params: search ? { search } : {} });
    return { deliveries: response.data.data ?? [], meta: (response.data as { meta?: PaginatedMeta }).meta };
  },

  createProfileFromDelivery: async (payload: { sales_delivery_id: string; container_id: string; spk_number?: string }): Promise<unknown> => {
    const response = await api.post<ApiSuccess<unknown>>(`${BASE}/profiles/from-delivery`, payload);
    return response.data.data;
  },

  getLatestPrediction: async (profileId: string): Promise<LoadPredictionPayload | null> => {
    const response = await api.get<ApiSuccess<PredictionRecord | null>>(`${BASE}/profiles/${profileId}/predictions/latest`);
    return unwrapPrediction(response.data.data);
  },

  computePrediction: async (profileId: string, params: ComputePredictionParams = {}): Promise<LoadPredictionPayload | null> => {
    const response = await api.post<ApiSuccess<PredictionRecord>>(`${BASE}/profiles/${profileId}/predictions/compute`, params);
    return unwrapPrediction(response.data.data);
  },
};
