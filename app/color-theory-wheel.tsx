'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './education-guide.module.css';

export type HarmonyMode = 'complementary' | 'analogous' | 'triad' | 'tetrad' | 'split';

type HarmonyDefinition = {
  label: string;
  shortLabel: string;
  offsets: number[];
  relationship: string;
  useCase: string;
};

export const HARMONY_DEFINITIONS: Record<HarmonyMode, HarmonyDefinition> = {
  complementary: {
    label: '補色',
    shortLabel: '180°',
    offsets: [0, 180],
    relationship: '色相環の正反対にある2色です。差が最も大きく、互いを強く見せます。',
    useCase: '注目させたいボタンや、主役と差し色をはっきり分けたいとき。',
  },
  analogous: {
    label: '類似色',
    shortLabel: '±30〜60°',
    offsets: [-60, -30, 0, 30, 60],
    relationship: '色相環で隣り合う色です。共通する色味が多く、自然につながります。',
    useCase: '背景やイラストなど、まとまりのある穏やかな配色を作りたいとき。',
  },
  triad: {
    label: 'トライアド',
    shortLabel: '120°間隔',
    offsets: [0, 120, 240],
    relationship: '色相環を3等分する配色です。違いとまとまりを両立できます。',
    useCase: 'キャラクターや図解など、複数の要素を楽しく見分けたいとき。',
  },
  tetrad: {
    label: 'テトラード',
    shortLabel: '90°間隔',
    offsets: [0, 90, 180, 270],
    relationship: '色相環を4等分する配色です。色数が多く、豊かな展開を作れます。',
    useCase: 'シリーズ物や情報量の多い画面で、色の担当を分けたいとき。',
  },
  split: {
    label: 'スプリット補色',
    shortLabel: '150°・210°',
    offsets: [0, 150, 210],
    relationship: '正反対の色の両隣を使います。補色らしい差を保ちつつ、刺激を和らげます。',
    useCase: '補色では強すぎるものの、適度なメリハリが欲しいとき。',
  },
};

const HARMONY_MODES = Object.keys(HARMONY_DEFINITIONS) as HarmonyMode[];
const wrapHue = (value: number) => ((Math.round(value) % 360) + 360) % 360;

export type ColorTheoryWheelProps = {
  mode?: HarmonyMode;
  baseHue?: number;
  onModeChange?: (mode: HarmonyMode) => void;
  onBaseHueChange?: (hue: number) => void;
  compact?: boolean;
};

export default function ColorTheoryWheel({
  mode,
  baseHue,
  onModeChange,
  onBaseHueChange,
  compact = false,
}: ColorTheoryWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingId = useId();
  const hueLabelId = useId();
  const [localMode, setLocalMode] = useState<HarmonyMode>('complementary');
  const [localHue, setLocalHue] = useState(345);
  const selectedMode = mode ?? localMode;
  const selectedHue = wrapHue(baseHue ?? localHue);
  const definition = HARMONY_DEFINITIONS[selectedMode];
  const hues = definition.offsets.map((offset) => wrapHue(selectedHue + offset));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const size = canvas.width;
    const center = size / 2;
    const outerRadius = size * 0.45;
    const innerRadius = size * 0.26;
    context.clearRect(0, 0, size, size);

    for (let hue = 0; hue < 360; hue += 1) {
      const start = ((hue - 91) * Math.PI) / 180;
      const end = ((hue - 89.6) * Math.PI) / 180;
      context.beginPath();
      context.arc(center, center, outerRadius, start, end);
      context.arc(center, center, innerRadius, end, start, true);
      context.closePath();
      context.fillStyle = `hsl(${hue} 78% 52%)`;
      context.fill();
    }

    hues.forEach((hue, index) => {
      const angle = ((hue - 90) * Math.PI) / 180;
      const markerRadius = (outerRadius + innerRadius) / 2;
      const x = center + Math.cos(angle) * markerRadius;
      const y = center + Math.sin(angle) * markerRadius;
      context.save();
      context.shadowColor = 'rgba(0, 0, 0, .45)';
      context.shadowBlur = 5;
      context.beginPath();
      context.arc(x, y, index === 0 ? 12 : 9, 0, Math.PI * 2);
      context.fillStyle = `hsl(${hue} 78% 52%)`;
      context.fill();
      context.shadowBlur = 0;
      context.lineWidth = index === 0 ? 5 : 4;
      context.strokeStyle = '#fff';
      context.stroke();
      context.lineWidth = 1.5;
      context.strokeStyle = '#111318';
      context.stroke();
      context.restore();
    });
  }, [hues]);

  const changeMode = (nextMode: HarmonyMode) => {
    if (mode === undefined) setLocalMode(nextMode);
    onModeChange?.(nextMode);
  };

  const changeHue = (nextHue: number) => {
    const normalized = wrapHue(nextHue);
    if (baseHue === undefined) setLocalHue(normalized);
    onBaseHueChange?.(normalized);
  };

  const wheelDescription = `${definition.label}。基準色相${selectedHue}度。組み合わせる色相は${hues.map((hue) => `${hue}度`).join('、')}です。`;

  return (
    <section className={`${styles.theoryWheel} ${compact ? styles.theoryWheelCompact : ''}`} aria-labelledby={headingId}>
      <header className={styles.educationSectionHeader}>
        <div>
          <p>COLOR THEORY</p>
          <h3 id={headingId}>色相環で、色の距離を見る</h3>
        </div>
        <span className={styles.educationStep}>基準色は大きな印で表示</span>
      </header>

      <div className={styles.theoryModePicker} role="group" aria-label="配色理論を選択">
        {HARMONY_MODES.map((item) => (
          <button
            key={item}
            type="button"
            className={styles.educationChip}
            aria-pressed={selectedMode === item}
            onClick={() => changeMode(item)}
          >
            {HARMONY_DEFINITIONS[item].label}
          </button>
        ))}
      </div>

      <div className={styles.theoryWheelLayout}>
        <div className={styles.wheelCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.wheelCanvas}
            width={360}
            height={360}
            role="img"
            aria-label={wheelDescription}
          >
            {wheelDescription}
          </canvas>
        </div>

        <div className={styles.theoryExplanation}>
          <div className={styles.theoryTitleLine}>
            <strong>{definition.label}</strong>
            <span>{definition.shortLabel}</span>
          </div>
          <p>{definition.relationship}</p>
          <p><b>向いている場面：</b>{definition.useCase}</p>

          <div className={styles.hueResultList} aria-label="組み合わせる色相">
            {hues.map((hue, index) => (
              <span key={`${hue}-${index}`}>
                <i style={{ background: `hsl(${hue} 78% 52%)` }} aria-hidden="true" />
                {index === 0 ? '基準 ' : ''}{hue}°
              </span>
            ))}
          </div>

          <label className={styles.hueSlider}>
            <span id={hueLabelId}>基準の色相 <output>{selectedHue}°</output></span>
            <input
              type="range"
              min="0"
              max="359"
              value={selectedHue}
              aria-labelledby={hueLabelId}
              onChange={(event) => changeHue(Number(event.target.value))}
            />
          </label>
          <p className={styles.educationHint}>色相は色の種類を角度で表します。0°は赤、120°は緑、240°は青が目安です。</p>
        </div>
      </div>
    </section>
  );
}
