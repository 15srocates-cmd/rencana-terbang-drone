import { ShieldAlert, X } from 'lucide-react';

interface SafetyDisclaimerModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export function SafetyDisclaimerModal({
  onConfirm,
  onCancel,
}: SafetyDisclaimerModalProps) {
  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-amber-500/40 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-amber-300">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-sm font-bold text-white">
              Disclaimer Keselamatan &amp; Kepatuhan Hukum
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 px-4 py-3.5 text-xs leading-relaxed text-slate-300">
          <p>
            Sebelum mengekspor rencana terbang dari{' '}
            <strong className="text-white">OrthoGrid Planner</strong>, harap pahami
            dan setujui ketentuan berikut:
          </p>
          <ul className="list-disc space-y-1.5 pl-4 text-slate-300">
            <li>
              <strong className="text-slate-100">Proyek Independen (Non-Afiliasi):</strong>{' '}
              Aplikasi open-source ini (lisensi <em>Apache-2.0</em>) disediakan{' '}
              <em>&quot;AS IS&quot;</em> tanpa garansi apa pun dan{' '}
              <strong>tidak berafiliasi dengan atau didukung oleh Potensic</strong>{' '}
              maupun produsen drone lainnya.
            </li>
            <li>
              <strong className="text-slate-100">Format Komunitas Eksperimental:</strong>{' '}
              Ekspor JSON waypoint berbasis skema dokumentasi komunitas bersifat
              eksperimental. Selalu periksa pratinjau rute di aplikasi terbang resmi
              dan uji di area lapang sebelum misi utama.
            </li>
            <li>
              <strong className="text-slate-100">Ketinggian Relatif Takeoff:</strong>{' '}
              Jalur grid memakai ketinggian seragam terhadap titik Takeoff (bukan{' '}
              <em>terrain following</em>). Pastikan ketinggian aman dari kontur bukit,
              pepohonan, gedung, dan kabel listrik.
            </li>
            <li>
              <strong className="text-slate-100">Kepatuhan Regulasi Penerbangan:</strong>{' '}
              Pilot bertanggung jawab penuh mematuhi hukum penerbangan &amp; privasi
              setempat (di Indonesia: <strong>PM 37 Tahun 2020</strong>, batas maks.
              120 m AGL, terbang VLOS, dilarang di KKOP bandara/zona terlarang tanpa
              izin, serta perizinan pemetaan bila dipersyaratkan).
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 bg-slate-950/60 px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            Saya Mengerti &amp; Lanjutkan Ekspor
          </button>
        </div>
      </div>
    </div>
  );
}
