import { describe, expect, it } from "vitest";
import { splitCategoryName, visibleShortcuts } from "./category-tile";

describe("splitCategoryName", () => {
  it("memakai emoji di depan sebagai ikon", () => {
    expect(splitCategoryName("🍔 Makanan")).toEqual({ glyph: "🍔", label: "Makanan" });
  });

  it("memakai huruf pertama kalau tidak ada emoji", () => {
    expect(splitCategoryName("belanja dapur")).toEqual({ glyph: "B", label: "belanja dapur" });
  });
});

describe("visibleShortcuts", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));

  it("menampilkan pilihan teratas", () => {
    expect(visibleShortcuts(items, null, 2)).toEqual([{ id: "a" }, { id: "b" }]);
  });

  it("menyisipkan pilihan yang ada di luar daftar teratas", () => {
    expect(visibleShortcuts(items, "d", 2)).toEqual([{ id: "a" }, { id: "d" }]);
  });
});
