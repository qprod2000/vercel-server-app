// Menandai angka di jawaban Analis yang tidak ada di Quant Lab maupun berita yang dibacanya.
// Model gratis tidak selalu patuh menandainya sendiri, jadi dicocokkan oleh kode. Yang dicek
// hanya harga (Rp, $) dan persen; tandanya ikut terbawa ke jawaban Penulis dan Koordinator.

export const OPINION = '(pendapat Analis)';

export const OPINION_NOTE =
  '**Pendapat Analis:** angka bertanda _(pendapat Analis)_ tidak ditemukan di data Quant Lab atau berita yang dibaca Analis. Itu perkiraan atau hitungannya sendiri, atau angka dari instruksi tugas yang belum ada sumbernya.';

type Figure = { percent: boolean; values: { value: number; digits: number }[] };

const NUM = String.raw`\d+(?:[.,]\d+)*`;
const DASH = String.raw`\s?[-–—]\s?`;
const CURRENCY = String.raw`(?:Rp\.?|IDR|USD|US\$|\$)\s?`;
const UNIT = String.raw`(?:\s?(?:ribu|juta|miliar|triliun|jt|T|M)(?![\p{L}\d]))?`;
const PRICE = `${CURRENCY}${NUM}(?:${DASH}(?:${CURRENCY})?${NUM})?${UNIT}`;
const PERCENT = String.raw`(?<![\d.,])${NUM}(?:\s?%?${DASH}${NUM})?\s?(?:%|persen(?!\p{L})|percent(?!\p{L}))`;
const MARK = String.raw`(?:[*_]{0,3}\s?\(pendapat Analis\))`;

// Model menulis juga "-15% dari harga beli (pendapat Analis)": tandanya tetap milik angka itu.
const NEAR = String.raw`[^\n;|()\d]{0,60}?`;

/** "1.394,54", "1,394.54", "1.050", dan "6,75" menjadi angka. */
function parse(raw: string): { value: number; digits: number } {
  const last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
  const tail = raw.length - last - 1;
  const mixed = raw.includes('.') && raw.includes(',');
  const repeated = raw.split(raw[last] ?? '').length > 2;
  const decimal = last > 0 && (mixed ? !repeated : !repeated && (tail !== 3 || /^0[.,]/.test(raw)));
  const whole = (decimal ? raw.slice(0, last) : raw).replace(/[.,]/g, '');
  return decimal ? { value: Number(`${whole}.${raw.slice(last + 1)}`), digits: tail } : { value: Number(whole), digits: 0 };
}

const numbersIn = (text: string) => (text.match(new RegExp(NUM, 'g')) ?? []).map(parse);

const withoutUrls = (text: string) => text.replace(/https?:\/\/\S+/g, ' ');

/** Semua angka di sumber, dipisah antara persen dan selainnya. */
function sourceNumbers(texts: string[]) {
  const percents: number[] = [];
  const others: number[] = [];
  for (const text of texts) {
    const rest = withoutUrls(text)
      .replace(new RegExp(`(?:${PRICE}|${PERCENT})${MARK}`, 'giu'), ' ')
      .replace(new RegExp(PERCENT, 'giu'), (m) => {
        percents.push(...numbersIn(m).map((n) => n.value));
        return ' ';
      })
      .replace(new RegExp(PRICE, 'giu'), (m) => {
        others.push(...numbersIn(m).map((n) => n.value));
        return ' ';
      });
    // Angka polos kecil ("3 bulan") bukan bukti untuk harga.
    others.push(...numbersIn(rest).filter((n) => n.value >= 100 || n.digits > 0).map((n) => n.value));
  }
  return { percents, others };
}

const near = (source: number, { value, digits }: { value: number; digits: number }) => {
  const scale = 10 ** digits;
  return Math.round(source * scale) === Math.round(value * scale) || Math.trunc(source * scale + 1e-6) === Math.round(value * scale);
};

/** Bubuhkan tanda di belakang setiap angka yang memenuhi `isOpinion`; alamat web dan kode tidak disentuh. */
function mark(answer: string, isOpinion: (figure: Figure) => boolean): string {
  const skip = String.raw`\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]*\x60|https?:\/\/[^\s)>\]]+`;
  // Tebal yang menutup tepat setelah angka tetap menempel pada angkanya.
  const pattern = new RegExp(`(${skip})|(${PRICE}|${PERCENT})(\\*\\*)?(${MARK})?`, 'giu');
  return answer.replace(pattern, (all: string, skipped: string | undefined, text: string, bold = '') => {
    if (skipped) return all;
    const percent = !new RegExp(`^${CURRENCY}`, 'iu').test(text);
    return `${text}${bold}${isOpinion({ percent, values: numbersIn(text) }) ? ` ${OPINION}` : ''}`;
  });
}

/** Tandai angka yang tidak ada di sumber. */
export function markOpinions(answer: string, sources: string[]): string {
  const { percents, others } = sourceNumbers(sources);
  const marked = mark(answer, ({ percent, values }) => {
    const pool = percent ? percents : others;
    // Rentang seperti 3–5% harus persis; satu angka boleh hasil pembulatan sumbernya.
    return !values.every((v) => pool.some((s) => (values.length > 1 ? s === v.value : near(s, v))));
  });
  // Tanda dari kode dan dari model untuk angka yang sama cukup satu.
  return marked.replace(new RegExp(`(\\(pendapat Analis\\)${NEAR})\\s\\(pendapat Analis\\)`, 'giu'), '$1');
}

/** Tanda yang ditulis model sendiri, termasuk "(24 Nov 2026, pendapat Analis)". */
const withoutMarks = (text: string) => text.replace(/[ \t]*\(pendapat Analis\)/gi, '').replace(/[,;]\s*pendapat Analis(?=\))/gi, '');

/**
 * Pasang tanda di jawaban agen lain persis seperti di jawaban Analis. Tanda buatan modelnya
 * dibuang dulu, karena bisa menempel ke angka broker atau berita.
 */
export function carryOpinions(answer: string, inputs: string[]): string {
  const key = (percent: boolean, values: Figure['values']) => `${percent}:${values.map((v) => v.value).join('-')}`;
  const marked = new Set<string>();
  for (const text of inputs) {
    for (const [, figure] of text.matchAll(new RegExp(`(${PRICE}|${PERCENT})(?:\\*\\*)?${NEAR}${MARK}`, 'giu'))) {
      marked.add(key(!new RegExp(`^${CURRENCY}`, 'iu').test(figure), numbersIn(figure)));
    }
  }
  return mark(withoutMarks(answer), ({ percent, values }) => marked.has(key(percent, values)));
}
