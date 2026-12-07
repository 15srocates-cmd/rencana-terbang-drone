import { useCallback, useMemo, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { LatLng, MissionConfig, OrthoPresetId } from './types/mission';
import {
  computeMissionPlan,
  DEFAULT_MISSION_CONFIG,
  ORTHO_PRESETS,
} from './lib/photogrammetry';
import {
  exportMissionCsv,
  exportMissionGeoJson,
  exportMissionKml,
  parseAoiFile,
} from './lib/geoio';
import {
  createPotensicZipBlob,
  slugifyFilename,
  triggerDownload,
} from './lib/potensicExport';
import { MapView, type MapToolMode } from './components/MapView';
import { ControlPanel } from './components/ControlPanel';
import { JsonPreviewModal } from './components/JsonPreviewModal';
import { SafetyDisclaimerModal } from './components/SafetyDisclaimerModal';

type ExportActionType = 'zip' | 'kml' | 'geojson' | 'csv';
const DISCLAIMER_STORAGE_KEY = 'orthogrid_disclaimer_accepted_v1';

export function App() {
  const [config, setConfig] = useState<MissionConfig>(DEFAULT_MISSION_CONFIG);
  const [polygon, setPolygon] = useState<LatLng[]>([]);
  const [homePoint, setHomePoint] = useState<LatLng | null>(null);
  const [toolMode, setToolMode] = useState<MapToolMode>('edit');
  const [showFootprints, setShowFootprints] = useState(false);
  const [selectedSubMissionId, setSelectedSubMissionId] = useState<string | null>(
    null
  );
  const [fitTrigger, setFitTrigger] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [pendingExport, setPendingExport] = useState<ExportActionType | null>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const plan = useMemo(
    () => computeMissionPlan(polygon, homePoint, config),
    [polygon, homePoint, config]
  );

  const effectiveSelectedId = useMemo(() => {
    if (!selectedSubMissionId || !plan) return null;
    return plan.subMissions.some((m) => m.id === selectedSubMissionId)
      ? selectedSubMissionId
      : null;
  }, [selectedSubMissionId, plan]);

  const handleConfigChange = useCallback((patch: Partial<MissionConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback(
    (presetId: Exclude<OrthoPresetId, 'custom'>) => {
      const preset = ORTHO_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setConfig((prev) => ({
        ...prev,
        preset: preset.id,
        altitudeM: preset.altitudeM,
        frontOverlapPct: preset.frontOverlapPct,
        sideOverlapPct: preset.sideOverlapPct,
        marginM: preset.marginM,
      }));
    },
    []
  );

  const handleImportFile = useCallback((file: File) => {
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const pts = parseAoiFile(file.name, text);
        setPolygon(pts);
        setSelectedSubMissionId(null);
        setToolMode('edit');
        setFitTrigger((n) => n + 1);
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'Gagal membaca file KML/GeoJSON.'
        );
      }
    };
    reader.onerror = () => {
      setImportError('Gagal membaca file dari perangkat.');
    };
    reader.readAsText(file);
  }, []);

  const handleReset = useCallback(() => {
    setPolygon([]);
    setHomePoint(null);
    setSelectedSubMissionId(null);
    setImportError(null);
    setToolMode('edit');
  }, []);

  const runExport = useCallback(
    async (kind: ExportActionType) => {
      if (!plan || polygon.length < 3) return;
      if (kind === 'zip') {
        setIsExporting(true);
        try {
          const { blob, filename } = await createPotensicZipBlob(
            plan,
            config,
            polygon,
            homePoint
          );
          triggerDownload(blob, filename);
        } finally {
          setIsExporting(false);
        }
      } else if (kind === 'kml') {
        const kml = exportMissionKml(polygon, homePoint, plan, config);
        const blob = new Blob([kml], {
          type: 'application/vnd.google-earth.kml+xml',
        });
        triggerDownload(blob, `${slugifyFilename(config.missionName)}.kml`);
      } else if (kind === 'geojson') {
        const geojson = exportMissionGeoJson(polygon, homePoint, plan, config);
        const blob = new Blob([geojson], { type: 'application/geo+json' });
        triggerDownload(blob, `${slugifyFilename(config.missionName)}.geojson`);
      } else if (kind === 'csv') {
        const csv = exportMissionCsv(plan, config);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        triggerDownload(blob, `${slugifyFilename(config.missionName)}.csv`);
      }
    },
    [plan, config, polygon, homePoint]
  );

  const requestExport = useCallback(
    (kind: ExportActionType) => {
      let accepted = false;
      try {
        accepted = localStorage.getItem(DISCLAIMER_STORAGE_KEY) === '1';
      } catch {
        accepted = false;
      }
      if (accepted) {
        void runExport(kind);
      } else {
        setPendingExport(kind);
      }
    },
    [runExport]
  );

  const handleConfirmDisclaimer = useCallback(() => {
    try {
      localStorage.setItem(DISCLAIMER_STORAGE_KEY, '1');
    } catch {
      // Ignore storage error
    }
    const action = pendingExport;
    setPendingExport(null);
    if (action) {
      void runExport(action);
    }
  }, [pendingExport, runExport]);

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-slate-950">
      {/* Desktop Sidebar & Mobile Drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-[600] w-[340px] max-w-[88vw] transform transition-transform duration-200 md:static md:w-[360px] md:translate-x-0 ${
          mobilePanelOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <ControlPanel
          config={config}
          plan={plan}
          selectedSubMissionId={effectiveSelectedId}
          isExporting={isExporting}
          importError={importError}
          onConfigChange={handleConfigChange}
          onApplyPreset={handleApplyPreset}
          onSelectSubMission={setSelectedSubMissionId}
          onExportZip={() => requestExport('zip')}
          onExportKml={() => requestExport('kml')}
          onExportGeoJson={() => requestExport('geojson')}
          onExportCsv={() => requestExport('csv')}
          onOpenJsonPreview={() => setShowJsonModal(true)}
        />
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobilePanelOpen && (
        <button
          type="button"
          aria-label="Tutup panel"
          onClick={() => setMobilePanelOpen(false)}
          className="fixed inset-0 z-[550] bg-slate-950/60 md:hidden"
        />
      )}

      {/* Mobile Toggle Button */}
      <button
        type="button"
        onClick={() => setMobilePanelOpen((v) => !v)}
        className="fixed bottom-4 left-4 z-[650] flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md md:hidden"
      >
        {mobilePanelOpen ? (
          <>
            <PanelLeftClose className="h-4 w-4 text-sky-400" />
            Lihat Peta
          </>
        ) : (
          <>
            <PanelLeftOpen className="h-4 w-4 text-sky-400" />
            Parameter{plan ? ` (${plan.batteries.length} Bat)` : ''}
          </>
        )}
      </button>

      {/* Main Map Area */}
      <main className="relative flex-1">
        <MapView
          polygon={polygon}
          homePoint={homePoint}
          plan={plan}
          selectedSubMissionId={effectiveSelectedId}
          toolMode={toolMode}
          showFootprints={showFootprints}
          customTileUrl={config.customTileUrl}
          fitTrigger={fitTrigger}
          onToolModeChange={setToolMode}
          onPolygonChange={setPolygon}
          onHomePointChange={setHomePoint}
          onToggleFootprints={() => setShowFootprints((v) => !v)}
          onImportFile={handleImportFile}
          onReset={handleReset}
        />
      </main>

      {showJsonModal && plan && (
        <JsonPreviewModal
          plan={plan}
          config={config}
          onClose={() => setShowJsonModal(false)}
        />
      )}

      {pendingExport && (
        <SafetyDisclaimerModal
          onConfirm={handleConfirmDisclaimer}
          onCancel={() => setPendingExport(null)}
        />
      )}
    </div>
  );
}

export default App;
