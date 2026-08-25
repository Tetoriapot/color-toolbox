'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Intentionally avoid sending the error, DOM, localStorage, image names, or
    // project data to an external telemetry service.
    console.error('Color Toolbox route error', error.digest ?? 'no-digest');
  }, [error]);

  return (
    <main className="status-page">
      <div className="status-card">
        <p>RECOVERY</p>
        <h1>画面を表示できませんでした</h1>
        <span>作業データはブラウザに残っています。まず再試行し、解決しない場合はページを再読み込みしてください。</span>
        <div className="status-actions">
          <button type="button" className="primary-button" onClick={reset}>もう一度試す</button>
          <Link className="secondary-button" href="/contact">問題を報告する</Link>
        </div>
      </div>
    </main>
  );
}
