// /masuk/admin (lewat rewrite): halaman admin User member CloudHub.
// Berada di bawah /masuk, jadi dijaga Cloudflare Access; selain itu hanya
// email ADMIN_EMAIL yang boleh membukanya. Admin bisa menyetujui / menolak
// permintaan, mengatur layanan per member, mencabut akses, serta mengedit
// dan menghapus data member.

import { verifyAccess } from '../src/lib/access.ts';
import { adminEmail, esc } from '../src/lib/mail.ts';
import { getMember, listMembers, type Member } from '../src/lib/members.ts';
import { approveMember, editMember, rejectMember, removeMember, retrySync, revokeMember } from '../src/lib/memberActions.ts';
import { missingAccessEnv } from '../src/lib/cfAccess.ts';
import { details, fmtTime, hidden, originOf, page, sameOrigin, servicePicker, STATUS_LABEL } from '../src/lib/htmlPage.ts';

async function guard(req: Request): Promise<{ email: string } | Response> {
  const a = await verifyAccess(req);
  if (!a.ok) return page('Perlu masuk', '<div class="card"><h1>Perlu masuk</h1><p class="note">Buka halaman ini lewat <a href="/masuk" style="color:#a5b4fc">Masuk ke CloudHub</a>.</p></div>', a.status);
  const admin = adminEmail().toLowerCase();
  if (!admin || a.email.toLowerCase() !== admin)
    return page('Khusus admin', `<div class="card"><h1>Khusus admin</h1><p class="note">Anda masuk sebagai ${esc(a.email)}. Halaman ini hanya untuk admin CloudHub.</p><a class="btn mute" href="/">Halaman muka</a></div>`, 403);
  return { email: a.email };
}

function memberCard(m: Member): string {
  const out = !m.access_synced && (m.status === 'approved' || m.status === 'revoked');
  const actions =
    m.status === 'pending'
      ? `<button class="btn ok" name="action" value="approve">Setujui</button>
         <button class="btn no" name="action" value="reject" onclick="return confirm('Tolak permintaan ${esc(m.email)}?')">Tolak</button>`
      : m.status === 'approved'
        ? `<button class="btn pri" name="action" value="approve">Simpan layanan</button>
           <button class="btn no" name="action" value="revoke" onclick="return confirm('Cabut semua akses ${esc(m.email)}?')">Cabut akses</button>`
        : `<button class="btn ok" name="action" value="approve">Setujui</button>`;
  return `<div class="card">
    <div class="row"><div><b style="color:#fff">${esc(m.name)}</b> <span class="pill ${m.status}">${STATUS_LABEL[m.status]}</span></div>
      <div class="muted">${m.decided_at ? `diputuskan ${fmtTime(m.decided_at)}` : `diminta ${fmtTime(m.requested_at)}`}</div></div>
    ${details(m)}
    ${out ? `<p class="bad">Cloudflare belum sesuai${m.last_error ? `: ${esc(m.last_error)}` : ''}</p>` : ''}
    <form method="post">${hidden({ id: m.id })}
      ${m.status === 'revoked' || m.status === 'rejected' ? '<div class="note">Layanan bila disetujui lagi:</div>' : '<div class="note">Layanan yang diberikan:</div>'}
      ${servicePicker(m)}
      ${actions}
      ${out ? '<button class="btn mute" name="action" value="retry">Sinkronkan ulang</button>' : ''}
    </form>
    <details class="edit"><summary>Edit / hapus member</summary>
      <form method="post">${hidden({ id: m.id, action: 'edit' })}
        <label class="fld">Nama<input name="name" value="${esc(m.name)}" maxlength="100" required></label>
        <label class="fld">Email<input name="email" type="email" value="${esc(m.email)}" maxlength="200" required></label>
        <label class="fld">Keperluan<textarea name="note" rows="2" maxlength="1000">${esc(m.note)}</textarea></label>
        <button class="btn pri">Simpan data</button>
      </form>
      <form method="post">${hidden({ id: m.id, action: 'delete' })}
        <button class="btn no" onclick="return confirm('Hapus member ${esc(m.email)}? Semua aksesnya dicabut dan datanya dihapus permanen.')">Hapus member</button>
      </form>
    </details></div>`;
}

