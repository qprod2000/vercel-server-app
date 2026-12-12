import React from 'react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { formatPercent, uptimeTone, useUptime } from '../hooks/useUptime.ts';
import { UptimeBars } from './UptimeBars.tsx';

// Kartu "Uptime 24 jam" di sidebar kiri, di bawah daftar Layanan Aktif.

const time = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const UptimeCard: React.FC = () => {
  const { data, error } = useUptime();
  const empty = data !== null && data.checks === 0;
  const coverageH = data?.firstAt ? (Date.now() - Date.parse(data.firstAt)) / 3_600_000 : 0;

  return (
    <div className="mx-2 p-3 rounded-xl border border-slate-800 bg-slate-900/50">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Uptime 24 jam</div>
        <div className={`text-sm font-mono font-bold tabular-nums ${uptimeTone(data?.percent ?? null).text}`}>
          {formatPercent(data?.percent ?? null)}
        </div>
      </div>

      <UptimeBars hours={data?.hours ?? null} className="gap-[2px] h-8 mt-2" barClass="flex-1" min={15} />
      <div className="flex justify-between text-[10px] font-mono text-slate-600 mt-1">
        <span>24 jam lalu</span>
        <span>sekarang</span>
      </div>

      {data && !empty && (
        <div className="mt-3 space-y-1.5">
          {SERVER_FACILITIES.map((f) => {
            const s = data.services.find((x) => x.id === f.id);
            return (
              <div key={f.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300 truncate">{f.name}</span>
                <span className={`font-mono tabular-nums shrink-0 ${uptimeTone(s?.percent ?? null).text}`}>
                  {formatPercent(s?.percent ?? null)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[10px] text-slate-500 mt-3 leading-relaxed">
        {error && !data
          ? 'Riwayat uptime gagal dimuat.'
          : !data
            ? 'Memuat riwayat…'
            : empty
              ? 'Belum ada data. Pencatatan berjalan tiap ~5 menit.'
              : `${data.checks} cek tiap ~5 menit${coverageH < 23 ? ` · data baru ${Math.max(1, Math.round(coverageH))} jam` : ''}${data.lastAt ? ` · terakhir ${time(data.lastAt)}` : ''}`}
      </div>
    </div>
  );
};
