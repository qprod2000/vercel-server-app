import React from 'react';

// Pembuka halaman muka: kalimat singkat penanda halaman muka server.adua.my.id.
export const Hero: React.FC = () => (
  <section className="relative overflow-hidden pt-20 pb-12 md:pt-24 md:pb-14 border-b border-slate-900">
    <div
      className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[260px] bg-indigo-900/15 blur-[120px] pointer-events-none rounded-full"
      aria-hidden="true"
    />
    <div className="max-w-7xl mx-auto px-6 relative z-10 text-center">
      <div className="text-xs font-mono text-indigo-300 tracking-wide">server.adua.my.id</div>
      <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Selamat datang di CloudHub</h1>
      <p className="mt-3 text-base text-slate-400">Halaman muka server adua.my.id: semua layanan pribadi dalam satu pintu.</p>
    </div>
  </section>
);
