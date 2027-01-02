import { describe, expect, test } from "bun:test";

import { bundle } from "@klevar/core/testing";
import { isErr, unwrapErr, unwrapOk } from "option-t/plain_result";

import { renderSite } from "./site.ts";

const typed = (text: string) =>
  text.startsWith("---\n")
    ? /^type:/m.test(text.split("\n---")[0])
      ? text
      : text.replace("---\n", "---\ntype: Concept\n")
    : `---\ntype: Concept\n---\n${text}`;

const wiki = (files: Record<string, string>) =>
  bundle(
    Object.fromEntries(
      Object.entries(files).map(([path, text]) => [
        path,
        /\.md$/.test(path) && !/(^|\/)(index|log|AGENTS)\.md$/.test(path) && !path.startsWith("raw/")
          ? typed(text)
          : text,
      ]),
    ),
  );

const text = (content: string | Uint8Array | undefined) => (typeof content === "string" ? content : "");

const STANDARD_ELEMENTS = new Set(
  [
    "html head body title meta link style script noscript base",
    "header footer main nav aside section article address hgroup search",
    "h1 h2 h3 h4 h5 h6 p hr br wbr pre blockquote div span",
    "ol ul li dl dt dd menu figure figcaption details summary dialog",
    "a em strong small s del ins cite q dfn abbr ruby rt rp data time code var samp kbd sub sup i b u mark bdi bdo",
    "img picture source track video audio iframe embed object canvas map area",
    "table caption colgroup col thead tbody tfoot tr th td",
    "form label input button select datalist optgroup option textarea output progress meter fieldset legend template slot",
    "math semantics annotation annotation-xml mrow mi mn mo ms mtext mspace mfrac msqrt mroot msub msup msubsup munder mover munderover mmultiscripts mprescripts mtable mtr mtd mstyle mpadded mphantom menclose merror",
    "svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath marker clipPath mask pattern linearGradient radialGradient stop foreignObject desc filter image",
  ].flatMap((group) => group.split(" ")),
);

