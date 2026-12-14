// /keputusan (lewat rewrite): halaman keputusan admin dari tombol di email.
// GET hanya menampilkan konfirmasi (pemindai tautan di email tidak boleh ikut
// menyetujui); keputusan baru dijalankan saat admin menekan tombol (POST).
//
// Setujui: status member jadi approved, email ditambahkan ke policy Cloudflare Access
// Cloudflare, lalu pemohon dikirimi email bahwa aksesnya aktif.
// Tolak: status jadi rejected dan pemohon dikirimi pemberitahuan.

import { verifyDecision, type Decision } from '../src/lib/decisionLink.ts';
import { getMember, setDecision, setSync, SERVICE_LABELS, type Member } from '../src/lib/members.ts';
import { accessSyncConfigured, addEmailToAccess } from '../src/lib/cfAccess.ts';
import { button, esc, layout, sendMail } from '../src/lib/mail.ts';

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · CloudHub</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#020617;color:#e2e8f0;font:15px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:16px;box-sizing:border-box}
.card{width:100%;max-width:460px;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:24px}
.tag{font:12px monospace;color:#818cf8}h1{margin:4px 0 12px;font-size:20px;color:#fff}
table{border-collapse:collapse;margin:12px 0 18px;font-size:14px}td{padding:3px 12px 3px 0;vertical-align:top}td:first-child{color:#94a3b8;white-space:nowrap}
.btn{display:inline-block;border:0;border-radius:9px;padding:11px 20px;font-weight:700;font-size:14px;color:#fff;cursor:pointer;text-decoration:none;margin:4px 6px 0 0}
.ok{background:#059669}.no{background:#be123c}.mute{background:#334155}
.note{font-size:13px;color:#94a3b8}.good{color:#6ee7b7}.bad{color:#fda4af}
</style></head><body><div class="card"><div class="tag">CloudHub · server.adua.my.id</div><h1>${esc(title)}</h1>${body}
<p style="margin-top:18px"><a class="btn mute" href="/">Ke halaman muka</a></p></div></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  );

const STATUS_LABEL: Record<Member['status'], string> = {
  pending: 'Menunggu keputusan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

const details = (m: Member) =>
  `<table>${[
    ['Nama', m.name],
    ['Email', m.email],
    ['Layanan', m.services.map((s) => SERVICE_LABELS[s] ?? s).join(', ')],
    ['Keperluan', m.note || '-'],
    ['Diminta', m.requested_at.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB'],
    ['Status', STATUS_LABEL[m.status] + (m.status === 'approved' && !m.access_synced ? ' (akses belum aktif)' : '')],
  ]
    .map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`)
    .join('')}</table>`;

const hidden = (p: Record<string, string>) =>
  Object.entries(p)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
    .join('');

type Loaded = { error: Response } | { m: Member; action: Decision; raw: Record<string, string> };

async function load(params: URLSearchParams): Promise<Loaded> {
  const p = { id: params.get('id'), action: params.get('action'), exp: params.get('exp'), sig: params.get('sig') };
  let v;
  try {
    v = await verifyDecision(p);
  } catch (e) {
    console.error('keputusan:', e instanceof Error ? e.message : e);
    return { error: page('Belum dikonfigurasi', '<p>Server belum siap memproses keputusan.</p>', 503) };
  }
  if (!v.ok)
    return {
      error: page(
        v.reason === 'expired' ? 'Tautan kedaluwarsa' : 'Tautan tidak valid',
        `<p class="note">${v.reason === 'expired' ? 'Tautan di email sudah lewat 14 hari.' : 'Tautan ini rusak atau sudah diubah.'}</p>`,
        400,
      ),
    };
  const m = await getMember(v.id);
  if (!m) return { error: page('Tidak ditemukan', '<p class="note">Permintaan ini tidak ada di database.</p>', 404) };
  return { m, action: v.action, raw: p as Record<string, string> };
}

export async function GET(req: Request): Promise<Response> {
  try {
    const r = await load(new URL(req.url).searchParams);
    if ('error' in r) return r.error;
    const { m, action, raw } = r;
    const approve = action === 'approve';

    if (m.status === 'approved' && m.access_synced)
      return page('Sudah disetujui', `${details(m)}<p class="good">Akses ${esc(m.email)} sudah aktif.</p>`);
    if (!approve && m.status === 'approved')
      return page('Sudah disetujui', `${details(m)}<p class="note">Permintaan ini sudah disetujui sebelumnya. Untuk mencabut akses, hapus email dari policy Masuk di Cloudflare Access.</p>`);
    if (!approve && m.status === 'rejected') return page('Sudah ditolak', details(m));

    const retry = approve && m.status === 'approved' && !m.access_synced;
    return page(
      retry ? 'Aktifkan akses' : approve ? 'Setujui akses?' : 'Tolak permintaan?',
      `${details(m)}
       ${retry && m.last_error ? `<p class="bad">Percobaan sebelumnya gagal: ${esc(m.last_error)}</p>` : ''}
       <form method="post">${hidden(raw)}
         <button class="btn ${approve ? 'ok' : 'no'}" type="submit">${retry ? 'Coba aktifkan lagi' : approve ? 'Ya, setujui akses' : 'Ya, tolak'}</button>
       </form>
       <p class="note">${approve ? 'Email akan ditambahkan ke Cloudflare Access dan pemohon dikirimi pemberitahuan.' : 'Pemohon dikirimi pemberitahuan bahwa permintaannya ditolak.'}</p>`,
    );
  } catch (e) {
    console.error('keputusan GET gagal:', e instanceof Error ? e.message : e);
    return page('Terjadi kesalahan', '<p class="note">Database tidak bisa dihubungi. Coba lagi sebentar lagi.</p>', 502);
  }
}

async function notifyUser(m: Member, decision: Decision, origin: string): Promise<void> {
  if (decision === 'approve') {
    const services = m.services.map((s) => SERVICE_LABELS[s] ?? s).join(', ');
    await sendMail(
      m.email,
      'Akses CloudHub Anda sudah aktif',
      layout(
        'Akses disetujui',
        `Halo ${esc(m.name)}, permintaan akses Anda ke CloudHub sudah disetujui.<br><br>
         Layanan: ${esc(services)}<br><br>
         Klik tombol di bawah, masukkan email ini (${esc(m.email)}), lalu ketik kode sekali pakai yang dikirim ke email Anda.<br><br>
         ${button(`${origin}/masuk`, 'Masuk ke CloudHub', '#4f46e5')}`,
      ),
      `Halo ${m.name}, permintaan akses Anda ke CloudHub sudah disetujui.\nLayanan: ${services}\nMasuk: ${origin}/masuk\nGunakan email ${m.email} lalu masukkan kode yang dikirim ke email Anda.\n`,
    );
  } else {
    await sendMail(
      m.email,
      'Permintaan akses CloudHub',
      layout('Permintaan belum disetujui', `Halo ${esc(m.name)}, maaf, permintaan akses Anda ke CloudHub belum dapat disetujui saat ini.`),
      `Halo ${m.name}, maaf, permintaan akses Anda ke CloudHub belum dapat disetujui saat ini.\n`,
    );
  }
}

export async function POST(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? url.host;
  const origin = `https://${host}`;
  try {
    const form = new URLSearchParams(await req.text());
    const r = await load(form);
    if ('error' in r) return r.error;
    let { m } = r;
    const { action } = r;

    if (action === 'reject') {
      if (m.status !== 'pending') return GET(new Request(`${url.origin}${url.pathname}?${form}`));
      m = await setDecision(m.id, 'rejected');
      console.log(`keputusan: permintaan ${m.id} ditolak`);
      let mailNote = '<p class="note">Pemohon sudah dikirimi pemberitahuan.</p>';
      try {
        await notifyUser(m, 'reject', origin);
      } catch (e) {
        console.error('keputusan: email penolakan gagal:', e instanceof Error ? e.message : e);
        mailNote = '<p class="bad">Email pemberitahuan ke pemohon gagal terkirim.</p>';
      }
      return page('Permintaan ditolak', details(m) + mailNote);
    }

    if (m.status === 'approved' && m.access_synced) return GET(new Request(`${url.origin}${url.pathname}?${form}`));
    if (m.status !== 'approved') m = await setDecision(m.id, 'approved');

    if (!accessSyncConfigured()) {
      await setSync(m.id, false, 'Sinkron Cloudflare belum dikonfigurasi (CF_API_TOKEN, CF_ACCOUNT_ID, CF_ACCESS_POLICY_ID)');
      return page(
        'Disetujui, akses belum aktif',
        `${details(m)}<p class="bad">Email belum bisa ditambahkan ke Cloudflare Access otomatis karena env Cloudflare belum diisi.</p>
         <form method="post">${hidden(r.raw)}<button class="btn ok" type="submit">Coba aktifkan lagi</button></form>`,
      );
    }
    try {
      await addEmailToAccess(m.email);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('keputusan: tambah ke Cloudflare Access gagal:', msg);
      await setSync(m.id, false, msg.slice(0, 300));
      return page(
        'Disetujui, akses belum aktif',
        `${details(m)}<p class="bad">Gagal menambahkan email ke Cloudflare Access: ${esc(msg)}</p>
         <form method="post">${hidden(r.raw)}<button class="btn ok" type="submit">Coba aktifkan lagi</button></form>`,
      );
    }
    await setSync(m.id, true, null);
    console.log(`keputusan: permintaan ${m.id} disetujui, email ditambahkan ke Cloudflare Access`);
    m = { ...m, access_synced: true, last_error: null };
    let mailNote = '<p class="note">Pemohon sudah dikirimi email bahwa aksesnya aktif.</p>';
    try {
      await notifyUser(m, 'approve', origin);
    } catch (e) {
      console.error('keputusan: email persetujuan gagal:', e instanceof Error ? e.message : e);
      mailNote = '<p class="bad">Akses aktif, tapi email pemberitahuan ke pemohon gagal terkirim.</p>';
    }
    return page('Akses disetujui', `${details(m)}<p class="good">${esc(m.email)} sekarang bisa masuk ke CloudHub.</p>${mailNote}`);
  } catch (e) {
    console.error('keputusan POST gagal:', e instanceof Error ? e.message : e);
    return page('Terjadi kesalahan', '<p class="note">Database tidak bisa dihubungi. Coba lagi sebentar lagi.</p>', 502);
  }
}
