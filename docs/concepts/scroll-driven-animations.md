---
type: Concept
title: "スクロール駆動アニメーション"
x-klevar-synonyms: ["scroll-driven animations"]
description: "animation-timeline と animation-range で、アニメーションの進行をスクロール位置に結びつける CSS"
resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations
tags: [css]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: mdn-sda
    resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations
    title: "CSS scroll-driven animations - MDN"
    x-klevar-accessed: 2026-12-23
  - id: mdn-animation-timeline
    resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timeline
    title: "animation-timeline - MDN"
    x-klevar-accessed: 2026-12-23
  - id: mdn-animation-range
    resource: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-range
    title: "animation-range - MDN"
    x-klevar-accessed: 2026-12-23
---

# スクロール駆動アニメーション

アニメーションの進行を、時間ではなくスクロール位置に結びつける CSS の仕組みである。[^mdn-sda] `animation-timeline` に `scroll()` を指定すると、ルート要素、最も近いスクローラー、要素自身のいずれかのスクロールの進行がタイムラインになる。[^mdn-animation-timeline] `animation-range` は、タイムライン上でアニメーションが始まる位置と終わる位置を指定する。[^mdn-animation-range]

[^mdn-sda]: [CSS scroll-driven animations - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations)
[^mdn-animation-timeline]: [animation-timeline - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timeline)
[^mdn-animation-range]: [animation-range - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-range)
