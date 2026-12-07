import { useMemo, useState } from 'react';
import { Copy, Check, X, FolderOpen } from 'lucide-react';
import type { ComputedMissionPlan, MissionConfig } from '../types/mission';
import { buildPotensicExports } from '../lib/potensicExport';

interface JsonPreviewModalProps {
  plan: ComputedMissionPlan;
  config: MissionConfig;
  onClose: () => void;
}

export function JsonPreviewModal({ plan, config, onClose }: JsonPreviewModalProps) {
  const exportsList = useMemo(
    () => buildPotensicExports(plan, config, 1770653560000),
    [plan, config]
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'global' | 'mission'>('mission');
  const [copied, setCopied] = useState(false);

  const current = exportsList[selectedIdx] ?? exportsList[0];
  if (!current) return null;

  const jsonText =
    activeTab === 'global'
      ? JSON.stringify(current.globalJson, null, 2)
      : JSON.stringify(current.missionJson, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Pratinjau JSON Waypoint Komunitas (Eksperimental)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Format interoperabilitas komunitas (tidak resmi &amp; tidak berafiliasi dengan pabrikan drone).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/50 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>Sub-misi:</span>
          </div>
          <select
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            {exportsList.map((item, idx) => (
              <option key={item.folderTimestamp} value={idx}>
                {item.subMission.label} ({item.subMission.waypoints.length} WP) — {item.folderTimestamp}/
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-1 rounded-lg bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('global')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                activeTab === 'global'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              global.json
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mission')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                activeTab === 'mission'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {current.folderTimestamp}.json
            </button>
          </div>
        </div>

        <div className="relative flex-1 overflow-auto bg-slate-950 p-4">
          <button
            type="button"
            onClick={handleCopy}
            className="sticky top-0 float-right flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Disalin' : 'Salin'}
          </button>
          <pre className="text-xs leading-relaxed text-sky-200/90">{jsonText}</pre>
        </div>

        <div className="border-t border-slate-800 bg-slate-900 px-4 py-2.5 text-[11px] text-slate-400">
          Nilai <code className="text-slate-200">gimbalPitch: -90</code> (nadir),{' '}
          <code className="text-slate-200">hoverTime: 0</code>, dan{' '}
          <code className="text-slate-200">lostAction: &quot;RETURN&quot;</code> diterapkan otomatis ke seluruh waypoint.
        </div>
      </div>
    </div>
  );
}
