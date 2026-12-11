// Cek layanan mana yang benar-benar jalan, untuk sidebar "Layanan Aktif".
// Dijalankan di server (Vercel Function) karena browser tidak bisa membaca
// status HTTP situs lain (CORS). Daftar URL hanya dari data katalog, bukan
// dari request, jadi endpoint ini tidak bisa dipakai untuk mengecek URL lain.

import { SERVER_FACILITIES } from '../src/data/serverFacilities.ts';

const TIMEOUT_MS = 5000;

type Result = { id: string; up: boolean; status: number | null; ms: number };

async function check(id: string, url: string): Promise<Result> {
  const started = Date.now();
  try {
    // redirect: 'manual' -> redirect ke halaman login (mis. Cloudflare Access)
    // tetap dihitung jalan, tanpa mengikuti ke situs lain.
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'cloudhub-health-check' },
    });
    // 2xx-4xx = server merespons (401/403 = dilindungi login). 5xx = bermasalah.
    return { id, up: res.status < 500, status: res.status, ms: Date.now() - started };
  } catch {
    // DNS tidak ditemukan, koneksi ditolak, atau timeout.
    return { id, up: false, status: null, ms: Date.now() - started };
  }
}

export async function GET(): Promise<Response> {
  const results = await Promise.all(
    SERVER_FACILITIES.filter((f) => /^https:\/\//.test(f.loginUrlExample)).map((f) => check(f.id, f.loginUrlExample)),
  );
  return Response.json(
    { checkedAt: new Date().toISOString(), services: results },
    // Cache di CDN 60 detik supaya tiap pengunjung tidak memicu cek baru.
    { headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
