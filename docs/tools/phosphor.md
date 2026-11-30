---
type: Tool
title: "Phosphor Icons"
description: "ウェイト別の SVG を配布するアイコンセット。サイトのアイコンはすべてここから取り、build 時に埋め込む"
resource: https://github.com/phosphor-icons/core/tree/fe23e2534cdb7bec24bd8e6bd99b3676bcf0d54f
tags: [rendering, html]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: phosphor-readme
    resource: https://github.com/phosphor-icons/core/blob/fe23e2534cdb7bec24bd8e6bd99b3676bcf0d54f/README.md
    title: "@phosphor-icons/core README"
    x-klevar-accessed: 2026-11-07
---

# Phosphor Icons

`@phosphor-icons/core` は、Phosphor Icons の SVG をウェイト別に収めたパッケージである。[^phosphor-readme]

## klevar での使い方

SVG を手で描いたり CSS の擬似要素で図形を描いたりせず、アイコンはすべて Phosphor から取る。build 時に HTML へ埋め込むので、外部への読み込みは発生しない。

太さは、ボタンを regular、アラートの見出しのアイコンを bold にする。

[^phosphor-readme]: [@phosphor-icons/core README](https://github.com/phosphor-icons/core/blob/fe23e2534cdb7bec24bd8e6bd99b3676bcf0d54f/README.md)
