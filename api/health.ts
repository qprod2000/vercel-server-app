// Cek layanan mana yang benar-benar jalan, untuk sidebar "Layanan Aktif".
// Dijalankan di server (Vercel Function) karena browser tidak bisa membaca
// status HTTP situs lain (CORS). Daftar URL hanya dari data katalog, bukan
// dari request, jadi endpoint ini tidak bisa dipakai untuk mengecek URL lain.

import { SERVER_FACILITIES } from '../src/data/serverFacilities.ts';
import { checkService } from '../src/lib/checkService.ts';

export async function GET(): Promise<Response> {
  const results = await Promise.all(
    SERVER_FACILITIES.filter((f) => /^https:\/\//.test(f.loginUrlExample)).map((f) => checkService(f.id, f.loginUrlExample)),
  );
  return Response.json(
    { checkedAt: new Date().toISOString(), services: results },
    // Cache di CDN 60 detik supaya tiap pengunjung tidak memicu cek baru.
    { headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
