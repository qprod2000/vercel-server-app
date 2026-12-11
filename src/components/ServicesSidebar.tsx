import React, { useCallback, useEffect, useState } from 'react';
import { Globe, HardDrive, Database, Terminal, Shield, ExternalLink, RefreshCw, PanelLeft, X } from 'lucide-react';
import { SERVER_FACILITIES, ServerFacility } from '../data/serverFacilities.ts';

// Sidebar "Layanan Aktif": hanya layanan yang lolos cek /api/health (benar-benar
// merespons). Diperbarui tiap 60 detik.

type Health = { id: string; up: boolean; status: number | null; ms: number };

const REFRESH_MS = 60_000;

function categoryIcon(category: ServerFacility['category']) {
  switch (category) {
    case 'hosting':
      return <Globe className="w-4 h-4 text-indigo-400" />;
    case 'storage':
      return <HardDrive className="w-4 h-4 text-cyan-400" />;
    case 'database':
      return <Database className="w-4 h-4 text-emerald-400" />;
    case 'devops':
      return <Terminal className="w-4 h-4 text-amber-400" />;
    default:
      return <Shield className="w-4 h-4 text-rose-400" />;
  }
}

function hostOf(url: string) {
  try {
    const u = new URL(url);
    return u.host + (u.pathname === '/' ? '' : u.pathname);
  } catch {
    return url;
  }
}

export const ServicesSidebar: React.FC = () => {
  const [health, setHealth] = useState<Health[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { checkedAt: string; services: Health[] };
      setHealth(data.services);
      setCheckedAt(data.checkedAt);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const upIds = new Set((health ?? []).filter((h) => h.up).map((h) => h.id));
  const running = SERVER_FACILITIES.filter((f) => upIds.has(f.id));
  const latency = new Map((health ?? []).map((h) => [h.id, h.ms]));

  const content = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pl-4 pr-12 lg:pr-4 pt-5 pb-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Layanan Aktif</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {health === null && !error
              ? 'Memeriksa layanan…'
              : error && health === null
                ? 'Gagal memeriksa status'
                : `${running.length} berjalan${checkedAt ? ` · cek ${new Date(checkedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : ''}`}
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          title="Periksa ulang"
          aria-label="Periksa ulang status layanan"
          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5" aria-label="Layanan aktif">
        {health === null && !error &&
          [0, 1, 2].map((i) => <div key={i} className="h-12 mx-2 my-1 rounded-lg bg-slate-900 animate-pulse" />)}

        {health !== null && running.length === 0 && (
          <div className="px-3 py-2 text-xs text-slate-500">Tidak ada layanan yang merespons saat ini.</div>
        )}

        {running.map((f) => (
          <a
            key={f.id}
            href={f.loginUrlExample}
            target="_blank"
            rel="noreferrer"
            onClick={() => setMobileOpen(false)}
            className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800/80 transition-colors"
          >
            <span className="relative w-8 h-8 shrink-0 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center">
              {categoryIcon(f.category)}
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-slate-200 group-hover:text-white truncate">{f.name}</span>
              <span className="block text-[11px] font-mono text-slate-500 truncate">
                {hostOf(f.loginUrlExample)}
                {latency.has(f.id) ? ` · ${latency.get(f.id)} ms` : ''}
              </span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-600 group-hover:text-slate-300" />
          </a>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop: sidebar tetap di kiri, tidak ikut ter-scroll. */}
      <aside className="hidden lg:block fixed left-0 top-[67px] bottom-0 w-72 border-r border-slate-800/90 bg-slate-950 z-30">
        {content}
      </aside>

      {/* Mobile: tombol mengambang membuka laci. */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed bottom-5 left-5 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-indigo-600 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30"
      >
        <PanelLeft className="w-4 h-4" />
        Layanan{health !== null ? ` (${running.length})` : ''}
      </button>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-slate-950 border-r border-slate-800">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup"
              className="absolute top-4 right-3 p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
