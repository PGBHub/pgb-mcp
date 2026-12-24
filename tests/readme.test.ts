import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const tools = new Set<string>([
  ...[...read("src/index.ts").matchAll(/name: "((?:pgbhub|business)_[a-z_]+)"/g)].map((m) => m[1]),
  ...[...read("src/storage.ts").matchAll(/name: "(pgbhub_[a-z_]+)"/g)].map((m) => m[1]),
  ...[...read("src/suite.ts").matchAll(/\btool\("([a-z_]+)"/g)].map((m) => m[1]),
]);

describe("README", () => {
  const readme = read("README.md");
  it("lists every tool", () => {
    expect([...tools].filter((t) => !new RegExp(`\`${t}\``).test(readme))).toEqual([]);
  });
  it("names no tool that does not exist", () => {
    const named = [...readme.matchAll(/\b((?:pgbhub|business)_[a-z_]+)\b/g)].map((m) => m[1]);
    expect(named.filter((t) => !tools.has(t))).toEqual([]);
  });
});
