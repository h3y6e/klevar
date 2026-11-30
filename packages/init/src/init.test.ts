import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { bundle } from "@klevar/core/testing";

import { apply, plan } from "./init.ts";

const AGENTS =
  '<important if="you are reading or writing anything under `docs/`">\n- `docs/` is a klevar wiki.\n</important>\n';

describe("init", () => {
  test("空のリポジトリで実行すると、OKF のバンドルの index.md と AGENTS.md の wiki の節を作る", async () => {
    // Arrange
    const cwd = bundle({});
    // Act
    await apply(plan("docs", { cwd }), cwd);
    // Assert
    expect(readFileSync(join(cwd, "docs/index.md"), "utf8")).toBe(
      `---\nokf_version: "0.3"\ntitle: ${JSON.stringify(cwd.split("/").at(-1))}\n---\n\n# ${cwd.split("/").at(-1)}\n\n## CONTEXT\n`,
    );
    expect(readFileSync(join(cwd, "AGENTS.md"), "utf8")).toBe(AGENTS);
  });

  test("既存の AGENTS.md に wiki の節がなければ末尾に足し、index.md があれば残す", async () => {
    // Arrange
    const cwd = bundle({ "AGENTS.md": "# Project", "docs/index.md": "# Mine\n" });
    // Act
    const changes = plan("docs", { cwd });
    await apply(changes, cwd);
    // Assert
    expect(changes.map((c) => c.action)).toEqual(["skip", "append"]);
    expect(readFileSync(join(cwd, "AGENTS.md"), "utf8")).toBe(`# Project\n\n${AGENTS}`);
    expect(readFileSync(join(cwd, "docs/index.md"), "utf8")).toBe("# Mine\n");
  });

  test("もう一度実行しても、何も変えない", async () => {
    // Arrange
    const cwd = bundle({});
    await apply(plan("docs", { cwd }), cwd);
    // Act
    const changes = plan("docs", { cwd });
    // Assert
    expect(changes.map((c) => c.action)).toEqual(["skip", "skip"]);
  });
});
