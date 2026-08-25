'use client';

import { type KeyboardEvent } from 'react';
import Link from 'next/link';

export type StorageCategory = { label: string; detail: string; count: string };

type PrivacyDataDrawerProps = {
  version: string;
  storageBytes: number;
  categories: StorageCategory[];
  onClose: () => void;
  onBackup: () => void;
  onRestore: () => void;
  onReset: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

export default function PrivacyDataDrawer({ version, storageBytes, categories, onClose, onBackup, onRestore, onReset, onKeyDown }: PrivacyDataDrawerProps) {
  return (
    <aside id="privacy-data-panel" className="updates-drawer data-drawer" role="dialog" aria-modal="true" aria-labelledby="privacy-data-title" aria-describedby="privacy-data-description" onKeyDown={onKeyDown}>
      <header className="updates-header">
        <div><p>PRIVACY &amp; DATA</p><h2 id="privacy-data-title">データ管理</h2><span id="privacy-data-description">保存場所、通信、バックアップをこの画面で確認できます。</span></div>
        <button type="button" autoFocus onClick={onClose} aria-label="データ管理を閉じる">×</button>
      </header>
      <div className="updates-scroll data-drawer-scroll">
        <section className="data-status-card is-private"><span aria-hidden="true">●</span><div><h3>画像と作業データはブラウザ内で処理</h3><p>Color Toolboxの機能として、読み込んだ画像・パレット・名前・メモを外部サーバーへ送信しません。サイト表示の通信と、配信基盤の安全運用ログは別に発生します。広告、アクセス解析、追跡Cookieは使用しません。</p></div></section>

        <section className="data-section">
          <div className="data-section-heading"><div><p>STORAGE</p><h3>ブラウザに保存中のデータ</h3></div><strong>概算 {formatBytes(storageBytes)}</strong></div>
          <div className="storage-category-list">{categories.map((category) => <article key={category.label}><div><h4>{category.label}</h4><p>{category.detail}</p></div><b>{category.count}</b></article>)}</div>
          <p className="data-footnote">保存先は、この公開URLを開いたブラウザの localStorage です。本アプリは保存期限を設けませんが、ブラウザ設定、容量管理、プライベートモード終了などで失われる場合があります。画像ファイル、抽出中の画素、元に戻す履歴は保存せず、再読み込みで破棄されます。</p>
        </section>

        <section className="data-section">
          <div className="data-section-heading"><div><p>BACKUP</p><h3>プロジェクトのバックアップと復元</h3></div></div>
          <p className="data-section-copy">マイパレット、履歴、お気に入り、名前付きパレット、グラデーション、各ツール設定をバージョン付きJSONにまとめます。JSONは暗号化されず、名前やメモも含むため共有先に注意してください。</p>
          <div className="data-action-grid"><button type="button" className="primary-button" onClick={onBackup}>バックアップJSONを保存</button><button type="button" className="secondary-button" onClick={onRestore}>JSONから復元</button></div>
          <p className="data-footnote">URLやブラウザごとに保存領域が分かれます。別の環境でも作業を続ける場合は、移動前にバックアップJSONを保存し、移動先で復元してください。</p>
        </section>

        <section className="data-section">
          <div className="data-section-heading"><div><p>RETENTION</p><h3>データを初期状態へ戻す</h3></div></div>
          <p className="data-section-copy">Color Toolbox が保存したユーザーデータと、メモリ上の画像・操作履歴だけを消去し、スターター5色へ戻します。ダウンロード済みファイルや同じブラウザの別サイトのデータには触れません。</p>
          <button type="button" className="danger-button data-reset-button" onClick={onReset}>すべてのユーザーデータを消去</button>
        </section>

        <section className="data-section license-section">
          <div className="data-section-heading"><div><p>ABOUT</p><h3>バージョンとライセンス</h3></div><strong>v{version}</strong></div>
          <p className="data-section-copy">Color Toolbox WEB EDITION。公開中のブラウザツールは利用条件の範囲で使えますが、独自ソースコードにはオープンソースライセンスを付与していません。第三者ソフトウェアには各ライセンスが適用されます。</p>
          <nav className="data-policy-links" aria-label="公開サイトの方針">
            <Link href="/privacy">プライバシー</Link>
            <Link href="/terms">利用条件</Link>
            <Link href="/licenses">ライセンス</Link>
            <Link href="/contact">お問い合わせ</Link>
          </nav>
        </section>
      </div>
    </aside>
  );
}
