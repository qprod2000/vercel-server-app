import React from 'react';
import { SERVER_FACILITIES, ServerFacility } from '../data/serverFacilities.ts';
import { useServiceHealth } from '../hooks/useServiceHealth.ts';
import { Check, Info } from 'lucide-react';
import { categoryIcon } from './serviceIcons.tsx';

interface FacilitiesCatalogProps {
  onOpenLaunchpad: (facility: ServerFacility) => void;
}

export const FacilitiesCatalog: React.FC<FacilitiesCatalogProps> = ({ onOpenLaunchpad }) => {
  // Semua layanan ditampilkan, dengan status asli dari /api/health.
  const { services, error } = useServiceHealth();
  const byId = new Map((services ?? []).map((s) => [s.id, s]));

  return (
    <section id="fasilitas" className="py-20 border-b border-slate-900">
      <div className="max-w-7xl mx-auto px-6">
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-2">
            Detail Layanan
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Layanan yang Tersedia
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Aplikasi yang benar-benar berjalan, beserta cara masuknya.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVER_FACILITIES.map((facility) => {
            const h = byId.get(facility.id);
            const badge =
              h === undefined
                ? { text: error ? 'Tidak diketahui' : 'Memeriksa…', cls: 'text-slate-400 bg-slate-900 border-slate-700' }
                : h.up
                  ? { text: `Berjalan · ${h.ms} ms`, cls: 'text-emerald-400 bg-emerald-950/70 border-emerald-800/80' }
                  : { text: 'Tidak merespons', cls: 'text-rose-400 bg-rose-950/70 border-rose-800/80' };
            return (
              <div
                key={facility.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 flex flex-col justify-between hover:border-slate-700 transition-all group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 group-hover:border-indigo-500/40 transition-colors">
                      {categoryIcon(facility.category)}
                    </div>
                    <span className={`text-[11px] font-mono border px-2 py-0.5 rounded ${badge.cls}`}>{badge.text}</span>
                  </div>

                  <div className="mb-2">
                    <span className="text-xs font-mono text-indigo-400">{facility.badge}</span>
                    <h3 className="text-lg font-bold text-white mt-0.5">{facility.name}</h3>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mb-4">{facility.shortDesc}</p>

                  <div className="space-y-1.5 pt-3 pb-4 border-t border-slate-800/80 mb-4">
                    {facility.specs.map((spec) => (
                      <div key={spec} className="flex items-center gap-2 text-[11px] text-slate-400">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{spec}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  <button
                    onClick={() => onOpenLaunchpad(facility)}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Detail & cara masuk</span>
                  </button>
                  <a
                    href={facility.loginUrlExample}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-indigo-600 rounded-lg transition-colors shrink-0"
                  >
                    {facility.actionLabel}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
