// Format riwayat uptime yang disimpan di branch `uptime-data` (uptime.json).
// Satu sampel per cek: r[id] = [naik 1/0, waktu respons ms, kode HTTP atau null].

export type UptimeSample = { t: string; r: Record<string, [0 | 1, number, number | null]> };
export type UptimeFile = { v: 1; samples: UptimeSample[] };

export const UPTIME_WINDOW_MS = 24 * 60 * 60 * 1000;

// Ringkasan yang dikirim /api/uptime ke halaman.
export type UptimeSummary = {
  generatedAt: string;
  windowHours: number;
  checks: number; // jumlah cek dalam 24 jam
  firstAt: string | null; // cek tertua dalam jendela (data bisa < 24 jam)
  lastAt: string | null;
  percent: number | null; // semua layanan
  services: { id: string; percent: number | null; avgMs: number | null; checks: number }[];
  hours: { t: string; up: number; total: number }[]; // 24 batang per jam, terlama dulu
};

export function summarize(file: UptimeFile, ids: string[], now = Date.now()): UptimeSummary {
  const from = now - UPTIME_WINDOW_MS;
  const samples = file.samples.filter((s) => {
    const t = Date.parse(s.t);
    return t >= from && t <= now + 60_000;
  });

  const services = ids.map((id) => {
    let up = 0, total = 0, ms = 0;
    for (const s of samples) {
      const r = s.r[id];
      if (!r) continue;
      total++;
      up += r[0];
      ms += r[1];
    }
    return { id, percent: total ? (up / total) * 100 : null, avgMs: total ? Math.round(ms / total) : null, checks: total };
  });

  const hourMs = 60 * 60 * 1000;
  const lastHour = Math.floor(now / hourMs) * hourMs;
  const hours = Array.from({ length: 24 }, (_, i) => ({ t: new Date(lastHour - (23 - i) * hourMs).toISOString(), up: 0, total: 0 }));
  let upAll = 0, totalAll = 0;
  for (const s of samples) {
    const idx = 23 - Math.floor((lastHour - Math.floor(Date.parse(s.t) / hourMs) * hourMs) / hourMs);
    for (const id of ids) {
      const r = s.r[id];
      if (!r) continue;
      totalAll++;
      upAll += r[0];
      if (idx >= 0 && idx < 24) {
        hours[idx].total++;
        hours[idx].up += r[0];
      }
    }
  }

  return {
    generatedAt: new Date(now).toISOString(),
    windowHours: 24,
    checks: samples.length,
    firstAt: samples[0]?.t ?? null,
    lastAt: samples[samples.length - 1]?.t ?? null,
    percent: totalAll ? (upAll / totalAll) * 100 : null,
    services,
    hours,
  };
}
