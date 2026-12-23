---
type: Tool
title: "kiso.css"
description: "日本語サイトを想定したリセット CSS"
resource: https://github.com/tak-dcxi/kiso.css/tree/1e3bbeb474780dc39e639e827583297725e8ab82
tags: [css, rendering]
generated: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:58:04Z }
sources:
  - id: kiso-readme
    resource: https://github.com/tak-dcxi/kiso.css/blob/1e3bbeb474780dc39e639e827583297725e8ab82/README.md
    title: "kiso.css README"
    x-klevar-accessed: 2026-12-23
  - id: kiso-stylesheet
    resource: https://github.com/tak-dcxi/kiso.css/blob/1e3bbeb474780dc39e639e827583297725e8ab82/kiso.css
    title: "kiso.css stylesheet"
    x-klevar-accessed: 2026-12-23
---

# kiso.css

日本語サイトを念頭に置いたリセット CSS で、`text-autospace` や `line-break: strict` などで日本語の組版を整える一方、見出しの `font-weight` のような有用な UA スタイルは消さない。[^kiso-readme] ほぼすべてのルールを `:where()` で包んで詳細度を 0 にしているので、利用側は `!important` や複雑なセレクターなしに上書きできる。[^kiso-readme]

## 既定のスタイル

- 閉じた popover に `display: none !important` を当てるので、popover の要素を閉じたまま表示するには `!important` で上書きする必要がある。`showModal()` や `show()` で開いた `<dialog popover>` は対象から外れる。[^kiso-stylesheet]
- ルート要素に `overflow-wrap: anywhere` を指定し、表のセルで元に戻す規則は持たない。[^kiso-stylesheet]
- `th` の `text-align` を unset するので、表の見出しの揃えは `align` 属性によらず、親要素の `text-align` を継ぐ。[^kiso-stylesheet]

[^kiso-readme]: [kiso.css README](https://github.com/tak-dcxi/kiso.css/blob/1e3bbeb474780dc39e639e827583297725e8ab82/README.md)
[^kiso-stylesheet]: [kiso.css stylesheet](https://github.com/tak-dcxi/kiso.css/blob/1e3bbeb474780dc39e639e827583297725e8ab82/kiso.css)
