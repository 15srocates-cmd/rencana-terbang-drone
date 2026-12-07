import { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  FileCode,
  FileSpreadsheet,
  Map as MapIcon,
  Sliders,
} from 'lucide-react';
import type {
  ComputedMissionPlan,
  MissionConfig,
  OrthoPresetId,
} from '../types/mission';
import { ORTHO_PRESETS } from '../lib/photogrammetry';
import { formatDuration } from '../lib/potensicExport';
import { getBatteryColor } from './MapView';

interface ControlPanelProps {
  config: MissionConfig;
  plan: ComputedMissionPlan | null;
  selectedSubMissionId: string | null;
  isExporting: boolean;
  importError: string | null;
  onConfigChange: (patch: Partial<MissionConfig>) => void;
  onApplyPreset: (presetId: Exclude<OrthoPresetId, 'custom'>) => void;
  onSelectSubMission: (id: string | null) => void;
  onExportZip: () => void;
  onExportKml: () => void;
  onExportGeoJson: () => void;
  onExportCsv: () => void;
  onOpenJsonPreview: () => void;
}

export function ControlPanel({
  config,
  plan,
  selectedSubMissionId,
  isExporting,
  importError,
  onConfigChange,
  onApplyPreset,
  onSelectSubMission,
  onExportZip,
  onExportKml,
  onExportGeoJson,
  onExportCsv,
  onOpenJsonPreview,
}: ControlPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-800 bg-slate-950 text-slate-100">
      {/* Header */}
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">
              OrthoGrid Planner
            </h1>
            <p className="text-[11px] text-slate-400">
              Grid Orthophoto Nadir (-90°) · Profil 1/2&quot; 79.4° (3 Baterai)
            </p>
          </div>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700">
            Apache-2.0
          </span>
        </div>
        <p className="mt-1.5 text-[10px] leading-snug text-slate-500">
          Proyek open-source independen. Tidak berafiliasi dengan Potensic atau produsen drone mana pun.
        </p>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {importError && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/50 p-2.5 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{importError}</span>
          </div>
        )}

        {/* Quick Key Metrics */}
        {plan && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Luas Area
              </div>
              <div className="mt-0.5 text-sm font-bold text-white">
                {plan.areaHa >= 1
                  ? `${plan.areaHa.toFixed(2)} ha`
                  : `${Math.round(plan.areaSqM).toLocaleString('id-ID')} m²`}
              </div>
              <div className="text-[10px] text-slate-500">
                {plan.lineCount} jalur · {Math.round(plan.totalDistanceM)} m
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                GSD ({config.resolution})
              </div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">
                {plan.metrics.gsdCmPerPx.toFixed(2)} cm/px
              </div>
              <div className="text-[10px] text-slate-500">
                1 foto: {plan.metrics.footprintWidthM.toFixed(0)}×
                {plan.metrics.footprintHeightM.toFixed(0)} m
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Estimasi Foto
              </div>
              <div className="mt-0.5 text-sm font-bold text-white">
                ~{plan.totalPhotos} foto
              </div>
              <div className="text-[10px] text-slate-500">
                {plan.totalWaypoints} WP · {plan.subMissions.length} file misi
              </div>
            </div>

            <div
              className={`rounded-lg border p-2.5 ${
                plan.exceedsComboBatteries
                  ? 'border-amber-500/50 bg-amber-950/30'
                  : 'border-emerald-500/40 bg-emerald-950/25'
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Kebutuhan Baterai
              </div>
              <div
                className={`mt-0.5 flex items-center gap-1 text-sm font-bold ${
                  plan.exceedsComboBatteries ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                <BatteryCharging className="h-4 w-4" />
                {plan.batteries.length} / {config.comboBatteryCount} Combo
              </div>
              <div className="text-[10px] text-slate-400">
                Total {formatDuration(plan.totalDurationSec)}
              </div>
            </div>
          </div>
        )}

        {/* Preset Orthophoto */}
        <section>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Preset Orthophoto
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ORTHO_PRESETS.map((p) => {
              const active = config.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onApplyPreset(p.id)}
                  title={p.description}
                  className={`rounded-lg border px-2 py-2 text-left transition ${
                    active
                      ? 'border-sky-500 bg-sky-500/15 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="text-xs font-semibold">{p.name}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {p.altitudeM}m · {p.frontOverlapPct}/{p.sideOverlapPct}%
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Parameter Tinggi & Overlap */}
        <section className="space-y-3 rounded-xl border border-slate-800/90 bg-slate-900/40 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tinggi &amp; Overlap
            </span>
            <div className="flex rounded-md bg-slate-800 p-0.5 text-[10px]">
              {(['12MP', '48MP'] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onConfigChange({ resolution: res })}
                  className={`rounded px-2 py-0.5 font-semibold transition ${
                    config.resolution === res
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>

          {/* Altitude */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-300">Tinggi Terbang (AGL)</span>
              <span className="font-mono font-semibold text-sky-300">
                {config.altitudeM} m
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={120}
              step={5}
              value={config.altitudeM}
              onChange={(e) =>
                onConfigChange({
                  altitudeM: Number(e.target.value),
                  preset: 'custom',
                })
              }
              className="w-full"
            />
          </div>

          {/* Front Overlap */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-300">Overlap Depan-Belakang</span>
              <span className="font-mono font-semibold text-white">
                {config.frontOverlapPct}%
                {plan && (
                  <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                    ({plan.metrics.photoSpacingM.toFixed(1)} m)
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={90}
              step={5}
              value={config.frontOverlapPct}
              onChange={(e) =>
                onConfigChange({
                  frontOverlapPct: Number(e.target.value),
                  preset: 'custom',
                })
              }
              className="w-full"
            />
          </div>

          {/* Side Overlap */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-300">Overlap Samping</span>
              <span className="font-mono font-semibold text-white">
                {config.sideOverlapPct}%
                {plan && (
                  <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                    ({plan.metrics.lineSpacingM.toFixed(1)} m)
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={90}
              step={5}
              value={config.sideOverlapPct}
              onChange={(e) =>
                onConfigChange({
                  sideOverlapPct: Number(e.target.value),
                  preset: 'custom',
                })
              }
              className="w-full"
            />
          </div>

          {/* Margin Tepi */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-300">Margin / Overshoot Tepi</span>
              <span className="font-mono font-semibold text-slate-200">
                {config.marginM} m
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={config.marginM}
              onChange={(e) =>
                onConfigChange({
                  marginM: Number(e.target.value),
                  preset: 'custom',
                })
              }
              className="w-full"
            />
          </div>
        </section>

        {/* Strategi Pengambilan Foto */}
        <section className="space-y-2.5 rounded-xl border border-slate-800/90 bg-slate-900/40 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Mode Pengambilan Foto
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onConfigChange({ captureMode: 'interval' })}
              className={`rounded-lg border px-2.5 py-2 text-left transition ${
                config.captureMode === 'interval'
                  ? 'border-sky-500 bg-sky-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-xs font-semibold">Mode Interval</div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                WP di ujung jalur · hemat WP
              </div>
            </button>

            <button
              type="button"
              onClick={() => onConfigChange({ captureMode: 'photo_point' })}
              className={`rounded-lg border px-2.5 py-2 text-left transition ${
                config.captureMode === 'photo_point'
                  ? 'border-sky-500 bg-sky-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-xs font-semibold">Mode Titik Foto</div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                PHOTO di tiap WP (≤{config.maxWaypointsPerMission})
              </div>
            </button>
          </div>

          {config.captureMode === 'interval' ? (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Interval Timed Photo</span>
                <div className="flex gap-1">
                  {[2, 3, 4, 5].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onConfigChange({ photoIntervalSec: sec })}
                      className={`rounded px-2 py-0.5 text-xs font-medium transition ${
                        config.photoIntervalSec === sec
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {sec}d
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs">
                <span className="text-slate-400">Kecepatan Terbang Otomatis</span>
                <span className="font-mono font-bold text-emerald-300">
                  {(plan?.metrics.effectiveSpeedMs ?? 0).toFixed(1)} m/s
                </span>
              </div>
            </div>
          ) : (
            <div className="pt-1">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-slate-300">Kecepatan Terbang</span>
                <span className="font-mono font-semibold text-white">
                  {config.manualSpeedMs.toFixed(1)} m/s
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                step={0.5}
                value={config.manualSpeedMs}
                onChange={(e) =>
                  onConfigChange({ manualSpeedMs: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>
          )}
        </section>

        {/* Pengaturan Lanjutan (Collapsible) */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/40">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <span className="flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-slate-400" />
              Pengaturan Jalur &amp; Baterai
            </span>
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showAdvanced && (
            <div className="space-y-3 border-t border-slate-800 px-3 py-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Nama Misi</label>
                <input
                  type="text"
                  value={config.missionName}
                  onChange={(e) => onConfigChange({ missionName: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-slate-300">Sudut Jalur Grid</span>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-sky-300">
                    <input
                      type="checkbox"
                      checked={config.autoAngle}
                      onChange={(e) =>
                        onConfigChange({
                          autoAngle: e.target.checked,
                          flightAngleDeg: plan?.resolvedAngleDeg ?? config.flightAngleDeg,
                        })
                      }
                      className="rounded border-slate-600"
                    />
                    Otomatis ({plan ? `${plan.resolvedAngleDeg}°` : 'Auto'})
                  </label>
                </div>
                {!config.autoAngle && (
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={180}
                      step={1}
                      value={config.flightAngleDeg}
                      onChange={(e) =>
                        onConfigChange({ flightAngleDeg: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                    <span className="w-10 text-right font-mono text-slate-200">
                      {config.flightAngleDeg}°
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-slate-300">Waktu Efektif / Baterai</span>
                  <span className="font-mono font-semibold text-white">
                    {config.batteryMinutes} mnt
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={28}
                  step={1}
                  value={config.batteryMinutes}
                  onChange={(e) =>
                    onConfigChange({ batteryMinutes: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-400">
                    Maks WP / Misi
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={99}
                    value={config.maxWaypointsPerMission}
                    onChange={(e) =>
                      onConfigChange({
                        maxWaypointsPerMission: Math.max(
                          6,
                          Math.min(99, Number(e.target.value) || 30)
                        ),
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-slate-400">
                    Aksi Selesai
                  </label>
                  <select
                    value={config.finishAction}
                    onChange={(e) =>
                      onConfigChange({
                        finishAction: e.target.value as 'BACK' | 'HOVER',
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  >
                    <option value="BACK">RTH (BACK)</option>
                    <option value="HOVER">Hover</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-400">
                  URL Peta Kustom XYZ (Opsional)
                </label>
                <input
                  type="url"
                  value={config.customTileUrl}
                  onChange={(e) =>
                    onConfigChange({ customTileUrl: e.target.value })
                  }
                  placeholder="https://tile.provider.com/{z}/{x}/{y}.png"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-600 focus:border-sky-500 focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-slate-500">
                  Isi URL API tile sendiri (ArcGIS/MapTiler/Mapbox) untuk penggunaan trafik tinggi.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Warnings */}
        {plan && plan.warnings.length > 0 && (
          <div className="space-y-1.5">
            {plan.warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-2.5 text-[11px] leading-relaxed text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Battery & Sub-Mission Breakdown */}
        {plan && plan.batteries.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Pembagian Misi ({plan.batteries.length} Baterai)
              </span>
              {selectedSubMissionId && (
                <button
                  type="button"
                  onClick={() => onSelectSubMission(null)}
                  className="text-[10px] text-sky-400 hover:underline"
                >
                  Tampilkan semua
                </button>
              )}
            </div>

            <div className="space-y-2">
              {plan.batteries.map((bat) => {
                const color = getBatteryColor(bat.batteryIndex);
                return (
                  <div
                    key={bat.batteryIndex}
                    className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs font-semibold text-white">
                          Baterai {bat.batteryIndex}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-300">
                        {formatDuration(bat.totalDurationSec)} ({bat.utilizationPct}%)
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, bat.utilizationPct)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>

                    <div className="mt-2 space-y-1">
                      {bat.subMissions.map((sub) => {
                        const active = selectedSubMissionId === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() =>
                              onSelectSubMission(active ? null : sub.id)
                            }
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition ${
                              active
                                ? 'bg-slate-800 text-white ring-1 ring-sky-500/60'
                                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                            }`}
                          >
                            <span className="truncate font-medium">
                              {sub.label}
                            </span>
                            <span className="shrink-0 font-mono text-[10px]">
                              {sub.waypoints.length} WP · ~{sub.estimatedPhotos} foto
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Sticky Export Footer */}
      <div className="space-y-2 border-t border-slate-800 bg-slate-950 p-3.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Ekspor Standar Terbuka
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={!plan}
            onClick={onExportKml}
            className="flex items-center justify-center gap-1 rounded-lg bg-sky-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <MapIcon className="h-3.5 w-3.5" />
            KML
          </button>
          <button
            type="button"
            disabled={!plan}
            onClick={onExportGeoJson}
            className="flex items-center justify-center gap-1 rounded-lg bg-sky-500/15 py-2 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/40 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FileCode className="h-3.5 w-3.5" />
            GeoJSON
          </button>
          <button
            type="button"
            disabled={!plan}
            onClick={onExportCsv}
            className="flex items-center justify-center gap-1 rounded-lg bg-sky-500/15 py-2 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/40 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>

        <div className="flex gap-1.5 pt-0.5">
          <button
            type="button"
            disabled={!plan || isExporting}
            onClick={onExportZip}
            title="Format interoperabilitas komunitas (tidak resmi / eksperimental)"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-950/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            {isExporting
              ? 'Membuat ZIP...'
              : 'ZIP JSON Komunitas (Eksperimental)'}
          </button>
          <button
            type="button"
            disabled={!plan}
            onClick={onOpenJsonPreview}
            title="Pratinjau isi file JSON komunitas"
            className="flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-[11px] font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Code2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
