---
type: Tool
title: "Shiki"
description: "TextMate 文法に基づくシンタックスハイライター"
resource: https://github.com/shikijs/shiki/tree/167a38fea19cfa92b760ba36e157589ca5801274
tags: [markdown, rendering]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-21T09:00:05Z }
sources:
  - id: shiki-readme
    resource: https://github.com/shikijs/shiki/blob/167a38fea19cfa92b760ba36e157589ca5801274/README.md
    title: "Shiki README"
    x-klevar-accessed: 2026-11-07
---

# Shiki

[TextMate 文法](https://macromates.com/manual/en/language_grammars)に基づくシンタックスハイライターである。[^shiki-readme]

## 正規表現エンジンと同梱言語の測定

Bun 1.5.0 と Shiki 4.7.0 で、klevar の実行ファイルを `bun build --compile --minify --format=esm --trim` に `--bytecode`（JIT）か `--aot` を足してビルドし、このリポジトリの docs を `klevar build docs` で出力する時間を darwin-arm64 で測った。時間はプロセスの起動から終了までで、1 回目を捨てた後の 5 回の中央値である。出力はどの組み合わせでも同じだった。

| ビルド | 正規表現エンジン | 時間 |
|---|---|---|
| JIT | WASM の [Oniguruma](https://github.com/kkos/oniguruma) | 0.13s |
| JIT | JavaScript | 0.20s |
| AOT | WASM の Oniguruma | 1.06s |
| AOT | JavaScript | 0.15s |

JavaScript の正規表現エンジンは文法の正規表現の変換に時間がかかり、JIT では Oniguruma より遅い。`--aot` で遅くなるのは Oniguruma を使うときだけで、JIT の約 8 倍になる。JavaScript のエンジンは AOT でも遅くならない。

JIT と `--trim` でビルドした実行ファイルは、Shiki が同梱する全言語（別名を含めて 371）を含めると 101.9MB、Web 向けの `shiki/bundle/web` の言語（別名を含めて 89）に絞ると 90.6MB だった。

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
