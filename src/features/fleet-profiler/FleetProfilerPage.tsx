import { useContext, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Box, Boxes, ChevronRight, Code2, Download, Info, Layers, LogOut, Save, ShieldCheck, Truck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { BinStudioPage } from './BinStudioPage';
import { BoxTablePage, FleetTablePage } from './FleetTables';
import { downloadJson, workspaceSchema, type FleetWorkspace } from './fleetProfile';
import { FLEET_WORKSPACE_QUERY_KEY, fleetApiErrorMessage, fleetProfilerService } from './fleetProfiler.service';
import { useFleetPermissions } from '../auth/rbac';
import { AuthContext } from '../auth/components/AuthContext';
import './fleet-profiler.css';

const roleLabels: Record<string, string> = { sales: 'Staf Sales', warehouse: 'Staf Gudang' };

const navigation = [
  { to: '/fleet-profiler/studio', label: '3D Bin Studio', icon: Boxes, description: 'Visualisasi 3D dan hasil optimasi muatan GA+BLF.' },
  { to: '/fleet-profiler', label: 'Fleet Profiler', icon: Truck, description: 'Kelola armada dan dimensi ruang muat dalam satu tabel.' },
  { to: '/fleet-profiler/boxes', label: 'Daftar Box', icon: Box, description: 'Kelola data box, ukuran, dan karakteristik kargo.' },
];

function WorkspaceNavigation({ boxCount, fleetCount, isOwner }: { boxCount: number; fleetCount: number; isOwner: boolean }) {
  return <>
    {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'fp-nav-active' : ''}>
      <Icon className="h-4 w-4 shrink-0" /><span>{label}</span>
      <span className="fp-nav-count">{to.endsWith('/studio') ? '3D' : to.endsWith('/boxes') ? boxCount : fleetCount}</span>
    </NavLink>)}
    {isOwner && <Link to="/dashboard"><ArrowLeft className="h-4 w-4 shrink-0" />Dashboard ERP<ArrowUpRight className="ml-auto h-3.5 w-3.5" /></Link>}
  </>;
}

