import type { Metadata } from 'next';
import PublicInfoLayout from '../public-info-layout';
import { absoluteSiteUrl, SITE_CONFIG } from '../site-config';

export const metadata: Metadata = {
  title: 'お問い合わせ',
  description: 'Color Toolboxへの不具合、アクセシビリティ、セキュリティに関する連絡先です。',
  alternates: { canonical: absoluteSiteUrl('/contact') },
};

export default function ContactPage() {
  return (
    <PublicInfoLayout eyebrow="CONTACT" title="お問い合わせ" description="内容に応じた確認情報と、安全な報告方法をご案内します。">
      <section>
        <h2>連絡先</h2>
        {SITE_CONFIG.contactUrl ? (
          <p><a className="public-info-contact" href={SITE_CONFIG.contactUrl} rel="noreferrer">{SITE_CONFIG.contactLabel}</a></p>
        ) : (
          <aside className="public-info-callout is-warning"><strong>公開用の連絡先は未設定です</strong><p>全体公開ビルドは、この連絡先が設定されるまで失敗するよう保護されています。</p></aside>
        )}
        <p>運営者：{SITE_CONFIG.operator}</p>
      </section>

      <section>
        <h2>不具合・アクセシビリティ</h2>
        <p>発生した機能、操作手順、OS、ブラウザ名とバージョン、Color Toolboxのバージョンをお知らせください。画像、パレット、メモ、バックアップJSONは自動送信されません。</p>
      </section>

      <section>
        <h2>セキュリティ報告</h2>
        <p>脆弱性の再現に必要な最小限の情報だけを送ってください。第三者の個人情報、実在する秘密画像、認証情報、localStorageの内容は添付しないでください。公開前に修正期間を設けられるよう、最初は非公開の連絡をお願いします。</p>
      </section>
    </PublicInfoLayout>
  );
}
