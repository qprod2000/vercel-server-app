// Data sidebar CloudHub untuk semua servis (AI Chat, NAS Player, Emas Tracker,
// Explorer): status layanan, penyimpanan, dan uptime 24 jam dalam satu
// permintaan. Isinya sama dengan yang tampil publik di halaman muka, jadi
// boleh dibaca lintas domain (CORS *). Di-cache CDN 60 detik.

import { SERVER_FACILITIES } from '../src/data/serverFacilities.ts';
import { checkService } from '../src/lib/checkService.ts';
import { storageSummary } from '../src/lib/storageSummary.ts';
import { uptimeSummary } from '../src/lib/uptimeData.ts';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
};

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: { ...CORS, 'access-control-max-age': '86400' } });
}

export async function GET(): Promise<Response> {
  const [services, storage, uptime] = await Promise.all([
    Promise.all(
      SERVER_FACILITIES.filter((f) => /^https:\/\//.test(f.loginUrlExample)).map((f) => checkService(f.id, f.loginUrlExample)),
    ),
    storageSummary(),
    uptimeSummary(),
  ]);
  return Response.json(
    {
      checkedAt: new Date().toISOString(),
      services,
      storage: typeof storage === 'string' ? { error: storage } : storage,
      uptime,
    },
    { headers: { ...CORS, 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' } },
  );
}
