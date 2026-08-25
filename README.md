# Color Toolbox

カラーコード変換、画像からの色抽出、ランダムパレット、画像カラーピッカー、グラデーション作成をまとめたブラウザツールです。画像解析とパレット保存はブラウザ内で行います。

公開版は[Color Toolbox](https://tetoriapot.github.io/color-toolbox/)から、インストールせず個人・業務で利用できます。利用条件の範囲で、変換値・配色・パレット・グラデーション等の出力を制作物に利用できます。

## ローカル起動

Windowsでは`start-local.cmd`を実行すると、`http://localhost:3210/`で本番ビルドを起動できます。停止は`stop-local.cmd`です。

## 公開先

- OpenAI Sites：Vinext／Cloudflare Worker版
- GitHub Pages：Next.js静的エクスポート版

GitHub Pagesの設定は[GITHUB_PAGES.md](GITHUB_PAGES.md)を参照してください。

## 検証

`pnpm test`、`pnpm lint`、`pnpm typecheck`で公開前検証を実行できます。

## ライセンス

第三者ソフトウェアの通知は`public/third-party-notices.txt`にあります。このリポジトリの独自ソースコードには、オープンソースライセンスを付与していません。公開ブラウザツールの利用はソースコードの再利用許諾ではありません。法令、GitHub利用規約、または権利者の明示的な許可で認められる場合を除き、独自ソースコードの再利用・改変・再配布を許諾するものではありません。

お問い合わせ先は[Tetoriapot公式サイト](https://tetoriapot.sakura.ne.jp/index.html)です。
