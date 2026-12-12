import React from 'react';
import type { UptimeSummary } from '../lib/uptime.ts';
import { uptimeTone } from '../hooks/useUptime.ts';

// 24 batang per jam. Tinggi & warna = persentase cek yang naik pada jam itu;
// abu-abu = belum ada data.

const hourLabel = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const UptimeBars: React.FC<{ hours: UptimeSummary['hours'] | null; className: string; barClass: string; min?: number }> = ({
  hours,
  className,
  barClass,
  min = 25,
}) => (
  <span className={`flex items-end ${className}`}>
    {(hours ?? Array.from({ length: 24 }, () => null)).map((h, i) => {
      const p = h && h.total ? (h.up / h.total) * 100 : null;
      return (
        <span
          key={i}
          title={h ? (p === null ? `${hourLabel(h.t)} · belum ada data` : `${hourLabel(h.t)} · ${p.toFixed(1)}% (${h.up}/${h.total} cek)`) : undefined}
          className={`${barClass} rounded-sm ${p === null ? 'bg-slate-800' : uptimeTone(p).bar}`}
          style={{ height: p === null ? `${min}%` : `${Math.max(min, p)}%` }}
        />
      );
    })}
  </span>
);
