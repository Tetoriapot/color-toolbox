import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="status-page">
      <div className="status-card">
        <p>404</p>
        <h1>ページが見つかりません</h1>
        <span>URLが変更されたか、ページが存在しません。保存済みの色やパレットは削除されません。</span>
        <Link className="primary-button" href="/">Color Toolboxへ戻る</Link>
      </div>
    </main>
  );
}
