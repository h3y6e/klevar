---
type: Tool
title: "Pele"
description: "Mermaid 図を SVG にする、依存のない同期的なレンダラー"
resource: https://github.com/obsidianmd/pele/tree/8aff183be57021b533f319a29341a529be934b08
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: pele-readme
    resource: https://github.com/obsidianmd/pele/blob/8aff183be57021b533f319a29341a529be934b08/README.md
    title: "Pele README"
    x-klevar-accessed: 2026-11-07
---

# Pele

[Mermaid](https://mermaid.js.org) の図を SVG にする、小さく同期的で実行時の依存がないレンダラーで、Mermaid に組み込みの全図種に対応する。[^pele-readme] 色は `--pele-bg` や `--pele-series-1`〜`--pele-series-8` などの CSS 変数で指定するので、テーマが変わっても再描画せずに追従する。[^pele-readme] ブラウザでは `mount()` が要素に描画し、コンテナの幅にレイアウトを合わせる。[^pele-readme]

## klevar での使い方

core が `mermaid` コードブロックを SVG にし、ページでは `pele/global` が図を描き直して操作できるようにする。描画できないブロックは lint で `mermaid-invalid` になり、build では通常のコードブロックとして出す。色は [Catppuccin](catppuccin.md) から割り当てる。

## 描画例

````md
```mermaid
flowchart LR
  A[Markdown] --> B[md4x]
  B --> C{ノード}
  C -->|コード| D[Shiki]
  C -->|数式| E[Temml]
  C -->|mermaid| F[Pele]
```
````

```mermaid
flowchart LR
  A[Markdown] --> B[md4x]
  B --> C{ノード}
  C -->|コード| D[Shiki]
  C -->|数式| E[Temml]
  C -->|mermaid| F[Pele]
```

````md
```mermaid
sequenceDiagram
  participant L as lint
  participant C as core
  L->>C: parse(text)
  C-->>L: frontmatter, nodes
```
````

```mermaid
sequenceDiagram
  participant L as lint
  participant C as core
  L->>C: parse(text)
  C-->>L: frontmatter, nodes
```

[^pele-readme]: [Pele README](https://github.com/obsidianmd/pele/blob/8aff183be57021b533f319a29341a529be934b08/README.md)
