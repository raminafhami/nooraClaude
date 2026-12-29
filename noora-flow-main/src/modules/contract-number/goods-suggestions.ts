// Match the spelling rules used for buyer searches, but return the stored spelling.
export function goodsKey(value: string) {
  return value.normalize('NFC').replace(/ك/g, 'ک').replace(/[يى]/g, 'ی')
    .replace(/[\s\u200b-\u200f\u2060-\u206f\ufeff]/gu, '').toLowerCase();
}

export function suggestGoods(query: string, names: unknown[], descriptions: unknown[]) {
  const key = goodsKey(query);
  if (key.length < 2) return [];
  const matches = new Map<string, string>();
  // IC stores a comma-separated list. Contract and COI row names are atomic.
  for (const raw of [...names, ...descriptions.flatMap((s) => typeof s === 'string' ? s.split(',') : [])]) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    const normalized = goodsKey(value);
    if (normalized.includes(key) && !matches.has(normalized)) matches.set(normalized, value);
  }
  return [...matches].sort(([a], [b]) =>
    a.indexOf(key) - b.indexOf(key) || a.length - b.length || a.localeCompare(b, 'fa'),
  ).slice(0, 10).map(([, value]) => value);
}
