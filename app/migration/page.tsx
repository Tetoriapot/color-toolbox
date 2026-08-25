import type { Metadata } from 'next';
import Link from 'next/link';
import PublicInfoLayout from '../public-info-layout';
import { absoluteSiteUrl } from '../site-config';

export const metadata: Metadata = {
  title: '公開版へのデータ移行',
  description: 'localhostのColor Toolboxから公開版へ、JSONバックアップを使ってデータを移す手順です。',
  alternates: { canonical: absoluteSiteUrl('/migration') },
};

export default function MigrationPage() {
  return (
    <PublicInfoLayout eyebrow="DATA MIGRATION" title="ローカル版から公開版へ" description="ブラウザの保存領域はURLごとに分かれるため、JSONで安全に引き継ぎます。">
      <aside className="public-info-callout">
        <strong>自動では移行されません</strong>
        <p><code>http://localhost:3210</code> と公開版のHTTPS URLは別のオリジンです。同じブラウザでも保存データは共有されません。</p>
      </aside>

      <section>
        <h2>移行前：ローカル版でバックアップ</h2>
        <ol>
          <li>これまで使っていたPCでローカル版を開きます。</li>
          <li>右上の「データ」を開きます。</li>
          <li>「バックアップJSONを保存」を押します。</li>
          <li>ダウンロードされた <code>color-toolbox-project-日付.json</code> を安全な場所へ保管します。</li>
        </ol>
      </section>

      <section>
        <h2>公開版：JSONから復元</h2>
        <ol>
          <li><Link href="/?panel=data">公開版のデータ管理を開きます。</Link></li>
          <li>「JSONから復元」を押し、保存したファイルを選びます。</li>
          <li>件数と内容を確認して復元します。復元直前の公開版データも自動的にJSONへ退避されます。</li>
          <li>マイパレット、名前付きパレット、履歴、グラデーション、設定を確認します。</li>
        </ol>
      </section>

      <section>
        <h2>引き継がれないもの</h2>
        <p>読み込んだ画像ファイル、抽出中の画素、元に戻す履歴はバックアップ対象外です。必要な画像は別途保管してください。</p>
      </section>

      <section>
        <h2>安全上の注意</h2>
        <p>バックアップJSONにはパレット名やメモが平文で含まれます。メール添付や共有ストレージへ置く場合は、内容と共有範囲を確認してください。移行確認後もしばらく元のJSONを保管することをおすすめします。</p>
      </section>
    </PublicInfoLayout>
  );
}
