import { useSyncExternalStore } from 'react';

// Status layanan dari /api/health, dipakai bersama oleh sidebar dan katalog:
// satu permintaan untuk semua komponen, diperbarui tiap 60 detik.

export type ServiceHealth = { id: string; up: boolean; status: number | null; ms: number };
type State = { services: ServiceHealth[] | null; checkedAt: string | null; error: boolean; loading: boolean };

const REFRESH_MS = 60_000;
let state: State = { services: null, checkedAt: null, error: false, loading: false };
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
    set({ services: data.services, checkedAt: data.checkedAt, error: false, loading: false });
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

const noop = () => () => {};

/** enabled = false: tidak memeriksa (mis. pengunjung yang belum masuk). */
export function useServiceHealth(enabled = true) {
  const s = useSyncExternalStore(enabled ? subscribe : noop, () => state, () => state);
  const upIds = s.services ? new Set(s.services.filter((h) => h.up).map((h) => h.id)) : null;
  return { ...s, upIds };
}
