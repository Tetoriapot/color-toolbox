# GitHub Pages 公開手順

Color Toolboxは、通常のOpenAI Sites／localhost用ビルドとは別に、GitHub Pages向けの静的ビルドを持っています。Pagesでは`out/`だけを公開し、サーバーコードやローカル設定は公開しません。

## 初回設定

1. GitHubでリポジトリを作成し、このプロジェクトの`main`ブランチをpushします。
2. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にします。
3. **Settings → Secrets and variables → Actions → Variables** に次の項目を登録します。

   - `SITE_OPERATOR`: 公開ページに表示する運営者名

問い合わせ先はビルド設定で`https://tetoriapot.sakura.ne.jp/index.html`へ固定しています。

4. **Actions → Deploy GitHub Pages → Run workflow** を実行します。以後は`main`へのpushでも再公開されます。

通常のプロジェクトサイトは`https://<owner>.github.io/<repository>/`へ公開されます。`<owner>.github.io`という名前のリポジトリではアカウントサイトのルートへ公開されます。

## 任意のカスタムドメイン

GitHub Pages側でカスタムドメインを設定した場合は、Actions Variablesへ`SITE_URL`を追加するのではなく、workflowの`actions/configure-pages`が返す実URLをそのまま使用します。DNSとPages設定を確定してから再ビルドしてください。

## セキュリティと保存領域の制約

GitHub Pagesは任意のHTTPレスポンスヘッダーを設定できません。静的HTMLにはCSPを埋め込みますが、`frame-ancestors`、HSTS、`X-Content-Type-Options`などをOpenAI Sites版と同じようには強制できません。厳密なP0ヘッダー保証が必要な公開先には、既存のSites版を使用してください。

また、`owner.github.io/repository`形式のプロジェクトサイトは、同じGitHubアカウントの他のPagesサイトとオリジンを共有します。Color ToolboxのlocalStorageキーには固有の接頭辞がありますが、機密性が必要な場合は専用カスタムドメインを推奨します。

プロジェクトサイトの`robots.txt`は`/<repository>/robots.txt`へ生成されるため、`owner.github.io`のオリジン直下を制御できません。各ページのrobotsメタ情報とサイトマップは生成されますが、オリジン直下のrobots制御が必要なら、専用カスタムドメインまたはアカウントサイトを使用してください。

## ソースコードのライセンス

公開したブラウザツールは利用条件の範囲で個人・業務に利用できますが、これは独自ソースコードの再利用許諾ではありません。独自ソースコードにはオープンソースライセンスを付与していません。法令、GitHub利用規約、または権利者の明示的な許可で認められる場合を除き、独自ソースコードの再利用・改変・再配布を許諾するものではありません。第三者依存の通知は`public/third-party-notices.txt`にあります。
