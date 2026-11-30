---
type: Decision
title: "OKF v0.3 に準拠する"
description: "バンドルを OKF v0.3 の形式にする。索引は index.md、出典は必ず resource を持ち、独自キーは x-klevar- で始める"
tags: [markdown]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: okf
    resource: https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md
    title: "Open Knowledge Format (OKF) v0.3"
    x-klevar-accessed: 2026-11-30
---

# OKF v0.3 に準拠する

klevar が検査・ビルドするバンドルは、[OKF](https://github.com/open-knowledge-format/open-knowledge-format) v0.3 に準拠させる。OKF は、エージェントが書き続けるナレッジを YAML frontmatter 付きの Markdown で表す形式で、常に必須のキーは `type` だけである。[^okf]

- 索引は OKF の `index.md` にする。下位の `index.md` は frontmatter を持たず、バンドル直下の `index.md` だけが `okf_version` などのバンドルのメタデータを持つ。[^okf] 代わりに、GitHub でディレクトリを開いても索引は表示されない。
- `sources` の各項目には `resource` が必須である。OKF は、たどれない出典を範囲の記述として `resource` に書くことを認めているので、[^okf] URI のない出典は言葉で書く。build は、`resource` が URL かバンドル内に実在するファイルのときだけリンクにする。

- klevar 独自のキー（出典を読んだ日の `x-klevar-accessed`）は、OKF が推奨する `x-<producer>-<name>` の形にする。OKF が将来のバージョンで定義しないと約束しているのは、`x-` で始まるキーだけである。[^okf]

準拠しているかは、OKF の公式リポジトリの検査スクリプト（`skills/okf-generate/scripts/validate.py`）を `--strict` で CI から実行して確かめる（`mise run okf`）。

OKF の推奨から外れるのは、本文で [GFM](https://github.github.com/gfm/) の表と脚注以外の拡張（アラート、数式、[Mermaid](https://mermaid.js.org)）を使う点だけである。OKF はほかの拡張に依存しないよう求めているが、[^okf] どれも GitHub がそのまま描画する。

[^okf]: [Open Knowledge Format (OKF) v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md)
