// Dijalankan GitHub Actions tiap ~5 menit (.github/workflows/uptime.yml):
// cek semua layanan, tambahkan ke riwayat, buang yang lebih tua dari 25 jam.
// Pemakaian: node scripts/uptime-record.ts <uptime.json lama|-> <keluaran>

import { readFileSync, writeFileSync } from 'node:fs';
import { SERVER_FACILITIES } from '../src/data/serverFacilities.ts';
import { checkService } from '../src/lib/checkService.ts';
import type { UptimeFile, UptimeSample } from '../src/lib/uptime.ts';

const [input, output] = process.argv.slice(2);
if (!output) throw new Error('pemakaian: uptime-record.ts <lama|-> <keluaran>');

let file: UptimeFile = { v: 1, samples: [] };
try {
  if (input !== '-') {
    const old = JSON.parse(readFileSync(input, 'utf8'));
    if (old?.v === 1 && Array.isArray(old.samples)) file = old;
  }
} catch {
  console.log('riwayat lama tidak terbaca, mulai baru');
}

const results = await Promise.all(SERVER_FACILITIES.map((f) => checkService(f.id, f.loginUrlExample)));
const sample: UptimeSample = { t: new Date().toISOString(), r: {} };
for (const r of results) sample.r[r.id] = [r.up ? 1 : 0, r.ms, r.status];

const keepFrom = Date.now() - 25 * 60 * 60 * 1000;
file.samples = [...file.samples.filter((s) => Date.parse(s.t) >= keepFrom), sample];
writeFileSync(output, JSON.stringify(file));
console.log(results.map((r) => `${r.id}: ${r.up ? 'naik' : 'TURUN'} ${r.status ?? '-'} ${r.ms}ms`).join('\n'));
console.log(`${file.samples.length} sampel tersimpan`);
