import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));

it("asks only for the permissions it needs", () => {
  expect(manifest.permissions).toEqual(["tabCapture", "offscreen", "tabs"]);
  expect(manifest.host_permissions).toBeUndefined();
});

it("points to icons that exist", () => {
  for (const file of Object.values<string>(manifest.icons)) expect(existsSync(`public/${file}`)).toBe(true);
});

it("fits the limits of the store", () => {
  expect(manifest.description.length).toBeLessThanOrEqual(132);
});
