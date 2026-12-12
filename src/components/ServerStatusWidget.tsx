import React from 'react';
import { RefreshCw } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { refreshServiceHealth, useServiceHealth } from '../hooks/useServiceHealth.ts';
import { categoryIcon } from './serviceIcons.tsx';

// Status asli dari /api/health: apakah tiap layanan merespons, kode HTTP, dan
// waktu respons. Tidak ada angka CPU/RAM karena layanan berjalan di Vercel dan
// Cloudflare, bukan di satu server yang bisa dipantau.

function statusLabel(code: number | null) {
  if (code === null) return 'tidak terjangkau';
  if (code === 401 || code === 403 || (code >= 300 && code < 400)) return `HTTP ${code} · minta login`;
  return `HTTP ${code}`;
}

export const ServerStatusWidget: React.FC = () => {
  const { services, checkedAt, error, loading } = useServiceHealth();
  const byId = new Map((services ?? []).map((s) => [s.id, s]));

  return (
    <section id="status-server" className="py-16 bg-slate-950/80 border-b border-slate-900">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-1">
              Status Layanan
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Pemeriksaan Langsung
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Setiap menit server halaman ini membuka alamat tiap layanan dan mencatat responsnya.
              {checkedAt && ` Terakhir dicek ${new Date(checkedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}.`}
            </p>
          </div>

          <button
            onClick={refreshServiceHealth}
            disabled={loading}
            className="self-start md:self-auto px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Periksa Ulang</span>
          </button>
        </div>

        {error && services === null && (
          <p className="mb-4 text-xs text-amber-400">Status layanan gagal diperiksa. Coba periksa ulang.</p>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-900/40 divide-y divide-slate-800">
          {SERVER_FACILITIES.map((f) => {
            const h = byId.get(f.id);
            return (
              <div key={f.id} className="flex items-center gap-4 px-5 py-4">
                <span className="w-8 h-8 shrink-0 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center">
                  {categoryIcon(f.category)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-white truncate">{f.name}</div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">{f.portOrEndpoint}</div>
                </div>
                {h === undefined ? (
                  <span className="text-xs font-mono text-slate-500">{error ? '—' : 'memeriksa…'}</span>
                ) : (
                  <div className="text-right shrink-0">
                    <div className={`text-xs font-semibold flex items-center justify-end gap-1.5 ${h.up ? 'text-emerald-400' : 'text-rose-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${h.up ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      {h.up ? 'Berjalan' : 'Tidak merespons'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {statusLabel(h.status)} · {h.ms} ms
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