export async function GET(req: Request): Promise<Response> {
  const g = await guard(req);
  if (g instanceof Response) return g;
  const url = new URL(req.url);
  const flash = url.searchParams.get('pesan');
  const flashOk = url.searchParams.get('ok') === '1';
  let members: Member[];
  try {
    members = await listMembers();
  } catch (e) {
    console.error('admin: database gagal:', e instanceof Error ? e.message : e);
    return page('User member', '<div class="card"><h1>Database tidak bisa dihubungi</h1><p class="note">Coba lagi sebentar lagi.</p></div>', 502, true);
  }
  const missing = missingAccessEnv();
  const groups: [string, Member[]][] = [
    ['Menunggu keputusan', members.filter((m) => m.status === 'pending')],
    ['Member aktif', members.filter((m) => m.status === 'approved')],
    ['Ditolak / dicabut', members.filter((m) => m.status === 'rejected' || m.status === 'revoked')],
  ];
  const body = `
    <div class="row" style="align-items:flex-end;margin-bottom:12px">
      <div><div class="tag">CloudHub · server.adua.my.id</div><h1 style="margin-bottom:0">User member</h1>
      <div class="muted">Masuk sebagai ${esc(g.email)}</div></div>
      <div><a class="btn mute" href="/">Halaman muka</a></div>
    </div>
    ${flash ? `<div class="flash ${flashOk ? 'good' : 'bad'}">${esc(flash)}</div>` : ''}
    ${missing.length ? `<div class="flash bad">Sinkron Cloudflare belum lengkap. Env yang belum diisi: ${esc(missing.join(', '))}</div>` : ''}
    <p class="note">Member hanya bisa membuka layanan yang dicentang. Perubahan langsung diterapkan ke Rule groups Cloudflare Access.</p>
    ${groups
      .map(
        ([title, list]) =>
          `<h2>${title} (${list.length})</h2>${list.length ? list.map(memberCard).join('') : '<p class="muted">Tidak ada.</p>'}`,
      )
      .join('')}`;
  return page('User member', body, 200, true);
}

export async function POST(req: Request): Promise<Response> {
  const g = await guard(req);
  if (g instanceof Response) return g;
  if (!sameOrigin(req)) return page('Ditolak', '<div class="card"><h1>Ditolak</h1><p class="note">Permintaan tidak berasal dari halaman ini.</p></div>', 403);
  const back = (ok: boolean, msg: string) =>
    new Response(null, { status: 303, headers: { location: `/masuk/admin?ok=${ok ? 1 : 0}&pesan=${encodeURIComponent(msg)}`, 'cache-control': 'no-store' } });
  try {
    const form = new URLSearchParams(await req.text());
    const m = await getMember(form.get('id') ?? '');
    if (!m) return back(false, 'Member tidak ditemukan.');
    const action = form.get('action');
    const origin = originOf(req);
    const res =
      action === 'approve'
        ? await approveMember(m, form.getAll('svc'), origin)
        : action === 'reject'
          ? await rejectMember(m)
          : action === 'revoke'
            ? await revokeMember(m)
            : action === 'retry'
              ? await retrySync(m, origin)
              : action === 'edit'
                ? await editMember(m, { name: form.get('name') ?? '', email: form.get('email') ?? '', note: form.get('note') ?? '' })
                : action === 'delete'
                  ? await removeMember(m)
                  : null;
    if (!res) return back(false, 'Tindakan tidak dikenal.');
    return back(res.ok, res.message);
  } catch (e) {
    console.error('admin POST gagal:', e instanceof Error ? e.message : e);
    return back(false, 'Database tidak bisa dihubungi. Coba lagi.');
  }
}
