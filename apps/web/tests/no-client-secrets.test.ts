import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const webRoot = join(import.meta.dir, "..");
const repoRoot = join(webRoot, "..", "..");

function walk(dir: string, skip: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (skip(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, skip));
    else out.push(full);
  }
  return out;
}

const tmpDir = mkdtempSync(join(tmpdir(), "web-build-"));
afterAll(() => rmSync(tmpDir, { recursive: true, force: true }));

describe("no client secrets", () => {
  test("no package.json lists @google/genai", () => {
    const manifests = walk(
      repoRoot,
      (n) => n === "node_modules" || n === ".git" || n === "dist" || n === ".claude",
    ).filter((f) => f.endsWith("package.json"));
    expect(manifests.length).toBeGreaterThan(0);
    for (const file of manifests) {
      expect(readFileSync(file, "utf8")).not.toContain("@google/genai");
    }
  });

  test("no package.json lists firebase", () => {
    const manifests = walk(
      repoRoot,
      (n) => n === "node_modules" || n === ".git" || n === "dist" || n === ".claude",
    ).filter((f) => f.endsWith("package.json"));
    for (const file of manifests) {
      expect(readFileSync(file, "utf8")).not.toContain("firebase");
    }
  });

  test("vite config has no GEMINI_API_KEY or define block", () => {
    const config = readFileSync(join(webRoot, "vite.config.ts"), "utf8");
    expect(config).not.toContain("GEMINI_API_KEY");
    expect(config).not.toMatch(/\bdefine\s*:/);
  });

  test("production bundle contains no secrets", () => {
    const result = Bun.spawnSync(
      ["bun", "--bun", "vite", "build", "--outDir", tmpDir, "--emptyOutDir"],
      { cwd: webRoot },
    );
    expect(result.exitCode).toBe(0);
    const files = walk(tmpDir, () => false);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file).toString("latin1");
      expect(content).not.toContain("LLM_API_KEY");
      expect(content).not.toContain("Placeholder knowledge: replace this file");
      expect(content).not.toContain("generativelanguage.googleapis.com");
      expect(content).not.toContain("DATABASE_URL");
      expect(content).not.toContain("ADMIN_SETUP_TOKEN");
      expect(content).not.toContain("ADMIN_PASSWORD_HASH");
      expect(content).not.toContain("simplewebauthn");
      expect(content).not.toContain("firebaseapp.com");
    }
  }, 120000);
});
