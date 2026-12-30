// Membaca Watchlist Quant Lab (quant.adua.my.id) untuk agen Analis Claw3D. Hanya baca.
// Quant Lab memeriksa token OIDC Vercel milik deployment ini (lihat hubEmail di
// repo quant-lab), jadi tidak ada kunci bersama yang perlu disimpan.
//
// Env: QUANT_LAB_URL (opsional)

export type QuantItem = {
  key: string;
  cls: string;
  symbol: string;
  name: string | null;
  type: string;
  currency: string;
  unit: string;
  note: string | null;
  asOf: string | null;
  price: number;
  stats: Record<string, number | null>;
  regime: { inTrend: boolean; since: string | null; distancePct: number; upper: number; lower: number } | null;
  evidence: { label: string; note: string };
  signal: { action: string; reason: string; trigger: string };
  potential: { tags: string[] };
  position: { pnlPct: number | null; valueIdr: number | null } | null;
};

export async function loadQuantLab(req: Request, email: string, signal: AbortSignal): Promise<QuantItem[]> {
  const token = req.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new Error('token OIDC Vercel tidak tersedia. Aktifkan OIDC di Settings > Security project vercel-server-app');
  const base = (process.env.QUANT_LAB_URL || 'https://quant-lab-mu.vercel.app').replace(/\/+$/, '');
  const res = await fetch(`${base}/api/watchlist?action=overview`, {
    headers: { 'x-hub-oidc-token': token, 'x-hub-email': email },
    redirect: 'manual',
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
  });
  const body = (await res.json().catch(() => null)) as { items?: QuantItem[]; error?: string } | null;
  if (!res.ok || !Array.isArray(body?.items)) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body.items;
}

const num = (v: number | null | undefined, digits = 2) => (v == null ? '-' : v.toLocaleString('id-ID', { maximumFractionDigits: digits }));
const price = (i: QuantItem, v: number | null | undefined) => `${i.currency === 'USD' ? '$' : 'Rp'}${num(v, Math.abs(v ?? 0) >= 1 ? 2 : 6)}`;

/**
 * Data Quant Lab sebagai teks untuk prompt. Jumlah dan nilai rupiah kepemilikan sengaja tidak
 * ikut, karena model gratis di OpenRouter bisa menyimpan isi percakapan; cukup porsi dan persen.
 */
export const quantContext = (items: QuantItem[]) => quantBlocks(items).join('\n');

/** Isi quantContext per aset, seurut `items`. */
export function quantBlocks(items: QuantItem[]): string[] {
  const total = items.reduce((n, i) => n + (i.position?.valueIdr ?? 0), 0);
  return items
    .map((i) => {
      const s = i.stats;
      const share = i.position?.valueIdr != null && total > 0 ? `${num((i.position.valueIdr / total) * 100, 1)}% portofolio` : 'porsi tidak diketahui';
      return [
        `${i.symbol}${i.name && i.name !== i.symbol ? ` (${i.name})` : ''}, ${i.type}, data per ${i.asOf ?? '-'}`,
        `  Sinyal: ${i.signal.action}. ${i.signal.reason} ${i.signal.trigger}`,
        `  Harga ${price(i, i.price)}/${i.unit}; 1 hari ${num(s.chg1d)}%, 1 pekan ${num(s.chg1w)}%, 1 bulan ${num(s.chg1m)}%, 3 bulan ${num(s.chg3m)}%, 1 tahun ${num(s.chg1y)}%; dari puncak setahun ${num(s.fromHigh52)}%; volatilitas ${num(s.volAnn)}%/tahun`,
        `  Bukti strategi: ${i.evidence.label}. ${i.evidence.note}`,
        `  Dimiliki: ${i.position ? `ya, ${share}, untung/rugi ${num(i.position.pnlPct)}%` : 'tidak'}`,
        ...(i.potential.tags.length ? [`  Penanda: ${i.potential.tags.join(', ')}`] : []),
        ...(i.note ? [`  Catatan: ${i.note}`] : []),
      ].join('\n');
    });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Aset Quant Lab yang disebut di sebuah teks. */
export function mentionedIn(items: QuantItem[], text: string): QuantItem[] {
  return items.filter((i) => {
    // Kode saham dan kripto harus persis huruf besar: kata "ada" bukan ADAUSDT.
    const flags = i.cls === 'fund' || i.cls === 'gold' ? 'iu' : 'u';
    const names = [i.symbol, i.symbol.replace(/\.JK$|USDT$/, ''), ...(i.cls === 'fund' && i.name ? [i.name] : [])];
    return names.some((n) => n && new RegExp(`(?<![\\p{L}\\d])${escape(n)}(?![\\p{L}\\d])`, flags).test(text));
  });
}

/** Tabel sinyal asli untuk aset yang disebut di jawaban, disusun kode agar angkanya tidak bisa salah kutip. */
export function signalTable(items: QuantItem[], answer: string): string {
  const mentioned = mentionedIn(items, answer);
  if (!mentioned.length) return '';
  const cell = (s: string) => s.replace(/\|/g, '/');
  return [
    '**Data asli quant-lab**',
    '',
    '| Aset | Sinyal | Harga | Pemicu | Data per |',
    '|---|---|---|---|---|',
    ...mentioned.map((i) => `| ${cell(i.symbol)} | ${i.signal.action} | ${price(i, i.price)} | ${cell(i.signal.trigger) || '-'} | ${i.asOf ?? '-'} |`),
  ].join('\n');
}
