import { RobloxSequence } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { expect, it } from "vite-plus/test";

const valid = Schema.is(RobloxSequence);

it("limits desktop automation to supported keys and bounded movement sequences", () => {
  const step = { key: 13, hold: 0.05, wait: 0 };
  expect(valid([step, { key: 49, hold: 0.2, wait: 1.5 }])).toBe(true);
  expect(valid([])).toBe(false);
  expect(valid(Array.from({ length: 65 }, () => step))).toBe(false);
  for (const invalid of [
    { key: 55 },
    { hold: 0 },
    { wait: -1 },
    { wait: 601 },
    { hold: Infinity },
  ]) {
    expect(valid([step, { ...step, ...invalid }])).toBe(false);
  }
});
