---
type: Decision
title: "wiki は klevar init で用意する"
description: "バンドルの index.md と AGENTS.md の wiki の節は klevar init が作り、page type は最初のページを書くときに ingest が足す"
tags: [cli]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T14:33:51Z }
---

# wiki は klevar init で用意する

`klevar init` は、`okf_version: "0.3"` と空の `## CONTEXT` を持つバンドル直下の `index.md` と、`AGENTS.md` の wiki の節を作る。既存のファイルは上書きせず、何度実行しても同じ結果になる。

page type は `init` では決めない。どの type が要るかは最初の出典を読むまで分からないので、`klevar-ingest` が初めてその type のページを書くときに、ディレクトリと `index.md` を作り、`AGENTS.md` に 1 行足す。
