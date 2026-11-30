---
type: Decision
title: "CLI の出力は英語、サイトと文書は日本語にする"
description: "文言の言語は主な読み手で決める。エージェントが読む CLI の出力とスキルは英語、人が読むサイトの UI・README・docs・テスト名は日本語"
tags: [cli, html]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
---

# CLI の出力は英語、サイトと文書は日本語にする

文言の言語は主な読み手で決める。

- CLI の出力すべて（エラー、lint の診断、ヘルプ、`--serve` のログ）と、エージェント向けのスキル（`skills/`）は英語にする。CLI の出力を読むのは主にエージェントであり、英語なら [gunshi](https://github.com/kazupon/gunshi) が出す `USAGE` などの文字列とも揃う。
- サイトの UI、README、docs、テスト名は日本語にする。klevar は日本語の wiki だけを対象にし、ページの言語は常に `ja` にする。

