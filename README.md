# klevar

[OKF v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md) 形式で書いた出典付きの [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) を検査し、静的サイトとしてビルドする CLI

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/overview-dark.svg">
  <img src=".github/assets/overview-light.svg" alt="人が選んだ出典をエージェントが klevar の Agent Skills で読み、klevar lint を通して OKF の Markdown にまとめ、klevar build でサイトにする流れ">
</picture>

## インストール

```sh
mise use packslip:github.com/h3y6e/klevar
mise skills sync   # 同じバージョンの Agent Skills をリンクする
```

## 使い方

```sh
klevar init            # docs/ と AGENTS.md の wiki の節を用意する
klevar lint            # docs/ を検査する
klevar build           # docs/ を _site/ にビルドする
klevar build --serve   # プレビューサーバーを起動する
```

## GitHub Pages

```yaml
# .github/workflows/pages.yml
name: pages
on:
  push:
    branches: [main]
concurrency:
  group: ${{ github.workflow }}
  cancel-in-progress: false
permissions: {}
jobs:
  deploy:
    runs-on: ubuntu-slim
    timeout-minutes: 10
    permissions:
      contents: read
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deploy.outputs.page_url }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: jdx/mise-action@924e7c586e33d7d4bae9c14e26c5d22e2beb6e78 # v5.3.0
        with:
          cache: false
      - run: klevar lint
      - run: klevar build
      - uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0
        with:
          path: _site
      - id: deploy
        uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```

## 開発

設計判断は [`docs/`](docs/) にあります。`docs/` 自体も klevar で検査・ビルドする wiki です。

```sh
mise install
bun install
bun test
bun check
bun fmt
mise run okf
mise run build
mise run dist [target...]
```
