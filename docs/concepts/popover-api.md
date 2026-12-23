---
type: Concept
title: "Popover API"
description: "popover 属性と popovertarget で、JavaScript なしに最前面の非モーダル要素を開閉する仕組み"
resource: https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
tags: [html, css]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: mdn-popover
    resource: https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
    title: "Popover API - MDN"
    x-klevar-accessed: 2026-12-23
  - id: mdn-popover-using
    resource: https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using
    title: "Using the popover API - MDN"
    x-klevar-accessed: 2026-12-23
---

# Popover API

他のコンテンツの上に非モーダルのポップオーバーを表示する標準の仕組みで、HTML 属性でも JavaScript でも制御できる。[^mdn-popover] `popover` 属性が要素をポップオーバーにし、`popovertarget` を持つ `<button>` がその要素の `id` を指して開閉する。`popovertargetaction` で `show`、`hide`、`toggle` を選び、表示中のポップオーバーには `:popover-open` が一致する。[^mdn-popover] 値なしの `popover` は `popover="auto"` と同じで、外側のクリックや Esc キーで閉じる。[^mdn-popover-using]

[^mdn-popover]: [Popover API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)
[^mdn-popover-using]: [Using the popover API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using)
