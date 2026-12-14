// POST /api/minta-akses: formulir pendaftaran akses dari halaman muka.
// Setiap permintaan disimpan sebagai file JSON di bucket R2, folder
// permintaan-akses/, jadi admin bisa membacanya lewat Explorer. Akses tetap
// diberikan manual: admin menambahkan email ke policy Cloudflare Access.
//
// Pengaman sederhana untuk formulir publik: hanya dari halaman ini (Origin),
// ukuran dibatasi, kolom jebakan bot, batas per IP, dan batas jumlah file.

import { r2Config, r2ErrorCode } from '../src/lib/r2.ts';

const PREFIX = 'permintaan-akses/';
const SERVICES = ['ai-chat', 'nas-player', 'explorer'] as const;
const MAX_PENDING = 200;
const PER_IP_WINDOW_MS = 60 * 60 * 1000;
const PER_IP_MAX = 5;

const recent = new Map<string, number[]>();

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '';

export async function POST(req: Request): Promise<Response> {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  const origin = req.headers.get('origin');
  try {
    if (!origin || new URL(origin).host !== host) return json({ error: 'forbidden' }, 403);
  } catch {
    return json({ error: 'forbidden' }, 403);
  }
  if (Number(req.headers.get('content-length') ?? 0) > 8192) return json({ error: 'too_large' }, 413);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'invalid', field: 'body' }, 400);
  }

  // Kolom tersembunyi: manusia tidak mengisinya. Bot dianggap berhasil, tapi tidak disimpan.
  if (clean(body.website, 200)) return json({ ok: true });

  const name = clean(body.name, 80);
  const email = clean(body.email, 120).toLowerCase();
  const note = clean(body.note, 500);
  const services = Array.isArray(body.services)
    ? SERVICES.filter((s) => (body.services as unknown[]).includes(s))
    : [];
  if (name.length < 2) return json({ error: 'invalid', field: 'name' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'invalid', field: 'email' }, 400);
  if (services.length === 0) return json({ error: 'invalid', field: 'services' }, 400);

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < PER_IP_WINDOW_MS);
  if (hits.length >= PER_IP_MAX) return json({ error: 'rate_limited' }, 429);

  const cfg = r2Config('write');
  if (cfg === 'not_configured') return json({ error: 'not_configured' }, 503);
  if (cfg === 'invalid_endpoint') return json({ error: 'storage_failed' }, 502);
  const { endpoint, bucket, client } = cfg;

  try {
    // Batas jumlah permintaan tersimpan, supaya formulir publik tidak bisa memenuhi bucket.
    const list = new URL(`${endpoint}/${bucket}`);
    list.searchParams.set('list-type', '2');
    list.searchParams.set('prefix', PREFIX);
    list.searchParams.set('max-keys', String(MAX_PENDING + 1));
    const lr = await client.fetch(list.toString(), { signal: AbortSignal.timeout(8000) });
    if (!lr.ok) throw new Error(`list ${lr.status} ${await r2ErrorCode(lr)}`);
    const count = ((await lr.text()).match(/<Key>/g) ?? []).length;
    if (count >= MAX_PENDING) {
      console.error(`minta-akses: folder ${PREFIX} sudah berisi ${count} file, permintaan baru ditolak`);
      return json({ error: 'full' }, 503);
    }

    const at = new Date(now);
    const stamp = at.toISOString().replace(/[:.]/g, '-');
    const slug = email.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    const key = `${PREFIX}${stamp}-${slug}-${crypto.randomUUID().slice(0, 6)}.json`;
    const record = {
      name,
      email,
      services,
      note,
      requestedAt: at.toISOString(),
      country: req.headers.get('x-vercel-ip-country') ?? undefined,
    };
    const put = await client.fetch(`${endpoint}/${bucket}/${key}`, {
      method: 'PUT',
      body: JSON.stringify(record, null, 2),
      headers: { 'content-type': 'application/json; charset=utf-8' },
      signal: AbortSignal.timeout(8000),
    });
    if (!put.ok) throw new Error(`put ${put.status} ${await r2ErrorCode(put)}`);
  } catch (e) {
    // 403 AccessDenied di sini biasanya berarti kunci R2 hanya read-only.
    console.error(`minta-akses gagal menyimpan (bucket "${bucket}"):`, e instanceof Error ? e.message : e);
    return json({ error: 'storage_failed' }, 502);
  }

  hits.push(now);
  recent.set(ip, hits);
  return json({ ok: true });
}
