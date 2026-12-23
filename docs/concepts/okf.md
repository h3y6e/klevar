---
type: Concept
title: "Open Knowledge Format (OKF)"
x-klevar-synonyms: ["OKF", "Open Knowledge Format"]
description: "エージェントが書き続けるナレッジを、YAML frontmatter 付きの Markdown で表す形式"
resource: https://github.com/open-knowledge-format/open-knowledge-format
tags: [markdown]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-21T07:41:17Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: okf
    resource: https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md
    title: "Open Knowledge Format (OKF) v0.3"
    x-klevar-accessed: 2026-12-23
  - id: validate
    resource: https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/skills/okf-generate/scripts/validate.py
    title: "OKF validate.py"
    x-klevar-accessed: 2026-12-23
---

# Open Knowledge Format (OKF)

エージェントが書き続けるナレッジを、YAML frontmatter 付きの Markdown で表す形式である。常に必須のキーは `type` だけである。[^okf]

- 索引は `index.md` に置く。下位の `index.md` は frontmatter を持たず、バンドル直下の `index.md` だけが `okf_version` などのバンドルのメタデータを持つ。[^okf] GitHub はディレクトリを開いても `index.md` を表示しない。
- `sources` の各項目には `resource` が必須である。たどれない出典は、範囲を言葉で書いて `resource` にしてよい。[^okf]
- 独自のキーは `x-<producer>-<name>` の形が推奨されている。将来のバージョンで定義しないと約束しているのは、`x-` で始まるキーだけである。[^okf]
- 本文は GFM の表と脚注以外の拡張に依存しないよう求めている。[^okf]

公式リポジトリには、バンドルを検査するスクリプト `skills/okf-generate/scripts/validate.py` がある。`--strict` を付けると、警告だけでも終了コード 1 で終わる。[^validate]

[^okf]: [Open Knowledge Format (OKF) v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md)
[^validate]: [OKF validate.py](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/skills/okf-generate/scripts/validate.py)
