import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// budget-rules.ts disalin per app; salinan MCP harus sama persis dengan milik Worker.
it("budget-rules.ts sama dengan milik Worker", () => {
  const read = (path: string) => readFileSync(join(__dirname, path), "utf8").replace(/\r\n/g, "\n");

  expect(read("budget-rules.ts")).toBe(read("../../../worker/src/modules/budgets/budget-rules.ts"));
});
