---
type: Tool
title: "AEL (Agentic Engineering Language)"
x-klevar-synonyms: ["AEL", "Agentic Engineering Language"]
description: "リポジトリの意図、アーキテクチャ、振る舞い、設計の理由を型付きのエンティティで書き、コードに結びつけて検査する言語"
resource: https://ael.sh/
tags: [agents, specification]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-28T07:20:18Z }
verified: { by: claude-code/claude-opus-5-6, at: 2026-12-23T08:53:22Z }
sources:
  - id: ael-home
    resource: https://ael.sh/
    title: "AEL: The Agentic Engineering Language"
    x-klevar-accessed: 2026-12-28
  - id: ael-docs
    resource: https://ael.sh/docs/
    title: "AEL docs: Agentic Engineering Language"
    x-klevar-accessed: 2026-12-28
---

# AEL (Agentic Engineering Language)

リポジトリの意図、アーキテクチャ、振る舞い、設計の理由を、機械で検査できる形で表す、Apache-2.0 のオープンソースの言語である。[^ael-home] 記述は `.ael/` に置き、その主張をソースファイル、シンボル、`@ael-label` のブロック、テストに結びつける。[^ael-docs] 設計を構造のない Markdown に書く慣習に対しては、コードに結びつかないので古くなっても気づかれないと批判している。[^ael-home]

## 記録するもの

1 つの事実を、短い `statement` を持つ 1 つの型付きエンティティで表す。[^ael-home] コアのエンティティは 4 つの面に分かれる。[^ael-home]

| 面 | 扱うもの | エンティティ |
| --- | --- | --- |
| Intent | 目標と保証 | Requirement、Constraint、Invariant、Measure |
| Architecture | 境界と状態 | Component、Interface、State |
| Behavior | 操作、流れ、設定 | Operation、Flow、Config |
| Reasoning | 設計の理由 | Decision、Tradeoff、Assumption |

エンティティどうしは `ref.component("ingest")` のような型付きの参照でつながる。Operation は `satisfies` で Requirement を、`preserves` で Invariant を指す。Component は、直接やり取りしてはならない Component を `forbids` に、その根拠の Decision とともに挙げる。Decision は `rationale` と、退けた案とその理由を並べる `rejected_alternatives` を持つ。[^ael-docs]

## コードとの結びつけと検査

`ael.impl` の `Bind` は、エンティティを、それが所有するファイルの glob、AST のシンボル、`@ael-label` で区切った節、それを検証するテスト（`verified_by`）に結びつける。テストで確かめられていない部分は、理由とともに `unverified` に書ける。[^ael-docs] 結びつけたシンボルのシグネチャ、テスト、`@ael-label` の節はハッシュとして `.ael/ael.pins` に記録され、コードとずれると `ael check` が失敗する。[^ael-docs] 0.3.0 のドキュメントはこのファイルを `ael.pins` と呼び、トップページは旧名の `ael.lock` のまま、所有の glob もハッシュの対象に挙げている。[^ael-home] 所有の glob だけを結びつけた仕様は、`ael.pins` がなくても 0.3.0 の `ael check --strict` を通る（このリポジトリでの観測）。

`ael check` はオフラインで、LLM を呼ばずに動く。たとえば `forbids` に反する import は `arch/forbidden-dep` のエラーになり、根拠の Decision の `statement` と `rationale` が添えて出力される。エージェントは編集の前に、`ael contract <file>` でそのファイルにかかる規則を読む。[^ael-docs] ソースは言語パックが LSP なしに解析し、Rust、TypeScript と JavaScript、C に対応する。Go と Python は実験的な扱いである。[^ael-docs]

検査を差し込む場所は 3 つある。[^ael-home]

- Claude Code のフックは、編集のたびに `ael check` を実行する。
- Git の pre-commit フックはコミットごとに検査し、`.ael/` の変更を読み取り専用の仕様への違反として止める。人が承認したときだけ通る。承認のコマンドは、トップページでは `git -c ael.architect=true commit`、0.3.0 のドキュメントでは `git -c ael.allowSpecEdit=true commit` である。[^ael-docs]
- CI では `ael diff --fail-on-breaking` が、仕様の破壊的な変更を含む PR のマージを止める。

## 形式

`.ael/` は [KCL](https://www.kcl-lang.io) で書き、`import ael` などでスキーマを読み込む。[^ael-docs] スキーマは層に分かれ、各層は下の層だけを import する。[^ael-home]

- base: 全エンティティが共有するフィールドと、型付きの参照の構築子
- コア（`ael`）: 4 つの面のエンティティ
- 変更（`ael.change`）: `.ael/changes/` に置く、複数の PR にわたる移行、非推奨化、範囲を絞った規則の免除
- 結びつけ（`ael.impl`）
- ドメインパック（`packs.security` など）: `kcl.mod` で有効にする
- 拡張（`.ael/ext/*.k`）: リポジトリ独自にコアの種類を派生させ、コンパイル時の検査規則を持たせる

仕様は Markdown や JSON として読めるほか、ブラウザの Workbench（`ael serve`）でも読める。[^ael-home] `ael setup` はリポジトリ直下に `.ael/kcl.mod` を作り、エージェント向けのスキルを入れる。既存のコードベースでは、同梱のスキルがコード、Git の履歴、テストからモデルを起こし、`ael scan` と `ael vet` が所有関係と意図しない結合を洗い出す。[^ael-docs]

## klevar との関係

AEL はリポジトリ自身の設計を記述してコードに結びつけるのに対し、klevar の wiki はコードの外について調べたことをコードとは別に蓄えるので、両者の対象は重ならない。

[^ael-home]: [AEL: The Agentic Engineering Language](https://ael.sh/)
[^ael-docs]: [AEL docs: Agentic Engineering Language](https://ael.sh/docs/)
