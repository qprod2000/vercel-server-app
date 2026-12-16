// Halaman HTML sederhana dari server (halaman keputusan dan admin member).

import { esc } from './mail.ts';
import { CLOUD_SERVICES, SERVICE_LABELS, serviceNames, type Member } from './members.ts';
import { HOME_APPS } from '../data/homeApps.ts';

export function page(title: string, body: string, status = 200, wide = false): Response {
  return new Response(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · CloudHub</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#020617;color:#e2e8f0;font:15px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px 16px}
.wrap{margin:0 auto;max-width:${wide ? 980 : 480}px}
.card{background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:22px;margin-bottom:14px}
.tag{font:12px monospace;color:#818cf8}h1{margin:4px 0 12px;font-size:21px;color:#fff}h2{margin:22px 0 10px;font-size:15px;color:#c7d2fe;text-transform:uppercase;letter-spacing:.05em}
table.kv{border-collapse:collapse;margin:8px 0 14px;font-size:14px}table.kv td{padding:3px 12px 3px 0;vertical-align:top}table.kv td:first-child{color:#94a3b8;white-space:nowrap}
.btn{display:inline-block;border:0;border-radius:9px;padding:9px 16px;font-weight:700;font-size:13px;color:#fff;cursor:pointer;text-decoration:none;margin:6px 6px 0 0}
.ok{background:#059669}.no{background:#be123c}.mute{background:#334155}.pri{background:#4f46e5}
.note{font-size:13px;color:#94a3b8}.good{color:#6ee7b7}.bad{color:#fda4af}
.svc{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.svc label{display:flex;gap:7px;align-items:center;padding:6px 10px;border:1px solid #334155;border-radius:8px;background:#020617;font-size:13px;cursor:pointer}
.svc label.warn{border-color:#b45309}details.home{margin:8px 0}details.home summary{cursor:pointer;font-size:13px;color:#a5b4fc;margin-bottom:4px}
.pill{display:inline-block;font-size:11px;padding:1px 8px;border-radius:99px;border:1px solid #334155;color:#cbd5e1}
.pill.pending{border-color:#b45309;color:#fcd34d}.pill.approved{border-color:#047857;color:#6ee7b7}.pill.rejected,.pill.revoked{border-color:#9f1239;color:#fda4af}
.flash{padding:12px 14px;border-radius:12px;margin-bottom:14px;font-size:14px}.flash.good{background:#052e16;border:1px solid #166534}.flash.bad{background:#3f0d18;border:1px solid #9f1239}
details.edit{margin-top:12px;border-top:1px solid #1e293b;padding-top:8px}details.edit summary{cursor:pointer;font-size:13px;color:#a5b4fc}
.fld{display:block;font-size:12px;color:#94a3b8;margin:8px 0}.fld input,.fld textarea{display:block;width:100%;margin-top:3px;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#020617;color:#e2e8f0;font:inherit;font-size:14px}
.row{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.muted{color:#64748b;font-size:12px}
</style></head><body><div class="wrap">${body}</div></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  );
}

export const STATUS_LABEL: Record<Member['status'], string> = {
  pending: 'Menunggu',
  approved: 'Aktif',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
};

export const fmtTime = (d: Date | null) =>
  d ? d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB' : '-';

export function details(m: Member): string {
  const rows: [string, string][] = [
    ['Nama', m.name],
    ['Email', m.email],
    ['Diminta', serviceNames(m.services) || '-'],
    ...(m.status === 'approved' ? ([['Diberikan', serviceNames(m.granted) || '-']] as [string, string][]) : []),
    ['Keperluan', m.note || '-'],
    ['Waktu minta', fmtTime(m.requested_at)],
    ['Status', STATUS_LABEL[m.status] + (!m.access_synced && (m.status === 'approved' || m.status === 'revoked') ? ' (Cloudflare belum sesuai)' : '')],
  ];
  return `<table class="kv">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>`;
}

// Kotak centang layanan; default = layanan yang diberikan, atau yang diminta.
export function servicePicker(m: Member): string {
  const checked = new Set(m.status === 'approved' && m.granted.length ? m.granted : m.services);
  const box = (s: string, label: string, warn = false) =>
    `<label${warn ? ' class="warn" title="Memberi kendali luas atas server"' : ''}><input type="checkbox" name="svc" value="${s}"${checked.has(s) ? ' checked' : ''}> ${esc(label)}${warn ? ' ⚠' : ''}</label>`;
  const homeOn = HOME_APPS.some((a) => checked.has(a.id));
  return `<div class="svc">${CLOUD_SERVICES.map((s) => box(s, SERVICE_LABELS[s])).join('')}</div>
<details class="home"${homeOn ? ' open' : ''}><summary>Home server (${HOME_APPS.filter((a) => checked.has(a.id)).length} dipilih)</summary>
<div class="muted">⚠ = kendali luas atas server (terminal, file, atau database). Access hanya menjaga pintu masuk; di dalam aplikasi, member melihat hal yang sama dengan admin.</div>
<div class="svc">${HOME_APPS.map((a) => box(a.id, a.label, a.full)).join('')}</div></details>`;
}

export const hidden = (p: Record<string, string>) =>
  Object.entries(p)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
    .join('');

// Formulir POST hanya diterima dari halaman ini sendiri.
export function sameOrigin(req: Request): boolean {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  const origin = req.headers.get('origin');
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const originOf = (req: Request) => `https://${req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host}`;
