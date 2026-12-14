// /keputusan (lewat rewrite): halaman keputusan admin dari tombol di email.
// GET hanya menampilkan konfirmasi (pemindai tautan di email tidak boleh ikut
// menyetujui); keputusan baru dijalankan saat admin menekan tombol (POST).
// Saat menyetujui, admin memilih layanan yang diberikan.

import { verifyDecision } from '../src/lib/decisionLink.ts';
import { getMember, type Member } from '../src/lib/members.ts';
import { approveMember, rejectMember, retrySync } from '../src/lib/memberActions.ts';
import { esc } from '../src/lib/mail.ts';
import { details, hidden, originOf, page, sameOrigin, servicePicker } from '../src/lib/htmlPage.ts';

const shell = (title: string, inner: string, status = 200) =>
  page(
    title,
    `<div class="card"><div class="tag">CloudHub · server.adua.my.id</div><h1>${esc(title)}</h1>${inner}
     <p style="margin-top:16px"><a class="btn mute" href="/masuk/admin">Kelola semua member</a><a class="btn mute" href="/">Halaman muka</a></p></div>`,
    status,
  );

type Loaded = { error: Response } | { m: Member; action: 'approve' | 'reject'; raw: Record<string, string> };

async function load(params: URLSearchParams): Promise<Loaded> {
  const p = { id: params.get('id'), action: params.get('action'), exp: params.get('exp'), sig: params.get('sig') };
  let v;
  try {
    v = await verifyDecision(p);
  } catch (e) {
    console.error('keputusan:', e instanceof Error ? e.message : e);
    return { error: shell('Belum dikonfigurasi', '<p>Server belum siap memproses keputusan.</p>', 503) };
  }
  if (!v.ok)
    return {
      error: shell(
        v.reason === 'expired' ? 'Tautan kedaluwarsa' : 'Tautan tidak valid',
        `<p class="note">${v.reason === 'expired' ? 'Tautan di email sudah lewat 14 hari. Gunakan halaman admin.' : 'Tautan ini rusak atau sudah diubah.'}</p>`,
        400,
      ),
    };
  const m = await getMember(v.id);
  if (!m) return { error: shell('Tidak ditemukan', '<p class="note">Permintaan ini tidak ada di database.</p>', 404) };
  return { m, action: v.action, raw: p as Record<string, string> };
}

function confirmPage(m: Member, action: 'approve' | 'reject', raw: Record<string, string>): Response {
  const approve = action === 'approve';
  if (m.status === 'approved' && m.access_synced)
    return shell('Sudah disetujui', `${details(m)}<p class="note">Ubah layanan atau cabut akses lewat halaman admin.</p>`);
  if (!approve && m.status !== 'pending') return shell('Sudah diputuskan', details(m));
  const retry = m.status === 'approved' && !m.access_synced;
  return shell(
    retry ? 'Aktifkan akses' : approve ? 'Setujui akses?' : 'Tolak permintaan?',
    `${details(m)}
     ${retry && m.last_error ? `<p class="bad">Percobaan sebelumnya gagal: ${esc(m.last_error)}</p>` : ''}
     <form method="post">${hidden(raw)}
       ${approve && !retry ? `<div class="note">Layanan yang diberikan:</div>${servicePicker(m)}` : ''}
       <button class="btn ${approve ? 'ok' : 'no'}" type="submit">${retry ? 'Coba aktifkan lagi' : approve ? 'Ya, setujui akses' : 'Ya, tolak'}</button>
     </form>
     <p class="note">${approve ? 'Email pemohon ditambahkan ke grup layanan yang dicentang di Cloudflare Access, lalu pemohon dikirimi pemberitahuan.' : 'Pemohon dikirimi pemberitahuan bahwa permintaannya ditolak.'}</p>`,
  );
}

export async function GET(req: Request): Promise<Response> {
  try {
    const r = await load(new URL(req.url).searchParams);
    if ('error' in r) return r.error;
    return confirmPage(r.m, r.action, r.raw);
  } catch (e) {
    console.error('keputusan GET gagal:', e instanceof Error ? e.message : e);
    return shell('Terjadi kesalahan', '<p class="note">Database tidak bisa dihubungi. Coba lagi sebentar lagi.</p>', 502);
  }
}

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return shell('Ditolak', '<p class="note">Permintaan tidak berasal dari halaman ini.</p>', 403);
  try {
    const form = new URLSearchParams(await req.text());
    const r = await load(form);
    if ('error' in r) return r.error;
    const { m, action } = r;

    if (action === 'reject') {
      if (m.status !== 'pending') return confirmPage(m, action, r.raw);
      const res = await rejectMember(m);
      return shell('Permintaan ditolak', `${details(res.member)}<p class="${res.ok ? 'note' : 'bad'}">${esc(res.message)}</p>`);
    }
    if (m.status === 'approved' && m.access_synced) return confirmPage(m, action, r.raw);
    const res = m.status === 'approved' ? await retrySync(m, originOf(req)) : await approveMember(m, form.getAll('svc'), originOf(req));
    if (!res.ok && res.member.status !== 'approved')
      return shell('Pilih layanan', `<p class="bad">${esc(res.message)}</p>`, 400);
    return shell(
      res.ok ? 'Akses disetujui' : 'Disetujui, akses belum aktif',
      `${details(res.member)}<p class="${res.ok ? 'good' : 'bad'}">${esc(res.message)}</p>
       ${res.ok ? '' : `<form method="post">${hidden(r.raw)}<button class="btn ok" type="submit">Coba aktifkan lagi</button></form>`}`,
    );
  } catch (e) {
    console.error('keputusan POST gagal:', e instanceof Error ? e.message : e);
    return shell('Terjadi kesalahan', '<p class="note">Database tidak bisa dihubungi. Coba lagi sebentar lagi.</p>', 502);
  }
}
