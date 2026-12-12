// Cek satu layanan: dipakai /api/health (Vercel) dan pencatat uptime
// (GitHub Actions, scripts/uptime-record.ts).

export type CheckResult = { id: string; up: boolean; status: number | null; ms: number };

const TIMEOUT_MS = 5000;

export async function checkService(id: string, url: string): Promise<CheckResult> {
  const started = Date.now();
  try {
    // redirect: 'manual' -> redirect ke halaman login (mis. Cloudflare Access)
    // tetap dihitung jalan, tanpa mengikuti ke situs lain.
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'cloudhub-health-check' },
    });
    // 2xx-4xx = server merespons (401/403 = dilindungi login). 5xx = bermasalah.
    return { id, up: res.status < 500, status: res.status, ms: Date.now() - started };
  } catch {
    // DNS tidak ditemukan, koneksi ditolak, atau timeout.
    return { id, up: false, status: null, ms: Date.now() - started };
  }
}
