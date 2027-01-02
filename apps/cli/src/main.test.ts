import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import type { Subprocess } from "bun";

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

  test("out の親が bundle を指す symlink のとき、build は out-overlaps-dir で exit 2 になり bundle に何も書かない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE });
    symlinkSync("docs", join(cwd, "link"));
    const before = snapshot(cwd);
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build", "docs", "--out", "link/site"]);
    // Assert
    expect([exitCode, stderr.split("\n")[0], snapshot(cwd)]).toEqual([
      2,
      "error[out-overlaps-dir]: One of link/site and docs contains the other",
      before,
    ]);
  });

  test("out が bundle と同じ directory のとき、build は out-overlaps-dir で exit 2 になり bundle を変えない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/.klevar": "" });
    const before = snapshot(cwd);
    // Act
    const { exitCode } = await klevar(cwd, ["build", "docs", "--out", "docs"]);
    // Assert
    expect([exitCode, snapshot(cwd)]).toEqual([2, before]);
  });

  test("out と bundle の一方が他方の中にあるとき、build は out-overlaps-dir で exit 2 になり何も変えない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/_site/.klevar": "", "docs/wiki/index.md": PAGE });
    const before = snapshot(cwd);
    // Act
    const inside = await klevar(cwd, ["build", "docs", "--out", "docs/_site"]);
    const around = await klevar(cwd, ["build", "docs/wiki", "--out", "docs"]);
    // Assert
    expect([inside.exitCode, around.exitCode, snapshot(cwd)]).toEqual([2, 2, before]);
  });

  test("marker のない既存の out に build すると、out-not-klevar と fix を stderr に出して exit 1 になり out を変えない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "_site/mine.txt": "mine" });
    const before = snapshot(cwd);
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build"]);
    // Assert
    expect([exitCode, stderr, snapshot(cwd)]).toEqual([
      1,
      "error[out-not-klevar]: _site already exists and was not created by klevar\nfix: klevar build docs --out <new-dir>\n",
      before,
    ]);
  });

  test("out が既存の file のとき、build は out-not-klevar で exit 1 になり file を変えない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, _site: "mine" });
    const before = snapshot(cwd);
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build"]);
    // Assert
    expect([exitCode, stderr.split("\n")[0], snapshot(cwd)]).toEqual([
      1,
      "error[out-not-klevar]: _site already exists and was not created by klevar",
      before,
    ]);
  });

  test("marker のある out に build すると、古い file を消して marker と index.html を書き exit 0 になる", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "_site/.klevar": "", "_site/old.html": "old" });
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build"]);
    // Assert
    const site = snapshot(join(cwd, "_site"));
    expect([exitCode, stderr, "old.html" in site, site[".klevar"], atob(site["index.html"]).includes("<h1")]).toEqual([
      0,
      `Wrote ${Object.keys(site).length - 1} files to _site/\n`,
      false,
      "",
      true,
    ]);
  });

  test("build --dry-run を実行すると、書き出す path を stdout に並べるだけで何も書かない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "_site/.klevar": "", "_site/old.html": "old" });
    const before = snapshot(cwd);
    // Act
    const { stdout, exitCode } = await klevar(cwd, ["build", "--dry-run"]);
    // Assert
    expect([exitCode, stdout.split("\n").slice(0, 2), stdout.includes("_site/index.html\n"), snapshot(cwd)]).toEqual([
      0,
      ["Would replace _site/", "_site/.klevar"],
      true,
      before,
    ]);
  });

  test("bundle の directory がないとき、build は dir-not-found と fix を stderr に出して exit 2 になる", async () => {
    // Arrange
    const cwd = repository({});
    // Act
    const { stdout, stderr, exitCode } = await klevar(cwd, ["build", "nope"]);
    // Assert
    expect([exitCode, stdout, stderr]).toEqual([
      2,
      "",
      "error[dir-not-found]: nope is not a directory\nfix: klevar build <bundle-dir>\n",
    ]);
  });

  test("frontmatter が不正な page があるとき、build は frontmatter-invalid で exit 1 になり out を変えない", async () => {
    // Arrange
    const cwd = repository({
      "docs/index.md": PAGE,
      "docs/a.md": "---\ntype: Concept\ntitle: a: b\n---\n# A\n",
      "_site/.klevar": "",
      "_site/old.html": "old",
    });
    const before = snapshot(cwd);
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build"]);
    // Assert
    expect([
      exitCode,
      stderr.startsWith("error[frontmatter-invalid]: docs/a.md: "),
      stderr.endsWith("fix: klevar lint docs\n"),
      snapshot(cwd),
    ]).toEqual([1, true, true, before]);
  });
});

