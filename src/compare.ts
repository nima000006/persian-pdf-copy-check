export type PageText = { page: number; lines: string[] };
export type Match = { status: 'exact' | 'normalized' | 'missing' | 'no-text'; pages: number[] };

const token = /[\p{L}\p{M}\p{N}\p{Pc}\u200C\u200D-]/u;

export function normalizePersian(text: string): string {
  return text.normalize('NFC')
    .replace(/[\uFB50-\uFDFF\uFE70-\uFEFC]/g, ch => ch.normalize('NFKC'))
    .replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) & 15))
    .replace(/[\s\u200C]+/g, ' ').trim();
}

function includes(line: string, value: string, matchId: boolean): boolean {
  if (!matchId) return line.includes(value);
  let from = 0;
  while (from <= line.length) {
    const start = line.indexOf(value, from);
    if (start < 0) return false;
    const end = start + value.length;
    const before = Array.from(line.slice(Math.max(0, start - 2), start)).at(-1) ?? '';
    const after = String.fromCodePoint(line.codePointAt(end) ?? 0);
    if (!token.test(before) && !token.test(after)) return true;
    from = start + 1;
  }
  return false;
}

export function compare(pages: PageText[], expected: string, matchId: boolean): Match {
  const clean = normalizePersian(expected);
  if (!pages.some(p => p.lines.some(l => normalizePersian(l)))) return { status: 'no-text', pages: [] };
  if (!clean) return { status: 'missing', pages: [] };
  const exact = pages.filter(p => p.lines.some(l => includes(l, expected, matchId))).map(p => p.page);
  if (exact.length) return { status: 'exact', pages: exact };
  const normalized = pages.filter(p => p.lines.some(l => includes(normalizePersian(l), clean, matchId))).map(p => p.page);
  return { status: normalized.length ? 'normalized' : 'missing', pages: normalized };
}
