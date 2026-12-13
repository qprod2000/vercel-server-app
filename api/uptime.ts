// Uptime 24 jam (lihat src/lib/uptimeData.ts).

import { uptimeSummary } from '../src/lib/uptimeData.ts';

export async function GET(): Promise<Response> {
  const u = await uptimeSummary();
  if (!u) return Response.json({ error: 'Riwayat uptime gagal dimuat' }, { status: 502 });
  return Response.json(u, { headers: { 'cache-control': 'public, s-maxage=120, stale-while-revalidate=600' } });
}