describe("ページ", () => {
  test("index.md は index.html になり、ほかのページは同じパスの .html になる", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Home", "tools/index.md": "# Tools", "tools/a.md": "# A" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([...site.keys()].filter((k) => k.endsWith(".html")).sort()).toEqual([
      "404.html",
      "index.html",
      "tools/a.html",
      "tools/index.html",
    ]);
  });

  test("Markdown ページへの相対リンクは、変換後のページを指す", async () => {
    // Arrange
    const dir = wiki({
      "index.md": "# Home",
      "tools/a.md": "[home](../index.md) [b](b.md#x) [web](https://example.com/x.md)",
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("tools/a.html"));
    // Assert
    expect(page).toContain('href="../index.html"');
    expect(page).toContain('href="b.html#x"');
    expect(page).toContain('href="https://example.com/x.md"');
  });

  test("まだないページや外部サイトへのリンクには、見分けられるよう印が付く", async () => {
    // Arrange
    const dir = wiki({
      "index.md": "# Home",
      "tools/a.md": "[home](../index.md) [todo](todo.md) [root todo](/later.md) [web](https://example.com)",
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("tools/a.html"));
    // Assert
    expect(page).toContain('<a href="../index.html">');
    expect(page).toContain('<a href="todo.html" class="missing">');
    expect(page).toContain('<a href="../later.html" class="missing">');
    expect(page).toContain('<a href="https://example.com" class="external">');
  });

  test("パーセントエンコードが壊れたリンクがあっても、変換は止まらずリンクに印が付く", async () => {
    // Arrange
    const dir = wiki({ "a.md": "[bad](%E0%A4%A.md)" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain('class="missing"');
  });

  test("ページでないファイルはそのままコピーされる", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Home", "raw/note.md": "# raw", "raw/a.pdf": "%PDF" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([site.has("raw/note.md"), site.has("raw/a.pdf"), site.has("raw/note.html")]).toEqual([true, true, false]);
  });
});

describe("本文", () => {
  test("type はタイトルの上に、説明・タグ・resource はタイトルの下に、生成元は本文の後に表示される", async () => {
    // Arrange
    const dir = wiki({
      "a.md": [
        "---",
        "type: Tool",
        "title: Alpha",
        "description: One line.",
        "resource: https://example.com/alpha",
        "tags: [cli, go]",
        "generated: { by: claude-code/model, at: 2026-06-20T22:53:05Z }",
        "---",
        "# A",
      ].join("\n"),
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain(
      '<header class="head"><p class="labels"><span class="type">Tool</span></p><h1 id="a">A</h1><p class="lead">One line.</p><p class="labels meta"><a class="tag" href="_klevar/tags/cli.html">cli</a><a class="tag" href="_klevar/tags/go.html">go</a><span class="resource"><a href="https://example.com/alpha" class="external">example.com/alpha</a></span></p></header>',
    );
    expect(page).toContain(
      '<p class="closing">Generated by claude-code/model · <time datetime="2026-06-20T22:53:05Z">2026-06-20 22:53 UTC</time></p>\n</main>',
    );
    expect(page).toContain('<a href="a.html" aria-current="page">Alpha</a>');
  });

  test("ページの type はディレクトリの目次ページにリンクし、目次ページには type が表示されない", async () => {
    // Arrange
    const dir = wiki({
      "tools/index.md": "# Tools",
      "tools/a.md": "---\ntype: Tool\n---\n# A",
      "b.md": "---\ntype: Concept\n---\n# B",
    });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const [index, a, b] = ["tools/index.html", "tools/a.html", "b.html"].map((k) => text(site.get(k)));
    // Assert
    expect(a).toContain('<a class="type" href="index.html">Tool</a>');
    expect(index).not.toContain('class="type"');
    expect(b).toContain('<span class="type">Concept</span>');
  });

  test("説明に Markdown や MDC の記法があっても、ページとタグページに書いたとおりの文字列で表示される", async () => {
    // Arrange
    const dir = wiki({ "tools/a.md": "---\ndescription: Uses `x` like :b.\ntags: [t]\n---\n# A" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const [a, t] = ["tools/a.html", "_klevar/tags/t.html"].map((k) => text(site.get(k)));
    // Assert
    expect(a).toContain('<p class="lead">Uses `x` like :b.</p>');
    expect(t).toContain("<span>Uses `x` like :b.</span>");
  });

  test("各タグはそのタグを持つページの一覧にリンクし、タグ一覧にはすべてのタグが件数付きで並ぶ", async () => {
    // Arrange
    const dir = wiki({
      "tools/a.md": "---\ntitle: Alpha\ndescription: First.\ntags: [cli]\n---\n# A",
      "b.md": "---\ntitle: Beta\ntags: [cli, go]\n---\n# B",
    });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const [a, cli, all] = ["tools/a.html", "_klevar/tags/cli.html", "_klevar/tags.html"].map((k) => text(site.get(k)));
    // Assert
    expect(a).toContain('<a class="tag" href="../_klevar/tags/cli.html">cli</a>');
    expect(cli).toContain('<p class="labels"><a class="type" href="../tags.html">Tag</a></p>');
    expect(cli).toContain(
      '<li><a href="../../tools/a.html">Alpha</a><span>First.</span></li><li><a href="../../b.html">Beta</a></li>',
    );
    expect(all).toContain(
      '<a class="tag" href="tags/cli.html">cli<span class="count">2</span></a><a class="tag" href="tags/go.html">go<span class="count">1</span></a>',
    );
  });

  test("出典は一度だけ並び、引用されたものは脚注番号の下に各引用箇所への戻りリンク付きで、残りはその後に並ぶ", async () => {
    // Arrange
    const dir = wiki({
      "a.md": [
        "---",
        "sources:",
        "  - { id: s, title: Spec, resource: https://example.com/s, x-klevar-accessed: 2026-06-20 }",
        "  - { id: d, title: Decision, resource: alice との会話, author: human:alice }",
        "---",
        "Claim.[^s] Another.[^s]",
        "",
        "[^s]: [Spec](https://example.com/s)",
      ].join("\n"),
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain(
      '<li id="fn-1"><a href="https://example.com/s" class="external">Spec</a> <span class="meta">2026-06-20</span> <span class="backrefs">↩ <a href="#fnref-1-1">a</a> <a href="#fnref-1-2">b</a></span></li>',
    );
    expect(page).toContain('<ul><li>Decision <span class="meta">human:alice</span></li></ul></section>');
    expect(page.match(/>Spec</g)).toHaveLength(1);
  });

  test("表の内外で脚注を引用したページを変換すると、戻りリンクは実在する引用箇所だけを読む順に指す", async () => {
    // Arrange
    const dir = wiki({
      "a.md": [
        "Claim.[^a]",
        "",
        "| Head[^a] | Once[^b] |",
        "| --- | --- |",
        "| Cell[^a] | Cell |",
        "",
        "- Item[^a]",
        "",
        "> Quote[^a]",
        "",
        "[^a]: A",
        "[^b]: B",
      ].join("\n"),
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    const ids = (note: number) => [...page.matchAll(new RegExp(`id="(fnref-${note}-\\d+)"`, "g"))].map(([, id]) => id);
    const links = ids(1).map((id, i) => ` <a href="#${id}">${"abcde"[i]}</a>`);
    expect(links).toHaveLength(5);
    expect(page).toContain(`<li id="fn-1">A <span class="backrefs">↩${links.join("")}</span></li>`);
    expect(page).toContain(`<li id="fn-2">B <span class="backrefs"><a href="#${ids(2)[0]}">↩</a></span></li>`);
  });

  test("h2 か h3 のあるページでは、ナビの今のページの項目の直後にそれらが並び、ないページには並ばない", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Wiki\n\n## Top", "a.md": "# A\n\n## B\n\n### C", "d.md": "# D" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([
      text(site.get("a.html")).includes(
        '<a href="a.html" aria-current="page">A</a><ul class="sections"><li><a href="#b">B</a></li><li class="h3"><a href="#c">C</a></li></ul></li>',
      ),
      text(site.get("index.html")).includes(
        '<div class="home"><a href="index.html" aria-current="page">Wiki</a><ul class="sections"><li><a href="#top">Top</a></li></ul></div>',
      ),
      text(site.get("d.html")).includes('class="sections"'),
    ]).toEqual([true, true, false]);
  });

  test("ページ一覧はラベル付きのナビゲーションで、キーボード利用者が先に本文に届くよう main の後に置かれる", async () => {
    // Arrange
    const dir = wiki({ "a.md": "# A" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain('<nav id="nav" popover aria-label="ページ">');
    expect(page.indexOf("<main>")).toBeLessThan(page.indexOf('<nav id="nav"'));
  });

  test("アラートは種類に応じたアイコンと見出し付きで描画される", async () => {
    // Arrange
    const dir = wiki({ "a.md": "# A\n\n> [!WARNING]\n> Careful." });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toMatch(
      /<blockquote class="alert alert-warning"><p class="alert-title"><svg aria-hidden="true" [^>]*>.*<\/svg>警告<\/p><p>Careful.<\/p><\/blockquote>/,
    );
  });

  test("md4x が対応する GFM の構文をすべて使ったページを変換すると、標準の HTML・MathML・SVG 要素だけが出力される", async () => {
    // Arrange
    const markdown = [
      "# H1\n\n## H2 {#custom}\n\n###### H6",
      '*em* **strong** ~~del~~ `code` [link](https://example.com "t") <https://example.com> https://auto.example.com ![img](a.png "t")',
      "Hard  \nbreak and\\\nbreak",
      "- item\n  - nested\n1. one\n2. two",
      "- [ ] todo\n- [x] done",
      "| L | C | R |\n| :- | :-: | -: |\n| a | b | c |",
      "> quote",
      ...["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"].map((type) => `> [!${type}]\n> body`),
      "```js\nconst a = 1;\n```\n\n```nope\nx\n```\n\n    indented",
      "```mermaid\ngraph TD\n  A --> B\n```",
      "Inline $x^2$ math.\n\n$$\n\\frac{a}{b}\n$$",
      "<details><summary>s</summary>raw</details>",
      "---",
      "Footnote[^1].\n\n[^1]: The note.",
    ].join("\n\n");
    const dir = wiki({ "a.md": markdown });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    const tags = new Set([...page.matchAll(/<([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
    expect([...tags].filter((tag) => !STANDARD_ELEMENTS.has(tag))).toEqual([]);
  });

  test("対応言語かその別名のコードブロックはライトとダークの両方で色付けされ、未対応のものは色付けされない", async () => {
    // Arrange
    const dir = wiki({
      "a.md": "# A\n\n```ts\nconst a = 1;\n```\n\n```sh\necho hi\n```\n\n```nope\nplain\n```",
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([
      page.match(/<pre class="shiki[^"]*"/g)?.length,
      page.includes("color:light-dark("),
      page.includes('<code class="language-nope">plain'),
    ]).toEqual([2, true, true]);
  });

  test("インライン数式とディスプレイ数式は MathML に変換される", async () => {
    // Arrange
    const dir = wiki({ "a.md": "# A\n\n$x$\n\n$$\nx^2\n$$" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([page.match(/<math[ >]/g)?.length, page.includes('display="block"')]).toEqual([2, true]);
  });

  test("HTML コメントは本文にもコメントとしても出力されず、前後の文はそのまま残る", async () => {
    // Arrange
    const dir = wiki({ "a.md": "# A\n\n<!-- block note -->\n\na <!-- inline note --> b" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([page.includes("note"), page.includes("<p>a  b</p>")]).toEqual([false, true]);
  });

  test("連続する引用は 1 つの上付き文字にまとまり、カンマで区切られる", async () => {
    // Arrange
    const dir = wiki({
      "a.md": [
        "---",
        "sources: [{ id: s, title: S }, { id: t, title: T }]",
        "---",
        "Claim.[^s][^t]",
        "",
        "[^s]: S",
        "[^t]: T",
      ].join("\n"),
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain('<sup><a href="#fn-1" id="fnref-1-1">1</a>,<a href="#fn-2" id="fnref-2-1">2</a></sup>');
  });

  test("表は枠が本文幅いっぱいに広がり、幅が足りないときは横にスクロールするよう包まれる", async () => {
    // Arrange
    const dir = wiki({ "a.md": "| a | b |\n| - | - |\n| 1 | 2 |" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toMatch(/<div class="table"><table>[\s\S]*<\/table><\/div>/);
  });

  test("mermaid ブロックは SVG に変換され、マウント用に元のコードが残る", async () => {
    // Arrange
    const dir = wiki({ "a.md": "```mermaid\nflowchart LR\n  A --> B\n```" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain(`<figure class="mermaid" data-source="flowchart LR\n  A --&gt; B\n"><svg`);
  });

  test("自動再読み込みのスクリプトは配信時だけ追加される", async () => {
    // Arrange
    const dir = wiki({ "a.md": "# A" });
    // Act
    const built = text(unwrapOk(await renderSite(dir)).get("a.html"));
    const served = text(unwrapOk(await renderSite(dir, { live: true })).get("a.html"));
    // Assert
    expect([built.includes("EventSource"), served.includes("EventSource")]).toEqual([false, true]);
  });
});

describe("出典のリンク", () => {
  test("http・https・mailto 以外のスキームのリンクは、リンクにせず文字として出す", async () => {
    // Arrange
    const dir = wiki({ "a.md": "[x](javascript:alert(1)) [y](mailto:a@example.com)" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([
      page.includes("javascript:"),
      page.includes("<p>x <a"),
      page.includes('href="mailto:a@example.com"'),
    ]).toEqual([false, true, true]);
  });

  test("見出しのない下位の index.md は、ディレクトリ名をタイトルにする", async () => {
    // Arrange
    const dir = wiki({ "concepts/index.md": "- item" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("concepts/index.html"));
    // Assert
    expect(page).toContain("<title>concepts</title>");
  });

  test("resource がバンドル内に実在するファイルなら出典はリンクになり、言葉で書いた resource はリンクにならない", async () => {
    // Arrange
    const dir = wiki({
      "raw/notes.md": "# Notes",
      "a.md":
        "---\nsources:\n  - { id: n, title: Notes, resource: raw/notes.md }\n  - { id: c, title: Talk, resource: alice との会話 }\n---\n# A",
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([page.includes('<a href="raw/notes.md">Notes</a>'), page.includes("<li>Talk</li>")]).toEqual([true, true]);
  });
});

describe("OKF の読み方", () => {
  test("type のない Markdown と log.md はページにならず、そのままコピーされる", async () => {
    // Arrange
    const dir = bundle({
      "a.md": "---\ntype: Concept\n---\n[notes](notes.md)",
      "notes.md": "# Notes",
      "log.md": "# Log",
    });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([...site.keys()].filter((k) => /^(notes|log)\./.test(k)).sort()).toEqual(["log.md", "notes.md"]);
    expect(text(site.get("a.html"))).toContain('<a href="notes.md">notes</a>');
  });

  test("1 つだけのタグと出典はリストとして扱われ、空の title は見出しに置き換わる", async () => {
    // Arrange
    const frontmatter =
      'type: Concept\ntitle: ""\ntags: cli\nsources: { id: s, title: Spec, resource: https://example.com/s }';
    const dir = bundle({ "a.md": `---\n${frontmatter}\n---\n# Heading\n\nClaim.[^s]\n\n[^s]: Spec` });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const page = text(site.get("a.html"));
    // Assert
    expect([
      site.has("_klevar/tags/cli.html"),
      page.includes("<title>Heading</title>"),
      page.includes(">Spec</a>"),
    ]).toEqual([true, true, true]);
  });
});

describe("適合するバンドル", () => {
  test("スラッシュやバックスラッシュを含むタグ、index、.. のタグは、それぞれ別のタグページになる", async () => {
    // Arrange
    const dir = wiki({
      "tags/a.md": '---\ntype: Tag\ntags: [a/b, a~1b, "..\\\\..\\\\x", index, "..", "c?#%"]\n---\n# A',
    });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const page = text(site.get("tags/a.html"));
    const links = [...page.matchAll(/class="tag" href="\.\.\/([^"]+)"/g)].map(([, href]) => decodeURIComponent(href));
    // Assert
    expect(links).toEqual(
      ["a~1b", "a~01b", "..~2..~2x", "index", "..", "c?#%"].map((name) => `_klevar/tags/${name}.html`),
    );
    expect(links.filter((link) => !site.has(link))).toEqual([]);
  });

  test("大文字と小文字だけが違うタグは、大文字と小文字を区別しないファイルシステムでも別のファイルになる", async () => {
    // Arrange
    const dir = wiki({ "a.md": "---\ntags: [API, api]\n---\n# A" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([...site.keys()].filter((k) => k.startsWith("_klevar/tags/"))).toEqual([
      "_klevar/tags/API.html",
      "_klevar/tags/api~~2.html",
    ]);
    expect(text(site.get("a.html"))).toContain('<a class="tag" href="_klevar/tags/api~~2.html">api</a>');
  });

  test("ファイル名に # や %、コロンがあるページへも、ナビゲーションとタグページからたどれる", async () => {
    // Arrange
    const dir = wiki({ "C#: 100%.md": "---\ntags: [t]\n---\n# C" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect(text(site.get("C#: 100%.html"))).toContain('<a href="C%23%3A%20100%25.html" aria-current="page">');
    expect(text(site.get("_klevar/tags/t.html"))).toContain('<a href="../../C%23%3A%20100%25.html">C</a>');
  });

  test("type のある Markdown は raw/ 配下でも AGENTS.md でもページになり、type のない AGENTS.md は書き出されない", async () => {
    // Arrange
    const typed = "---\ntype: Concept\n---\n# A";
    const dir = bundle({ "raw/x.md": typed, "AGENTS.md": typed, "tools/AGENTS.md": "# Schema" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([...site.keys()].filter((k) => /x|AGENTS/.test(k)).sort()).toEqual(["AGENTS.html", "raw/x.html"]);
  });

  test("バンドルの外へ出る相対リンクは外部リンクになり、.md のまま残る", async () => {
    // Arrange
    const dir = wiki({ "tools/a.md": "[readme](../../README.md#x) [root](/../LICENSE.md)" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("tools/a.html"));
    // Assert
    expect(page).toContain('<a href="../../README.md#x" class="external">');
    expect(page).toContain('<a href="../../LICENSE.md" class="external">');
  });

  test("index.md は frontmatter に type やタグがあっても concept として扱われない", async () => {
    // Arrange
    const dir = wiki({ "index.md": "---\ntype: Concept\ntitle: W\ntags: [t]\n---\n# W" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([site.has("_klevar/tags/t.html"), text(site.get("index.html")).includes('class="type"')]).toEqual([
      false,
      false,
    ]);
  });

  test("必須のキーがない出典と生成元は表示されない", async () => {
    // Arrange
    const dir = wiki({ "a.md": "---\nsources: [{ id: s, title: Spec }]\ngenerated: { at: 2026-06-20 }\n---\n# A" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([page.includes("Spec"), page.includes("Generated by")]).toEqual([false, false]);
  });
});

describe("意味と信頼", () => {
  const render = async (files: Record<string, string>, path = "a.html") =>
    text(unwrapOk(await renderSite(wiki(files))).get(path));

  test("別名を持つページを変換すると、説明の下に別名が並ぶ", async () => {
    // Arrange
    const files = { "a.md": "---\ndescription: D\nx-klevar-synonyms: [OKF, 知識形式]\n---\n# A" };
    // Act
    const page = await render(files);
    // Assert
    expect(page).toContain('<p class="lead">D</p><p class="synonyms">Synonyms: OKF, 知識形式</p>');
  });

  test("ほかのページからリンクされているページを変換すると、リンク元の concept が title 順に並び、索引と自分自身は並ばない", async () => {
    // Arrange
    const files = {
      "index.md": "[a](a.md)",
      "a.md": "# A\n\n[self](#a) [self](a.md)",
      "tools/z.md": "---\ntitle: Z\nsources: { id: s, resource: ../a.md }\n---\n# Z",
      "b.md": "---\ntitle: B\nstatus: deprecated\n---\n[a](/a.md#x) [a](a.md)",
      "c.md": "[z](tools/z.md)",
    };
    // Act
    const page = await render(files);
    // Assert
    expect(page).toContain(
      '<section class="backlinks"><ul><li><a href="b.html">B</a> (deprecated)</li><li><a href="tools/z.html">Z</a></li></ul></section>',
    );
  });

  const generated = "generated: { by: a/b, at: 2026-06-20T00:00:00Z }";
  const at = (date: string) => `<time datetime="${date}">${date}</time>`;
  test.each([
    ["verified がない", generated, undefined],
    ["人の確認が生成より古い", `${generated}\nverified: { by: "human:x", at: 2026-06-19 }`, undefined],
    [
      "人の確認が生成と同時",
      `${generated}\nverified: { by: "human:x", at: 2026-06-20 }`,
      `Verified by human:x · ${at("2026-06-20")}`,
    ],
    [
      "generated がなく人の確認がある",
      'verified: { by: "human:x", at: 2020-01-01 }',
      `Verified by human:x · ${at("2020-01-01")}`,
    ],
    ["生成日時を読めない", 'generated: { by: a/b, at: June }\nverified: { by: "human:x", at: 2026-06-20 }', undefined],
    [
      "by のない generated が人の確認より新しい",
      'generated: { at: 2026-06-20 }\nverified: { by: "human:x", at: 2026-06-19 }',
      undefined,
    ],
    ["人の確認に at がない", `${generated}\nverified: { by: "human:x" }`, undefined],
    [
      "人の確認は古く、プロセスの確認が新しい",
      `${generated}\nverified: [{ by: "human:x", at: 2026-06-19 }, { by: "process:p", at: 2026-06-21 }]`,
      `Verified by process:p · ${at("2026-06-21")}`,
    ],
    [
      "有効な人の確認が 2 つあり、プロセスの確認がさらに新しい",
      `${generated}\nverified: [{ by: "human:x", at: 2026-06-21 }, { by: "human:y", at: 2026-06-22 }, { by: "process:p", at: 2026-06-23 }]`,
      `Verified by human:y · ${at("2026-06-22")}`,
    ],
    [
      "人以外の有効な確認だけが 2 つある",
      `${generated}\nverified: [{ by: "team:t", at: 2026-06-22 }, { by: "process:p", at: 2026-06-21 }]`,
      `Verified by team:t · ${at("2026-06-22")}`,
    ],
  ])("%sページを変換すると、信頼の段階を決める確認があるときだけ末尾に出る", async (_, frontmatter, expected) => {
    // Arrange
    const files = { "a.md": `---\n${frontmatter}\n---\n# A` };
    // Act
    const page = await render(files);
    // Assert
    expect(/<p class="closing">(Verified by .*?)<\/p>/.exec(page)?.[1]).toBe(expected);
    expect(page).not.toContain("Unverified");
  });

  test("generated.by も有効な確認も stale_after もないページを変換すると、末尾の行は出ない", async () => {
    // Arrange
    const files = {
      "a.md": '---\ngenerated: { at: 2026-06-20 }\nverified: { by: "human:x", at: 2026-06-19 }\n---\n# A',
    };
    // Act
    const page = await render(files);
    // Assert
    expect(page).not.toContain('class="closing"');
  });

  test.each([
    ["status のない", "tags: [t]", ""],
    ["stable の", "status: stable", ""],
    ["draft の", "status: draft", '<span class="status">draft</span>'],
    ["deprecated の", "status: deprecated", '<span class="status alarm">deprecated</span>'],
    ["語彙にない status の", "status: archived", '<span class="status alarm">archived</span>'],
  ])(
    "%sページを変換すると、タイトルの上には type と、知らせるべき status だけが出る",
    async (_, frontmatter, status) => {
      // Arrange
      const files = { "a.md": `---\n${frontmatter}\n---\n# A` };
      // Act
      const page = await render(files);
      // Assert
      expect(page).toContain(
        `<header class="head"><p class="labels"><span class="type">Concept</span>${status}</p><h1 id="a">A</h1>`,
      );
    },
  );

  test.each([
    ["status も stale_after もない", "title: A", ""],
    ["draft の", "status: draft", ""],
    ["語彙にない status の", "status: archived", ""],
    ["deprecated で後継のない", "status: deprecated", ""],
    ["deprecated でないのに後継を書いた", "superseded_by: tools/b.md", ""],
    ["期限を過ぎた", "stale_after: 2020-01-01", ""],
    [
      "deprecated で後継のある",
      "status: deprecated\nsuperseded_by: /tools/b.md",
      '<p>Superseded by <a href="tools/b.html">New</a></p>',
    ],
  ])("%sページを変換すると、廃止されて後継があるときだけ説明の直後に後継が出る", async (_, frontmatter, successor) => {
    // Arrange
    const files = {
      "a.md": `---\ndescription: D\n${frontmatter}\n---\n# A`,
      "tools/b.md": "---\ntitle: New\n---\n# B",
    };
    // Act
    const page = await render(files);
    // Assert
    expect(page).toContain(`<p class="lead">D</p>${successor}</header>`);
  });

  test("stale_after を持つページを変換すると、末尾に Generated by と Stale after の行がこの順に並ぶ", async () => {
    // Arrange
    const files = { "a.md": "---\ngenerated: { by: a/b }\nstale_after: 2026-06-30\n---\n# A" };
    // Act
    const page = await render(files);
    // Assert
    expect(page).toContain(
      '<p class="closing">Generated by a/b</p>\n<p class="closing">Stale after <time datetime="2026-06-30">2026-06-30</time></p>\n</main>',
    );
  });
});

describe("エラー", () => {
  test.each([
    ["不正な", { "a.md": "---\ntype: Concept\ntitle: a: b\n---\n# A" }],
    ["閉じられていない", { "a.md": "---\ntype: Concept\n# A" }],
    ["raw/ 配下の不正な", { "raw/a.md": "---\ntitle: a: b\n---\n# A" }],
  ])("%s frontmatter があると、変換は失敗して klevar lint を案内する", async (_, files) => {
    // Arrange
    const dir = bundle(files);
    // Act
    const result = await renderSite(dir);
    // Assert
    expect([isErr(result), unwrapErr(result).code]).toEqual([true, "frontmatter-invalid"]);
  });
});

describe("ナビゲーションと出典", () => {
  test("ページを持たないディレクトリの下にあるページも、ナビゲーションに出る", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Home", "a/b/c.md": "# C" });
    // Act
    const home = text(unwrapOk(await renderSite(dir)).get("index.html"));
    // Assert
    expect(home).toContain('href="a/b/c.html"');
  });

  test("タイトルは書いたとおりの文字列でナビゲーションに表示され、文書のタイトルはその後にサイト名が続く", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Wiki", "a.md": "---\ntitle: The `klevar` :target-current\n---\n# A" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    const page = text(site.get("a.html"));
    // Assert
    expect([
      text(site.get("index.html")).includes("<title>Wiki</title>"),
      page.includes("<title>The `klevar` :target-current | Wiki</title>"),
      page.includes('aria-current="page">The `klevar` :target-current</a>'),
    ]).toEqual([true, true, true]);
  });

  test("タグを持つページがあると、ナビゲーションの最後にタグ一覧へのリンクが付く", async () => {
    // Arrange
    const dir = wiki({ "a/b.md": "---\ntags: [t]\n---\n# B", "c.md": "# C" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("c.html"));
    // Assert
    expect(page).toMatch(/<a href="_klevar\/tags.html">タグ<\/a><\/li><\/ul><\/div><\/nav>/);
  });

  test("ファイル名に置換パターンが含まれていても、ナビゲーションの今のページへのリンクは壊れない", async () => {
    // Arrange
    const dir = wiki({ "a$'.md": "# A", "b.md": "# B" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a$'.html"));
    // Assert
    expect(page).toContain(
      `<ul><li><a href="a$&#x27;.html" aria-current="page">A</a></li><li><a href="b.html">B</a></li></ul></div></nav>`,
    );
  });

  test("マッピングでない出典やスクリプト URL を持つ出典は、テキストとして並ぶ", async () => {
    // Arrange
    const dir = wiki({ "a.md": "---\nsources:\n  - ~\n  - { id: s, resource: 'javascript:alert(1)' }\n---\n# A" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect([page.includes("javascript:"), page.includes("<li>s</li>")]).toEqual([false, true]);
  });
});

describe("パス", () => {
  test("バンドル基準の絶対リンクと出典の相対 resource は、ページの位置から解決される", async () => {
    // Arrange
    const dir = wiki({
      "index.md": "# Home",
      "tools/a.md":
        "---\nsources:\n  - { id: s, title: Spec, resource: ../raw/a.pdf }\n---\n[b](/tools/b.md) [pdf](/raw/a.pdf)",
      "raw/a.pdf": "%PDF",
    });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("tools/a.html"));
    // Assert
    expect([page.includes('href="b.html"'), page.includes('href="../raw/a.pdf"'), page.includes('href="/')]).toEqual([
      true,
      true,
      false,
    ]);
  });

  test("2 つのファイルが同じ出力パスに書き出されるとき、ビルドは失敗する", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# A", "index.html": "<p>B</p>" });
    // Act
    const result = await renderSite(dir);
    // Assert
    expect([isErr(result), unwrapErr(result).code]).toEqual([true, "output-collision"]);
  });

  test("_klevar 配下に file がある bundle を renderSite すると、output-collision で失敗する", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# A", "_klevar/style.css": "" });
    // Act
    const result = await renderSite(dir);
    // Assert
    expect([isErr(result), unwrapErr(result).code]).toEqual([true, "output-collision"]);
  });

  test("説明は書いたとおりの文字列で meta description になる", async () => {
    // Arrange
    const dir = wiki({ "a.md": "---\ndescription: Uses `x` & [y](b.md).\n---\n# A" });
    // Act
    const page = text(unwrapOk(await renderSite(dir)).get("a.html"));
    // Assert
    expect(page).toContain('<meta name="description" content="Uses `x` &amp; [y](b.md).">');
  });

  test("単体で完結した 404 ページが書き出され、404.md があるとそれと衝突する", async () => {
    // Arrange
    const ok = wiki({ "index.md": "# W" });
    const clash = wiki({ "404.md": "# Missing" });
    // Act
    const page = text(unwrapOk(await renderSite(ok)).get("404.html"));
    const result = await renderSite(clash);
    // Assert
    expect([page.includes('<html lang="ja">'), page.includes("<link"), unwrapErr(result).code]).toEqual([
      true,
      false,
      "output-collision",
    ]);
  });

  test("AGENTS.md は変換もコピーもされない", async () => {
    // Arrange
    const dir = wiki({ "index.md": "# Home", "AGENTS.md": "# Schema" });
    // Act
    const site = unwrapOk(await renderSite(dir));
    // Assert
    expect([...site.keys()].some((k) => k.startsWith("AGENTS"))).toBe(false);
  });
});
