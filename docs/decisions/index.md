# 設計判断

- [生成するサイトでは JavaScript を極力使わない](minimal-javascript.md) — ページの操作は HTML と CSS で作る
- [配色は無彩色に Catppuccin の Lavender と Blue を添える](colors.md) — Catppuccin の色は加工しない
- [画面幅ごとの 3 つのレイアウト](layouts.md) — 目次とサイドバーの出し方と、退けた案
- [脚注と sources を一本化して出典を表示する](footnotes-and-sources.md) — 脚注一覧を sources から作る
- [index.md・log.md・Tag・tags/・_klevar/・404.md を予約する](reserved-names.md) — OKF の予約ファイルと生成ページとの衝突を防ぐ
- [CLI の出力は英語、サイトと文書は日本語にする](japanese-ui.md) — 主な読み手で言語を決める
- [本文の解析は md4x に任せ、frontmatter は Bun.YAML で読む](markdown-parser.md) — md4x の拡張記法を仕様として受け入れる
- [OKF v0.3 に準拠する](okf.md) — 索引は index.md、出典は必ず resource を持ち、独自キーは x-klevar- で始める
- [wiki は klevar init で用意する](init.md) — page type は最初のページを書くときに足す
