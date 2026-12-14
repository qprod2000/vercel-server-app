// /masuk (lewat rewrite di vercel.json). Cloudflare Access meminta login dulu;
// setelah berhasil, kembali ke halaman muka yang lalu menampilkan status masuk.

import { verifyAccess } from '../src/lib/access.ts';

export async function GET(req: Request): Promise<Response> {
  const r = await verifyAccess(req);
  const back = new URL('/', req.url);
  back.hash = r.ok ? 'masuk' : r.status === 503 ? 'masuk-belum-siap' : 'masuk-gagal';
  return new Response(null, { status: 302, headers: { location: back.toString(), 'cache-control': 'no-store' } });
}
