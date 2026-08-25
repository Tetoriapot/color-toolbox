'use client';

import { type ChangeEvent, useId, useMemo, useRef, useState } from 'react';
import type { StoredColor } from './project-data';
import {
  MAX_ASE_BYTES,
  MAX_GPL_BYTES,
  PaletteInteropError,
  exportAdobeAse,
  exportGimpPalette,
  exportScssVariables,
  exportTailwindTheme,
  importAdobeAse,
  importGimpPalette,
  type ImportedPalette,
} from './palette-interop';
import styles from './palette-interop-panel.module.css';

const MAX_APP_COLORS = 60;

type InteropFormat = 'tailwind' | 'scss' | 'gpl' | 'ase';
type NoticeState = { kind: 'info' | 'error'; message: string } | null;

type PreparedTextExport = {
  kind: 'text';
  text: string;
  warnings: string[];
  mimeType: string;
  extension: string;
};

type PreparedBinaryExport = {
  kind: 'binary';
  bytes: Uint8Array;
  warnings: string[];
  mimeType: string;
  extension: string;
};

type PreparedExport = PreparedTextExport | PreparedBinaryExport | {
  kind: 'empty' | 'error';
  message: string;
  warnings: string[];
};

export type PaletteInteropPanelProps = {
  items: readonly StoredColor[];
  paletteName?: string;
  onCopy: (text: string) => void;
  onImport: (imported: ImportedPalette, sourceLabel: string) => void;
  onNotify: (message: string) => void;
};

const FORMAT_LABELS: Record<InteropFormat, string> = {
  tailwind: 'Tailwind CSS v4',
  scss: 'SCSS Variables',
  gpl: 'GIMP Palette（.gpl）',
  ase: 'Adobe Swatch Exchange（.ase）',
};

function exportErrorMessage(error: unknown): string {
  if (error instanceof PaletteInteropError) return error.message;
  return 'パレットを書き出す準備ができませんでした。';
}

function importErrorMessage(error: unknown): string {
  if (error instanceof PaletteInteropError) return error.message;
  if (error instanceof DOMException && error.name === 'NotReadableError') {
    return 'ファイルを読み取れませんでした。ファイルの権限を確認してください。';
  }
  return 'ファイルを読み込めませんでした。GPLまたはASEファイルを確認してください。';
}

function safeFileBase(value: string): string {
  const cleaned = value
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/[. ]+$/g, '')
    .trim();
  return Array.from(cleaned).slice(0, 60).join('') || 'color-toolbox-palette';
}

