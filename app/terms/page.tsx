import type { Metadata } from 'next';
import PublicInfoLayout from '../public-info-layout';
import { absoluteSiteUrl, POLICY_UPDATED_AT, SITE_CONFIG } from '../site-config';

export const metadata: Metadata = {
  title: '利用条件',
  description: 'Color Toolboxの利用条件と、色・画像・保存データに関する注意事項です。',
  alternates: { canonical: absoluteSiteUrl('/terms') },
};

export default function TermsPage() {
  return (
    <PublicInfoLayout eyebrow="TERMS OF USE" title="利用条件" description="安全に使うための範囲と、出力・保存に関する注意事項です。">
      <section>
        <h2>1. 適用と同意</h2>
        <p>この利用条件は、{SITE_CONFIG.operator} が提供するColor Toolboxの利用に適用されます。本サービスを利用した時点で、この条件に同意したものとします。</p>
        <p className="public-info-date">制定・最終更新：<time dateTime={POLICY_UPDATED_AT}>2026年8月25日</time></p>
      </section>

      <section>
        <h2>2. 利用できること</h2>
        <p>本サービスは、インストール不要のブラウザツールとして、カラーコード変換、画像からの色抽出、パレット・グラデーション作成、制作ツール向け形式の入出力を提供します。個人利用・業務利用を問わず、適法な目的で利用できます。</p>
        <p>本サービスを使って得たカラーコード、配色、パレット、グラデーション、CSS等の出力は、利用者自身の責任で制作物に利用できます。</p>
      </section>

      <section>
        <h2>3. 入力する画像・データ</h2>
        <p>利用者は、読み込む画像やデータを利用・加工するために必要な権利または許可を持っているものとします。第三者の著作権、商標権、プライバシーその他の権利を侵害する利用は禁止します。</p>
      </section>

      <section>
        <h2>4. 出力と色の見え方</h2>
        <p>変換値、コントラスト判定、色覚特性プレビュー、抽出色は制作支援のための参考情報です。ディスプレイ、ブラウザ、色空間、照明、印刷条件などにより実際の色は異なります。</p>
        <p>重要なブランド管理、印刷入稿、アクセシビリティ適合の最終判断では、対象環境と正式な基準を使って別途確認してください。本サービスのAA・AAA表示は、入力した前景色と背景色のコントラスト計算結果であり、サイト全体のWCAG適合を保証しません。</p>
      </section>

      <section>
        <h2>5. 保存とバックアップ</h2>
        <p>プロジェクトデータは利用中のブラウザに保存され、サーバーには同期されません。端末変更、利用URLの変更、ブラウザデータ削除の前に、利用者自身でJSONバックアップを保存してください。データ消失に備えた管理は利用者の責任となります。</p>
      </section>

      <section>
        <h2>6. 禁止事項</h2>
        <ul>
          <li>法令または第三者の権利を侵害する行為</li>
          <li>本サービスや配信基盤へ過度な負荷を与える行為</li>
          <li>脆弱性の悪用、アクセス制御の回避、他者の利用妨害</li>
          <li>本サービスとの提携・公認関係を誤認させる行為</li>
        </ul>
      </section>

      <section>
        <h2>7. 提供の変更・停止と責任</h2>
        <p>安全確保、保守、障害、法令対応などのため、予告なく機能を変更・停止する場合があります。本サービスは現状有姿で提供し、特定目的への適合性や常時利用可能であることを保証しません。ただし、適用法令上制限できない責任まで排除するものではありません。</p>
      </section>

      <section>
        <h2>8. 知的財産と準拠法</h2>
        <p>利用者が保有する入力データの権利は利用者に残ります。本サービスの名称、画面、文章、独自コード等の権利は各権利者に帰属します。独自ソースコードにはオープンソースライセンスを付与しておらず、本サービスの利用によって、法令、GitHub利用規約、または権利者の明示的な許可を超える再利用・改変・再配布を許諾するものではありません。第三者ソフトウェアには各ライセンスが適用されます。この条件は日本法を準拠法とします。</p>
      </section>

      <section>
        <h2>9. お問い合わせ</h2>
        <p><a href={SITE_CONFIG.contactUrl || absoluteSiteUrl('/contact')}>{SITE_CONFIG.contactLabel}</a>へご連絡ください。脆弱性の報告では、実在する画像・パレット・バックアップ内容などの秘密情報を添付しないでください。</p>
      </section>
    </PublicInfoLayout>
  );
}
