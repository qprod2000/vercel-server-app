import { useSyncExternalStore } from 'react';
import type { UptimeSummary } from '../lib/uptime.ts';

// Uptime 24 jam dari /api/uptime (riwayat dicatat GitHub Actions tiap ~5 menit).
// Satu permintaan untuk semua komponen, diperbarui tiap 5 menit.

type State = { data: UptimeSummary | null; error: boolean };

const REFRESH_MS = 5 * 60_000;
let state: State = { data: null, error: false };
let loading = false;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

async function load() {
  if (loading) return;
  loading = true;
  try {
    const res = await fetch('/api/uptime', { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    state = { data: (await res.json()) as UptimeSummary, error: false };
  } catch {
    state = { ...state, error: true };
  }
  loading = false;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    load();
    timer = setInterval(load, REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useUptime() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function formatPercent(p: number | null) {
  if (p === null) return '—';
  if (p >= 99.995) return '100%';
  return `${p >= 99.9 ? p.toFixed(2) : p.toFixed(1)}%`;
}

export function uptimeTone(p: number | null) {
  if (p === null) return { text: 'text-slate-400', bar: 'bg-slate-700', dot: 'bg-slate-500' };
  if (p >= 99.9) return { text: 'text-emerald-400', bar: 'bg-emerald-400', dot: 'bg-emerald-400' };
  if (p >= 95) return { text: 'text-amber-400', bar: 'bg-amber-400', dot: 'bg-amber-400' };
  return { text: 'text-rose-400', bar: 'bg-rose-400', dot: 'bg-rose-400' };
}
