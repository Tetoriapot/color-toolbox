import type { Metadata } from 'next';
import Link from 'next/link';
import PublicInfoLayout from '../public-info-layout';
import { absoluteSiteUrl } from '../site-config';

export const metadata: Metadata = {
  title: 'ライセンス',
  description: 'Color Toolboxのブラウザ利用、独自ソースコードの扱い、第三者ソフトウェアのライセンス通知です。',
  alternates: { canonical: absoluteSiteUrl('/licenses') },
};

const runtimePackages = [
  { name: 'Next.js', version: '16.2.12', license: 'MIT', href: 'https://github.com/vercel/next.js' },
  { name: 'React', version: '19.2.8', license: 'MIT', href: 'https://github.com/facebook/react' },
  { name: 'React DOM', version: '19.2.8', license: 'MIT', href: 'https://github.com/facebook/react' },
];

export default function LicensesPage() {
  return (
    <PublicInfoLayout eyebrow="USE & LICENSE" title="ライセンス" description="公開ツールの利用範囲と、ソースコード・第三者ソフトウェアの扱いをご案内します。">
      <section>
        <h2>ブラウザツールとしての利用</h2>
        <p>公開中のColor Toolboxは、インストールせずブラウザ上で個人利用・業務利用できます。カラーコード変換、抽出した色、作成したパレットやグラデーションなどの出力は、利用者自身の責任で制作物に利用できます。</p>
        <p>ブラウザツールを利用できることと、Color Toolboxの独自ソースコードを再利用できることは別です。詳しい利用条件は<Link href="/terms">利用条件</Link>をご確認ください。</p>
      </section>

      <section>
        <h2>独自ソースコード</h2>
        <p>このリポジトリの独自ソースコードには、オープンソースライセンスを付与していません。法令、GitHub利用規約、または権利者の明示的な許可で認められる場合を除き、独自ソースコードの再利用・改変・再配布を許諾するものではありません。</p>
      </section>

      <section>
        <h2>主要なランタイム依存</h2>
        <div className="license-table" role="table" aria-label="主要なランタイム依存ライセンス">
          {runtimePackages.map((item) => (
            <div role="row" key={`${item.name}-${item.version}`}>
              <span role="cell"><a href={item.href} rel="noreferrer">{item.name}</a></span>
              <code role="cell">{item.version}</code>
              <strong role="cell">{item.license}</strong>
            </div>
          ))}
        </div>
        <p><Link href="/third-party-notices.txt" download>著作権表示とライセンス全文をダウンロード</Link></p>
      </section>

      <section>
        <h2>ビルドツール</h2>
        <p>Vinext、Vite、TypeScriptなどの開発・ビルド用ソフトウェアも各ライセンスに従って使用しています。実際にブラウザへ配信される成果物と、開発環境だけで使うツールは分けて管理します。</p>
      </section>
    </PublicInfoLayout>
  );
}