function safeDisplayName(value: string): string {
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(cleaned).slice(0, 100).join('') || 'palette';
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PaletteInteropPanel({
  items,
  paletteName = 'マイパレット',
  onCopy,
  onImport,
  onNotify,
}: PaletteInteropPanelProps) {
  const [format, setFormat] = useState<InteropFormat>('tailwind');
  const [notice, setNotice] = useState<NoticeState>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importButtonRef = useRef<HTMLButtonElement>(null);
  const selectId = useId();
  const descriptionId = useId();
  const statusId = useId();

  const prepared = useMemo<PreparedExport>(() => {
    if (items.length === 0) {
      return { kind: 'empty', message: 'パレットに色を追加すると書き出せます。', warnings: [] };
    }
    try {
      const source = { name: paletteName, colors: items };
      if (format === 'ase') {
        const result = exportAdobeAse(source);
        return { kind: 'binary', ...result };
      }
      const result = format === 'tailwind'
        ? exportTailwindTheme(source)
        : format === 'scss'
          ? exportScssVariables(source)
          : exportGimpPalette(source);
      return { kind: 'text', ...result };
    } catch (error) {
      return { kind: 'error', message: exportErrorMessage(error), warnings: [] };
    }
  }, [format, items, paletteName]);

  const setMessage = (message: string, kind: 'info' | 'error', notify = false) => {
    setNotice({ kind, message });
    if (notify) onNotify(message);
  };

  const copyExport = () => {
    if (prepared.kind !== 'text') return;
    onCopy(prepared.text);
    setMessage(`${FORMAT_LABELS[format]}をコピーしました。`, 'info');
  };

  const downloadExport = () => {
    if (prepared.kind !== 'text' && prepared.kind !== 'binary') return;
    const base = safeFileBase(paletteName);
    const blob = prepared.kind === 'text'
      ? new Blob([prepared.text], { type: prepared.mimeType })
      : new Blob([new Uint8Array(prepared.bytes).buffer], { type: prepared.mimeType });
    downloadBlob(blob, `${base}.${prepared.extension}`);
    setMessage(`${FORMAT_LABELS[format]}を書き出しました。`, 'info', true);
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setNotice(null);
    try {
      const lowerName = file.name.toLocaleLowerCase('en-US');
      const isGpl = lowerName.endsWith('.gpl');
      const isAse = lowerName.endsWith('.ase');
      if (!isGpl && !isAse) {
        throw new PaletteInteropError('invalid-color', '読み込めるファイルは.gplまたは.aseのみです。');
      }
      const maximumBytes = isGpl ? MAX_GPL_BYTES : MAX_ASE_BYTES;
      if (file.size > maximumBytes) {
        const maximumLabel = isGpl ? '512 KB' : '2 MB';
        throw new PaletteInteropError('file-too-large', `${isGpl ? 'GPL' : 'ASE'}ファイルは${maximumLabel}までです。`);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const imported = isGpl ? importGimpPalette(bytes) : importAdobeAse(bytes);
      if (imported.colors.length > MAX_APP_COLORS) {
        throw new PaletteInteropError('too-many-colors', `このアプリに読み込めるカラーは${MAX_APP_COLORS}色までです（ファイル: ${imported.colors.length}色）。`);
      }
      const formatLabel = isGpl ? 'GPL' : 'ASE';
      importButtonRef.current?.focus();
      onImport(imported, `${formatLabel}「${safeDisplayName(file.name)}」`);
      const warning = imported.warnings[0] ? ` ${imported.warnings[0]}` : '';
      setMessage(`${formatLabel}の${imported.colors.length}色を検証しました。読み込み確認を開きます。${warning}`, 'info');
    } catch (error) {
      setMessage(importErrorMessage(error), 'error', true);
    } finally {
      input.value = '';
      setIsImporting(false);
    }
  };

  const unavailable = prepared.kind === 'empty' || prepared.kind === 'error';
  const warnings = prepared.warnings;

  return (
    <section className={`manager-section ${styles.interopSection}`} aria-labelledby={`${selectId}-heading`}>
      <div className="manager-title">
        <div>
          <h3 id={`${selectId}-heading`}>制作ツールとパレットを連携</h3>
          <p id={descriptionId}>Tailwind CSS v4・SCSSへ書き出し、GPL・ASEは読み込みと書き出しに対応します。</p>
        </div>
        <span className={styles.scopeBadge}>P2 INTEROP</span>
      </div>

      <div className={styles.capabilityList} aria-label="形式ごとの対応範囲">
        <span><b>Tailwind / SCSS</b> 書き出し</span>
        <span><b>GPL / ASE</b> 読み込み・書き出し</span>
        <span><b>読込上限</b> 60色</span>
      </div>

      <div className={styles.toolbar}>
        <label htmlFor={selectId}>書き出し形式</label>
        <select
          id={selectId}
          value={format}
          aria-describedby={descriptionId}
          onChange={(event) => {
            setFormat(event.target.value as InteropFormat);
            setNotice(null);
          }}
        >
          <option value="tailwind">Tailwind CSS v4（@theme）</option>
          <option value="scss">SCSS Variables</option>
          <option value="gpl">GIMP Palette（GPL）</option>
          <option value="ase">Adobe Swatch Exchange（ASE）</option>
        </select>
        {format !== 'ase' ? (
          <button type="button" className="secondary-button" disabled={prepared.kind !== 'text'} onClick={copyExport}>
            テキストをコピー
          </button>
        ) : null}
        <button type="button" className="primary-button inline" disabled={unavailable} onClick={downloadExport}>
          {format === 'ase' ? 'ASEを保存' : `${prepared.kind === 'text' ? prepared.extension.toUpperCase() : 'ファイル'}を保存`}
        </button>
      </div>

      {prepared.kind === 'text' ? (
        <pre className={styles.preview} tabIndex={0} aria-label={`${FORMAT_LABELS[format]}の書き出しプレビュー`}><code>{prepared.text}</code></pre>
      ) : prepared.kind === 'binary' ? (
        <div className={styles.binarySummary} role="group" aria-label="ASE書き出し内容">
          <span aria-hidden="true">ASE</span>
          <div><strong>Adobe Swatch Exchange 1.0</strong><small>{items.length}色・{prepared.bytes.byteLength.toLocaleString('ja-JP')} bytes</small></div>
          <p>バイナリ形式のためテキストプレビューはありません。Adobe対応アプリなどで開けます。</p>
        </div>
      ) : (
        <p className={styles.emptyPreview}>{prepared.message}</p>
      )}

      {warnings.length > 0 ? (
        <ul className={styles.warningList} aria-label="書き出し時の注意">
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      ) : null}

      <div className={styles.importArea}>
        <div>
          <strong>GPL / ASEを読み込む</strong>
          <p>内容と件数を検証してから読み込み確認へ進みます。GPLは512 KB、ASEは2 MBまでです。</p>
        </div>
        <button ref={importButtonRef} type="button" className="secondary-button" aria-disabled={isImporting} onClick={() => { if (!isImporting) fileInputRef.current?.click(); }}>
          {isImporting ? '検証中…' : 'ファイルを選択'}
        </button>
        <input
          ref={fileInputRef}
          className={styles.visuallyHidden}
          type="file"
          accept=".gpl,.ase"
          aria-label="GPLまたはASEパレットファイルを選択"
          tabIndex={-1}
          onChange={importFile}
        />
      </div>

      <p className={styles.alphaNote}>透明度はTailwind / SCSSではHEX8で保持します。GPL / ASEには透明度チャンネルがないため、書き出し・読み込みとも不透明色になります。</p>
      <div
        id={statusId}
        className={`${styles.status} ${notice?.kind === 'error' ? styles.statusError : ''}`}
        role={notice?.kind === 'error' ? 'alert' : 'status'}
        aria-live={notice?.kind === 'error' ? 'assertive' : 'polite'}
        aria-atomic="true"
      >
        {notice?.message ?? ''}
      </div>
    </section>
  );
}
