import { describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { bundle } from "@klevar/core/testing";
import { isErr, unwrapErr, unwrapOk } from "option-t/plain_result";

import { check } from "./check.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";

function page(frontmatter: string, body = "") {
  return `---\n${frontmatter}\n---\n\n${body}\n`;
}

const wiki = (files: Record<string, string>) => bundle({ "index.md": '---\nokf_version: "0.3"\n---\n', ...files });

const NOW = Date.parse("2026-07-01T00:00:00Z");

async function codes(files: Record<string, string>) {
  const { diagnostics } = unwrapOk(await check(wiki(files), { now: NOW }));
  return diagnostics.map((d) => d.code);
}

async function findings(files: Record<string, string>) {
  const { diagnostics } = unwrapOk(await check(wiki(files), { now: NOW }));
  return diagnostics.map((d): string[] => [d.code, d.severity]);
}

const cited = (id: string, resource = `https://example.com/${id}`) =>
  `type: Concept\nsources:\n  - id: ${id}\n    resource: ${resource}`;

describe("frontmatter", () => {
  test("frontmatter のない Markdown を検査すると、not-a-concept を報告する", async () => {
    // Arrange
    const files = { "a.md": "# A\n" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(not-a-concept)"]);
  });

  test("引用符なしの値にコロンを含むページを検査すると、frontmatter-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ndescription: a: b") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(frontmatter-invalid)"]);
  });

  test("同じキーが 2 回ある frontmatter を検査すると、frontmatter-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ntitle: A\ntitle: B") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(frontmatter-invalid)"]);
  });

  test("ブロックスカラーの中にキーのような行が並んでいても、重複キーとして扱わない", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ndescription: |\n  Note: a\n  Note: b\ntitle: A") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("最上位の index.md が okf_version を宣言していないと、検査で okf-version-missing を報告する", async () => {
    // Arrange
    const files = { "index.md": "# Wiki\n", "a.md": page("type: Concept") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(okf-version-missing)", "warning"]]);
  });

  test("log.md が frontmatter を持つと、検査で reserved-file-invalid を報告する", async () => {
    // Arrange
    const files = { "log.md": page("title: Log") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(reserved-file-invalid)"]);
  });

  test("下位の index.md が frontmatter を持つと、検査で reserved-file-invalid を報告する", async () => {
    // Arrange
    const files = { "tools/index.md": page("title: Tools") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(reserved-file-invalid)"]);
  });

  test("_klevar ディレクトリ配下にページ以外のファイルがあると、検査で output-collision を報告する", async () => {
    // Arrange
    const files = { "_klevar/a.txt": "x" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(output-collision)"]);
  });

  test("404.html で始まるだけの名前のファイルを検査しても、output-collision を報告しない", async () => {
    // Arrange
    const files = { "404.html.bak": "x" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("404.md にページがあると、検査で output-collision を報告する", async () => {
    // Arrange
    const files = { "404.md": page("type: Concept") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(output-collision)"]);
  });

  test("type のない Markdown を検査すると、not-a-concept を報告する", async () => {
    // Arrange
    const files = { "a.md": page("title: A") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(not-a-concept)", "warning"]]);
  });

  test("空の frontmatter を検査すると、type のない Markdown として扱う", async () => {
    // Arrange
    const files = { "a.md": "---\n---\n# A\n" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(not-a-concept)"]);
  });
});

describe("適合しないバンドル", () => {
  test.each([
    ["閉じる --- のない frontmatter", { "a.md": "---\ntype: Concept\n\n# A\n" }, "frontmatter-invalid"],
    [
      "フローマッピングの中の重複キー",
      { "a.md": page("type: Concept\ngenerated: { by: a/b, by: c/d }") },
      "frontmatter-invalid",
    ],
    ["自分自身を含むエイリアス", { "a.md": page("type: Concept\nx-a: &a { b: *a }") }, "frontmatter-invalid"],
    ["raw/ 配下の壊れた frontmatter", { "raw/a.md": page("title: a: b") }, "frontmatter-invalid"],
    ["AGENTS.md の壊れた frontmatter", { "AGENTS.md": page("title: a: b") }, "frontmatter-invalid"],
    ["YYYY-MM-DD でない log.md の日付見出し", { "log.md": "# Log\n\n## 2026/05/22\n" }, "reserved-file-invalid"],
    ["存在しない日付の log.md の見出し", { "log.md": "# Log\n\n## 2026-02-30\n" }, "reserved-file-invalid"],
    ["2 つのファイルの同じ出力先", { "a.md": page("type: Concept"), "a.html": "" }, "output-collision"],
  ])("%s を検査すると、エラーを報告する", async (_, files, rule) => {
    // Arrange
    const dir = wiki(files);
    // Act
    const { diagnostics } = unwrapOk(await check(dir));
    // Assert
    expect(diagnostics.map((d): string[] => [d.code, d.severity])).toEqual([[`klevar(${rule})`, "error"]]);
  });
});

describe("適合するバンドル", () => {
  test.each([
    ["スラッシュを含むタグと index というタグ", { "a.md": page("type: Concept\ntags: [a/b, index, ..]") }],
    ["type Tag のページ", { "a.md": page("type: Tag") }],
    ["tags/ 配下のページ", { "tags/a.md": page("type: Concept") }],
    [
      "日付ごとの見出しと、引用の中の見出しを持つ log.md",
      { "log.md": "# Log\n\n> ## Note\n\n## 2026-05-22\n\n* Added.\n\n## 2026-05-15\n" },
    ],
    ["type のない raw/ 配下のファイルと AGENTS.md", { "raw/x.md": "# x [^y]", "AGENTS.md": "# schema" }],
  ])("%s を検査しても、何も報告しない", async (_, files) => {
    // Arrange
    const dir = files;
    // Act
    const result = await codes(dir);
    // Assert
    expect(result).toEqual([]);
  });

  test("raw/ 配下のファイルや AGENTS.md に type があると、concept として検査する", async () => {
    // Arrange
    const body = page("type: Concept\nstatus: old");
    const files = { "raw/x.md": body, "AGENTS.md": body };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(status-unknown)", "klevar(status-unknown)"]);
  });

  test("壊れたリンク、resource のない source、対応する source のない脚注を検査すると、警告だけを報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\nsources: [{ id: s }]", "[x](x.pdf)[^s][^t][^u]\n\n[^s]: S\n[^t]: T") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d): string[] => [d.code, d.severity]).sort()).toEqual([
      ["klevar(footnote-source-unknown)", "warning"],
      ["klevar(footnote-undefined)", "warning"],
      ["klevar(link-target-missing)", "warning"],
      ["klevar(source-resource-missing)", "warning"],
    ]);
  });
});

describe("仕様が定める値", () => {
  const verified = (event: string) => `verified:\n  - ${event}`;
  const source = (keys: string) => `sources:\n  - { id: s, resource: a b, ${keys} }`;

  test.each([
    ["語彙にない status", "status: archived", "status-unknown"],
    ["deprecated でないページの superseded_by", "superseded_by: a.md", "superseded-by-unused"],
    ["日時として読めない stale_after", "stale_after: next week", "timestamp-invalid"],
    ["オフセットのない generated.at", "generated: { by: a/b, at: 2026-06-30T14:00:00 }", "timestamp-invalid"],
    ["存在しない日付の verified の at", verified("{ by: a/b, at: 2026-02-30 }"), "timestamp-invalid"],
    ["日時として読めない last_modified", source("last_modified: 2026"), "timestamp-invalid"],
    ["日時として読めない usage_window", "usage_window: { from: 2026-06-01, to: June }", "timestamp-invalid"],
    ["to のない usage_window", "usage_window: { from: 2026-06-01 }", "required-key-missing"],
    ["マッピングでない usage_window", "usage_window: 2026", "required-key-missing"],
    ["at のない verified", verified("{ by: a/b }"), "required-key-missing"],
    ["by のない verified", verified("{ at: 2026-06-30 }"), "required-key-missing"],
    ["by のない generated", "generated: { at: 2026-06-30 }", "required-key-missing"],
    ["形式に合わない generated.by", "generated: { by: alice }", "actor-invalid"],
    ["形式に合わない verified の by", verified("{ by: Alice B, at: 2026-06-30 }"), "actor-invalid"],
    ["形式に合わない author", source("author: alice"), "actor-invalid"],
  ])("%s を検査すると、警告を報告する", async (_, frontmatter, rule) => {
    // Arrange
    const dir = wiki({ "a.md": page(`type: Concept\n${frontmatter}`, "A.[^s]\n\n[^s]: S") });
    // Act
    const { diagnostics } = unwrapOk(await check(dir));
    // Assert
    expect(
      diagnostics.map((d): string[] => [d.code, d.severity]).filter(([c]) => c !== "klevar(footnote-source-unknown)"),
    ).toEqual([[`klevar(${rule})`, "warning"]]);
  });

  test("仕様どおりの値を検査しても、何も報告しない", async () => {
    // Arrange
    const frontmatter = [
      "type: Concept",
      "status: deprecated",
      "superseded_by: /b.md",
      "stale_after: 2026-09-23",
      'generated: { by: agent/model, at: "2026-06-20T22:53:05.123+09:00" }',
      'verified: { by: "human:alice", at: 2026-06-25T09:00:00Z }',
      "sources: { id: 1, resource: a b, author: 'team:x', last_modified: 2026-05-30 }",
      "usage_window: { from: 2026-06-01, to: 2026-06-30 }",
    ].join("\n");
    const files = { "a.md": page(frontmatter, "A.[^1]\n\n[^1]: S"), "b.md": page("type: Concept") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("同じ id の source が 2 つあると、検査で source-id-duplicate を報告する", async () => {
    // Arrange
    const files = {
      "a.md": page("type: Concept\nsources: [{ id: s, resource: a b }, { id: s, resource: c d }]", "A.[^s]\n\n[^s]: S"),
    };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(source-id-duplicate)", "warning"]]);
  });

  test("Attested Computation に runtime や parameters の name と type がないと、検査で足りないキーを示す", async () => {
    // Arrange
    const files = { "a.md": page("type: Attested Computation\nparameters: [{ required: true }]") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(required-key-missing)", "warning", "Attested Computation has no runtime"],
      ["klevar(required-key-missing)", "warning", "parameters[0] has no name or type"],
    ]);
  });

  test("okf_version が引用符で囲まれていないと、検査で okf-version-missing ではなく okf-version-unquoted を報告する", async () => {
    // Arrange
    const files = { "index.md": "---\nokf_version: 0.3\n---\n" };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(okf-version-unquoted)", "warning"]]);
  });
});

describe("名前", () => {
  test("表記の揺れを除いて同じ名前を 2 つのページが title か別名に持つと、検査で両方のページに name-duplicate を報告する", async () => {
    // Arrange
    const files = {
      "a.md": page("type: Concept\ntitle: Gross Margin"),
      "b.md": page("type: Concept\ntitle: Profit\nx-klevar-synonyms: [ｇｒｏｓｓ margin]"),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(name-duplicate)", "warning", 'The name "Gross Margin" is also a title or synonym of b.md'],
      ["klevar(name-duplicate)", "warning", 'The name "ｇｒｏｓｓ margin" is also a title or synonym of a.md'],
    ]);
  });

  test("移動元に残した deprecated のページが移動先と同じ title を持っていても、検査で何も報告しない", async () => {
    // Arrange
    const files = {
      "old.md": page("type: Concept\ntitle: A\nstatus: deprecated\nsuperseded_by: new.md"),
      "new.md": page("type: Concept\ntitle: A\nx-klevar-synonyms: [a]"),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test.each(["OKF", "[OKF, 3]", "{ a: b }"])("別名が文字列のリストでない %s だと、検査で警告する", async (synonyms) => {
    // Arrange
    const files = { "a.md": page(`type: Concept\nx-klevar-synonyms: ${synonyms}`) };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity])).toEqual([["klevar(synonyms-malformed)", "warning"]]);
  });
});

describe("鮮度と廃止", () => {
  test.each([
    ["ちょうど今", "2026-07-01", ["klevar(stale)"]],
    ["1 秒後", "2026-07-01T00:00:01Z", []],
  ])("stale_after が%sのとき、過ぎていれば検査で stale を報告する", async (_, after, expected) => {
    // Arrange
    const files = { "a.md": page(`type: Concept\nstale_after: ${after}`) };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(expected as typeof result);
  });

  test("stale_after が過去の日付の page を検査すると、warning の stale を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\nstale_after: 2026-06-30") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(stale)", "warning"]]);
  });

  test("deprecated のページへのリンクがあると、検査で後継を示して警告する", async () => {
    // Arrange
    const files = {
      "a.md": page("type: Concept", "[old](tools/old.md#x)"),
      "tools/old.md": page("type: Tool\nstatus: deprecated\nsuperseded_by: new.md"),
      "tools/new.md": page("type: Tool"),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      [
        "klevar(link-target-deprecated)",
        "warning",
        "Link target tools/old.md is deprecated, superseded by tools/new.md",
      ],
    ]);
  });
});

