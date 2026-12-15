// Kirim email lewat Resend (https://resend.com).
//
// Env: RESEND_API_KEY, MAIL_FROM (mis. "CloudHub <cloudhub@adua.my.id>", domain
// harus sudah diverifikasi di Resend), ADMIN_EMAIL (penerima permintaan akses).

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function mailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? '').trim() && (process.env.MAIL_FROM ?? '').trim());
}

// ADMIN_EMAIL boleh berisi beberapa alamat dipisah koma. Semua boleh membuka
// halaman admin; notifikasi permintaan akses dikirim ke alamat pertama.
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAIL ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function adminEmail(): string {
  return adminEmails()[0] ?? '';
}

export function isAdmin(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

export async function sendMail(to: string, subject: string, html: string, text: string, replyTo?: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${(process.env.RESEND_API_KEY ?? '').trim()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: (process.env.MAIL_FROM ?? '').trim(), to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// Kerangka email sederhana yang aman di klien email (tabel + gaya inline).
export function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#0b1020;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b1020;padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#111827;border:1px solid #1f2937;border-radius:14px">
<tr><td style="padding:22px 24px 6px;font-size:12px;color:#818cf8;font-family:monospace">CloudHub · server.adua.my.id</td></tr>
<tr><td style="padding:0 24px 8px;font-size:20px;font-weight:bold;color:#ffffff">${title}</td></tr>
<tr><td style="padding:8px 24px 24px;font-size:14px;line-height:1.6;color:#cbd5e1">${body}</td></tr>
</table></td></tr></table></body></html>`;
}

export function button(href: string, label: string, color: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;padding:11px 22px;margin:4px 6px 4px 0;border-radius:8px;background:${color};color:#ffffff;font-weight:bold;text-decoration:none">${esc(label)}</a>`;
}
