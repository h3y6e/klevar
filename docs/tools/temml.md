---
type: Tool
title: "Temml"
description: "LaTeX を MathML Core に変換する軽量ライブラリ"
resource: https://github.com/ronkok/Temml/tree/abf3a71247c3b7a7469f533da7025c5dfa6b7056
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: temml-readme
    resource: https://github.com/ronkok/Temml/blob/abf3a71247c3b7a7469f533da7025c5dfa6b7056/README.md
    title: "Temml README"
    x-klevar-accessed: 2026-12-23
---

# Temml

LaTeX を [MathML Core](https://w3c.github.io/mathml-core/) に変換する軽量な JavaScript のユーティリティである。[^temml-readme] システムフォントも使えるが、Chromium ではその描画にバグがあるので、[Latin Modern](https://www.gust.org.pl/projects/e-foundry/latin-modern) のほうが適している。[^temml-readme]

## 描画例

```md
インラインの $e^{i\pi} + 1 = 0$ と、ディスプレイの数式:

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$
```

インラインの $e^{i\pi} + 1 = 0$ と、ディスプレイの数式:

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

[^temml-readme]: [Temml README](https://github.com/ronkok/Temml/blob/abf3a71247c3b7a7469f533da7025c5dfa6b7056/README.md)
