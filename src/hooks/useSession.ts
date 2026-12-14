import { useEffect, useState } from 'react';

// Status login CloudHub dari /masuk/me. Tanpa sesi, Cloudflare Access membalas
// dengan pengalihan ke halaman login: itu berarti "belum masuk".

export type Session = { state: 'loading' } | { state: 'out' } | { state: 'in'; email: string; admin: boolean };

export function useSession(): Session {
  const [s, setS] = useState<Session>({ state: 'loading' });
  useEffect(() => {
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
// Mengakhiri sesi Cloudflare Access (berlaku untuk semua layanan CloudHub).
export const LOGOUT_URL = '/cdn-cgi/access/logout';

const TEAM_URL = 'https://aduaaithanaya.cloudflareaccess.com';

// Keluar tanpa meninggalkan halaman muka: panggil logout Access di latar
// (pengalihannya tidak diikuti, tapi cookie sesi tetap dihapus browser), coba
// juga akhiri sesi di domain tim, lalu muat ulang halaman muka ke keadaan awal.
export async function logout(): Promise<void> {
  const quiet = (p: Promise<unknown>) => p.catch(() => undefined);
  const timeout = new Promise((r) => setTimeout(r, 2500));
  await Promise.race([
    Promise.all([
      quiet(fetch(LOGOUT_URL, { redirect: 'manual', cache: 'no-store', credentials: 'same-origin' })),
      quiet(fetch(`${TEAM_URL}/cdn-cgi/access/logout`, { mode: 'no-cors', credentials: 'include', cache: 'no-store' })),
    ]),
    timeout,
  ]);
  location.replace('/');
}

// Halaman App Launcher Cloudflare Access: daftar semua aplikasi yang boleh dibuka.
export const APP_LAUNCHER_URL = TEAM_URL;