describe("preview", () => {
  test("frontmatter が不正な page があるとき、build --serve は server を起動せず frontmatter-invalid で exit 1 になる", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/a.md": "---\ntype: Concept\ntitle: a: b\n---\n# A\n" });
    // Act
    const { stderr, exitCode } = await klevar(cwd, ["build", "--serve", "--port", "0"]);
    // Assert
    expect([
      exitCode,
      stderr.startsWith("error[frontmatter-invalid]: docs/a.md: "),
      stderr.includes("Serving at"),
    ]).toEqual([1, true, false]);
  });

  const servers: Subprocess[] = [];
  afterEach(() => {
    for (const server of servers.splice(0)) server.kill();
  });

  async function serve(cwd: string) {
    const proc = Bun.spawn([process.execPath, join(import.meta.dir, "main.ts"), "build", "--serve", "--port", "0"], {
      cwd,
      env: { PATH: process.env.PATH },
      stdout: "ignore",
      stderr: "pipe",
    });
    servers.push(proc);
    const reader = proc.stderr.getReader();
    let log = "";
    const until = async (text: string) => {
      while (!log.includes(text)) {
        const { value, done } = await reader.read();
        if (done) throw new Error(`server exited before printing ${text}: ${log}`);
        log += new TextDecoder().decode(value);
      }
    };
    await until("\n");
    return { until, origin: /Serving at (http:\/\/127\.0\.0\.1:\d+)\//.exec(log)![1] };
  }

  test("build --serve の server は 127.0.0.1 と localhost の Host にだけ応え、ほかの Host には 403 を返す", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE });
    const { origin } = await serve(cwd);
    const port = new URL(origin).port;
    // Act
    const statuses = await Promise.all(
      [`127.0.0.1:${port}`, `localhost:${port}`, "example.com", `example.com:${port}`].map(
        async (host) => (await fetch(`${origin}/`, { headers: { host } })).status,
      ),
    );
    // Assert
    expect(statuses).toEqual([200, 200, 403, 403]);
  });

  test("build --serve の server は page を返し、ない path には 404 を返し、disk には何も書かない", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE });
    const before = snapshot(cwd);
    const { origin } = await serve(cwd);
    // Act
    const [home, missing] = await Promise.all([fetch(`${origin}/`), fetch(`${origin}/nope`)]);
    const page = await home.text();
    // Assert
    expect([
      home.status,
      page.includes("<h1"),
      page.includes("/_klevar/events"),
      missing.status,
      snapshot(cwd),
    ]).toEqual([200, true, true, 404, before]);
  });

  test("build --serve 中に bundle の file を変えると、開いている page に reload を送り新しい内容を返す", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE });
    const { origin } = await serve(cwd);
    const events = (await fetch(`${origin}/_klevar/events`)).body!.getReader();
    // Act
    writeFileSync(join(cwd, "docs/index.md"), PAGE.replace("# W", "# Changed"));
    const event = new TextDecoder().decode((await events.read()).value);
    const page = await (await fetch(`${origin}/`)).text();
    // Assert
    expect([event, page.includes("Changed")]).toEqual(["data: reload\n\n", true]);
  });

  test("build --serve 中に frontmatter が不正になると、frontmatter-invalid を stderr に出し last の site を返し続ける", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE });
    const { until, origin } = await serve(cwd);
    // Act
    writeFileSync(join(cwd, "docs/index.md"), "---\ntitle: a: b\n---\n# Broken\n");
    await until("error[frontmatter-invalid]");
    const home = await fetch(`${origin}/`);
    const page = await home.text();
    // Assert
    expect([home.status, page.includes("<h1"), page.includes("Broken")]).toEqual([200, true, false]);
  });
});

describe("lint", () => {
  const FINDINGS = {
    "docs/index.md": PAGE,
    "docs/a.md": "# A\n",
    "docs/b.md": "---\ntype: Concept\ntitle: a: b\n---\n# B\n",
  };
  const NOT_A_CONCEPT = "No `type` in frontmatter, so this file does not become a page";

  test("error と warning のある bundle を lint しても、bundle は byte 単位で変わらない", async () => {
    // Arrange
    const cwd = repository(FINDINGS);
    const before = snapshot(cwd);
    // Act
    await klevar(cwd, ["lint"]);
    await klevar(cwd, ["lint", "--json"]);
    // Assert
    expect(snapshot(cwd)).toEqual(before);
  });

  test("error のある bundle を lint すると、default format の diagnostic を stdout に、件数を stderr に出して exit 1 になる", async () => {
    // Arrange
    const cwd = repository(FINDINGS);
    // Act
    const { stdout, stderr, exitCode } = await klevar(cwd, ["lint"]);
    // Assert
    const lines = stdout.trimEnd().split("\n");
    expect([exitCode, lines[0], lines[1].startsWith("docs/b.md: error klevar(frontmatter-invalid): "), stderr]).toEqual(
      [
        1,
        `docs/a.md: warning klevar(not-a-concept): ${NOT_A_CONCEPT}`,
        true,
        "Checked 3 files: 1 errors, 1 warnings\n",
      ],
    );
  });

  test("warning だけの bundle を lint すると exit 0 になり、--deny-warnings を付けると exit 1 になる", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/a.md": "# A\n" });
    // Act
    const plain = await klevar(cwd, ["lint"]);
    const denied = await klevar(cwd, ["lint", "--deny-warnings"]);
    // Assert
    expect([plain.exitCode, denied.exitCode]).toEqual([0, 1]);
  });

  test("lint --json を実行すると、diagnostics と number_of_files と number_of_rules を JSON で stdout に出す", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/a.md": "# A\n" });
    // Act
    const { stdout, exitCode } = await klevar(cwd, ["lint", "--json"]);
    // Assert
    expect([exitCode, JSON.parse(stdout)]).toEqual([
      0,
      {
        diagnostics: [
          { message: NOT_A_CONCEPT, code: "klevar(not-a-concept)", severity: "warning", filename: "docs/a.md" },
        ],
        number_of_files: 2,
        number_of_rules: 28,
      },
    ]);
  });

  test("GITHUB_ACTIONS が true のとき、lint は github format の workflow command を出す", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/a.md": "# A\n" });
    // Act
    const { stdout } = await klevar(cwd, ["lint"], { GITHUB_ACTIONS: "true" });
    // Assert
    expect(stdout).toBe(`::warning file=docs/a.md,title=klevar(not-a-concept)::${NOT_A_CONCEPT}\n`);
  });

  test("bundle の directory がないとき、lint --json は dir-not-found を error object で stdout に出して exit 2 になる", async () => {
    // Arrange
    const cwd = repository({});
    // Act
    const { stdout, stderr, exitCode } = await klevar(cwd, ["lint", "nope", "--json"]);
    // Assert
    expect([exitCode, JSON.parse(stdout), stderr]).toEqual([
      2,
      { error: { code: "dir-not-found", message: "nope is not a directory", fix: "klevar lint <bundle-dir>" } },
      "",
    ]);
  });
});

