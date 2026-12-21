---
type: Tool
title: "Shiki"
description: "TextMate 文法に基づくシンタックスハイライター"
resource: https://github.com/shikijs/shiki/tree/167a38fea19cfa92b760ba36e157589ca5801274
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-21T07:51:25Z }
sources:
  - id: shiki-readme
    resource: https://github.com/shikijs/shiki/blob/167a38fea19cfa92b760ba36e157589ca5801274/README.md
    title: "Shiki README"
    x-klevar-accessed: 2026-11-07
---

# Shiki

[TextMate 文法](https://macromates.com/manual/en/language_grammars)に基づくシンタックスハイライターである。[^shiki-readme]

## 正規表現エンジンと同梱言語の測定

JavaScript の正規表現エンジンは文法の正規表現の変換に時間がかかり、このリポジトリの docs の build は、JavaScript のエンジンで 702ms、WASM の [Oniguruma](https://github.com/kkos/oniguruma) で 153ms だった（出力は同じ）。

Shiki が同梱する全言語（別名を含む）を klevar の実行ファイルに含めると、言語を絞った場合の 104MB に対して 117MB になった。

## 描画例

````md
```ts
export function greet(name: string): string {
  return `Hello, ${name}`;
}
```
````

```ts
export function greet(name: string): string {
  return `Hello, ${name}`;
}
```

言語を書かないコードブロックは、着色せずにそのまま出す。

````md
```
plain text
```
````

```
plain text
```

[^shiki-readme]: [Shiki README](https://github.com/shikijs/shiki/blob/167a38fea19cfa92b760ba36e157589ca5801274/README.md)
