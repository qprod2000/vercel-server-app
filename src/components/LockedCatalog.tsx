import React from 'react';
import { Lock, LogIn, UserPlus } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { LOGIN_URL } from '../hooks/useSession.ts';
import { serviceIcon } from './serviceIcons.tsx';

// Tampilan untuk pengunjung yang belum masuk: layanan hanya disebut namanya
// (tanpa tautan, status, atau detail cara masuk) dan setiap kartu mengarah ke
// formulir minta akses. Layanannya sendiri tetap dijaga Cloudflare Access.
export const LockedCatalog: React.FC<{ onRequestAccess: () => void }> = ({ onRequestAccess }) => (
  <section id="fasilitas" className="py-10 lg:py-12 border-b border-slate-900">
    <div className="max-w-5xl mx-auto px-6">
      <div className="rounded-2xl border border-amber-800/60 bg-amber-950/20 p-5 sm:p-6 mb-8 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-800/60 w-fit">
          <Lock className="w-5 h-5 text-amber-300" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-semibold text-white">Layanan khusus member</h2>
          <p className="mt-1 text-sm text-slate-300">
            Semua layanan di server ini hanya bisa dibuka oleh member yang sudah disetujui admin. Minta akses dulu;
            setelah disetujui, Anda menerima email lalu bisa masuk dengan email itu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onRequestAccess}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white"
          >
            <UserPlus className="w-4 h-4" /> Minta akses
          </button>
          <a
            href={LOGIN_URL}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-indigo-400 text-sm font-semibold text-slate-100"
          >
            <LogIn className="w-4 h-4" /> Sudah member? Masuk
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {SERVER_FACILITIES.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={onRequestAccess}
            className="text-left rounded-2xl border border-slate-800 bg-slate-900/40 p-5 hover:border-indigo-500/50 transition-colors group"
            title="Minta akses untuk membuka layanan ini"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 opacity-70">{serviceIcon(f)}</div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-300 border border-amber-800/70 bg-amber-950/40 px-2 py-0.5 rounded">
                <Lock className="w-3 h-3" /> Terkunci
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-white">{f.name}</h3>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">{f.shortDesc}</p>
            <span className="mt-3 inline-block text-xs font-semibold text-indigo-300 group-hover:text-indigo-200">
              Minta akses →
            </span>
          </button>
        ))}
      </div>
    </div>
  </section>
);
