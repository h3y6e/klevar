import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const PAGE = '---\nokf_version: "0.3"\n---\n# W\n';

function repository(files: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), "klevar-cli-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
  }
  return cwd;
}

function snapshot(cwd: string) {
  const paths = [...new Bun.Glob("**/*").scanSync({ cwd, dot: true })].sort();
  return Object.fromEntries(paths.map((path) => [path, readFileSync(join(cwd, path), "base64")]));
}

async function klevar(cwd: string, args: string[], env: Record<string, string> = {}) {
  const proc = Bun.spawn([process.execPath, join(import.meta.dir, "main.ts"), ...args], {
    cwd,
    env: { PATH: process.env.PATH, GITHUB_ACTIONS: "false", ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

describe("build", () => {
  test("bundle が out の中を指す symlink のとき、build は out-overlaps-dir で exit 2 になり bundle を残す", async () => {
    // Arrange
    const cwd = repository({ "_site/.klevar": "", "_site/src/index.md": PAGE });
    symlinkSync("_site/src", join(cwd, "docs"));
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build", "docs"]);
    // Assert
    expect([exitCode, stderr.split("\n")[0], existsSync(join(cwd, "_site/src/index.md"))]).toEqual([
      2,
      "error[out-overlaps-dir]: One of _site and docs contains the other",
      true,
    ]);
  });
});
