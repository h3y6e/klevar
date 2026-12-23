---
type: Tool
title: "md4x"
description: "md4c を基にした、WASM 版の Markdown パーサー兼レンダラー"
resource: https://github.com/unjs/md4x/tree/adc9733320f3e994261c8851dedefb76dabed74d
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-6, at: 2026-12-23T09:46:20Z }
sources:
  - id: md4x-readme
    resource: https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md
    title: "md4x README"
    x-klevar-accessed: 2026-12-23
  - id: md4x-syntax
    resource: https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/docs/markdown-syntax.md
    title: "md4x Markdown Syntax"
    x-klevar-accessed: 2026-12-23
  - id: md4x-autolinks
    resource: https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/test/spec-permissive-autolinks.txt
    title: "md4x Permissive Autolinks"
    x-klevar-accessed: 2026-12-23
  - id: markdown-it-plugins
    resource: https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/syntax_plugins.md
    title: "markdown-it Syntax plugins"
    x-klevar-accessed: 2026-12-23
  - id: markdown-it-usage
    resource: https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/usage.md
    title: "markdown-it Usage examples"
    x-klevar-accessed: 2026-12-23
  - id: markdown-it-architecture
    resource: https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/architecture.md
    title: "markdown-it Architecture"
    x-klevar-accessed: 2026-12-23
  - id: words-readme
    resource: https://github.com/pierrecomputer/pierre/blob/7451d26e6909d79d6a4611165d6694d11f9e9d2e/packages/words/README.md
    title: "Words README"
    x-klevar-accessed: 2026-12-23
  - id: words-architecture
    resource: https://github.com/pierrecomputer/pierre/blob/7451d26e6909d79d6a4611165d6694d11f9e9d2e/packages/words/ARCHITECTURE.md
    title: "Words Architecture"
    x-klevar-accessed: 2026-12-23
---

# md4x

