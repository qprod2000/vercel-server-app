import React, { useEffect, useState } from 'react';
import { HardDrive, ChevronRight } from 'lucide-react';

// Kartu "Penyimpanan" di sidebar (di atas Uptime 24 jam). Klik membuka
// Explorer (file-explorer.adua.my.id) untuk menjelajah dan mengelola file.

export const EXPLORER_URL = 'https://file-explorer.adua.my.id';

type Storage = { usedBytes: number; files: number; limitBytes: number };

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  const u = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString('id-ID', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u[i]}`;
}

let cache: Promise<Storage | 'off' | null> | null = null;
function loadStorage() {
  cache ??= fetch('/api/storage')
    .then(async (r) => (r.status === 503 ? 'off' : r.ok ? ((await r.json()) as Storage) : null))
    .catch(() => null);
  return cache;
}

export function useStorage() {
  const [data, setData] = useState<Storage | 'off' | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadStorage().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

export function storageTone(pct: number) {
  return pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-400' : 'bg-indigo-500';
}

export const StorageCard: React.FC = () => {
  const data = useStorage();
  const ok = data && data !== 'off';
  const pct = ok ? Math.min(100, (data.usedBytes / data.limitBytes) * 100) : 0;

  return (
    <a
      href={EXPLORER_URL}
      title="Buka Explorer untuk mengelola file"
      className="group block mx-2 mb-3 p-3 rounded-xl border border-slate-800 bg-slate-900/50 hover:border-indigo-500/60 hover:bg-slate-900 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <HardDrive className="w-3.5 h-3.5" />
          Penyimpanan
        </div>
        <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-white" />
      </div>

      {data === undefined && <div className="h-2 mt-3 rounded-full bg-slate-800 animate-pulse" />}

      {ok && (
        <>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-white tabular-nums">{formatBytes(data.usedBytes)}</span>
            <span className="text-[11px] text-slate-400 tabular-nums">dari {formatBytes(data.limitBytes)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div className={`h-full rounded-full ${storageTone(pct)}`} style={{ width: `${Math.max(pct, 1)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-slate-500 tabular-nums">
            <span>{data.files.toLocaleString('id-ID')} file · Cloudflare R2</span>
            <span>{pct.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</span>
          </div>
        </>
      )}

      {data === 'off' && <div className="mt-2 text-[11px] text-slate-500">Data kapasitas belum dikonfigurasi.</div>}
      {data === null && <div className="mt-2 text-[11px] text-slate-500">Data kapasitas gagal dimuat.</div>}

      <div className="mt-2 text-[11px] font-medium text-indigo-300 group-hover:text-indigo-200">Buka Explorer →</div>
    </a>
  );
};
