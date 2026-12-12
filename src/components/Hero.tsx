import React from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';

interface HeroProps {
  onAccessClick: () => void;
  onExploreFacilities: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onAccessClick, onExploreFacilities }) => {
  return (
    <section className="relative overflow-hidden pt-20 pb-16 md:pt-24 md:pb-24 border-b border-slate-900">
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] bg-indigo-900/15 blur-[120px] pointer-events-none rounded-full"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="text-center max-w-4xl mx-auto mb-8">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.15]" style={{ textWrap: 'balance' }}>
            Halaman Muka Layanan adua.my.id
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Satu pintu ke aplikasi pribadi yang sedang berjalan: AI Chat dengan Proyek dan Storyboard, pemutar musik cloud, dan pemantau harga emas Antam.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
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
            <span>Lihat Layanan</span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>
    </section>
  );
};
