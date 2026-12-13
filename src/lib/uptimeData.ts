// Ringkasan uptime 24 jam dari riwayat yang dicatat GitHub Actions
// (branch `uptime-data`). Dipakai /api/uptime dan /api/hub.

import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { summarize, type UptimeFile, type UptimeSummary } from './uptime.ts';

const DATA_URL = 'https://raw.githubusercontent.com/qprod2000/vercel-server-app/uptime-data/uptime.json';

export async function uptimeSummary(): Promise<UptimeSummary | null> {
  let file: UptimeFile = { v: 1, samples: [] };
  try {
    const res = await fetch(DATA_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (res.ok) file = await res.json();
    // 404 = branch belum ada (pencatat belum pernah jalan): ringkasan kosong.
    else if (res.status !== 404) throw new Error(String(res.status));
  } catch {
    return null;
  }
  return summarize(file, SERVER_FACILITIES.map((f) => f.id));
}
