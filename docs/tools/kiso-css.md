---
type: Tool
title: "kiso.css"
description: "日本語サイトを想定したリセット CSS"
resource: https://github.com/tak-dcxi/kiso.css/tree/ce37f4fd35ff5147f3e9208aa71dc28592b2a613
tags: [css, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-21T07:51:25Z }
sources:
  - id: kiso-readme
    resource: https://github.com/tak-dcxi/kiso.css/blob/ce37f4fd35ff5147f3e9208aa71dc28592b2a613/README.md
    title: "kiso.css README"
    x-klevar-accessed: 2026-11-07
---

# kiso.css

日本語サイトを念頭に置いたリセット CSS で、`text-autospace` や `line-break: strict` などで日本語の組版を整える一方、見出しの `font-weight` のような有用な UA スタイルは消さない。[^kiso-readme] 全ルールを `:where()` で包んで詳細度を 0 にしているので、利用側は `!important` や複雑なセレクターなしに上書きできる。[^kiso-readme]

## 既定のスタイル

- 閉じた popover に `display: none !important` を当てるので、popover の要素を閉じたまま表示するには `!important` で上書きする必要がある。
- 表のセルの `overflow-wrap` を `normal` にする。
- `th[align]` の `text-align` を unset するので、表の見出しは `align` 属性によらず左寄せになる。

[^kiso-readme]: [kiso.css README](https://github.com/tak-dcxi/kiso.css/blob/ce37f4fd35ff5147f3e9208aa71dc28592b2a613/README.md)
