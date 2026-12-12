import { useSyncExternalStore } from 'react';

// Status layanan dari /api/health, dipakai bersama oleh sidebar dan katalog:
// satu permintaan untuk semua komponen, diperbarui tiap 60 detik.

export type ServiceHealth = { id: string; up: boolean; status: number | null; ms: number };
// Satu titik riwayat: waktu cek, jumlah layanan yang merespons, total layanan.
export type HealthSample = { t: string; up: number; total: number };
type State = {
  services: ServiceHealth[] | null;
  checkedAt: string | null;
  error: boolean;
  loading: boolean;
  history: HealthSample[];
};

const REFRESH_MS = 60_000;
// Riwayat disimpan di browser ini saja (tidak ada database), maks. 30 cek.
const HISTORY_KEY = 'cloudhub:health-history-v1';
export const HISTORY_MAX = 30;

function loadHistory(): HealthSample[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x) => x && typeof x.t === 'string').slice(-HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

function addSample(history: HealthSample[], sample: HealthSample) {
  // Hasil cek di-cache CDN 60 detik: waktu cek yang sama tidak dicatat dua kali.
  if (history.some((h) => h.t === sample.t)) return history;
  const next = [...history, sample].slice(-HISTORY_MAX);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // penyimpanan penuh/dimatikan: riwayat hanya di memori
  }
  return next;
}

let state: State = { services: null, checkedAt: null, error: false, loading: false, history: loadHistory() };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export async function refreshServiceHealth() {
  if (state.loading) return;
  set({ loading: true });
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { checkedAt: string; services: ServiceHealth[] };
    const sample = { t: data.checkedAt, up: data.services.filter((x) => x.up).length, total: data.services.length };
    set({
      services: data.services,
      checkedAt: data.checkedAt,
      error: false,
      loading: false,
      history: addSample(state.history, sample),
    });
  } catch {
    set({ error: true, loading: false });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    refreshServiceHealth();
    timer = setInterval(refreshServiceHealth, REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useServiceHealth() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const upIds = s.services ? new Set(s.services.filter((h) => h.up).map((h) => h.id)) : null;
  return { ...s, upIds };
}
