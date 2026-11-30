---
type: Decision
title: "脚注と sources を一本化して出典を表示する"
description: "ページには脚注と frontmatter の sources の両方を書き、build は脚注一覧を sources から作る"
tags: [markdown]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
---

# 脚注と sources を一本化して出典を表示する

本文の主張には `sources[].id` をラベルにした脚注を付け、出典の詳細は frontmatter の `sources` に持たせる。脚注は GitHub 上でもそのまま読めるので、klevar がなくても出典が分かるよう両方を残す。

build は脚注一覧を、脚注定義の本文ではなく `sources` から作る。どこからも引用されない出典は、番号を付けずに一覧の末尾に置く。`sources` を脚注と別に表示すると、出典が 2 か所に出てしまう。

二重に書くと食い違いうるので、lint の `footnote-source-unknown`、`footnote-resource-mismatch`、`source-unused` で検出する。

