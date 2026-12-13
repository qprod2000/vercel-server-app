// Ringkasan penyimpanan untuk kartu "Penyimpanan" di sidebar: total ukuran dan
// jumlah file di bucket Cloudflare R2 (yang sama dengan NAS Player/Explorer).
// Hanya angka total yang dikirim, bukan nama file.
//
// Env (isi di Vercel, kunci R2 cukup read-only):
//   R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   STORAGE_LIMIT_GB (opsional, default 10 = batas gratis R2)

import { AwsClient } from 'aws4fetch';

const env = (k: string) => (process.env[k] ?? '').trim();

export async function GET(): Promise<Response> {
  const endpoint = env('R2_ENDPOINT').replace(/\/+$/, '');
  const bucket = env('R2_BUCKET');
  const accessKeyId = env('R2_ACCESS_KEY_ID');
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY');
  const limitGb = Number(env('STORAGE_LIMIT_GB')) || 10;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return Response.json({ error: 'not_configured' }, { status: 503 });
  }

  const r2 = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });
  let used = 0;
  let files = 0;
  let token = '';
  try {
    for (let page = 0; page < 200; page++) {
      const url = new URL(`${endpoint}/${bucket}`);
      url.searchParams.set('list-type', '2');
      url.searchParams.set('max-keys', '1000');
      if (token) url.searchParams.set('continuation-token', token);
      const res = await r2.fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`R2 ${res.status}`);
      const xml = await res.text();
      for (const m of xml.matchAll(/<Size>(\d+)<\/Size>/g)) {
        used += Number(m[1]);
        files++;
      }
      const next = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/);
      if (!next) break;
      token = next[1].replace(/&amp;/g, '&');
    }
  } catch (e) {
    console.error('storage summary failed:', e instanceof Error ? e.message : e);
    return Response.json({ error: 'r2_failed' }, { status: 502 });
  }

  return Response.json(
    { usedBytes: used, files, limitBytes: limitGb * 1024 ** 3, checkedAt: new Date().toISOString() },
    // Cache 10 menit di CDN: isi bucket jarang berubah, dan list R2 ada kuotanya.
    { headers: { 'cache-control': 'public, s-maxage=600, stale-while-revalidate=1800' } },
  );
}