export function FleetProfilerPage() {
  const queryClient = useQueryClient();
  const { role, canWrite, canCompute } = useFleetPermissions();
  const authContext = useContext(AuthContext);
  const handleLogout = async () => {
    await authContext?.logout();
  };
  const workspaceQuery = useQuery({
    queryKey: FLEET_WORKSPACE_QUERY_KEY,
    queryFn: fleetProfilerService.getWorkspace,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const workspace = workspaceQuery.data ?? null;
  const loading = workspaceQuery.isPending;
  const loadError = workspaceQuery.isError ? 'Workspace gagal dimuat dari server. Periksa koneksi dan coba lagi.' : '';
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [json, setJson] = useState('');
  const [jsonError, setJsonError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/+$/, '');
  const current = navigation.find((item) => item.to === currentPath) ?? navigation[1];
  const Icon = current.icon;

  const persist = async (next: FleetWorkspace): Promise<boolean> => {
    setSaving(true);
    try {
      queryClient.setQueryData(FLEET_WORKSPACE_QUERY_KEY, await fleetProfilerService.saveWorkspace(workspaceSchema.parse(next)));
      setDirty(false);
      return true;
    } catch (error) {
      setDirty(true);
      toast.error(fleetApiErrorMessage(error) || 'Gagal menyimpan ke server.');
      return false;
    } finally {
      setSaving(false);
    }
  };
  const update = (next: FleetWorkspace) => {
    if (!canWrite) return Promise.resolve(false);
    queryClient.setQueryData(FLEET_WORKSPACE_QUERY_KEY, next);
    setDirty(true);
    return persist(next);
  };
  const applyImport = async () => {
    try {
      const payload: unknown = JSON.parse(json);
      const imported = await fleetProfilerService.importWorkspace(payload);
      const saved = await update(imported);
      setJsonOpen(false);
      setJsonError('');
      if (saved) toast.success('Data JSON berhasil diimpor dan tersimpan ke server.');
    } catch (error) {
      if (error instanceof SyntaxError) {
        setJsonError('JSON tidak valid. Periksa tanda kutip, koma, dan struktur data.');
      } else {
        setJsonError(fleetApiErrorMessage(error) || 'Impor gagal. Periksa format data.');
      }
    }
  };
  const save = async () => {
    if (!workspace || !canWrite) return;
    if (await persist(workspace)) toast.success('Seluruh armada dan box berhasil disimpan ke server.');
  };

  return <div className="fp-app">
    <header className="fp-topbar">
      <Link to="/fleet-profiler/studio" className="fp-brand"><Boxes className="h-7 w-7" /><span>LOAD<span className="text-white">OPT</span><small>LOGISTICS WORKSPACE</small></span></Link>
      <div className="fp-top-tab"><Icon className="h-4 w-4" />{current.label}</div>
      <div className="fp-top-actions"><span className="fp-local"><span />TERHUBUNG KE SERVER</span>{canWrite && <Button asChild variant="secondary" size="sm"><Link to="/dashboard"><ArrowLeft className="h-3.5 w-3.5" />Kembali ke ERP</Link></Button>}<Button variant="secondary" size="sm" onClick={handleLogout}><LogOut className="h-3.5 w-3.5" />Logout</Button></div>
    </header>
    <div className="fp-shell">
      <aside className="fp-sidebar">
        <div className="fp-workspace-card"><span className="fp-icon"><Truck className="h-5 w-5" /></span><div><strong>Logistics Workspace</strong><span>ARMADA · BOX · STUDIO</span></div></div>
        <p className="fp-nav-caption">WORKSPACE</p>
        <nav aria-label="Navigasi Logistics Workspace">{workspace && <WorkspaceNavigation boxCount={workspace.profile.items.length} fleetCount={workspace.fleets.length} isOwner={canWrite} />}</nav>
        <div className="fp-sidebar-note"><Layers className="h-5 w-5 text-blue-400" /><strong>Satu workspace, tiga halaman.</strong><p>Kelola armada dan box di tabel masing-masing. Jalankan optimasi muatan GA+BLF di Studio.</p><span className="fp-outline-badge">SERVER DATA</span></div>
        <div className="fp-sidebar-bottom"><ShieldCheck className="h-4 w-4 shrink-0" /><span>Data tersimpan di server · terhubung ke API</span></div>
      </aside>
      <main className="fp-main">
        {workspace && <nav className="fp-mobile-nav" aria-label="Navigasi workspace mobile"><WorkspaceNavigation boxCount={workspace.profile.items.length} fleetCount={workspace.fleets.length} isOwner={canWrite} /></nav>}
        <div className="fp-breadcrumb"><span>Logistik</span><ChevronRight /><span>Workspace</span><ChevronRight /><strong>{current.label}</strong></div>
        <div className="fp-page-heading"><div><div className="fp-eyebrow">ARMADA & KARAKTERISTIK KARGO</div><h1>{current.label}<span className="fp-version">V.02</span></h1><p>{current.description}</p></div>
          {workspace && <div className="fp-page-actions">{canWrite && <><Button variant="secondary" size="sm" onClick={() => { setJson(''); setJsonError(''); setJsonOpen(true); }}><Upload className="h-3.5 w-3.5" />Impor JSON</Button><Button variant="secondary" size="sm" onClick={() => setExportOpen(true)}><Download className="h-3.5 w-3.5" />Ekspor JSON</Button></>}<Button size="sm" disabled={loading || saving || !canWrite} onClick={save}><Save className="h-3.5 w-3.5" />{saving ? 'Menyimpan...' : 'Simpan'}</Button></div>}
        </div>
        {loading ? (
          <div className="fp-panel"><p className="fp-empty">Memuat workspace dari server...</p></div>
        ) : loadError || !workspace ? (
          <div className="fp-panel"><p className="fp-empty">{loadError || 'Workspace tidak tersedia.'}</p><Button variant="secondary" size="sm" className="mt-3" onClick={() => void workspaceQuery.refetch()}>Coba Lagi</Button></div>
        ) : (
          <>
            <div className="fp-workspace-status"><span className="fp-outline-badge">{dirty ? 'PERUBAHAN BELUM DISIMPAN' : 'DATA SERVER'}</span><span>Profil aktif: {workspace.profile.container.fleet_id} · {workspace.profile.spk_number}</span></div>
            {!canWrite && <div className="fp-notice"><Info className="h-5 w-5 shrink-0" /><div><strong>Mode lihat saja — Anda login sebagai {roleLabels[role] ?? role}.</strong><p>Anda dapat melihat armada, box, dan hasil prediksi{canCompute ? ', serta menjalankan optimasi muatan GA+BLF.' : '.'} Perubahan data hanya bisa dilakukan oleh owner/admin.</p></div><span className="fp-outline-badge">READ ONLY</span></div>}
            <Routes>
              <Route index element={<FleetTablePage workspace={workspace} onChange={update} canWrite={canWrite} />} />
              <Route path="studio" element={<BinStudioPage workspace={workspace} canCompute={canCompute} />} />
              <Route path="boxes" element={<BoxTablePage workspace={workspace} onChange={update} canWrite={canWrite} />} />
              <Route path="*" element={<Navigate to="/fleet-profiler" replace />} />
            </Routes>
            <footer className="fp-main-footer"><span>LOADOPT / LOGISTICS WORKSPACE<span className="fp-footer-divider">/</span>{workspace.profile.container.fleet_id}</span><span><Code2 className="h-3.5 w-3.5" />JSON COMPATIBLE</span></footer>
          </>
        )}
      </main>
    </div>
    <Dialog open={jsonOpen} onOpenChange={setJsonOpen}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Impor Profil / Workspace JSON</DialogTitle><DialogDescription>Menerima profil spk_number, container, items atau backup workspace berisi profile dan fleets. Impor mengganti data kerja semua halaman; ekspor dahulu untuk menyimpan perubahan.</DialogDescription></DialogHeader>
      <div className="my-4 space-y-3">
        <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" aria-label="Pilih file JSON" onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          if (file.size > 1_000_000) { setJsonError('Ukuran file maksimal 1 MB.'); input.value = ''; return; }
          try { setJson(await file.text()); setJsonError(''); } catch { setJsonError('File tidak dapat dibaca.'); }
          input.value = '';
        }} />
        <Button type="button" variant="secondary" size="sm" onClick={() => fileInput.current?.click()}><Upload className="h-3.5 w-3.5" />Pilih File JSON</Button><Label htmlFor="profile-json" className="block">Atau tempel JSON</Label>
        <Textarea id="profile-json" rows={12} maxLength={1_000_000} className="font-mono text-xs" value={json} onChange={(event) => { setJson(event.target.value); setJsonError(''); }} placeholder={'{ "spk_number": "...", "container": { ... }, "items": [] }'} />
        {jsonError && <p role="alert" className="fp-error whitespace-pre-wrap">{jsonError}</p>}
      </div><DialogFooter><Button variant="secondary" onClick={() => setJsonOpen(false)}>Batal</Button><Button onClick={applyImport} disabled={!json.trim()}>Ganti Data dengan JSON<ArrowUpRight className="h-4 w-4" /></Button></DialogFooter>
    </DialogContent></Dialog>
    {workspace && <Dialog open={exportOpen} onOpenChange={setExportOpen}><DialogContent><DialogHeader><DialogTitle>Ekspor JSON</DialogTitle><DialogDescription>Pilih data yang ingin diunduh. Backup workspace menyertakan seluruh armada, sedangkan profil hanya menyertakan armada aktif dan daftar box.</DialogDescription></DialogHeader><div className="my-5 grid gap-3"><Button variant="secondary" onClick={() => downloadJson(workspace.profile, `${workspace.profile.container.fleet_id}-profile.json`)}><Download className="h-4 w-4" />Ekspor Profil Aktif</Button><Button onClick={() => downloadJson(workspace, 'loadopt-workspace.json')}><Download className="h-4 w-4" />Backup Seluruh Workspace</Button></div></DialogContent></Dialog>}
  </div>;
}
