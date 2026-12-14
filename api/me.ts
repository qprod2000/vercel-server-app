// /masuk/me (lewat rewrite): siapa yang sedang masuk. Tanpa sesi Access,
// Cloudflare mengalihkan permintaan ini ke halaman login (dianggap "belum masuk").

import { verifyAccess } from '../src/lib/access.ts';

export async function GET(req: Request): Promise<Response> {
  const r = await verifyAccess(req);
  const headers = { 'cache-control': 'private, no-store' };
  return r.ok
    ? Response.json({ email: r.email }, { headers })
    : Response.json({ error: r.error }, { status: r.status, headers });
}
