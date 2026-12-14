import React from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { LOGIN_URL, type Session } from '../hooks/useSession.ts';

// Pembuka halaman muka: kalimat singkat penanda halaman muka server.adua.my.id,
// plus ajakan masuk (satu login untuk semua layanan).
export const Hero: React.FC<{ session: Session }> = ({ session }) => (
  <section className="relative overflow-hidden pt-16 pb-8 lg:pt-10 lg:pb-9 border-b border-slate-900">
    <div
      className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[260px] bg-indigo-900/15 blur-[120px] pointer-events-none rounded-full"
      aria-hidden="true"
    />
    <div className="max-w-7xl mx-auto px-6 relative z-10 text-center">
      <div className="text-xs font-mono text-indigo-300 tracking-wide">server.adua.my.id</div>
      <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Selamat datang di CloudHub</h1>
      <p className="mt-3 text-base text-slate-400">Halaman muka server adua.my.id: semua layanan pribadi dalam satu pintu.</p>
      {session.state === 'out' && (
        <div className="mt-5 flex flex-col items-center gap-2">
          <div className="flex flex-wrap justify-center gap-2.5">
            <a
              href={LOGIN_URL}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30"
            >
              <LogIn className="w-4 h-4" /> Masuk ke CloudHub
            </a>
            <a
              href="#akses"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('akses')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700 bg-slate-900/60 hover:border-indigo-400 text-sm font-semibold text-slate-100"
            >
              <UserPlus className="w-4 h-4" /> Minta akses
            </a>
          </div>
          <span className="text-xs text-slate-500">Sekali masuk untuk semua layanan. Belum terdaftar? Minta akses dulu.</span>
        </div>
      )}
      {session.state === 'in' && (
        <p className="mt-4 text-xs text-emerald-300/90">
          Anda sudah masuk. Pilih layanan di sidebar atau di bawah, semuanya terbuka tanpa login ulang.
        </p>
      )}
    </div>
  </section>
);
