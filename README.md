# Color Toolbox

カラーコード変換、画像からの色抽出、ランダムパレット、画像カラーピッカー、グラデーション作成をまとめたブラウザツールです。画像解析とパレット保存はブラウザ内で行います。

## ローカル起動

Windowsでは`start-local.cmd`を実行すると、`http://localhost:3210/`で本番ビルドを起動できます。停止は`stop-local.cmd`です。

## 公開先

- OpenAI Sites：Vinext／Cloudflare Worker版
- GitHub Pages：Next.js静的エクスポート版

GitHub Pagesの設定は[GITHUB_PAGES.md](GITHUB_PAGES.md)を参照してください。

## 検証

`pnpm test`、`pnpm lint`、`pnpm typecheck`で公開前検証を実行できます。

## ライセンス

第三者ソフトウェアの通知は`public/third-party-notices.txt`にあります。このリポジトリの独自ソースコードには、現時点でオープンソースライセンスを付与していません。
