import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { refreshServiceHealth, useServiceHealth } from '../hooks/useServiceHealth.ts';
import { formatPercent, uptimeTone, useUptime } from '../hooks/useUptime.ts';
import { categoryIcon } from './serviceIcons.tsx';
import { UptimeBars } from './UptimeBars.tsx';

// Indikator di ribbon atas: uptime 24 jam (dari server) + grafik mini per jam.
// Klik untuk status langsung tiap layanan.

const statusLabel = (code: number | null) => (code === null ? 'tak terjangkau' : `HTTP ${code}`);

const time = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const StatusPill: React.FC = () => {
  const { services, checkedAt, error, loading } = useServiceHealth();
  const { data: uptime } = useUptime();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const pct = uptime?.percent ?? null;
  const tone = uptimeTone(pct);
  const byId = new Map((services ?? []).map((s) => [s.id, s]));
  const upNow = (services ?? []).filter((s) => s.up).length;
  // Titik: status saat ini (merah bila ada yang mati sekarang).
  const dot = !services ? 'bg-slate-500' : upNow === services.length ? 'bg-emerald-400' : upNow > 0 ? 'bg-amber-400' : 'bg-rose-400';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Status layanan: uptime 24 jam ${formatPercent(pct)}`}
        title="Uptime 24 jam · klik untuk status langsung"
        className="flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
      >
        <span className={`w-2 h-2 rounded-full ${dot} ${loading ? 'animate-pulse' : ''}`} />
        <span className={`text-xs font-mono font-bold tabular-nums ${tone.text}`}>{formatPercent(pct)}</span>
        <UptimeBars hours={uptime?.hours ?? null} className="hidden sm:flex gap-[2px] h-4" barClass="w-[3px]" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-800 bg-slate-950 shadow-2xl shadow-black/50 p-4 z-50">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-sm font-semibold text-white">
                {services ? `${upNow} dari ${services.length} layanan berjalan` : error ? 'Status gagal diperiksa' : 'Memeriksa…'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {checkedAt ? `Cek langsung ${time(checkedAt)} · otomatis tiap menit` : 'Belum ada hasil cek'}
              </div>
            </div>
            <button
              type="button"
              onClick={refreshServiceHealth}
              disabled={loading}
              title="Periksa ulang"
              aria-label="Periksa ulang"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="space-y-2.5">
            {SERVER_FACILITIES.map((f) => {
              const h = byId.get(f.id);
              const u = uptime?.services.find((s) => s.id === f.id);
              return (
                <div key={f.id} className="flex items-center gap-2.5">
                  <span className="w-7 h-7 shrink-0 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center">
                    {categoryIcon(f.category)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-slate-200 truncate">{f.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {h ? `${statusLabel(h.status)} · ${h.ms} ms` : '—'}
                      {u && u.percent !== null ? ` · 24j ${formatPercent(u.percent)}` : ''}
                    </div>
                  </div>
                  {h && (
                    <span className={`text-[11px] font-semibold shrink-0 ${h.up ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {h.up ? 'Berjalan' : 'Mati'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-[10px] text-slate-500 mt-3 pt-3 border-t border-slate-800 leading-relaxed">
            Angka di ribbon = uptime 24 jam semua layanan, dicek tiap ~5 menit. Rincian per jam ada di sidebar kiri.
          </div>
        </div>
      )}
    </div>
  );
};
