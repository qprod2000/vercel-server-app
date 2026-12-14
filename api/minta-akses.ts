// POST /api/minta-akses: pendaftaran akses dari halaman muka.
// 1. Data pemohon disimpan di database member (status: menunggu).
// 2. Admin dikirimi email berisi tombol Setujui / Tolak (tautan bertanda tangan).
// Keputusan diproses di /keputusan (api/keputusan.ts).
//
// Pengaman sederhana untuk formulir publik: hanya dari halaman ini (Origin),
// ukuran dibatasi, kolom jebakan bot, batas per IP, dan batas permintaan menunggu.

import { dbConfigured } from '../src/lib/db.ts';
import { pendingCount, requestAccess, SERVICE_LABELS, type Member } from '../src/lib/members.ts';
import { adminEmail, button, esc, layout, mailConfigured, sendMail } from '../src/lib/mail.ts';
import { signDecision } from '../src/lib/decisionLink.ts';

const SERVICES = ['ai-chat', 'nas-player', 'explorer'] as const;
const MAX_PENDING = 200;
const PER_IP_WINDOW_MS = 60 * 60 * 1000;
const PER_IP_MAX = 5;

const recent = new Map<string, number[]>();

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '';

async function notifyAdmin(m: Member, origin: string): Promise<void> {
  const link = async (action: 'approve' | 'reject') => {
    const s = await signDecision(m.id, action);
    const q = new URLSearchParams({ id: s.id, action: s.action, exp: s.exp, sig: s.sig });
    return `${origin}/keputusan?${q}`;
  };
  const yes = await link('approve');
  const no = await link('reject');
  const services = m.services.map((s) => SERVICE_LABELS[s] ?? s).join(', ');
  const rows = [
    ['Nama', m.name],
    ['Email', m.email],
    ['Layanan', services],
    ['Keperluan', m.note || '-'],
    ['Negara', m.country ?? '-'],
  ]
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#94a3b8;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:4px 0;color:#f1f5f9">${esc(v)}</td></tr>`,
    )
    .join('');
  const html = layout(
    'Permintaan akses baru',
    `Ada pengguna yang meminta akses ke <b>server.adua.my.id</b>.
     <table cellpadding="0" cellspacing="0" style="margin:14px 0 18px;font-size:14px">${rows}</table>
     ${button(yes, 'Setujui akses', '#059669')} ${button(no, 'Tolak', '#be123c')}
     <p style="margin-top:18px;font-size:12px;color:#64748b">Tombol membuka halaman konfirmasi di server.adua.my.id. Tautan berlaku 14 hari.</p>`,
  );
  const text = `Permintaan akses baru ke server.adua.my.id\n\nNama: ${m.name}\nEmail: ${m.email}\nLayanan: ${services}\nKeperluan: ${m.note || '-'}\n\nSetujui: ${yes}\nTolak: ${no}\n`;
  await sendMail(adminEmail(), `Permintaan akses CloudHub: ${m.name} (${m.email})`, html, text, m.email);
}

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

  if (!dbConfigured() || !mailConfigured() || !adminEmail() || !(process.env.DECISION_SECRET ?? '').trim()) {
    console.error('minta-akses: env belum lengkap (DATABASE_URL, RESEND_API_KEY, MAIL_FROM, ADMIN_EMAIL, DECISION_SECRET)');
    return json({ error: 'not_configured' }, 503);
  }

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < PER_IP_WINDOW_MS);
  if (hits.length >= PER_IP_MAX) return json({ error: 'rate_limited' }, 429);

  let result;
  try {
    if ((await pendingCount()) >= MAX_PENDING) {
      console.error(`minta-akses: sudah ${MAX_PENDING} permintaan menunggu, permintaan baru ditolak`);
      return json({ error: 'full' }, 503);
    }
    result = await requestAccess({ name, email, services, note, country: req.headers.get('x-vercel-ip-country') });
  } catch (e) {
    console.error('minta-akses: database gagal:', e instanceof Error ? e.message : e);
    return json({ error: 'storage_failed' }, 502);
  }
  hits.push(now);
  recent.set(ip, hits);

  if (result.kind === 'already_approved') return json({ ok: true, status: 'approved' });
  if (result.kind === 'already_pending') return json({ ok: true, status: 'pending' });

  try {
    await notifyAdmin(result.member, `https://${host}`);
    console.log(`minta-akses: permintaan ${result.member.id} (${result.kind}) tersimpan, email admin terkirim`);
  } catch (e) {
    // Data sudah tersimpan; admin tetap bisa melihatnya di database.
    console.error('minta-akses: email ke admin gagal:', e instanceof Error ? e.message : e);
  }
  return json({ ok: true, status: 'pending' });
}