describe("脚注", () => {
  test("脚注が source を引用しているとき、検査で何も報告しない", async () => {
    // Arrange
    const files = { "a.md": page(cited("s"), "Claim.[^s]\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("定義のない脚注を検査すると、footnote-undefined を報告する", async () => {
    // Arrange
    const files = { "a.md": page(cited("s"), "Claim.[^s] Other.[^x]\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(footnote-undefined)"]);
  });

  test("コード内の脚注記法を検査しても、脚注として扱わない", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "Write `[^label]` to cite.\n\n```\n[^x]\n```") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("脚注のラベルに一致する source がないとき、検査で footnote-source-unknown を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "Claim.[^s]\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(footnote-source-unknown)"]);
  });

  test("どの脚注からも参照されない source があるとき、検査でその id を示して source-unused を報告する", async () => {
    // Arrange
    const files = {
      "a.md": page(`${cited("a1")}\n  - { id: a, resource: "https://example.com/a" }`, "Claim.[^a1]\n\n[^a1]: Source."),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(source-unused)", "warning", "source a is not cited by any footnote"],
    ]);
  });

  test("resource のない source を検査すると、source-resource-missing を報告する", async () => {
    // Arrange
    const files = {
      "a.md": page("type: Concept\nsources:\n  - { id: s, author: 'human:alice' }", "Claim.[^s]\n\n[^s]: Alice."),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(source-resource-missing)"]);
  });

  test("大文字小文字だけが違う脚注の参照と定義を検査すると、同じ脚注として結び付ける", async () => {
    // Arrange
    const files = { "a.md": page(cited("Foo"), "Claim.[^Foo]\n\n[^foo]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("直後に丸括弧が続く脚注参照を検査しても、リンクとして扱わない", async () => {
    // Arrange
    const files = { "a.md": page(cited("s"), "Claim[^s]([note](b.md)).\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });
});

describe("sources", () => {
  test("GitHub の source がブランチを指しているとき、検査で source-not-permalink を報告する", async () => {
    // Arrange
    const resource = "https://github.com/o/r/blob/main/README.md";
    const files = { "a.md": page(cited("s", resource), "Claim.[^s]\n\n[^s]: Source.") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(source-not-permalink)", "warning"]]);
  });

  test("GitHub の source がコミット SHA を指しているとき、検査で何も報告しない", async () => {
    // Arrange
    const resource = `https://github.com/o/r/blob/${SHA}/README.md`;
    const files = { "a.md": page(cited("s", resource), "Claim.[^s]\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("大文字のコミット SHA を指す source を検査すると、パーマリンクとして扱う", async () => {
    // Arrange
    const resource = `https://github.com/o/r/blob/${SHA.toUpperCase()}/a.md`;
    const files = { "a.md": page(cited("s", resource), "Claim.[^s]\n\n[^s]: Source.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });
});

describe("パスのフィールド", () => {
  test("URL でも言葉でもない resource がバンドル内のファイルに解決できないと、検査で path-field-unresolved を報告する", async () => {
    // Arrange
    const sources = "sources:\n  - { id: n, resource: notes.md }\n  - { id: m, resource: 会議 のメモ }";
    const files = {
      "a.md": page(`type: Concept\nresource: spec.md\n${sources}`, "A.[^n] B.[^m]\n\n[^n]: N.\n[^m]: M."),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(path-field-unresolved)", "warning", "resource spec.md is neither a URL nor a file in the bundle"],
      [
        "klevar(path-field-unresolved)",
        "warning",
        "source n resource notes.md is neither a URL nor a file in the bundle",
      ],
    ]);
  });
});

describe("リンク", () => {
  test("バンドルの外へ出る相対リンクとパスのフィールドを検査しても、外部として扱い報告しない", async () => {
    // Arrange
    const files = {
      "tools/a.md": page("type: Tool\nresource: ../../src/a.ts", "[readme](../../README.md) [ci](/../ci.yml)"),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("存在しない Markdown 以外のファイルへのリンクを検査すると、link-target-missing を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[pdf](raw/missing.pdf)") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(link-target-missing)"]);
  });

  test("存在しない image を検査すると、warning の link-target-missing を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "![logo](logo.png)") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(link-target-missing)", "warning", "Link target logo.png does not exist"],
    ]);
  });

  test("パーセントエンコードされたリンクを検査すると、デコードしたパスで解決する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[pdf](raw/my%20file.pdf)"), "raw/my file.pdf": "%PDF" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("まだ書かれていないページへのリンクを検査しても、報告しない", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[later](later.md) [web](https://example.com) [top](#a)") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("不正なパーセントエンコードのリンクを検査すると、link-target-missing を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[x](100%.pdf)") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(link-target-missing)"]);
  });

  test("閉じられていないバッククォートがあっても、後の段落のリンクを検査する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "A stray ` here.\n\n[pdf](missing.pdf) and `code`") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(link-target-missing)"]);
  });

  test("リンク内に画像があるとき、検査で両方のリンク先を確かめる", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[![logo](logo.png)](missing.pdf)"), "logo.png": "" };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => d.message)).toEqual(["Link target missing.pdf does not exist"]);
  });

  test("対応の取れた丸括弧を含むリンク先を検査すると、括弧ごと読み取る", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[x](foo(1).pdf)"), "foo(1).pdf": "" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("コードスパン内に HTML コメントの開始記号があっても、後のリンクを検査する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "Write `<!--` to open.\n\n[x](missing.pdf) -->") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(link-target-missing)"]);
  });
});

describe("mermaid", () => {
  test("解析できない mermaid ブロックを検査すると、mermaid-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "```mermaid\nflowchart LR\n  A -->\n```") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(mermaid-invalid)", "error"]]);
  });

  test("解析できる mermaid ブロックを検査すると、何も報告しない", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "```mermaid\nflowchart LR\n  A --> B\n```") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("ページ末尾で閉じられていない mermaid フェンスも、検査の対象にする", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "```mermaid\nflowchart LR\n  A -->") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(mermaid-invalid)"]);
  });
});

describe("数式", () => {
  test("解析できない数式を検査すると、math-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "Fine $x$ then $\\frac{1$.") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(math-invalid)", "error"]]);
  });

  test("解析できない display math を検査すると、error の math-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "$$\n\\frac{1\n$$") };
    // Act
    const result = await findings(files);
    // Assert
    expect(result).toEqual([["klevar(math-invalid)", "error"]]);
  });

  test("解析できる数式やコード内の数式を検査すると、何も報告しない", async () => {
    // Arrange
    const body = "$x^2$ and\n\n$$\n\\frac{1}{2}\n$$\n\n`$\\frac{1$` costs $5 and $10\n\n```\n$\\frac{1$\n```";
    const files = { "a.md": page("type: Concept", body) };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });
});

describe("コードの言語", () => {
  test("build がハイライトしない言語のフェンスを検査すると、その言語を示して code-language-unknown で警告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "```nope\nx\n```") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["klevar(code-language-unknown)", "warning", "Code language nope cannot be highlighted"],
    ]);
  });

  test("別名の言語、言語なし、mermaid のフェンスを検査すると、何も報告しない", async () => {
    // Arrange
    const body = "```ts\nx\n```\n\n```\nx\n```\n\n```mermaid\nflowchart LR\n  A --> B\n```";
    const files = { "a.md": page("type: Concept", body) };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });
});

describe("MDC コンポーネント", () => {
  test("本文にコンポーネントがあるページを検査すると、その記法を示して component-unrendered を報告する", async () => {
    // Arrange
    const files = {
      "a.md": page(
        "type: Concept",
        "[A と :target-current](x.md)、:badge[see :icon[x]]\n\n::note\n#title\nhi\n\n> ::template\n> x\n> ::\n::\n\n::template\nhi\n::",
      ),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki({ ...files, "x.md": page("type: Concept") })));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.message.split(" is ")[0]])).toEqual([
      ["klevar(component-unrendered)", "error", ":target-current"],
      ["klevar(component-unrendered)", "error", ":badge"],
      ["klevar(component-unrendered)", "error", ":icon"],
      ["klevar(component-unrendered)", "error", ":note"],
      ["klevar(component-unrendered)", "error", ":template"],
      ["klevar(component-unrendered)", "error", ":template"],
    ]);
  });

  test("拡張記法とバッククォートで囲んだ識別子を検査すると、何も報告しない", async () => {
    // Arrange
    const body = [
      "# A\n\n> [!NOTE]\n> n\n\n- [ ] t\n\n| a |\n|---|\n| b |",
      "==m== ~~s~~ $x$ [s]{.y} ![i](a.png){width=3} <kbd>k</kbd>  \n`:target-current`, :smile:, 10:30 and a:b <!-- c -->\n\n<!-- d -->",
    ].join("\n\n");
    const files = { "a.md": page("type: Concept", body), "a.png": "" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });
});

