import { beforeEach, describe, expect, it } from "vitest";
import { createTestEnv, PC_TOKEN } from "../../../test/d1";
import app from "../../index";

// Jadwal berulang lewat route sungguhan (docs/concept/aturan-berulang.md).

let env: ReturnType<typeof createTestEnv>["env"];

function send(method: string, path: string, body?: unknown, token: string = PC_TOKEN) {
  return app.request(
    path,
    {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env
  );
}

const rule = (overrides: Record<string, unknown> = {}) => ({
  id: "r1",
  type: "expense",
  amount: 350_000,
  note: "WiFi",
  accountId: "kas",
  transferAccountId: null,
  categoryId: "tagihan",
  budgetMode: "auto",
  budgetId: null,
  frequency: "monthly",
  startDate: "2026-12-05",
  endDate: null,
  nextDate: "2027-01-05",
  mode: "ask",
  active: true,
  updatedAt: "2026-12-10 00:00:00",
  ...overrides,
});

async function pulled(since?: string) {
  const response = await send("GET", since ? `/sync?since=${encodeURIComponent(since)}` : "/sync");
  return ((await response.json()) as { recurringRules: Record<string, unknown>[] }).recurringRules;
}

beforeEach(() => {
  ({ env } = createTestEnv());
});

describe("jadwal berulang", () => {
  it("tersimpan lengkap dan ikut di /sync", async () => {
    expect((await send("POST", "/recurring/push", rule())).status).toBe(201);
    expect(await pulled()).toEqual([{ ...rule(), deletedAt: null }]);
    expect(await pulled("2026-12-11 00:00:00")).toEqual([]);
  });

  it("kiriman yang lebih lama diabaikan", async () => {
    await send("POST", "/recurring/push", rule());
    const stale = await send("POST", "/recurring/push", rule({ amount: 1, updatedAt: "2026-12-01 00:00:00" }));
    expect(await stale.json()).toEqual({ status: "ignored", id: "r1" });

    await send("POST", "/recurring/push", rule({ active: false, updatedAt: "2026-12-12 00:00:00" }));
    expect(await pulled()).toMatchObject([{ amount: 350_000, active: false }]);
  });

  it("dihapus secara lunak supaya perangkat lain ikut menghapus", async () => {
    await send("POST", "/recurring/push", rule());
    expect((await send("DELETE", "/recurring/push/r1")).status).toBe(200);
    expect((await pulled())[0].deletedAt).not.toBeNull();
    expect((await send("DELETE", "/recurring/push/r1")).status).toBe(404);
  });

  it("menolak isi yang tidak lengkap dan tanpa token", async () => {
    expect((await send("POST", "/recurring/push", rule({ nextDate: "besok" }))).status).toBe(400);
    expect((await send("POST", "/recurring/push", rule({ amount: 0 }))).status).toBe(400);
    expect((await send("POST", "/recurring/push", rule(), "salah")).status).toBe(401);
  });
});
