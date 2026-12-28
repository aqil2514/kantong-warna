import { describe, expect, it } from "vitest";
import { applyKeypadKey, calculatorValue, formatExpression, pressCalculatorKey } from "./calculator-input";

const type = (keys: string[]) => keys.reduce(pressCalculatorKey, "");

describe("pressCalculatorKey", () => {
  it("mengganti operator terakhir alih-alih menumpuk", () => {
    expect(type(["5", "+", "*", "2"])).toBe("5*2");
  });

  it("menolak operator di awal kecuali minus", () => {
    expect(type(["+"])).toBe("");
    expect(type(["-", "5"])).toBe("-5");
  });

  it("hanya menerima satu koma per angka", () => {
    expect(type(["1", ".", "5", ".", "+", "."])).toBe("1.5+0.");
  });

  it("menerima tombol 00 dan 000", () => {
    expect(type(["2", "000", "00"])).toBe("200000");
  });
});

describe("calculatorValue", () => {
  it("menghitung dengan urutan operator", () => {
    expect(calculatorValue("200000+35000*2")).toBe(270000);
  });

  it("mengabaikan operator di ujung dan menganggap kosong nol", () => {
    expect(calculatorValue("200000+")).toBe(200000);
    expect(calculatorValue("")).toBe(0);
  });

  it("mengembalikan null untuk pembagian nol", () => {
    expect(calculatorValue("5/0")).toBeNull();
  });
});

describe("formatExpression", () => {
  it("memisah ribuan, memakai koma desimal, dan memberi spasi operator", () => {
    expect(formatExpression("200000+35000.5/2")).toBe("200.000 + 35.000,5 ÷ 2");
  });
});

describe("applyKeypadKey", () => {
  it("menghapus, mengosongkan, dan menghitung", () => {
    expect(applyKeypadKey("125", "back")).toBe("12");
    expect(applyKeypadKey("125", "clear")).toBe("");
    expect(applyKeypadKey("200+35", "equals")).toBe("235");
    expect(applyKeypadKey("5/0", "equals")).toBe("5/0");
  });
});
