import type { Metadata } from 'next';
import PublicInfoLayout from '../public-info-layout';
import { absoluteSiteUrl, POLICY_UPDATED_AT, SITE_CONFIG } from '../site-config';

export const metadata: Metadata = {
  title: 'プライバシーポリシー',
  description: 'Color Toolboxで扱う画像、ブラウザ保存データ、公開サイトの通信について説明します。',
  alternates: { canonical: absoluteSiteUrl('/privacy') },
};

export default function PrivacyPage() {
  return (
    <PublicInfoLayout eyebrow="PRIVACY POLICY" title="プライバシーポリシー" description="端末内のデータと、サイト配信時の通信を分けて説明します。">
      <section>
        <h2>1. 適用範囲と運営者</h2>
        <p>このポリシーは、Color Toolbox（以下「本サービス」）の利用に適用されます。運営者は {SITE_CONFIG.operator} です。</p>
        <dl className="public-info-facts">
          <div><dt>制定・最終更新</dt><dd><time dateTime={POLICY_UPDATED_AT}>2026年8月25日</time></dd></div>
          <div><dt>アクセス解析・広告</dt><dd>使用していません</dd></div>
          <div><dt>アプリ独自のCookie</dt><dd>使用していません</dd></div>
        </dl>
      </section>

      <section>
        <h2>2. 画像の取扱い</h2>
        <p>本サービスのコードは、読み込んだ画像ファイル、ファイル名、抽出中の画素を本サービスのサーバーへ送信しません。画像の読込み、色抽出、画像ピッカーはブラウザ内で実行します。HEICはブラウザが標準対応している場合に限り読み込めます。</p>
        <p>画像と操作履歴は永続保存せず、画像の置換・削除またはページの再読み込みで破棄されます。ブラウザ拡張機能、端末上の別ソフトウェア、利用者自身による共有までを本サービスが制御・保証するものではありません。</p>
      </section>

      <section>
        <h2>3. ブラウザに保存するデータ</h2>
        <p>マイパレット、最近使った色、名前付きパレット、グラデーション、ツール設定を、このサイトのオリジンに属する <code>localStorage</code> へ保存します。パレット名やメモには個人情報・秘密情報を入力しないでください。</p>
        <p>自動削除期限はありませんが、ブラウザ設定、容量整理、プライベートモード終了、端末故障などで失われる場合があります。データ管理画面から削除またはJSONバックアップができます。ダウンロードしたJSONは暗号化されていないため、安全な場所で管理してください。</p>
      </section>

      <section>
        <h2>4. サイト配信時の通信</h2>
        <p>利用時には、ページ、JavaScript、CSS、画像などを公開サーバーから取得する通信が発生します。本サービスは外部API、広告、行動分析、セッション録画を組み込んでいません。</p>
        <p>ホスティングおよび配信基盤は、配信、安全確保、不正利用対策、障害調査のため、IPアドレス、User-Agent、アクセス日時、リクエスト先などの技術情報を処理する場合があります。本サービスの運営者は、これらを利用者の画像・パレット内容と結び付ける機能を実装していません。基盤側の取扱いには提供者のポリシーが適用されます。</p>
      </section>

      <section>
        <h2>5. 第三者提供・委託・国外処理</h2>
        <p>本サービスのアプリ機能から画像やパレットを第三者へ販売・提供することはありません。サイト配信に必要な範囲で、{SITE_CONFIG.hostingProviderName}およびその配信基盤が技術情報を処理する場合があります。基盤側の取扱いは<a href={SITE_CONFIG.hostingPrivacyUrl} rel="noreferrer">{SITE_CONFIG.hostingProviderName}のプライバシーポリシー</a>も確認してください。提供者や処理地域が変わる場合は、このページを更新します。</p>
        {SITE_CONFIG.hostingProviderName === 'GitHub Pages' && SITE_CONFIG.basePath ? (
          <p>GitHub Pagesのプロジェクトサイトは、同じアカウントの他のPagesサイトと <code>github.io</code> オリジンを共有します。この構成では、同一オリジン上の別サイトからブラウザ保存データへアクセスできる可能性があるため、機密性が必要な利用では専用カスタムドメインを使用してください。</p>
        ) : null}
      </section>

      <section>
        <h2>6. 確認・削除・お問い合わせ</h2>
        <p>ブラウザ保存データはデータ管理画面で確認・削除できます。サーバー側の利用者アカウントやクラウド保存領域はありません。ポリシーに関するお問い合わせは、<a href={SITE_CONFIG.contactUrl || absoluteSiteUrl('/contact')}>{SITE_CONFIG.contactLabel}</a>へお願いします。</p>
      </section>

      <section>
        <h2>7. 変更</h2>
        <p>取扱うデータや外部サービスを変更する場合は、変更前にこのページと更新情報を改定します。重要な変更では、ツール画面内でも分かるように案内します。</p>
      </section>
    </PublicInfoLayout>
  );
}
