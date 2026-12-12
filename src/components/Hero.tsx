import React from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { useServiceHealth } from '../hooks/useServiceHealth.ts';
import { categoryIcon } from './serviceIcons.tsx';

interface HeroProps {
  onAccessClick: () => void;
  onExploreFacilities: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onAccessClick, onExploreFacilities }) => {
  const { services, error } = useServiceHealth();
  const byId = new Map((services ?? []).map((s) => [s.id, s]));
  const upCount = (services ?? []).filter((s) => s.up).length;

  return (
    <section className="relative overflow-hidden pt-12 pb-16 md:pt-16 md:pb-24 border-b border-slate-900">
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] bg-indigo-900/15 blur-[120px] pointer-events-none rounded-full"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-slate-400 mb-6">
          {services === null && !error ? (
            <span>Memeriksa layanan…</span>
          ) : error && services === null ? (
            <span className="text-amber-400">Status layanan gagal diperiksa</span>
          ) : (
            <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {upCount} dari {SERVER_FACILITIES.length} layanan berjalan
              </span>
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span>adua.my.id</span>
        </div>

        <div className="text-center max-w-4xl mx-auto mb-8">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.15]" style={{ textWrap: 'balance' }}>
            Halaman Muka Layanan adua.my.id
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Satu pintu ke aplikasi pribadi yang sedang berjalan: AI Chat dengan Proyek dan Storyboard, pemutar musik cloud, dan pemantau harga emas Antam.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-14">
          <button
            onClick={onAccessClick}
            className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-98 rounded-lg shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>Cara Mendapatkan Akses</span>
          </button>

          <button
            onClick={onExploreFacilities}
            className="w-full sm:w-auto px-5 py-3.5 text-sm font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg transition-all flex items-center justify-center gap-2"
          >
            <span>Detail Layanan</span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
          {SERVER_FACILITIES.map((f) => {
            const h = byId.get(f.id);
            const status =
              h === undefined
                ? { text: error ? 'Status tidak diketahui' : 'Memeriksa…', cls: 'text-slate-500' }
                : h.up
                  ? { text: `Berjalan · ${h.ms} ms`, cls: 'text-emerald-400' }
                  : { text: 'Tidak merespons', cls: 'text-rose-400' };
            return (
              <a
                key={f.id}
                href={f.loginUrlExample}
                className="p-4 rounded-xl border border-slate-800/90 bg-slate-900/50 hover:border-slate-700 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center mb-3">
                    {categoryIcon(f.category)}
                  </div>
                  <div className="text-sm font-bold text-white mb-1">{f.name}</div>
                  <div className="text-xs text-slate-400 leading-relaxed">{f.shortDesc}</div>
                </div>
                <div className="text-[11px] font-mono mt-3 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                  <span className={`${status.cls} whitespace-nowrap`}>{status.text}</span>
                  <span className="text-slate-500 truncate">{f.portOrEndpoint}</span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
