import { describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { bundle } from "@klevar/core/testing";
import { isErr, unwrapErr, unwrapOk } from "option-t/plain_result";

import { check, RULES } from "./check.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";

function page(frontmatter: string, body = "") {
  return `---\n${frontmatter}\n---\n\n${body}\n`;
}

const wiki = (files: Record<string, string>) => bundle({ "index.md": '---\nokf_version: "0.3"\n---\n', ...files });

async function codes(files: Record<string, string>) {
  const { diagnostics } = unwrapOk(await check(wiki(files)));
  return diagnostics.map((d) => d.code);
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

  test("index という名前のタグを持つページを検査すると、tag-invalid を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept\ntags: [index, ok]") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(tag-invalid)"]);
  });

  test("予約済みの type Tag を宣言したページを検査すると、type-reserved を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Tag") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(type-reserved)"]);
  });

  test("最上位の index.md が okf_version を宣言していないと、検査で okf-version-missing を報告する", async () => {
    // Arrange
    const files = { "index.md": "# Wiki\n", "a.md": page("type: Concept") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(okf-version-missing)"]);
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

  test("予約済みの tags ディレクトリ配下にページがあると、検査で path-reserved を報告する", async () => {
    // Arrange
    const files = { "tags/a.md": page("type: Concept") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(path-reserved)"]);
  });

  test("_klevar ディレクトリ配下にページ以外のファイルがあると、検査で path-reserved を報告する", async () => {
    // Arrange
    const files = { "_klevar/a.txt": "x" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(path-reserved)"]);
  });

  test("404.html で始まるだけの名前のファイルを検査しても、path-reserved を報告しない", async () => {
    // Arrange
    const files = { "404.html.bak": "x" };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("404.md にページがあると、検査で path-reserved を報告する", async () => {
    // Arrange
    const files = { "404.md": page("type: Concept") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(path-reserved)"]);
  });

  test("type のない Markdown を検査すると、not-a-concept を報告する", async () => {
    // Arrange
    const files = { "a.md": page("title: A") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(not-a-concept)"]);
  });

  test("raw/ 配下のファイルと AGENTS.md を検査しても、ページとして扱わない", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept"), "raw/x.md": "# x", "AGENTS.md": "# schema" };
    // Act
    const { diagnostics, files: count } = unwrapOk(await check(wiki(files)));
    // Assert
    expect([diagnostics, count]).toEqual([[], 2]);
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
    expect(diagnostics.map((d) => [d.code, d.message])).toEqual([
      ["klevar(source-unused)", "source a is not cited by any footnote"],
    ]);
  });

  test("脚注の定義が source の resource にリンクしているとき、検査で何も報告しない", async () => {
    // Arrange
    const files = {
      "a.md": page(cited("s"), "Claim.[^s]\n\n[^s]: [S](https://example.com/s), see [T](https://example.com/t)"),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("脚注の定義が source の resource をパーセントエンコードして書いているとき、検査で何も報告しない", async () => {
    // Arrange
    const files = {
      "a.md": page(cited("s", "https://example.com/a b.md"), "Claim.[^s]\n\n[^s]: [S](https://example.com/a%20b.md)"),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("脚注の定義が source の resource 以外にしかリンクしていないとき、検査で footnote-resource-mismatch を報告する", async () => {
    // Arrange
    const files = { "a.md": page(cited("s"), "Claim.[^s]\n\n[^s]: [S](https://example.com/old)\n    continued.") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(footnote-resource-mismatch)"]);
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
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(source-not-permalink)"]);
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
    expect(diagnostics.map((d) => d.message)).toEqual([
      "resource spec.md is neither a URL nor a file in the bundle",
      "source n resource notes.md is neither a URL nor a file in the bundle",
    ]);
  });
});

describe("リンク", () => {
  test("存在しない Markdown 以外のファイルへのリンクを検査すると、link-target-missing を報告する", async () => {
    // Arrange
    const files = { "a.md": page("type: Concept", "[pdf](raw/missing.pdf)") };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(link-target-missing)"]);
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
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(mermaid-invalid)"]);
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
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(math-invalid)"]);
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

describe("フィールド", () => {
  test("同じ type の大半のページにあるキーを持たないページを検査すると、field-missing を報告する", async () => {
    // Arrange
    const files = Object.fromEntries(
      ["a", "b", "c", "d", "e"].map((n) => [`${n}.md`, page(n === "e" ? "type: Tool" : "type: Tool\ntitle: T")]),
    );
    // Act
    const { diagnostics } = unwrapOk(await check(wiki(files)));
    // Assert
    expect(diagnostics.map((d) => [d.code, d.filename.endsWith("e.md")])).toEqual([["klevar(field-missing)", true]]);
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
    expect(diagnostics.map((d) => [d.code, d.filename.endsWith("e.md")])).toEqual([
      ["klevar(type-unlike-directory)", true],
    ]);
  });
});

describe("検査の連鎖", () => {
  test("resource を言葉で書いた source を検査しても、脚注の引用先として扱う", async () => {
    // Arrange
    const files = {
      "a.md": page(
        "type: ADR\nsources:\n  - { id: user, resource: 'x との会話', author: 'human:x' }",
        "Claim.[^user]\n\n[^user]: Said so.",
      ),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual([]);
  });

  test("frontmatter が不正なページを検査すると、sources を必要としない脚注の検査だけを行う", async () => {
    // Arrange
    const files = {
      "a.md": page("type: Concept\ntitle: a: b\nsources:\n  - id: s", "Claim.[^s] Other.[^x]\n\n[^s]: Source."),
    };
    // Act
    const result = await codes(files);
    // Assert
    expect(result).toEqual(["klevar(frontmatter-invalid)", "klevar(footnote-undefined)"]);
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
