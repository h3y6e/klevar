---
type: Decision
title: "配色は無彩色に Catppuccin の Lavender と Blue を添える"
description: "背景と本文は暖色寄りの無彩色、アクセントは Catppuccin の Lavender、リンクの下線は Blue。Catppuccin の色は加工しない"
tags: [css]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
---

# 配色は無彩色に Catppuccin の Lavender と Blue を添える

背景・パネル・本文は彩度のごく低い暖色寄りの無彩色にし、色を持つ要素には [Catppuccin](../tools/catppuccin.md) の Latte（ライト）と Mocha（ダーク）の色を使う。

- アクセント（サイドバーの現在ページ、目次の現在位置）は Lavender。
- リンクは文字を本文色のまま、下線を Blue にする。リンクの文字が青いのを避けたいという好みによる。リンク切れは文字を Red にする。
- `==mark==` は文字の下 4 割を Yellow（透過 45%）で塗り、蛍光ペンで線を引いたように見せる。
- 選択範囲、アラート、コードのハイライト、[Mermaid](https://mermaid.js.org) の系列色。

Catppuccin の色は加工しない。ライトの green・peach・teal・yellow・pink と Lavender は白文字とのコントラストが 4.5:1 に届かないが、暗くする補正は入れない。

例外は、ライトでアクセントを文字色にする箇所（サイドバーの現在ページ、目次の現在位置、ホバー）である。Lavender の文字は背景とのコントラストが 2.6〜3.1:1 しかないので、Lavender と色相を揃えて暗くしたサイト独自の色で 4.5:1 以上にする。ダークでは Lavender をそのまま使う。

