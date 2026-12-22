import { useEffect, useState } from 'react';

// Status login CloudHub dari /masuk/me. Tanpa sesi, Cloudflare Access membalas
// dengan pengalihan ke halaman login: itu berarti "belum masuk".

export type Session = { state: 'loading' } | { state: 'out' } | { state: 'in'; email: string; admin: boolean };

export function useSession(): Session {
  const [s, setS] = useState<Session>({ state: 'loading' });
  useEffect(() => {
    // Datang dari tombol Keluar di salah satu layanan: akhiri semua sesi dulu.
    if (new URLSearchParams(location.search).has('keluar')) {
      void logout();
      return;
    }
    let alive = true;
    fetch('/masuk/me', { redirect: 'manual', cache: 'no-store', credentials: 'same-origin' })
      .then(async (r) => {
        if (r.type === 'opaqueredirect' || !r.ok) return { state: 'out' } as const;
        const d = (await r.json()) as { email?: string; admin?: boolean };
        return d.email ? ({ state: 'in', email: d.email, admin: !!d.admin } as const) : ({ state: 'out' } as const);
      })
      .catch(() => ({ state: 'out' }) as const)
      .then((v) => alive && setS(v));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

export const LOGIN_URL = '/masuk';
// Halaman admin member (khusus ADMIN_EMAIL).
export const ADMIN_URL = '/masuk/admin';
// Kantor 3D untuk agen AI (khusus admin, lihat api/claw3d.ts).
export const CLAW3D_URL = '/masuk/claw3d';
// Mengakhiri sesi Cloudflare Access (berlaku untuk semua layanan CloudHub).
export const LOGOUT_URL = '/cdn-cgi/access/logout';

const TEAM_URL = 'https://aduaaithanaya.cloudflareaccess.com';
// Tiap layanan punya cookie sesi Access sendiri di domainnya; semuanya satu
// situs (adua.my.id) sehingga cookie ikut terkirim pada permintaan latar.
const SERVICE_ORIGINS = ['https://aichat.adua.my.id', 'https://play.adua.my.id', 'https://file-explorer.adua.my.id', 'https://quant.adua.my.id'];

// Keluar tanpa meninggalkan halaman muka: panggil logout Access di latar
// (pengalihannya tidak diikuti, tapi cookie sesi tetap dihapus browser), coba
// juga akhiri sesi di domain tim, lalu muat ulang halaman muka ke keadaan awal.
export async function logout(): Promise<void> {
  const quiet = (p: Promise<unknown>) => p.catch(() => undefined);
  const timeout = new Promise((r) => setTimeout(r, 2500));
  await Promise.race([
    Promise.all([
      quiet(fetch(LOGOUT_URL, { redirect: 'manual', cache: 'no-store', credentials: 'same-origin' })),
      ...[TEAM_URL, ...SERVICE_ORIGINS].map((o) =>
        quiet(fetch(`${o}/cdn-cgi/access/logout`, { mode: 'no-cors', credentials: 'include', cache: 'no-store' })),
      ),
    ]),
    timeout,
  ]);
  location.replace('/');
}

// Halaman App Launcher Cloudflare Access: daftar semua aplikasi yang boleh dibuka.
export const APP_LAUNCHER_URL = TEAM_URL;