describe("ディレクトリ", () => {
  test("ディレクトリの大半と違う type のページを検査すると、type-unlike-directory を報告する", async () => {
    // Arrange
    const files = {
      "tools/index.md": "# Tools\n",
      ...Object.fromEntries(["a", "b", "c", "d"].map((n) => [`tools/${n}.md`, page("type: Tool")])),
      "tools/e.md": page("type: Concept"),
    };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.severity, d.filename.endsWith("e.md")])).toEqual([
      ["klevar(type-unlike-directory)", "warning", true],
    ]);
  });
});

describe("検査の連鎖", () => {
  test("resource を言葉で書いた source を検査しても、脚注の引用先として扱う", async () => {
    // Arrange
    const files = {
      "a.md": page(
        "type: Meeting\nsources:\n  - { id: user, resource: 'x との会話', author: 'human:x' }",
        "Claim.[^user]\n\n[^user]: Said so.",
      ),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("不正な frontmatter の中の文字列を検査しても、Markdown として扱わない", async () => {
    // Arrange
    const files = { "a.md": "---\ntype: Concept\ntitle: a: b [l](nope.pdf)\n---\n# A\n" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(frontmatter-invalid)"]);
  });
});

describe("バンドル", () => {
  test("存在しないバンドルディレクトリを検査すると、dir-not-found を返す", async () => {
    // Arrange
    const dir = join(tmpdir(), "klevar-missing-bundle");
    // Act
    const result = await check(dir);
    // Assert
    expect([isErr(result), unwrapErr(result).code]).toEqual([true, "dir-not-found"]);
  });
});

describe("メッセージと境界", () => {
  test("重複したキーを報告するとき、そのキーの行をメッセージに含める", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ntags: [a]\ntype: Tool") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => d.message.split("` ")[0])).toEqual(["Cannot parse `type: Tool"]);
  });

  test("閉じられていない角括弧で YAML が終わるとき、最後の行をメッセージに含める", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ntags: [a") };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => d.message.split("` ")[0])).toEqual(["Cannot parse `tags: [a"]);
  });

  test("CRLF のファイルで YAML エラーを報告するとき、読めなかった行をメッセージに含める", async () => {
    // Arrange
    const files = { "a.md": "---\r\ntype: Concept\r\ntitle: a: b\r\n---\r\n" };
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => d.message.split(":")[0])).toEqual(["Cannot parse `title"]);
  });

  test("リスト項目内の解析できない mermaid ブロックを検査すると、mermaid-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "- item\n\n  ```mermaid\n  flowchart LR\n    A -->\n  ```") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(mermaid-invalid)"]);
  });

  test("エスケープしたバックスラッシュの後の脚注を検査しても、報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "a \\\\[^x]") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(footnote-undefined)"]);
  });
});
