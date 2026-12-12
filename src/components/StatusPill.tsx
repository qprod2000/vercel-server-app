import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { HISTORY_MAX, refreshServiceHealth, useServiceHealth } from '../hooks/useServiceHealth.ts';
import { categoryIcon } from './serviceIcons.tsx';

// Indikator status di ribbon atas: persentase ketersediaan dari cek yang
// tercatat di browser ini, grafik batang mini per cek, dan rincian saat diklik.

function statusLabel(code: number | null) {
  if (code === null) return 'tidak terjangkau';
  if (code === 401 || code === 403 || (code >= 300 && code < 400)) return `HTTP ${code} · minta login`;
  return `HTTP ${code}`;
}

function tone(ratio: number) {
  if (ratio >= 0.999) return { text: 'text-emerald-400', bar: 'bg-emerald-400', dot: 'bg-emerald-400' };
  if (ratio >= 0.5) return { text: 'text-amber-400', bar: 'bg-amber-400', dot: 'bg-amber-400' };
  return { text: 'text-rose-400', bar: 'bg-rose-400', dot: 'bg-rose-400' };
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const StatusPill: React.FC = () => {
  const { services, checkedAt, error, loading, history } = useServiceHealth();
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

  const upTotal = history.reduce((n, h) => n + h.up, 0);
  const allTotal = history.reduce((n, h) => n + h.total, 0);
  const pct = allTotal ? (upTotal / allTotal) * 100 : null;
  const pctText = pct === null ? '—' : `${pct >= 99.95 ? 100 : pct.toFixed(1)}%`;
  const overall = tone(pct === null ? 1 : pct / 100);
  const byId = new Map((services ?? []).map((s) => [s.id, s]));
  const upNow = (services ?? []).filter((s) => s.up).length;
  // Kolom kosong di kiri sampai riwayat penuh, supaya lebar grafik tetap.
  const slots = [...Array(Math.max(0, HISTORY_MAX - history.length)).fill(null), ...history];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Status layanan: ketersediaan ${pctText}`}
        title="Status layanan"
        className="flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
      >
        <span className={`w-2 h-2 rounded-full ${error && !services ? 'bg-slate-500' : overall.dot} ${loading ? 'animate-pulse' : ''}`} />
        <span className={`text-xs font-mono font-bold tabular-nums ${error && !services ? 'text-slate-400' : overall.text}`}>
          {pctText}
        </span>
        <span className="hidden sm:flex items-end gap-[2px] h-4" aria-hidden="true">
          {slots.map((h, i) => (
            <span
              key={i}
              className={`w-[3px] rounded-sm ${h ? tone(h.up / h.total).bar : 'bg-slate-800'}`}
              style={{ height: h ? `${Math.max(25, (h.up / h.total) * 100)}%` : '25%' }}
            />
          ))}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-800 bg-slate-950 shadow-2xl shadow-black/50 p-4 z-50">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-sm font-semibold text-white">
                {services ? `${upNow} dari ${services.length} layanan berjalan` : error ? 'Status gagal diperiksa' : 'Memeriksa…'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {checkedAt ? `Cek terakhir ${time(checkedAt)} · otomatis tiap menit` : 'Belum ada hasil cek'}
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

          <div className="space-y-2 mb-4">
            {SERVER_FACILITIES.map((f) => {
              const h = byId.get(f.id);
              return (
                <div key={f.id} className="flex items-center gap-2.5">
                  <span className="w-7 h-7 shrink-0 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center">
                    {categoryIcon(f.category)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-slate-200 truncate">{f.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {h ? `${statusLabel(h.status)} · ${h.ms} ms` : '—'}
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

          <div className="pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span>Ketersediaan</span>
              <span className={`font-mono font-bold ${overall.text}`}>{pctText}</span>
            </div>
            <div className="flex items-end gap-[3px] h-8">
              {slots.map((h, i) => (
                <span
                  key={i}
                  title={h ? `${time(h.t)} · ${h.up}/${h.total} berjalan` : undefined}
                  className={`flex-1 rounded-sm ${h ? tone(h.up / h.total).bar : 'bg-slate-800'}`}
                  style={{ height: h ? `${Math.max(20, (h.up / h.total) * 100)}%` : '20%' }}
                />
              ))}
            </div>
            <div className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
              Dari {history.length} cek terakhir yang tercatat di browser ini (maks. {HISTORY_MAX}). Setiap batang = satu cek.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
