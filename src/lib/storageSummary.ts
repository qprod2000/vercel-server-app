// Total ukuran & jumlah file di bucket R2 (dipakai /api/storage dan /api/hub).
// Hanya angka total, bukan nama file.
//
// Env (isi di Vercel, kunci R2 cukup read-only):
//   R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   STORAGE_LIMIT_GB (opsional, default 10 = batas gratis R2)

import { r2Config, r2ErrorCode } from './r2.ts';

export type StorageSummary = { usedBytes: number; files: number; limitBytes: number; checkedAt: string };

export async function storageSummary(): Promise<StorageSummary | 'not_configured' | 'r2_failed'> {
  const limitGb = Number((process.env.STORAGE_LIMIT_GB ?? '').trim()) || 10;
  const cfg = r2Config();
  if (cfg === 'not_configured') return cfg;
  if (cfg === 'invalid_endpoint') return 'r2_failed';
  const { endpoint, bucket, client: r2 } = cfg;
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
      if (!res.ok) {
        const code = await r2ErrorCode(res);
        throw new Error(`R2 ${res.status} ${code} (bucket "${bucket}")`);
      }
      const xml = await res.text();
      for (const m of xml.matchAll(/<Key>([^<]*)<\/Key>\s*(?:<[^>]+>[^<]*<\/[^>]+>\s*)*?<Size>(\d+)<\/Size>/g)) {
        // Penanda folder (kunci berakhiran "/") tidak dihitung sebagai file.
        used += Number(m[2]);
        if (!m[1].endsWith('/')) files++;
      }
      const next = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/);
      if (!next) break;
      token = next[1].replace(/&amp;/g, '&');
    }
  } catch (e) {
    console.error('storage summary failed:', e instanceof Error ? e.message : e);
    return 'r2_failed';
  }
  return { usedBytes: used, files, limitBytes: limitGb * 1024 ** 3, checkedAt: new Date().toISOString() };
}