describe("init", () => {
  test("init --dry-run を実行すると、Would create を stdout に並べるだけで何も書かない", async () => {
    // Arrange
    const cwd = repository({});
    // Act
    const { stdout, exitCode } = await klevar(cwd, ["init", "--dry-run"]);
    // Assert
    expect([exitCode, stdout, snapshot(cwd)]).toEqual([0, "Would create docs/index.md\nWould create AGENTS.md\n", {}]);
  });

  test("init を実行すると Created を並べて index.md と AGENTS.md を書き、もう一度実行すると Kept を並べる", async () => {
    // Arrange
    const cwd = repository({});
    // Act
    const first = await klevar(cwd, ["init"]);
    const second = await klevar(cwd, ["init"]);
    // Assert
    expect([first.stdout, Object.keys(snapshot(cwd)), second.stdout]).toEqual([
      "Created docs/index.md\nCreated AGENTS.md\n",
      ["AGENTS.md", "docs/index.md"],
      "Kept docs/index.md\nKept AGENTS.md\n",
    ]);
  });

  test("init --dry-run --json を実行すると、changes と dry_run を JSON で stdout に出す", async () => {
    // Arrange
    const cwd = repository({ "AGENTS.md": "# Project\n" });
    // Act
    const { stdout } = await klevar(cwd, ["init", "--dry-run", "--json"]);
    // Assert
    expect(JSON.parse(stdout)).toEqual({
      changes: [
        { path: "docs/index.md", action: "create" },
        { path: "AGENTS.md", action: "append" },
      ],
      dry_run: true,
    });
  });
});

describe("cli", () => {
  test("--help を渡すと init と lint と build を usage に並べ、--version を渡すと package の version を出す", async () => {
    // Arrange
    const cwd = repository({});
    // Act
    const help = await klevar(cwd, ["--help"]);
    const version = await klevar(cwd, ["--version"]);
    // Assert
    const { version: expected } = (await Bun.file(join(import.meta.dir, "../package.json")).json()) as {
      version: string;
    };
    expect([
      help.exitCode,
      ["init", "lint", "build"].every((name) => new RegExp(`^\\s*${name}\\b`, "m").test(help.stdout)),
      version.stdout.trim(),
    ]).toEqual([0, true, expected]);
  });

  test("choices にない --format を渡すと、command を実行せず exit 2 になる", async () => {
    // Arrange
    const cwd = repository({ "docs/index.md": PAGE, "docs/a.md": "# A\n" });
    // Act
    const { stdout, exitCode } = await klevar(cwd, ["lint", "--format", "nope"]);
    // Assert
    expect([exitCode, stdout.includes("klevar(")]).toEqual([2, false]);
  });

  test("想定外の error が起きると error と --debug の案内を 1 行ずつ出して exit 1 になり、--debug では traceback を出す", async () => {
    // Arrange
    const cwd = repository({ docs: "a file, not a directory" });
    // Act
    const plain = await klevar(cwd, ["init"]);
    const debug = await klevar(cwd, ["init", "--debug"]);
    // Assert
    const lines = plain.stderr.trimEnd().split("\n");
    expect([
      plain.exitCode,
      lines.length,
      lines[0].startsWith("error: "),
      lines[1],
      debug.stderr.includes("    at "),
    ]).toEqual([1, 2, true, "Run again with --debug to see the traceback", true]);
  });
});
