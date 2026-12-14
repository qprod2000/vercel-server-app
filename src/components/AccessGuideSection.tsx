import React, { useState } from 'react';
import { ACCESS_GUIDES } from '../data/serverFacilities.ts';
import { ChevronDown, Mail, KeyRound, LogIn } from 'lucide-react';

// Akses yang sebenarnya: tidak ada akun atau kata sandi di halaman ini.
// Layanan dilindungi Cloudflare Access; admin mendaftarkan email pengguna,
// lalu pengguna masuk dengan kode sekali pakai yang dikirim ke email itu.

const STEPS = [
  {
    icon: Mail,
    title: '1. Minta akses ke admin',
    text: 'Sebutkan email yang ingin dipakai dan layanan yang dibutuhkan. Admin menambahkan email itu ke Cloudflare Access.',
  },
  {
    icon: LogIn,
    title: '2. Buka alamat layanan',
    text: 'Misalnya aichat.adua.my.id. Cloudflare akan menampilkan halaman login dan meminta email Anda.',
  },
  {
    icon: KeyRound,
    title: '3. Masukkan kode dari email',
    text: 'Kode sekali pakai dikirim ke email Anda. Tidak ada kata sandi yang perlu diingat.',
  },
];

export const AccessGuideSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section id="akses" className="py-10 lg:py-12 scroll-mt-4 border-b border-slate-900 bg-slate-950/70">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-8">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-2">
            Akses
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Cara Mendapatkan Akses
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Tidak ada pendaftaran mandiri. Akses diberikan admin per email.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-5 rounded-xl border border-slate-800 bg-slate-900/40">
              <div className="w-9 h-9 rounded-lg bg-indigo-950/80 border border-indigo-800/60 text-indigo-400 flex items-center justify-center mb-3">
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-sm font-bold text-white mb-1">{title}</div>
              <div className="text-xs text-slate-400 leading-relaxed">{text}</div>
            </div>
          ))}
        </div>

        <div id="panduan" className="space-y-3.5 max-w-4xl mx-auto">
          {ACCESS_GUIDES.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-hidden">
                <button
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 hover:bg-slate-900/70 transition-colors focus:outline-none"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm font-semibold text-white">{item.title}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-white' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/40">
                    {item.content}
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
