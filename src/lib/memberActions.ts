// Tindakan admin atas member: dipakai halaman keputusan (tautan email) dan
// halaman admin. Status di database dan isi grup Cloudflare dijaga tetap sama;
// bila sinkron gagal, access_synced = false dan admin bisa mencoba ulang.

import { getMember, markNotified, onlyServices, serviceNames, setStatus, setSync, type Member } from './members.ts';
import { syncAccess } from './cfAccess.ts';
import { button, esc, layout, sendMail } from './mail.ts';

export type ActionResult = { member: Member; ok: boolean; message: string };

async function sync(m: Member): Promise<{ ok: boolean; error?: string }> {
  try {
    await syncAccess(m.email, m.status === 'approved' ? m.granted : null);
    await setSync(m.id, true, null);
    return { ok: true };
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    console.error(`member ${m.id}: sinkron Cloudflare gagal: ${msg}`);
    await setSync(m.id, false, msg);
    return { ok: false, error: msg };
  }
}

const reload = async (m: Member) => (await getMember(m.id)) ?? m;

export async function approveMember(m: Member, servicesIn: unknown[], origin: string): Promise<ActionResult> {
  const granted = onlyServices(servicesIn);
  if (granted.length === 0) return { member: m, ok: false, message: 'Pilih minimal satu layanan.' };
  const changed = m.status === 'approved' && m.notified_at;
  let cur = await setStatus(m.id, 'approved', granted);
  const s = await sync(cur);
  cur = await reload(cur);
  if (!s.ok) return { member: cur, ok: false, message: `Disimpan, tapi akses belum aktif: ${s.error}` };
  console.log(`member ${m.id}: disetujui (${granted.join(',')})`);
  // Email persetujuan dikirim sekali per persetujuan (juga setelah sinkron yang sempat gagal).
  if (changed || cur.notified_at) return { member: cur, ok: true, message: `Layanan ${cur.email} diperbarui: ${serviceNames(granted)}.` };
  try {
    await sendMail(
      cur.email,
      'Akses CloudHub Anda sudah aktif',
      layout(
        'Akses disetujui',
        `Halo ${esc(cur.name)}, permintaan akses Anda ke CloudHub sudah disetujui.<br><br>
         Layanan yang bisa Anda buka: <b>${esc(serviceNames(granted))}</b><br><br>
         Klik tombol di bawah, masukkan email ini (${esc(cur.email)}), lalu ketik kode sekali pakai yang dikirim ke email Anda.<br><br>
         ${button(`${origin}/masuk`, 'Masuk ke CloudHub', '#4f46e5')}`,
      ),
      `Halo ${cur.name}, permintaan akses Anda ke CloudHub sudah disetujui.\nLayanan: ${serviceNames(granted)}\nMasuk: ${origin}/masuk\nGunakan email ${cur.email} lalu masukkan kode yang dikirim ke email Anda.\n`,
    );
    await markNotified(cur.id);
    return { member: await reload(cur), ok: true, message: `Akses ${cur.email} aktif dan pemohon sudah dikirimi email.` };
  } catch (e) {
    console.error(`member ${m.id}: email persetujuan gagal:`, e instanceof Error ? e.message : e);
    return { member: cur, ok: true, message: `Akses ${cur.email} aktif, tapi email pemberitahuan gagal terkirim.` };
  }
}

export async function rejectMember(m: Member): Promise<ActionResult> {
  if (m.status !== 'pending') return { member: m, ok: false, message: 'Hanya permintaan yang menunggu yang bisa ditolak.' };
  const cur = await setStatus(m.id, 'rejected');
  await setSync(m.id, true, null);
  console.log(`member ${m.id}: ditolak`);
  try {
    await sendMail(
      cur.email,
      'Permintaan akses CloudHub',
      layout('Permintaan belum disetujui', `Halo ${esc(cur.name)}, maaf, permintaan akses Anda ke CloudHub belum dapat disetujui saat ini.`),
      `Halo ${cur.name}, maaf, permintaan akses Anda ke CloudHub belum dapat disetujui saat ini.\n`,
    );
    return { member: await reload(cur), ok: true, message: `Permintaan ${cur.email} ditolak dan pemohon sudah diberi tahu.` };
  } catch (e) {
    console.error(`member ${m.id}: email penolakan gagal:`, e instanceof Error ? e.message : e);
    return { member: await reload(cur), ok: true, message: `Permintaan ${cur.email} ditolak, tapi email pemberitahuan gagal terkirim.` };
  }
}

export async function revokeMember(m: Member): Promise<ActionResult> {
  let cur = await setStatus(m.id, 'revoked');
  const s = await sync(cur);
  cur = await reload(cur);
  if (!s.ok) return { member: cur, ok: false, message: `Status dicabut, tapi email belum terhapus dari Cloudflare: ${s.error}` };
  console.log(`member ${m.id}: akses dicabut`);
  return { member: cur, ok: true, message: `Akses ${cur.email} dicabut dari semua layanan.` };
}

export async function retrySync(m: Member, origin: string): Promise<ActionResult> {
  if (m.status === 'approved') return approveMember(m, m.granted, origin);
  const s = await sync(m);
  const cur = await reload(m);
  return s.ok
    ? { member: cur, ok: true, message: `Cloudflare untuk ${cur.email} sudah sesuai.` }
    : { member: cur, ok: false, message: `Sinkron masih gagal: ${s.error}` };
}
