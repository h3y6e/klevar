---
type: Tool
title: "Temml"
description: "LaTeX を MathML Core に変換する軽量ライブラリ。数式の描画と検査に使う"
resource: https://github.com/ronkok/Temml/tree/4ffdf0e56577c426375d0b2818f8895edb5e5030
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: temml-readme
    resource: https://github.com/ronkok/Temml/blob/4ffdf0e56577c426375d0b2818f8895edb5e5030/README.md
    title: "Temml README"
    x-klevar-accessed: 2026-11-07
---

# Temml

LaTeX を [MathML Core](https://w3c.github.io/mathml-core/) に変換する軽量な JavaScript のユーティリティである。[^temml-readme] システムフォントも使えるが、Chromium ではその描画にバグがあるので、[Latin Modern](https://www.gust.org.pl/projects/e-foundry/latin-modern) のほうが適している。[^temml-readme]

## klevar での使い方

core が数式を MathML にする。変換できない式は lint では `math-invalid` になり、build では元の式のままコードとして表示する。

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

[^temml-readme]: [Temml README](https://github.com/ronkok/Temml/blob/4ffdf0e56577c426375d0b2818f8895edb5e5030/README.md)
