import { describe, expect, it } from "vitest";
import type { TransactionListItem } from "../types";
import { dayNet, formatRelativeDay } from ".";

const item = (type: TransactionListItem["type"], amount: number, countsInCashflow?: boolean) =>
  ({ type, amount, countsInCashflow }) as TransactionListItem;

describe("dayNet", () => {
  it("mengurangi keluar dari masuk, tanpa transfer dan baris di luar arus kas", () => {
    expect(
      dayNet([item("income", 500), item("expense", 120), item("transfer", 999), item("expense", 70, false)])
    ).toBe(380);
  });
});

describe("formatRelativeDay", () => {
  it("menulis 'hari ini' untuk tanggal yang sama", () => {
    expect(formatRelativeDay("2026-12-24T08:00", "2026-12-24")).toBe("hari ini");
  });
});
