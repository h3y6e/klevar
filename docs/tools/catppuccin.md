---
type: Tool
title: "Catppuccin"
description: "4 つのフレーバーを持つ配色パレットと、その用途を定めたスタイルガイド。Latte のアクセント色のコントラスト比も記録する"
resource: https://github.com/catppuccin/catppuccin/tree/d09787dd98ca6fba08af5ef2ae94a7e09f17daca
tags: [css, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-21T07:51:25Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: style-guide
    resource: https://github.com/catppuccin/catppuccin/blob/d09787dd98ca6fba08af5ef2ae94a7e09f17daca/docs/style-guide.md
    title: "Catppuccin Style Guide"
    x-klevar-accessed: 2026-12-23
  - id: palette
    resource: https://github.com/catppuccin/palette/blob/07d02aa110ef9eb7e7427afca5c73ba9cf7f8ebd/palette.json
    title: "Catppuccin palette.json"
    x-klevar-accessed: 2026-12-23
---

# Catppuccin

配色パレットであり、フレーバーは Latte、Frappé、Macchiato、Mocha の 4 つである。[^style-guide] スタイルガイドが色ごとの用途を定めており、リンクは Blue、エラーは Red、アクティブな枠線は Lavender、選択範囲の背景は Overlay 2 の 20〜30% の不透明度である。ただし、可読性のためなら逸脱してよいとも述べている。[^style-guide]

## Latte のコントラスト比

Latte のアクセント色と、白（`#ffffff`）および Latte の Base（`#eff1f5`）とのコントラスト比を、色の値[^palette]から WCAG 2 の式で計算した。白との比が 4.5:1 に届くのは Mauve、Red、Blue だけで、Base と比べると Blue も 4.34:1 に下がる。

| 色 | 値 | 白 | Base |
| --- | --- | ---: | ---: |
| Rosewater | `#dc8a78` | 2.64 | 2.34 |
| Flamingo | `#dd7878` | 2.99 | 2.64 |
| Pink | `#ea76cb` | 2.64 | 2.34 |
| Mauve | `#8839ef` | 5.41 | 4.79 |
| Red | `#d20f39` | 5.43 | 4.80 |
| Maroon | `#e64553` | 3.93 | 3.48 |
| Peach | `#fe640b` | 2.98 | 2.64 |
| Yellow | `#df8e1d` | 2.62 | 2.31 |
| Green | `#40a02b` | 3.34 | 2.96 |
| Teal | `#179299` | 3.74 | 3.31 |
| Sky | `#04a5e5` | 2.79 | 2.47 |
| Sapphire | `#209fb5` | 3.14 | 2.78 |
| Blue | `#1e66f5` | 4.91 | 4.34 |
| Lavender | `#7287fd` | 3.18 | 2.81 |

[^style-guide]: [Catppuccin Style Guide](https://github.com/catppuccin/catppuccin/blob/d09787dd98ca6fba08af5ef2ae94a7e09f17daca/docs/style-guide.md)
[^palette]: [Catppuccin palette.json](https://github.com/catppuccin/palette/blob/07d02aa110ef9eb7e7427afca5c73ba9cf7f8ebd/palette.json)
