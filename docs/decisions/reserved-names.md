---
type: Decision
title: "index.md・log.md・Tag・tags/・_klevar/・404.md を予約する"
description: "OKF の予約ファイルと、build が自前で生成するページと衝突する名前を予約し、lint で検出する"
tags: [markdown]
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-30T13:56:04Z }
---

# index.md・log.md・Tag・tags/・_klevar/・404.md を予約する

`index.md` と `log.md` は [OKF に合わせて](okf.md) 予約し、ページとして扱わない。下位の `index.md` と `log.md` が frontmatter を持つと、lint の `reserved-file-invalid` になる。klevar は `log.md` を使わない。

build はタグページ（`tags/` 以下、`type: Tag`）、`404.html`、アセットを置く `_klevar/` を生成する。バンドルが同じ名前を使うと出力が衝突するので、`type: Tag` と、`tags/`・`_klevar/` 以下のパス、`404.md` を予約し、lint で検出する。予約するパスの一覧は core に 1 つだけ置き、build は出力ファイルが実際に衝突したときだけ失敗する。

type とディレクトリの対応（`Concept` は `concepts/`）は予約ではなく、スキルの指示と lint の警告 `type-unlike-directory` で揃える。スキルの指示だけでは揃わないので、警告も出す。

