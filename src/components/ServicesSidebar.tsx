import React, { useState } from 'react';
import { HardDrive, RefreshCw, PanelLeft, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { serviceIcon } from './serviceIcons.tsx';
import { UptimeCard } from './UptimeCard.tsx';
import { Brand } from './Brand.tsx';
import { EXPLORER_URL, StorageCard, storageTone, useStorage } from './StorageCard.tsx';
import { refreshServiceHealth, useServiceHealth } from '../hooks/useServiceHealth.ts';
import { formatPercent, uptimeTone, useUptime } from '../hooks/useUptime.ts';

// Sidebar "Layanan Aktif": hanya layanan yang lolos cek /api/health (benar-benar
// merespons). Diperbarui tiap 60 detik. Di desktop bisa dilipat menjadi
// rel ikon (pilihan disimpan di browser, lihat App.tsx).

function hostOf(url: string) {
  try {
    const u = new URL(url);
    return u.host + (u.pathname === '/' ? '' : u.pathname);
  } catch {
    return url;
  }
}

interface ServicesSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const ServicesSidebar: React.FC<ServicesSidebarProps> = ({ collapsed, onToggle }) => {
  const { services: health, checkedAt, error, loading, upIds } = useServiceHealth();
  const { data: uptime } = useUptime();
  const storage = useStorage();
  const storagePct = storage && storage !== 'off' ? Math.min(100, (storage.usedBytes / storage.limitBytes) * 100) : null;
  const [mobileOpen, setMobileOpen] = useState(false);
  const load = refreshServiceHealth;

  const running = upIds ? SERVER_FACILITIES.filter((f) => upIds.has(f.id)) : [];
  const latency = new Map((health ?? []).map((h) => [h.id, h.ms]));

  const iconBtn = 'p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-50';

  const content = (desktop: boolean) => (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-4 pb-4 border-b border-slate-800/90">
        <Brand />
      </div>
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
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
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            title="Periksa ulang"
            aria-label="Periksa ulang status layanan"
            className={iconBtn}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {desktop && (
            <button type="button" onClick={onToggle} title="Lipat sidebar" aria-label="Lipat sidebar" className={iconBtn}>
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-4">
      <nav className="px-2 pb-4 space-y-0.5" aria-label="Layanan aktif">
        {health === null && !error &&
          [0, 1, 2].map((i) => <div key={i} className="h-12 mx-2 my-1 rounded-lg bg-slate-900 animate-pulse" />)}

        {health !== null && running.length === 0 && (
          <div className="px-3 py-2 text-xs text-slate-500">Tidak ada layanan yang merespons saat ini.</div>
        )}

        {running.map((f) => (
          <a
            key={f.id}
            href={f.loginUrlExample}
            onClick={() => setMobileOpen(false)}
            className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800/80 transition-colors"
          >
            <span className="relative w-8 h-8 shrink-0 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center">
              {serviceIcon(f)}
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-slate-200 group-hover:text-white truncate">{f.name}</span>
              <span className="block text-[11px] font-mono text-slate-500 truncate">
                {hostOf(f.loginUrlExample)}
                {latency.has(f.id) ? ` · ${latency.get(f.id)} ms` : ''}
              </span>
            </span>
          </a>
        ))}
      </nav>
      <StorageCard />
      <UptimeCard />
      </div>
    </div>
  );

  // Rel ikon saat sidebar dilipat: ikon layanan + status, dan uptime 24 jam.
  const rail = (
    <div className="flex flex-col items-center h-full pt-4 pb-4 gap-2">
      <Brand compact />
      <div className="w-8 border-t border-slate-800 my-1" />
      <button type="button" onClick={onToggle} title="Buka sidebar" aria-label="Buka sidebar" className={iconBtn}>
        <PanelLeftOpen className="w-4 h-4" />
      </button>
      <div className="w-8 border-t border-slate-800 my-1" />
      {running.map((f) => (
        <a
          key={f.id}
          href={f.loginUrlExample}
          title={`${f.name}${latency.has(f.id) ? ` · ${latency.get(f.id)} ms` : ''}`}
          aria-label={f.name}
          className="relative w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 flex items-center justify-center"
        >
          {serviceIcon(f)}
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
        </a>
      ))}
      <a
        href={EXPLORER_URL}
        title={storagePct !== null ? `Penyimpanan ${storagePct.toFixed(1)}% terpakai · buka Explorer` : 'Penyimpanan · buka Explorer'}
        aria-label="Penyimpanan, buka Explorer"
        className="mt-2 w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 flex flex-col items-center justify-center gap-1"
      >
        <HardDrive className="w-3.5 h-3.5 text-slate-300" />
        {storagePct !== null && (
          <span className="w-5 h-1 rounded-full bg-slate-700 overflow-hidden">
            <span className={`block h-full ${storageTone(storagePct)}`} style={{ width: `${Math.max(storagePct, 5)}%` }} />
          </span>
        )}
      </a>
      {uptime && uptime.percent !== null && (
        <button
          type="button"
          onClick={onToggle}
          title="Uptime 24 jam · buka sidebar untuk rincian"
          className={`mt-2 text-[10px] font-mono font-bold ${uptimeTone(uptime.percent).text}`}
        >
          {formatPercent(uptime.percent)}
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop: sidebar tetap di kiri, tidak ikut ter-scroll; bisa dilipat. */}
      <aside
        className={`hidden lg:block fixed left-0 top-0 bottom-0 border-r border-slate-800/90 bg-slate-950 z-30 transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-72'
        }`}
      >
        {collapsed ? rail : content(true)}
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
            {content(false)}
          </aside>
        </div>
      )}
    </>
  );
};
