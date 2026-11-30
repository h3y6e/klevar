---
type: Tool
title: "kiso.css"
description: "日本語サイトを想定したリセット CSS。build が生成する CSS の最下層に置き、上書きは 1 か所だけにする"
resource: https://github.com/tak-dcxi/kiso.css/tree/ce37f4fd35ff5147f3e9208aa71dc28592b2a613
tags: [css, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: kiso-readme
    resource: https://github.com/tak-dcxi/kiso.css/blob/ce37f4fd35ff5147f3e9208aa71dc28592b2a613/README.md
    title: "kiso.css README"
    x-klevar-accessed: 2026-11-07
---

# kiso.css

日本語サイトを念頭に置いたリセット CSS で、`text-autospace` や `line-break: strict` などで日本語の組版を整える一方、見出しの `font-weight` のような有用な UA スタイルは消さない。[^kiso-readme] 全ルールを `:where()` で包んで詳細度を 0 にしているので、利用側は `!important` や複雑なセレクターなしに上書きできる。[^kiso-readme]

## klevar での使い方

build が生成する CSS の最下層に置き、site.css は kiso.css が値を決めていない部分（余白、配色、レイアウト）だけを書く。

上書きを残しているのは 1 か所である。kiso.css は閉じた popover に `display: none !important` を当てるので、デスクトップでサイドバー（モバイルではドロワーとして使う popover）を常に表示するために `display: flex !important` を指定している。

### 上書きしないもの

次は kiso.css の既定に従い、上書きしない。

- 表のセルの `overflow-wrap: normal`。英単語が途中で折り返されるのは kiso.css の既定どおりとした。
- `th[align]` の寄せ。kiso.css が `text-align` を unset するので、表の見出しは常に左寄せになる。
- 1.5 未満の `line-height`（サイドバー、見出し、目次）。

[^kiso-readme]: [kiso.css README](https://github.com/tak-dcxi/kiso.css/blob/ce37f4fd35ff5147f3e9208aa71dc28592b2a613/README.md)
