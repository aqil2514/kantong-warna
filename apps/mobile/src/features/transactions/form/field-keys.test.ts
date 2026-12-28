import { describe, expect, it } from "vitest";
import { applyFieldKey } from "./field-keys";

const type = (keys: string[]) => keys.reduce(applyFieldKey, "");

describe("applyFieldKey", () => {
  it("merangkai angka tanpa nol di depan", () => {
    expect(type(["0", "5", "000"])).toBe("5000");
    expect(type(["00"])).toBe("0");
  });

  it("koma hanya sekali, diawali nol kalau kosong", () => {
    expect(type([".", "5", "."])).toBe("0.5");
    expect(type(["1", "2", ".", "0", "5"])).toBe("12.05");
  });

  it("hapus satu angka dan kosongkan", () => {
    expect(type(["1", "2", "back"])).toBe("1");
    expect(type(["1", "2", "clear"])).toBe("");
  });

  it("operator diabaikan dan panjang dibatasi", () => {
    expect(type(["7", "+"])).toBe("7");
    expect(type(["000", "1", "000", "000", "000", "000"])).toHaveLength(12);
  });
});
