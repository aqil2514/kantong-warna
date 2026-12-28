export const TILE_COLORS = ["#7C5CFF", "#FF7A59", "#3FA9F5", "#22B88F", "#F0A417", "#F25C9B", "#5B6ABF"];

// Warna ubin yang tetap untuk satu id, tidak berubah walau daftarnya difilter.
export function tileColorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return TILE_COLORS[hash % TILE_COLORS.length];
}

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
