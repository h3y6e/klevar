---
type: Tool
title: "Shiki"
description: "TextMate 文法に基づくシンタックスハイライター。Oniguruma エンジンと同梱の全言語で、コードブロックを build 時に着色する"
resource: https://github.com/shikijs/shiki/tree/167a38fea19cfa92b760ba36e157589ca5801274
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
sources:
  - id: shiki-readme
    resource: https://github.com/shikijs/shiki/blob/167a38fea19cfa92b760ba36e157589ca5801274/README.md
    title: "Shiki README"
    x-klevar-accessed: 2026-11-07
---

# Shiki

[TextMate 文法](https://macromates.com/manual/en/language_grammars)に基づくシンタックスハイライターである。[^shiki-readme]

## klevar での使い方

正規表現エンジンには、JavaScript のエンジンではなく WASM の [Oniguruma](https://github.com/kkos/oniguruma) を使う。JavaScript のエンジンは文法の正規表現の変換に時間がかかり、このリポジトリの docs の build は、JavaScript のエンジンで 702ms、Oniguruma で 153ms だった（出力は同じ）。

対応言語は、手で選んだ一覧を持たず、Shiki が同梱する全言語（別名を含む）にする。lint の `code-language-unknown` も同じ一覧で判定するので、lint を通った言語はすべて build でハイライトされる。代わりに、実行ファイルは言語を絞った場合の 104MB に対して 117MB になる。build ではページが使う言語の文法だけを読み込む。

テーマは [Catppuccin](catppuccin.md) の Latte と Mocha で、1 つの HTML をライトとダークの両方に対応させる。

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
