// Ringkasan penyimpanan untuk kartu "Penyimpanan" (lihat src/lib/storageSummary.ts).

import { storageSummary } from '../src/lib/storageSummary.ts';

export async function GET(): Promise<Response> {
  const s = await storageSummary();
  if (s === 'not_configured') return Response.json({ error: s }, { status: 503 });
  if (s === 'r2_failed') return Response.json({ error: s }, { status: 502 });
  // Cache 10 menit di CDN: isi bucket jarang berubah, dan list R2 ada kuotanya.
  return Response.json(s, { headers: { 'cache-control': 'public, s-maxage=600, stale-while-revalidate=1800' } });
}
