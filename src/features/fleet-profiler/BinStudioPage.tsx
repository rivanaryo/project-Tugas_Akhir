import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Boxes, CheckCircle2, Download, Expand, Info, Layers, RotateCcw, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Panel, type PreviewView } from './FleetWorkspaceParts';
import { CargoScene3D } from './CargoScene3D';
import { cargoColors, downloadJson, format, volumeM3, type FleetWorkspace, type LoadPlacement, type LoadPredictionPayload } from './fleetProfile';
import { fleetApiErrorMessage, fleetProfilerService } from './fleetProfiler.service';

export function BinStudioPage({ workspace, canCompute }: { workspace: FleetWorkspace; canCompute: boolean }) {
  const profile = workspace.profile;
  const profileKey = `${profile.id ?? 'local'}::${profile.spk_number}`;
  const [result, setResult] = useState<{ key: string; prediction: LoadPredictionPayload } | null>(null);
  const prediction = result?.key === profileKey ? result.prediction : null;
  const [computing, setComputing] = useState(false);
  const [view, setView] = useState<PreviewView>('iso');
  const [selectedId, setSelectedId] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [layer, setLayer] = useState<'all' | 'floor'>('all');

  useEffect(() => {
    let cancelled = false;
    const profileId = profile.id;
    if (!profileId) return;
    fleetProfilerService.getLatestPrediction(profileId)
      .then((latest) => {
        if (cancelled) return;
        if (latest) {
          setResult({ key: profileKey, prediction: latest });
          setSelectedId(latest.placements[0]?.box.box_id ?? '');
        }
      })
      .catch(() => { /* studio tetap bisa menjalankan optimasi manual */ });
    return () => { cancelled = true; };
  }, [profileKey, profile.id]);

  const compute = async () => {
    if (!canCompute) return;
    if (!profile.id) {
      toast.error('Simpan workspace ke server dulu untuk menjalankan optimasi.');
      return;
    }
    setComputing(true);
    try {
      const saved = await fleetProfilerService.computePrediction(profile.id, { generations: 50, population_size: 40, seed: 42, max_seconds: 30 });
      if (saved) {
        setResult({ key: profileKey, prediction: saved });
        setSelectedId(saved.placements[0]?.box.box_id ?? '');
      } else {
        toast.error('Optimizer tidak mengembalikan hasil.');
      }
    } catch (error) {
      toast.error(fleetApiErrorMessage(error) || 'Optimasi muatan gagal. Pastikan optimizer service berjalan.');
    } finally {
      setComputing(false);
    }
  };

  const predictionContainer = prediction?.container;
  const container = predictionContainer?.dimensions ? predictionContainer : profile.container;
  const capacity = volumeM3(container.dimensions);
  const placements = (prediction?.placements ?? [])
    .map((placement) => placement.box?.dimensions
      ? placement
      : placement.dimensions_used_cm && placement.box
        ? { ...placement, box: { ...placement.box, dimensions: placement.dimensions_used_cm } }
        : null)
    .filter((placement): placement is LoadPlacement => placement !== null);
  const usedVolume = placements.reduce((sum, placement) => sum + volumeM3(placement.box.dimensions), 0);
  const ratio = capacity > 0 ? usedVolume / capacity * 100 : 0;
  const previewPlacements = placements.map(({ box, position_cm, dimensions_used_cm }) => ({
    box: dimensions_used_cm ? { ...box, dimensions: dimensions_used_cm } : box,
    ...position_cm,
  }));
  const metrics = prediction?.metrics ?? null;
  const totalUnits = profile.items.reduce((sum, item) => sum + (item.quantity ?? 1), 0);
  const maxLayer = placements.reduce((max, placement) => Math.max(max, placement.layer), 1);
  const optUtil = metrics?.volume_utilization != null ? metrics.volume_utilization * 100 : ratio;
  const optPlaced = metrics?.placed_units ?? placements.length;
  const optUnplaced = metrics?.unplaced_units ?? Math.max(0, totalUnits - placements.length);
  const isGaBlf = prediction?.mode === 'ga-blf';

  return <>
    <div className="fp-notice fp-info-notice"><Info className="h-5 w-5 shrink-0" /><div><strong>Optimasi muatan GA + BLF</strong><p>Penempatan box dihitung oleh optimizer service (algoritma genetika + bottom-left-fill) dan disimpan sebagai prediksi via API. Bukan hasil hardcode frontend.</p></div><span className="fp-outline-badge">GA + BLF</span></div>
    <section className="fp-studio-config fp-panel" aria-label="Konfigurasi studio">
      <div><span className="fp-eyebrow">ARMADA AKTIF</span><strong><Truck className="h-4 w-4" />{container.name}</strong><p>Bak {container.dimensions.length_cm} × {container.dimensions.width_cm} × {container.dimensions.height_cm} cm</p><Link to="/fleet-profiler">Kelola Armada →</Link></div>
      <div><span className="fp-eyebrow">REFERENSI PROFIL</span><strong>{profile.spk_number}</strong><p>{profile.items.length} box · {totalUnits} unit</p><Link to="/fleet-profiler/boxes">Kelola Daftar Box →</Link></div>
      <div><span className="fp-eyebrow">SUMBER PREDIKSI</span><strong>{isGaBlf ? 'GA + BLF / Optimizer' : prediction ? 'Prediksi Tersimpan' : 'Belum Ada Hasil'}</strong><p>{isGaBlf ? 'Hasil optimasi server (ga-blf)' : prediction ? 'Prediksi terakhir dari server' : 'Jalankan optimasi untuk menghitung penempatan'}</p><span className="fp-rotation">mode: {prediction?.mode ?? '—'}</span></div>
      <div className="fp-studio-run"><div className="flex flex-wrap gap-2">{canCompute && <Button onClick={compute} disabled={computing || !profile.id || profile.items.length === 0}><Layers className="h-4 w-4" />{computing ? 'Mengoptimasi...' : 'Optimasi GA+BLF'}</Button>}<Button variant="secondary" disabled={!prediction || computing} onClick={() => { setResult(null); setSelectedId(''); }}><RotateCcw className="h-4 w-4" />Reset</Button></div></div>
    </section>
    <div className="fp-metrics">{[
      { label: 'VOLUME TERISI', value: prediction ? format(ratio, 1) : '—', unit: prediction ? '%' : '', detail: prediction ? `${format(usedVolume, 4)} dari ${format(capacity, 3)} m³` : 'Jalankan Optimasi GA+BLF', icon: <Boxes /> },
      { label: 'SISA VOLUME', value: prediction ? format(100 - ratio, 1) : '—', unit: prediction ? '%' : '', detail: prediction ? `${format(capacity - usedVolume, 4)} m³` : 'Belum ada hasil', icon: <Layers /> },
      { label: 'BOX DITEMPATKAN', value: prediction ? `${placements.length} / ${totalUnits}` : '—', unit: prediction ? 'unit' : '', detail: prediction ? 'Hanya unit yang muat di ruang bak' : 'Belum ada hasil', icon: <Box /> },
      { label: 'LANTAI MUATAN', value: prediction ? String(maxLayer).padStart(2, '0') : '—', unit: prediction ? 'layer' : '', detail: prediction ? `Tertinggi di layer ${maxLayer}` : 'Belum ada hasil', icon: <Truck /> },
    ].map((metric) => <div className="fp-metric" key={metric.label}><div><span>{metric.label}</span>{metric.icon}</div><strong>{metric.value}<small>{metric.unit}</small></strong><p>{metric.detail}</p></div>)}</div>
    {metrics && <div className="fp-metrics">{[
      { label: 'MODE OPTIMASI', value: prediction?.mode ?? '—', unit: '', detail: 'GA + Bottom-Left-Fill via optimizer service', icon: <Layers /> },
      { label: 'VOLUME UTILIZATION', value: metrics.volume_utilization != null ? format(metrics.volume_utilization * 100, 1) : '—', unit: metrics.volume_utilization != null ? '%' : '', detail: 'Fitness score geometris hasil GA', icon: <Boxes /> },
      { label: 'UNIT TERPASANG', value: metrics.placed_units != null ? `${metrics.placed_units} / ${metrics.total_units ?? '—'}` : `${placements.length} / ${totalUnits}`, unit: 'unit', detail: metrics.unplaced_units ? `${metrics.unplaced_units} unit tidak terpasang` : 'Semua unit terpasang', icon: <Box /> },
      { label: 'KONVERGENSI', value: metrics.generation_count ?? '—', unit: metrics.generation_count != null ? 'gen' : '', detail: metrics.convergence_ms != null ? `${format(metrics.convergence_ms, 0)} ms` : 'Waktu komputasi optimizer', icon: <Truck /> },
    ].map((metric) => <div className="fp-metric" key={metric.label}><div><span>{metric.label}</span>{metric.icon}</div><strong>{metric.value}<small>{metric.unit}</small></strong><p>{metric.detail}</p></div>)}</div>}
    <div className="fp-workbench">
      <Panel title="Visualisasi 3D Muatan" subtitle={`Bak ${container.name} · hasil prediksi tersimpan di server`} icon={<Boxes className="h-5 w-5" />} action={<button className="fp-icon-button" aria-label="Perbesar visualisasi 3D" onClick={() => setExpanded(true)}><Expand className="h-4 w-4" /></button>}>
        <div className="fp-preview-toolbar"><span className="fp-outline-badge"><span className="fp-dot" />{prediction ? 'HASIL PREDIKSI' : 'MENUNGGU OPTIMASI'}</span><div className="fp-segmented" role="group" aria-label="Tampilan visualisasi">{([['iso', 'Isometrik'], ['top', 'Atas'], ['side', 'Samping']] as const).map(([key, label]) => <button key={key} className={view === key ? 'active' : ''} aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}</div></div>
        <CargoScene3D dimensions={container.dimensions} view={view} placements={previewPlacements} selectedId={selectedId} onSelect={setSelectedId} />
        <div className="fp-studio-layers"><span>LAYER</span><div className="fp-segmented" role="group" aria-label="Filter lantai"><button className={layer === 'all' ? 'active' : ''} aria-pressed={layer === 'all'} onClick={() => setLayer('all')}>Semua Lantai</button><button className={layer === 'floor' ? 'active' : ''} aria-pressed={layer === 'floor'} onClick={() => setLayer('floor')}>Lantai 1 / Dasar</button></div><small>{layer === 'all' ? `Prediksi menggunakan hingga ${maxLayer} lantai.` : 'Lantai dasar berada pada z = 0 cm.'}</small></div>
        <div className="fp-studio-legend">{placements.map(({ box }, index) => <button key={box.box_id} className={selectedId === box.box_id ? 'active' : ''} onClick={() => setSelectedId(box.box_id)} aria-pressed={selectedId === box.box_id}><span className="fp-color-chip" style={{ background: cargoColors[index] }} /><span>{box.box_id}<small>{box.name}</small></span></button>)}</div>
      </Panel>
      <Panel title="Urutan Masuk Barang" subtitle="Urutan penempatan hasil prediksi tersimpan" icon={<Layers className="h-5 w-5" />} action={prediction ? <span className="fp-outline-badge">{prediction.mode}</span> : undefined}>
        {!prediction ? <div className="fp-studio-empty"><Boxes className="h-12 w-12" /><h3>Belum ada hasil prediksi</h3><p>{canCompute ? 'Jalankan Optimasi GA+BLF untuk menghitung penempatan muatan.' : 'Belum ada hasil prediksi tersimpan. Hubungi owner/admin untuk menjalankan optimasi.'}</p>{canCompute && <Button onClick={compute} disabled={computing || !profile.id || profile.items.length === 0}><Layers className="h-4 w-4" />{computing ? 'Mengoptimasi...' : 'Optimasi GA+BLF'}</Button>}</div> : <>
          <div className="fp-data-table-wrap"><table className="fp-data-table fp-prediction-table"><thead><tr><th>Urut</th><th>Box / Barang</th><th>Posisi x, y, z</th><th>Lantai</th></tr></thead><tbody>{placements.map(({ box, order, layer: boxLayer, position_cm }, index) => <tr key={box.box_id} className={selectedId === box.box_id ? 'fp-active-row' : ''}><td><button className="fp-order-button" onClick={() => setSelectedId(box.box_id)} aria-label={`Sorot ${box.box_id}`}>#{String(order).padStart(2, '0')}</button></td><td><strong className="fp-code" style={{ color: cargoColors[index] }}>{box.box_id}</strong><span className="fp-table-description">{box.name}</span><small>{box.dimensions.length_cm} × {box.dimensions.width_cm} × {box.dimensions.height_cm} cm{(box.quantity ?? 1) > 1 ? ` · ${box.quantity} unit` : ''}</small></td><td className="whitespace-nowrap">{position_cm.x}, {position_cm.y}, {position_cm.z}<small>cm dari titik asal</small></td><td><span className="fp-rotation">{boxLayer} / Dasar</span></td></tr>)}</tbody></table></div>
          <div className="fp-result-note"><Info className="h-5 w-5 shrink-0" /><div><strong>Catatan hasil muatan</strong><p>Penempatan dihitung optimizer GA+BLF dan disimpan via API. Berat, kekuatan box, pusat gravitasi, dan beban gandar belum dianalisis.</p></div></div>
          <div className="fp-result-footer"><span><CheckCircle2 className="h-4 w-4" />{placements.length} unit ditampilkan</span><Button variant="secondary" size="sm" onClick={() => downloadJson(prediction, `${container.fleet_id}-prediction.json`)}><Download className="h-4 w-4" />Ekspor Hasil</Button></div>
        </>}
      </Panel>
    </div>
    <Panel title="Evaluasi Performa Muatan" subtitle="Utilisasi ruang muat dan waktu konvergensi algoritma optimasi" icon={<Layers className="h-5 w-5" />} className="fp-eval-panel">
      {!prediction ? <div className="fp-studio-empty" style={{ minHeight: 220 }}><Boxes className="h-10 w-10" /><h3>Belum ada hasil prediksi</h3><p>Jalankan Optimasi GA+BLF untuk melihat evaluasi performa muatan.</p></div> : <>
        <div className="fp-eval-bars">
          <div className="fp-eval-row"><span className="fp-eval-label">{isGaBlf ? 'Optimasi GA+BLF' : `Prediksi (${prediction.mode})`}</span><div className="fp-eval-track"><div className="fp-eval-fill fp-eval-fill-opt" style={{ width: `${Math.min(100, optUtil)}%` }} /></div><strong>{format(optUtil, 1)}%</strong></div>
        </div>
        <div className="fp-data-table-wrap"><table className="fp-data-table fp-eval-table"><thead><tr><th>Mode</th><th>Volume Utilization</th><th>Unit Terpasang</th><th>Unit Tak Terpasang</th><th>Waktu Konvergensi</th><th>Fitness Score</th><th>Generasi</th></tr></thead><tbody>
          <tr className="fp-active-row"><td><strong>{isGaBlf ? 'Optimasi GA+BLF' : `Prediksi (${prediction.mode})`}</strong><small>{isGaBlf ? 'Algoritma genetika + bottom-left-fill via optimizer service' : 'Prediksi tersimpan di server'}</small></td><td className="fp-fit">{format(optUtil, 2)}%</td><td>{optPlaced} / {metrics?.total_units ?? totalUnits}</td><td>{optUnplaced}</td><td>{metrics?.convergence_ms != null ? `${format(metrics.convergence_ms, 0)} ms` : '—'}</td><td>{metrics?.fitness_score != null ? format(metrics.fitness_score, 4) : '—'}</td><td>{metrics?.generation_count ?? '—'}</td></tr>
        </tbody></table></div>
        <p className="fp-eval-note"><Info className="h-4 w-4 shrink-0" />Utilisasi ruang dihitung dari volume box terpasang dibagi volume bak ({format(volumeM3(profile.container.dimensions), 3)} m³). Waktu konvergensi dan fitness hanya tersedia untuk mode optimasi GA+BLF.</p>
      </>}
    </Panel>
    <Dialog open={expanded} onOpenChange={setExpanded}><DialogContent className="max-w-4xl"><DialogHeader><DialogTitle>3D Bin Studio</DialogTitle><DialogDescription>Visualisasi 3D interaktif hasil prediksi tersimpan.</DialogDescription></DialogHeader><CargoScene3D dimensions={container.dimensions} view={view} placements={previewPlacements} selectedId={selectedId} /></DialogContent></Dialog>
  </>;
}
