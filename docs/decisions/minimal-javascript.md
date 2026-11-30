---
type: Decision
title: "生成するサイトでは JavaScript を極力使わない"
description: "ページの操作は HTML と CSS で作り、JavaScript は Mermaid 図の描画と --serve の自動再読み込みだけに使う"
tags: [html, css]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
---

# 生成するサイトでは JavaScript を極力使わない

build が出力するページの操作は、HTML と CSS で作る。JavaScript は、[Mermaid](https://mermaid.js.org) 図を [Pele](../tools/pele.md) で描いて操作できるようにするスクリプトだけで、全ページで読み込む。`--serve` のときは自動再読み込みのスクリプトも埋め込む。

- モバイルのドロワーは [Popover API](../concepts/popover-api.md) で開閉する。
- 目次の現在位置は [`:target-current`](../concepts/scroll-target-group.md) で強調し、その横の線は [anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning) で引く。未対応のブラウザでは強調しない。
- サイドバーのフェードは [scroll-driven animations](../concepts/scroll-driven-animations.md) で付ける。
- デスクトップのサイドバーの折りたたみは checkbox と `:has()` で切り替える。ページを移動すると開いた状態に戻る。

## 退けた案

- ナビゲーションを 1 ファイルに分けて fetch で挿入する案。1000 ページ規模で出力が 73MB から 12MB に減ったが、JavaScript が増えるので取り消した。iframe も同じ理由で使わない。
- スクロール量に応じた進捗の円。JavaScript なしに描けたが、表示そのものが不要と判断した。

