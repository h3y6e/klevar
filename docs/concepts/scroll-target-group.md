---
type: Concept
title: "scroll-target-group と :target-current"
description: "ページ内リンクの集まりを scroll marker group にし、表示中の見出しのリンクを CSS だけで選ぶ"
resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-target-group
tags: [css, html]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: mdn-scroll-target-group
    resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-target-group
    title: "scroll-target-group - MDN"
    x-klevar-accessed: 2026-11-07
  - id: mdn-target-current
    resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:target-current
    title: ":target-current - MDN"
    x-klevar-accessed: 2026-11-07
---

# `scroll-target-group` と `:target-current`

`scroll-target-group: auto` は、要素を scroll marker group のコンテナにする CSS プロパティである。コンテナの中でフラグメント識別子を持つ `<a>` が scroll marker になり、いま表示されているスクロール先を指すリンクを強調できる。[^mdn-scroll-target-group] そのリンクは `:target-current` 疑似クラスで選べる。[^mdn-target-current] MDN はどちらも実験的機能として載せている。[^mdn-scroll-target-group][^mdn-target-current]

## klevar での使い方

ページ内の目次の `ul` に付け、表示中の見出しのリンクを強調する。広い画面では、このリンクの横に [CSS アンカー位置指定](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning) で同じ高さの線を引く。

[^mdn-scroll-target-group]: [scroll-target-group - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-target-group)
[^mdn-target-current]: [`:target-current` - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:target-current)
