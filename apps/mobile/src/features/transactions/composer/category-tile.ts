// Kategori tidak punya ikon sendiri; banyak pengguna menaruh emoji di depan nama ("🍔 Makanan"), jadi emoji itu
// dipakai sebagai ikon ubin. Tanpa emoji, pakai huruf pertama.
export function splitCategoryName(name: string): { glyph: string; label: string } {
  const trimmed = name.trim();
  const [first, ...rest] = trimmed.split(/\s+/);
  if (rest.length > 0 && (first.codePointAt(0) ?? 0) >= 0x2190) return { glyph: first, label: rest.join(" ") };
  return { glyph: (Array.from(trimmed)[0] ?? "?").toUpperCase(), label: trimmed };
}

// Pilihan yang tampil di kisi: `limit` teratas, dengan yang sedang dipilih tetap terlihat.
export function visibleShortcuts<T extends { id: string }>(items: T[], selectedId: string | null, limit: number): T[] {
  const top = items.slice(0, limit);
  const selected = items.find((item) => item.id === selectedId);
  if (!selected || top.includes(selected)) return top;
  return [...top.slice(0, limit - 1), selected];
}
