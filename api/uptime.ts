// Uptime 24 jam. Riwayat dicatat GitHub Actions tiap ~5 menit ke branch
// `uptime-data` (repo publik), lalu diringkas di sini untuk halaman.

import { SERVER_FACILITIES } from '../src/data/serverFacilities.ts';
import { summarize, type UptimeFile } from '../src/lib/uptime.ts';

const DATA_URL = 'https://raw.githubusercontent.com/qprod2000/vercel-server-app/uptime-data/uptime.json';

export async function GET(): Promise<Response> {
  let file: UptimeFile = { v: 1, samples: [] };
  try {
    const res = await fetch(DATA_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (res.ok) file = await res.json();
    // 404 = branch belum ada (pencatat belum pernah jalan): kirim ringkasan kosong.
    else if (res.status !== 404) throw new Error(String(res.status));
  } catch {
    return Response.json({ error: 'Riwayat uptime gagal dimuat' }, { status: 502 });
  }
  return Response.json(summarize(file, SERVER_FACILITIES.map((f) => f.id)), {
    headers: { 'cache-control': 'public, s-maxage=120, stale-while-revalidate=600' },
  });
}
