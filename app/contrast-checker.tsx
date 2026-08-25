'use client';

import { useId, useMemo, useState } from 'react';
import {
  type Color,
  type ColorVisionMode,
  findAccessibleColor,
  formatHex,
  formatRgb,
  getContrastRatio,
  parseColor,
  simulateColorVision,
} from './color-utils';

type ContrastCheckerProps = {
  onAdd: (color: Color) => void;
  onCopy: (text: string, color?: Color) => void;
};

const INITIAL_FOREGROUND = parseColor('#263449')!.color;
const INITIAL_BACKGROUND = parseColor('#FFFFFF')!.color;
const VISION_LABELS: Record<ColorVisionMode, string> = {
  none: '通常表示',
  protanopia: '1型色覚（赤系）',
  deuteranopia: '2型色覚（緑系）',
  tritanopia: '3型色覚（青系）',
};

type ColorFieldProps = {
  label: string;
  color: Color;
  draft: string;
  onChange: (color: Color) => void;
  onDraftChange: (value: string) => void;
};

function ColorField({ label, color, draft, onChange, onDraftChange }: ColorFieldProps) {
  const id = useId();
  const validDraft = Boolean(parseColor(draft));
  const applyDraft = (value: string) => {
    onDraftChange(value);
    const parsed = parseColor(value);
    if (parsed) onChange({ ...parsed.color, a: 1 });
  };
  return (
    <div className="contrast-color-field" role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`}>{label}</span>
      <div>
        <input type="color" aria-label={`${label}をカラーピッカーで選ぶ`} value={formatHex(color, 'never')} onChange={(event) => { const next = parseColor(event.target.value)!.color; onChange(next); onDraftChange(formatHex(next, 'never')); }} />
        <input value={draft} spellCheck={false} aria-label={`${label}のカラーコード`} aria-invalid={!validDraft} aria-describedby={!validDraft ? `${id}-error` : undefined} onChange={(event) => applyDraft(event.target.value)} onBlur={() => onDraftChange(formatHex(color, 'never'))} />
      </div>
      {!validDraft && <small className="contrast-field-error" id={`${id}-error`} role="alert">認識できるカラーコードを入力してください。</small>}
    </div>
  );
}

function ResultBadge({ label, pass }: { label: string; pass: boolean }) {
  return <div className={pass ? 'contrast-badge pass' : 'contrast-badge fail'}><span>{label}</span><strong>{pass ? '合格' : '不合格'}</strong></div>;
}

export default function ContrastChecker({ onAdd, onCopy }: ContrastCheckerProps) {
  const [foreground, setForeground] = useState(INITIAL_FOREGROUND);
  const [background, setBackground] = useState(INITIAL_BACKGROUND);
  const [foregroundDraft, setForegroundDraft] = useState(formatHex(INITIAL_FOREGROUND, 'never'));
  const [backgroundDraft, setBackgroundDraft] = useState(formatHex(INITIAL_BACKGROUND, 'never'));
  const [visionMode, setVisionMode] = useState<ColorVisionMode>('none');
  const ratio = getContrastRatio(foreground, background);
  const simulatedForeground = simulateColorVision(foreground, visionMode);
  const simulatedBackground = simulateColorVision(background, visionMode);
  const simulatedRatio = getContrastRatio(simulatedForeground, simulatedBackground);
  const foregroundSuggestion = useMemo(() => findAccessibleColor(foreground, background, 4.5), [background, foreground]);
  const backgroundSuggestion = useMemo(() => findAccessibleColor(background, foreground, 4.5), [background, foreground]);
  const formatRatio = (value: number) => `${(Math.floor(value * 100) / 100).toFixed(2)} : 1`;
  const ratioText = formatRatio(ratio);
  const swapColors = () => {
    setForeground(background);
    setForegroundDraft(formatHex(background, 'never'));
    setBackground(foreground);
    setBackgroundDraft(formatHex(foreground, 'never'));
  };
  const applyForegroundSuggestion = () => {
    setForeground(foregroundSuggestion);
    setForegroundDraft(formatHex(foregroundSuggestion, 'never'));
  };
  const applyBackgroundSuggestion = () => {
    setBackground(backgroundSuggestion);
    setBackgroundDraft(formatHex(backgroundSuggestion, 'never'));
  };

  return (
    <section className="panel contrast-checker" aria-labelledby="contrast-title">
      <div className="contrast-heading">
        <div><p>WCAG CONTRAST</p><h2 id="contrast-title">文字と背景の読みやすさを確認</h2><span>AA・AAA判定と色覚特性の簡易プレビューを表示します。大きな文字は19px以上の太字を基準にしています。</span></div>
        <button type="button" onClick={swapColors}>前景と背景を入れ替え ⇄</button>
      </div>
      <div className="contrast-layout">
        <div className="contrast-settings">
          <ColorField label="文字色" color={foreground} draft={foregroundDraft} onChange={setForeground} onDraftChange={setForegroundDraft} />
          <ColorField label="背景色" color={background} draft={backgroundDraft} onChange={setBackground} onDraftChange={setBackgroundDraft} />
          <label className="contrast-vision-select"><span>色覚特性プレビュー</span><select value={visionMode} onChange={(event) => setVisionMode(event.target.value as ColorVisionMode)}>{Object.entries(VISION_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <p className="contrast-simulation-note">色覚特性表示は配色の識別しやすさを確認する簡易シミュレーションです。医学的な診断用途には使用できません。</p>
        </div>
        <div className="contrast-results">
          <div className="contrast-preview" style={{ backgroundColor: formatRgb(simulatedBackground), color: formatRgb(simulatedForeground) }}>
            <span>{VISION_LABELS[visionMode]}</span>
            <strong>読みやすい色は、伝わる色。</strong>
            <p>通常サイズの本文サンプルです。数字や日本語も含めて確認できます。</p>
            <b>19px以上の太字サンプル</b>
          </div>
          <output className="contrast-ratio" aria-live="polite" aria-atomic="true"><span>CONTRAST RATIO</span><strong>{ratioText}</strong>{visionMode !== 'none' && <small>参考値 {formatRatio(simulatedRatio)}（WCAG判定対象外）</small>}</output>
          <div className="contrast-badges" role="group" aria-label="WCAG判定" aria-live="polite" aria-atomic="true">
            <ResultBadge label="通常文字 AA" pass={ratio >= 4.5} />
            <ResultBadge label="通常文字 AAA" pass={ratio >= 7} />
            <ResultBadge label="大きな文字 AA" pass={ratio >= 3} />
            <ResultBadge label="大きな文字 AAA" pass={ratio >= 4.5} />
          </div>
        </div>
      </div>
      <div className="contrast-suggestions">
        <div><span>AAを満たす文字色候補</span><button type="button" style={{ backgroundColor: formatRgb(background), color: formatRgb(foregroundSuggestion) }} onClick={applyForegroundSuggestion}><b>{formatHex(foregroundSuggestion)}</b><small>適用</small></button><button type="button" onClick={() => onCopy(formatHex(foregroundSuggestion), foregroundSuggestion)}>コピー</button><button type="button" onClick={() => onAdd(foregroundSuggestion)}>パレットへ</button></div>
        <div><span>AAを満たす背景色候補</span><button type="button" style={{ backgroundColor: formatRgb(backgroundSuggestion), color: formatRgb(foreground) }} onClick={applyBackgroundSuggestion}><b>{formatHex(backgroundSuggestion)}</b><small>適用</small></button><button type="button" onClick={() => onCopy(formatHex(backgroundSuggestion), backgroundSuggestion)}>コピー</button><button type="button" onClick={() => onAdd(backgroundSuggestion)}>パレットへ</button></div>
      </div>
    </section>
  );
}
