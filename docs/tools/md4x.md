---
type: Tool
title: "md4x"
description: "WASM 版の Markdown パーサー。本文を AST にして HTML 生成の入力にする"
resource: https://github.com/unjs/md4x/tree/adc9733320f3e994261c8851dedefb76dabed74d
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: md4x-readme
    resource: https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md
    title: "md4x README"
    x-klevar-accessed: 2026-11-07
---

# md4x

[mity/md4c](https://github.com/mity/md4c) を基にした、高速で小さい Markdown のパーサー兼レンダラーである。[^md4x-readme] [CommonMark](https://commonmark.org) に準拠し、[GFM](https://github.github.com/gfm/) のテーブル・タスクリスト・取り消し線・自動リンク・アラートに加えて、LaTeX 数式、脚注、インライン属性を扱う。[^md4x-readme] `parseAST` は [Comark](https://comark.dev) の AST を返し、`md4x/standalone` は WASM を埋め込んだ単体で動く ES モジュールである。[^md4x-readme]

## klevar での使い方

core が本文を `parseAST` で AST にし、build と lint が同じ AST を使う。数式は [Temml](temml.md)、コードブロックは [Shiki](shiki.md)、`mermaid` ブロックは [Pele](pele.md) に渡す。理由は [本文の解析は md4x に任せる](../decisions/markdown-parser.md) を参照。

## 描画例

### インライン

```md
**太字**、*斜体*、~~取り消し線~~、`code`、==mark==、
[ページへのリンク](shiki.md)、[外部へのリンク](https://example.com)
```

**太字**、*斜体*、~~取り消し線~~、`code`、==mark==、
[ページへのリンク](shiki.md)、[外部へのリンク](https://example.com)

URL をそのまま書くと、前が空白か行頭のときだけリンクになる。日本語の直後に続けて書くと文字列のまま残るので、空白を入れるか `<…>` で囲む。

```md
- 空白を入れる https://example.com
- 句読点に続ける、https://example.com
- 山括弧で囲む<https://example.com>
```

- 空白を入れる https://example.com
- 句読点に続ける、https://example.com
- 山括弧で囲む<https://example.com>

### リスト

```md
- 項目
  - 入れ子の項目
- [x] 済んだタスク
- [ ] 残っているタスク

1. 番号付きの項目
2. 次の項目
```

- 項目
  - 入れ子の項目
- [x] 済んだタスク
- [ ] 残っているタスク

1. 番号付きの項目
2. 次の項目

### 表

```md
| 左寄せ | 中央 | 右寄せ |
| :--- | :---: | ---: |
| a | b | 1 |
| `code` | **太字** | 10 |
```

| 左寄せ | 中央 | 右寄せ |
| :--- | :---: | ---: |
| a | b | 1 |
| `code` | **太字** | 10 |

### 画像

```md
![klevar と書かれた紫の角丸の長方形](md4x-example.svg)
```

![klevar と書かれた紫の角丸の長方形](md4x-example.svg)

### 引用と区切り線

```md
> 引用した文章
>
> 2 段落目

---
```

> 引用した文章
>
> 2 段落目

---

### アラート

```md
> [!NOTE]
> 補足

> [!TIP]
> ヒント

> [!IMPORTANT]
> 重要

> [!WARNING]
> 警告

> [!CAUTION]
> 注意
```

> [!NOTE]
> 補足

> [!TIP]
> ヒント

> [!IMPORTANT]
> 重要

> [!WARNING]
> 警告

> [!CAUTION]
> 注意

### 拡張記法

`{…}` の属性は、直前の要素に付く。

```md
[属性付きのリンク](shiki.md){title="Shiki のページ"}
```

[属性付きのリンク](shiki.md){title="Shiki のページ"}

MDC のコンポーネントには klevar が部品を割り当てていないので、`:badge[新着]` や `:target-current` と書くと中身だけが出るか、何も出ない。lint はこれを `component-unrendered` のエラーにする。

脚注と、ページ末尾の「出典」の描画は、このページ自身の脚注で確認できる。

[^md4x-readme]: [md4x README](https://github.com/unjs/md4x/blob/adc9733320f3e994261c8851dedefb76dabed74d/README.md)
