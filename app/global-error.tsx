'use client';

import './globals.css';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ja">
      <body>
        <main className="status-page">
          <div className="status-card">
            <p>SAFE RECOVERY</p>
            <h1>Color Toolboxを読み込めませんでした</h1>
            <span>入力した画像やパレットを外部へ送信することなく、画面の再構築を試みます。</span>
            <button type="button" onClick={reset}>再試行する</button>
          </div>
        </main>
      </body>
    </html>
  );
}
