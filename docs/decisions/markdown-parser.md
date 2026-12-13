---
type: Decision
title: "本文の解析は md4x に任せ、frontmatter は Bun.YAML で読む"
description: "md4x の拡張記法は klevar の仕様として受け入れる。frontmatter は不正な YAML を検出できる Bun.YAML で読む"
tags: [markdown]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: md4x-readme
    resource: https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md
    title: "md4x README"
    x-klevar-accessed: 2026-11-10
  - id: words-readme
    resource: https://github.com/pierrecomputer/pierre/blob/b049b9ee1c074351a57af3815024dfe504224bbf/packages/words/README.md
    title: "Words README"
    x-klevar-accessed: 2026-11-19
  - id: words-architecture
    resource: https://github.com/pierrecomputer/pierre/blob/b049b9ee1c074351a57af3815024dfe504224bbf/packages/words/ARCHITECTURE.md
    title: "Words Architecture"
    x-klevar-accessed: 2026-11-19
---

# 本文の解析は md4x に任せ、frontmatter は Bun.YAML で読む

本文の Markdown は [md4x](../tools/md4x.md) の `parseAST` で解析し、md4x が解釈する記法をそのまま klevar の仕様とする。md4x は [GFM](https://github.github.com/gfm/) に加えて、数式、脚注、`==mark==`、インライン属性、MDC（[Comark](https://comark.dev)）のコンポーネントを解釈し、これらを無効にする設定はない。[^md4x-readme] そのため `:target-current` のような識別子は、行末や空白、句読点、`]` の前に書くとコンポーネントとして解釈されて消える。バッククォートで囲んで避ける。

klevar はコンポーネントに部品を割り当てない。将来割り当てる場合も、build に独自コードを足さず、部品の定義を `packages/` の別パッケージに切り出す。部品のないコンポーネントは build で中身だけになるか消えるので、lint は本文のコンポーネントを `component-unrendered` のエラーにする。

frontmatter の `title` と `description` は、本文と同じ記法の問題を持ち込まないよう、Markdown として解釈せずに書いたとおり表示する。

## lint と build で解析を共有する

lint は build と同じ core の関数で本文を AST にし、数式と [Mermaid](https://mermaid.js.org) も同じ関数で検査する。lint が独自のスキャナーで md4x の解釈を真似ると、MDC のような箇所で lint を通っても build の結果が違ってしまう。

md4x の AST には元の文書での位置がないので、lint の診断はファイル単位にし、メッセージに問題の文字列か frontmatter の行を含める。PR の行ごとの注釈とエディタでの移動はできなくなるが、wiki のページは短く、主な書き手のエージェントはメッセージの文字列で場所を探せる。

## 退けた案

- 解析後に拡張記法を文字に戻す案。md4x が記法を増やすたびに追いかけることになり、`{#id}` のように元の文字列を復元できないものもある。
- [markdown-it](https://github.com/markdown-it/markdown-it)。1004 ページの解析は md4x の 46ms に対し 95ms で、速さは問題にならなかった。しかし GFM の拡張はプラグインの寄せ集めで GitHub と完全には一致せず、AST への変換と 5〜6 個のプラグインの保守が要る。
- [micromark](https://github.com/micromark/micromark)（[mdast](https://github.com/syntax-tree/mdast)）。GFM の仕様に最も忠実だが、同じ解析に 1273ms かかった。
- [Bun.markdown](https://bun.com/docs/runtime/markdown)。脚注とアラートに対応していない。
- [@pierre/words](https://github.com/pierrecomputer/pierre/tree/b049b9ee1c074351a57af3815024dfe504224bbf/packages/words)。[CommonMark](https://commonmark.org) と GFM だけを解釈するので拡張記法の問題は起きないが、[^words-readme] 構文木を作らず HTML か ANSI を直接書き出すので、[^words-architecture] lint が同じ解析結果を読めない。アラートにも対応していない。

## frontmatter を md4x で読まない理由

md4x の YAML パーサーは不正な YAML でもエラーを出さず、値を変えて返す。たとえば `title: Foo: bar` は `{"title":"Foo"}` になり、lint の `frontmatter-invalid` が書き間違いを検出できない。そこで frontmatter は lint と build のどちらも [`Bun.YAML`](https://bun.com/docs/runtime/yaml) で読む。正しい YAML では、1004 ページすべてで両者の結果が一致し、速さもほぼ同じだった。

[^md4x-readme]: [md4x README](https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md)
[^words-readme]: [Words README](https://github.com/pierrecomputer/pierre/blob/b049b9ee1c074351a57af3815024dfe504224bbf/packages/words/README.md)
[^words-architecture]: [Words Architecture](https://github.com/pierrecomputer/pierre/blob/b049b9ee1c074351a57af3815024dfe504224bbf/packages/words/ARCHITECTURE.md)