[mity/md4c](https://github.com/mity/md4c) を基にした、高速で小さい Markdown のパーサー兼レンダラーである。[^md4x-readme] [CommonMark](https://commonmark.org) に準拠し、[GFM](https://github.github.com/gfm/) のテーブル・タスクリスト・取り消し線・自動リンク・アラートに加えて、LaTeX 数式、脚注、インライン属性を扱う。[^md4x-readme] `parseAST` は [Comark](https://comark.dev) の AST を返し、`md4x/standalone` は WASM を埋め込んだ単体で動く ES モジュールである。[^md4x-readme]

## 拡張記法を無効にできない

md4x が解釈する数式、脚注、`==mark==`、インライン属性、MDC のコンポーネントは、無効にする設定がない。[^md4x-readme] そのため `:target-current` のような識別子や、ブロックの先頭に書いた `::before` は、コンポーネントとして解釈され[^md4x-syntax]、部品が割り当てられていなければ消えることがある。手元で確かめたところ、`:target-current` は後ろにどの文字が続いても解釈された。どちらもバッククォートで囲めば避けられる。解析後に記法を文字に戻そうとしても、`{#id}` のように元の文字列を復元できないものがある。

AST は元の文書での位置を持たない。

## frontmatter の YAML

md4x の YAML パーサーは、不正な YAML でもエラーを出さずに値を変えて返す。たとえば `title: Foo: bar` は `{"title":"Foo"}` になる。正しい YAML では、1004 ページすべてで [`Bun.YAML`](https://bun.com/docs/runtime/yaml) と結果が一致し、速さもほぼ同じだった。

## ほかのパーサーとの比較

1004 ページの解析にかかった時間は、md4x が 46ms、[markdown-it](https://github.com/markdown-it/markdown-it) が 95ms、[micromark](https://github.com/micromark/micromark)（[mdast](https://github.com/syntax-tree/mdast)）が 1273ms だった。

- markdown-it は、GFM の表と取り消し線を既定で解釈し[^markdown-it-plugins]、URL の自動リンクは `linkify` オプションで有効にする。[^markdown-it-usage] 手元で確かめたところ、タスクリスト、脚注、アラート、数式にはプラグインが要る。解析結果は AST ではなくトークン列である。[^markdown-it-architecture]
- micromark は GFM の仕様に最も忠実だった。
- [Bun.markdown](https://bun.com/docs/runtime/markdown) は脚注とアラートに対応していない。
- [@pierre/words](https://github.com/pierrecomputer/pierre/tree/7451d26e6909d79d6a4611165d6694d11f9e9d2e/packages/words) は既定では [CommonMark](https://commonmark.org) と GFM だけを解釈し、数式は `math` オプションで有効にする。[^words-readme] 構文木を作らずに HTML か ANSI を直接書き出す。[^words-architecture] アラートには対応していない。

## 描画例

### インライン

```md
**太字**、*斜体*、~~取り消し線~~、`code`、==mark==、
[ページへのリンク](shiki.md)、[外部へのリンク](https://example.com)
```

**太字**、*斜体*、~~取り消し線~~、`code`、==mark==、
[ページへのリンク](shiki.md)、[外部へのリンク](https://example.com)

URL をそのまま書くと、前が空白、行頭、半角の開き括弧のどれかで、後ろが空白、行末、半角の閉じ括弧、`.` や `,` のような半角の句読点のどれかなら、たいていリンクになる。[^md4x-autolinks] 手元で確かめたところ、日本語の文字や全角の句読点が前後のどちらかに接していると、文字列のまま残る。空白を入れるか `<…>` で囲む。

```md
- 空白を入れる https://example.com
- 句読点に続ける、https://example.com
- 山括弧で囲む<https://example.com>
```

- 空白を入れる https://example.com
- 句読点に続ける、https://example.com
- 山括弧で囲む<https://example.com>

### リスト

```md
- 項目
  - 入れ子の項目
- [x] 済んだタスク
- [ ] 残っているタスク

1. 番号付きの項目
2. 次の項目
```

- 項目
  - 入れ子の項目
- [x] 済んだタスク
- [ ] 残っているタスク

1. 番号付きの項目
2. 次の項目

### 表

```md
| 左寄せ | 中央 | 右寄せ |
| :--- | :---: | ---: |
| a | b | 1 |
| `code` | **太字** | 10 |
```

| 左寄せ | 中央 | 右寄せ |
| :--- | :---: | ---: |
| a | b | 1 |
| `code` | **太字** | 10 |

### 画像

```md
![klevar と書かれた紫の角丸の長方形](md4x-example.svg)
```

![klevar と書かれた紫の角丸の長方形](md4x-example.svg)

### 引用と区切り線

```md
> 引用した文章
>
> 2 段落目

---
```

> 引用した文章
>
> 2 段落目

---

### アラート

```md
> [!NOTE]
> 補足

> [!TIP]
> ヒント

> [!IMPORTANT]
> 重要

> [!WARNING]
> 警告

> [!CAUTION]
> 注意
```

> [!NOTE]
> 補足

> [!TIP]
> ヒント

> [!IMPORTANT]
> 重要

> [!WARNING]
> 警告

> [!CAUTION]
> 注意

### 拡張記法

`{…}` の属性は、直前の要素に付く。

```md
[属性付きのリンク](shiki.md){title="Shiki のページ"}
```

[属性付きのリンク](shiki.md){title="Shiki のページ"}

MDC のコンポーネントは、部品を割り当てていなければ、`:badge[新着]` や `:target-current` と書くと中身だけが出るか、何も出ない。

脚注と、ページ末尾の「出典」の描画は、このページ自身の脚注で確認できる。

[^md4x-readme]: [md4x README](https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md)
[^md4x-syntax]: [md4x Markdown Syntax](https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/docs/markdown-syntax.md)
[^md4x-autolinks]: [md4x Permissive Autolinks](https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/test/spec-permissive-autolinks.txt)
[^markdown-it-plugins]: [markdown-it Syntax plugins](https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/syntax_plugins.md)
[^markdown-it-usage]: [markdown-it Usage examples](https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/usage.md)
[^markdown-it-architecture]: [markdown-it Architecture](https://github.com/markdown-it/markdown-it/blob/3bd0cd70eb915e955b7270f41d60676a2f88cbcd/docs/architecture.md)
[^words-readme]: [Words README](https://github.com/pierrecomputer/pierre/blob/7451d26e6909d79d6a4611165d6694d11f9e9d2e/packages/words/README.md)
[^words-architecture]: [Words Architecture](https://github.com/pierrecomputer/pierre/blob/7451d26e6909d79d6a4611165d6694d11f9e9d2e/packages/words/ARCHITECTURE.md)
