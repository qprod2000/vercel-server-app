// Total ukuran & jumlah file di bucket R2 (dipakai /api/storage dan /api/hub).
// Hanya angka total, bukan nama file.
//
// Env (isi di Vercel, kunci R2 cukup read-only):
//   R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   STORAGE_LIMIT_GB (opsional, default 10 = batas gratis R2)

import { AwsClient } from 'aws4fetch';

export type StorageSummary = { usedBytes: number; files: number; limitBytes: number; checkedAt: string };

const env = (k: string) => (process.env[k] ?? '').trim();

export async function storageSummary(): Promise<StorageSummary | 'not_configured' | 'r2_failed'> {
  // Terima juga endpoint tanpa "https://" dan buang nama bucket bila ikut tersalin.
  let endpoint = env('R2_ENDPOINT').replace(/\/+$/, '');
  if (endpoint && !/^https?:\/\//i.test(endpoint)) endpoint = `https://${endpoint}`;
  const bucket = env('R2_BUCKET');
  const accessKeyId = env('R2_ACCESS_KEY_ID');
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY');
  const limitGb = Number(env('STORAGE_LIMIT_GB')) || 10;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return 'not_configured';
  try {
    const u = new URL(endpoint);
    endpoint = u.origin;
  } catch {
    console.error('storage summary failed: R2_ENDPOINT bukan URL yang valid (contoh: https://<account-id>.r2.cloudflarestorage.com)');
    return 'r2_failed';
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
      if (!res.ok) {
        const code = (await res.text()).match(/<Code>([^<]+)<\/Code>/)?.[1] ?? '';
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
