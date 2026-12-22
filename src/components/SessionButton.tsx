import React, { useEffect, useRef, useState } from 'react';
import { Box, ChevronDown, LayoutGrid, Loader2, LogOut, ShieldCheck, UserRound, Users } from 'lucide-react';
import { ADMIN_URL, APP_LAUNCHER_URL, CLAW3D_URL, logout, type Session } from '../hooks/useSession.ts';

// Kanan atas halaman muka. Sebelum masuk: tombol Login admin (ke /masuk/admin).
// Setelah masuk: chip email dengan menu
// Semua aplikasi dan Keluar (sebelum masuk, tombol Masuk ada di hero). Admin
// juga mendapat tombol User member di sebelahnya. Login dilakukan Cloudflare Access di jalur /masuk; satu sesi
// berlaku untuk semua layanan CloudHub.

const NOTICE: Record<string, string> = {
  'masuk-gagal': 'Login belum berhasil. Coba masuk lagi.',
  'masuk-belum-siap': 'Login belum dikonfigurasi di server (env Cloudflare Access).',
};

export const SessionButton: React.FC<{ session: Session }> = ({ session }) => {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Pesan dari /masuk (lewat #hash), lalu hash dibersihkan.
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h === 'masuk' || NOTICE[h]) {
      if (NOTICE[h]) setNotice(NOTICE[h]);
      history.replaceState(null, '', location.pathname + location.search);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const btn = 'px-4 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5';

  return (
    <div ref={box} className="relative flex items-center gap-2">
      {session.state === 'in' && session.admin && (
        <a
          href={CLAW3D_URL}
          title="Kantor 3D agen AI (Claw3D)"
          className={`${btn} max-sm:hidden text-slate-100 bg-slate-900/90 border border-slate-700 hover:border-slate-500 backdrop-blur`}
        >
          <Box className="w-3.5 h-3.5 text-indigo-300" />
          Claw3D
        </a>
      )}
      {session.state === 'in' && session.admin && (
        <a
          href={ADMIN_URL}
          title="Kelola user member dan layanan"
          className={`${btn} text-indigo-100 bg-indigo-600/90 border border-indigo-400/50 hover:bg-indigo-500 backdrop-blur`}
        >
          <Users className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">User member</span>
        </a>
      )}
      {session.state === 'in' ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title={`Masuk sebagai ${session.email}`}
          className={`${btn} max-w-[60vw] sm:max-w-xs text-slate-100 bg-slate-900/90 border border-slate-700 hover:border-slate-500 backdrop-blur`}
        >
          <span className="relative">
            <UserRound className="w-3.5 h-3.5 text-indigo-300" />
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </span>
          <span className="hidden sm:inline truncate">{session.email}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      ) : session.state === 'out' ? (
        <a
          href={ADMIN_URL}
          title="Login admin ke halaman User member"
          className={`${btn} text-slate-200 bg-slate-900/90 border border-slate-700 hover:border-indigo-400/70 hover:text-indigo-200 backdrop-blur`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-300" />
          Login admin
        </a>
      ) : null}

      {open && session.state === 'in' && (
        <div className="fixed left-4 right-4 top-16 sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-64 p-3 rounded-xl border border-slate-800 bg-slate-900 shadow-xl text-xs">
          <div className="text-slate-400">Masuk sebagai</div>
          <div className="mt-0.5 font-medium text-white break-all">{session.email}</div>
          <div className="mt-2 text-[11px] text-slate-500 leading-relaxed">
            Sesi ini berlaku untuk semua layanan CloudHub, jadi AI Chat, NAS Player, dan Explorer terbuka tanpa login ulang.
          </div>
          {session.admin && (
            <a
              href={ADMIN_URL}
              className="mt-3 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-500/50 bg-indigo-600/15 text-indigo-100 hover:border-indigo-400"
            >
              <Users className="w-3.5 h-3.5" /> User member
            </a>
          )}
          {session.admin && (
            <a
              href={CLAW3D_URL}
              className="mt-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-indigo-400/60 hover:text-indigo-200"
            >
              <Box className="w-3.5 h-3.5" /> Claw3D
            </a>
          )}
          <a
            href={APP_LAUNCHER_URL}
            className={`${session.admin ? 'mt-2' : 'mt-3'} flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-indigo-400/60 hover:text-indigo-200`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Semua aplikasi
          </a>
          <button
            type="button"
            disabled={leaving}
            onClick={() => {
              setLeaving(true);
              void logout();
            }}
            className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-rose-400/60 hover:text-rose-300 disabled:opacity-60"
          >
            {leaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
            {leaving ? 'Keluar…' : 'Keluar'}
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="fixed left-4 right-4 top-16 sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-64 p-3 rounded-xl border border-amber-500/40 bg-slate-900 text-xs text-amber-200 shadow-xl">
          {notice}
          <button type="button" onClick={() => setNotice(null)} className="block mt-2 text-slate-400 hover:text-white">
            Tutup
          </button>
        </div>
      )}
    </div>
  );
};
