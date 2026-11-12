import { useContext } from 'react';
import { AuthContext } from './components/AuthContext';

export type AppRole = 'owner' | 'sales' | 'warehouse';
export type FleetProfilerAction = 'read' | 'write' | 'compute';
export type ModuleKey =
  | 'dashboard'
  | 'masterdata'
  | 'sales'
  | 'inventory'
  | 'finance'
  | 'production'
  | 'production-receipts'
  | 'purchase-orders'
  | 'rd'
  | 'fleet-profiler';

export const normalizeRole = (role?: string | null): string => (role ?? '').trim().toLowerCase();

/**
 * Role efektif untuk RBAC frontend.
 * - 'admin' diperlakukan sebagai 'owner' (full access).
 * - Role kosong/tidak dikenal dianggap 'owner' untuk backward compat sesi lama;
 *   backend tetap menegakkan 403 untuk request yang tidak berhak.
 */
export const effectiveRole = (role?: string | null): AppRole => {
  const normalized = normalizeRole(role);
  if (normalized === 'sales' || normalized === 'warehouse') return normalized;
  return 'owner';
};

/**
 * Matrix akses modul (lihat api-responses.json → rbac):
 * - dashboard & masterdata: semua role (masterdata read-only untuk sales/gudang)
 * - sales: owner + sales | inventory: owner + warehouse
 * - finance, rd: owner saja
 * - production (work-orders, tracking, material-checklist): owner saja
 * - production-receipts (good-receipts, finished-goods-receipts): owner + warehouse (full)
 * - purchase-orders: owner full, warehouse read-only
 * - fleet-profiler: semua role
 */
const MODULE_ACCESS: Record<ModuleKey, AppRole[]> = {
  dashboard: ['owner', 'sales', 'warehouse'],
  masterdata: ['owner', 'sales', 'warehouse'],
  sales: ['owner', 'sales'],
  inventory: ['owner', 'warehouse'],
  finance: ['owner'],
  production: ['owner'],
  'production-receipts': ['owner', 'warehouse'],
  'purchase-orders': ['owner', 'warehouse'],
  rd: ['owner'],
  'fleet-profiler': ['owner', 'sales', 'warehouse'],
};

/** Role yang boleh WRITE pada modul (di luar fleet-profiler yang punya matrix sendiri). */
const MODULE_WRITE_ACCESS: Record<ModuleKey, AppRole[]> = {
  dashboard: ['owner'],
  masterdata: ['owner'],
  sales: ['owner', 'sales'],
  inventory: ['owner', 'warehouse'],
  finance: ['owner'],
  production: ['owner'],
  'production-receipts': ['owner', 'warehouse'],
  'purchase-orders': ['owner'],
  rd: ['owner'],
  'fleet-profiler': ['owner'],
};

export const canAccessModule = (role: string | null | undefined, module: ModuleKey): boolean =>
  MODULE_ACCESS[module].includes(effectiveRole(role));

export const canWriteModule = (role: string | null | undefined, module: ModuleKey): boolean =>
  MODULE_WRITE_ACCESS[module].includes(effectiveRole(role));

/**
 * Matrix akses Fleet Profiler (lihat api-responses.json → rbac):
 * - read:   owner, admin, sales, warehouse
 * - write:  owner, admin (POST/PUT/DELETE fleets, profiles, workspace, import, predictions manual)
 * - compute: owner, admin, warehouse (POST predictions/compute)
 */
export const canFleetProfiler = (role: string | null | undefined, action: FleetProfilerAction): boolean => {
  const effective = effectiveRole(role);
  if (action === 'read') return true;
  if (action === 'compute') return effective === 'owner' || effective === 'warehouse';
  return effective === 'owner';
};

export const useEffectiveRole = (): AppRole => {
  const context = useContext(AuthContext);
  return effectiveRole(context?.user?.role);
};

export const useRole = () => {
  const context = useContext(AuthContext);
  return { role: effectiveRole(context?.user?.role), user: context?.user ?? null };
};

export const useCanAccessModule = (module: ModuleKey) => {
  const { role } = useRole();
  return canAccessModule(role, module);
};

export const useCanWriteModule = (module: ModuleKey) => {
  const { role } = useRole();
  return canWriteModule(role, module);
};

export const useFleetPermissions = () => {
  const role = useEffectiveRole();
  const canWrite = canFleetProfiler(role, 'write');
  const canCompute = canFleetProfiler(role, 'compute');
  return { role, canWrite, canCompute, readOnly: !canWrite } as const;
};
