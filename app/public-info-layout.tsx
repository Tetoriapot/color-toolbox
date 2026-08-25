import Link from 'next/link';
import type { ReactNode } from 'react';
import PublicSiteFooter from './public-site-footer';

type PublicInfoLayoutProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export default function PublicInfoLayout({ eyebrow, title, description, children }: PublicInfoLayoutProps) {
  return (
    <div className="public-info-shell">
      <header className="public-info-header">
        <Link className="brand" href="/" aria-label="Color Toolboxへ戻る">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>Color Toolbox</span>
          <small>WEB</small>
        </Link>
        <Link className="public-info-back" href="/">ツールへ戻る</Link>
      </header>
      <main className="public-info-main">
        <header className="public-info-hero">
          <p>{eyebrow}</p>
          <h1>{title}</h1>
          <span>{description}</span>
        </header>
        <div className="public-info-content">{children}</div>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
