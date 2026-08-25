import Link from 'next/link';

type PublicSiteFooterProps = {
  className?: string;
};

export default function PublicSiteFooter({ className = '' }: PublicSiteFooterProps) {
  return (
    <footer className={`site-footer ${className}`.trim()}>
      <p><strong>Color Toolbox</strong><span>画像とパレットはブラウザ内で処理・保存します。</span></p>
      <nav aria-label="サイト情報">
        <Link href="/migration">公開版への移行</Link>
        <Link href="/privacy">プライバシー</Link>
        <Link href="/terms">利用条件</Link>
        <Link href="/licenses">ライセンス</Link>
        <Link href="/contact">お問い合わせ</Link>
      </nav>
    </footer>
  );
}
