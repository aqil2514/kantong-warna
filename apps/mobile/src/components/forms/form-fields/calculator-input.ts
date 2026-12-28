import { evaluateMathInput } from "@/lib/utils/math-input";

export const OPERATORS = ["+", "-", "*", "/"];

// Ekspresi kalkulator setelah satu tombol ditekan. Dipakai kalkulator di sheet (form edit) dan keypad di layar
// tambah transaksi, supaya aturannya sama.
export function pressCalculatorKey(expression: string, key: string): string {
  const lastChar = expression.slice(-1);

  if (OPERATORS.includes(key)) {
    if (expression === "" && key !== "-") return expression;
    if (OPERATORS.includes(lastChar)) return expression.slice(0, -1) + key;
    return expression + key;
  }

  const lastNumber = expression.split(/[+\-*/]/).pop() ?? "";

  if (key === ".") {
    if (lastNumber.includes(".")) return expression;
    return expression + (lastNumber === "" ? "0." : ".");
  }

  return expression + key;
}

// Nilai ekspresi yang sedang diketik: operator atau koma di ujung diabaikan. Kosong = 0, null = tidak bisa
// dihitung (mis. dibagi nol).
export function calculatorValue(expression: string): number | null {
  const complete = expression.replace(/[+\-*/.]+$/, "");
  if (complete === "") return 0;
  return evaluateMathInput(complete);
}

// Tampilan ekspresi ala Indonesia: ribuan dipisah titik, desimal koma, operator diberi spasi.
export function formatExpression(expression: string): string {
  return expression
    .replace(/\d+(\.\d*)?/g, (match) => {
      const [whole, fraction] = match.split(".");
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      return fraction === undefined ? grouped : `${grouped},${fraction}`;
    })
    .replace(/\*/g, " × ")
    .replace(/\//g, " ÷ ")
    .replace(/\+/g, " + ")
    .replace(/-/g, " − ");
}

// Semua tombol keypad layar transaksi, termasuk hapus, kosongkan, dan "=".
export function applyKeypadKey(expression: string, key: string): string {
  if (key === "back") return expression.slice(0, -1);
  if (key === "clear") return "";
  if (key !== "equals") return pressCalculatorKey(expression, key);

  const value = calculatorValue(expression);
  if (value === null) return expression;
  return value > 0 ? String(Math.round(value * 100) / 100) : "";
}
