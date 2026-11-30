---
type: Tool
title: "Catppuccin"
description: "4 つのフレーバーを持つ配色パレットと、その用途を定めたスタイルガイド"
resource: https://github.com/catppuccin/catppuccin/tree/d09787dd98ca6fba08af5ef2ae94a7e09f17daca
tags: [css, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-11T10:38:56Z }
sources:
  - id: style-guide
    resource: https://github.com/catppuccin/catppuccin/blob/d09787dd98ca6fba08af5ef2ae94a7e09f17daca/docs/style-guide.md
    title: "Catppuccin Style Guide"
    x-klevar-accessed: 2026-11-07
---

# Catppuccin

配色パレットであり、フレーバーは Latte、Frappé、Macchiato、Mocha の 4 つである。[^style-guide] スタイルガイドが色ごとの用途を定めており、リンクは Blue、エラーは Red、アクティブな枠線は Lavender、選択範囲の背景は Overlay 2 の 20〜30% の不透明度である。ただし、可読性のためなら逸脱してよいとも述べている。[^style-guide]

## klevar での使い方

ライトに Latte、ダークに Mocha を使い、サイトの UI、[Shiki](shiki.md) のテーマ、[Pele](pele.md) の図の系列色をこのパレットで揃える。どこにどの色を使うかは [配色](../decisions/colors.md) を参照。

[^style-guide]: [Catppuccin Style Guide](https://github.com/catppuccin/catppuccin/blob/d09787dd98ca6fba08af5ef2ae94a7e09f17daca/docs/style-guide.md)
