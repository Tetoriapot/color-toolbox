import type { Metadata } from 'next';
import PublicInfoLayout from '../public-info-layout';

export const metadata: Metadata = {
  title: 'ライセンス',
  description: 'Color Toolboxで利用している主要な第三者ソフトウェアとライセンス通知です。',
  alternates: { canonical: '/licenses' },
};

const runtimePackages = [
  { name: 'Next.js', version: '16.2.12', license: 'MIT', href: 'https://github.com/vercel/next.js' },
  { name: 'React', version: '19.2.8', license: 'MIT', href: 'https://github.com/facebook/react' },
  { name: 'React DOM', version: '19.2.8', license: 'MIT', href: 'https://github.com/facebook/react' },
];

export default function LicensesPage() {
  return (
    <PublicInfoLayout eyebrow="OPEN SOURCE NOTICES" title="ライセンス" description="ブラウザへ配信される主要な第三者ソフトウェアの通知です。">
      <section>
        <h2>本サービスについて</h2>
        <p>Webサイトとして公開されていることは、Color Toolboxの独自ソースコードがオープンソースとして提供されていることを意味しません。第三者ソフトウェアには、それぞれのライセンス条件が適用されます。</p>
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
        <p><a href="/third-party-notices.txt" download>著作権表示とライセンス全文をダウンロード</a></p>
      </section>

      <section>
        <h2>ビルドツール</h2>
        <p>Vinext、Vite、TypeScriptなどの開発・ビルド用ソフトウェアも各ライセンスに従って使用しています。実際にブラウザへ配信される成果物と、開発環境だけで使うツールは分けて管理します。</p>
      </section>
    </PublicInfoLayout>
  );
}
