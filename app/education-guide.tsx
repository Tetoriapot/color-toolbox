'use client';

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { bestTextColor, parseColor } from './color-utils';
import ColorTheoryWheel, { type HarmonyMode } from './color-theory-wheel';
import styles from './education-guide.module.css';

export type EducationToolId = 'convert' | 'extract' | 'random' | 'picker' | 'gradient';
export type EducationRandomMode =
  | 'random'
  | 'pastel'
  | 'vivid'
  | 'muted'
  | 'dark'
  | 'mono'
  | 'warm'
  | 'cool'
  | 'complementary'
  | 'analogous'
  | 'triad'
  | 'tetrad'
  | 'split';
export type EducationView = 'start' | 'theory' | 'modes' | 'glossary';

export type PresentationColor = {
  id?: string;
  value: string;
  name?: string;
  role?: string;
  note?: string;
  textColor?: string;
};

type ToolChoice = {
  tool: EducationToolId;
  target?: 'image';
  icon: string;
  goal: string;
  answer: string;
  reason: string;
};

const TOOL_CHOICES: ToolChoice[] = [
  { tool: 'convert', icon: '⌘', goal: 'カラーコードの意味や別形式を知りたい', answer: '変換', reason: 'HEXを入れるだけでRGB・HSL・OKLCH・Lab・Display-P3などをまとめて確認できます。' },
  { tool: 'extract', icon: '▧', goal: '写真やイラスト全体から配色を作りたい', answer: '抽出', reason: '画像の中でよく使われている色を、パレットとしてまとめます。' },
  { tool: 'random', icon: '✦', goal: '配色のアイデアをゼロから探したい', answer: 'ランダム', reason: '雰囲気や配色理論を選び、複数色の組み合わせを一度に作れます。' },
  { tool: 'picker', icon: '⌾', goal: '思い浮かべた1色を細かく調整したい', answer: 'ピッカー', reason: '色相・彩度・明度を見ながら、狙った1色を作れます。' },
  { tool: 'picker', target: 'image', icon: '⌁', goal: '画像のこの場所の色だけを知りたい', answer: 'ピッカー → 画像', reason: '画像上の1点を拡大して、原寸または平均値で正確に拾えます。' },
  { tool: 'gradient', icon: '∿', goal: '2色以上をなめらかにつなぎたい', answer: 'グラデーション', reason: '色の位置と角度を調整し、そのまま使えるCSSを作れます。' },
  { tool: 'convert', icon: 'Aa', goal: '文字と背景が読みやすいか確認したい', answer: '変換 → コントラスト', reason: 'WCAGのAA・AAA基準と、合格する代替色を確認できます。' },
];

type RandomModeDefinition = {
  id: EducationRandomMode;
  label: string;
  category: '雰囲気' | '配色理論';
  result: string;
  reason: string;
  bestFor: string;
};

export const RANDOM_MODE_DEFINITIONS: RandomModeDefinition[] = [
  { id: 'random', label: 'ランダム', category: '雰囲気', result: '色相・彩度・明度を広く変える', reason: 'ルールを決めないことで、自分では選ばない組み合わせに出会えるためです。', bestFor: '最初のアイデア出し、行き詰まったとき' },
  { id: 'pastel', label: 'パステル', category: '雰囲気', result: '明るく、彩度を少し抑える', reason: '白に近い色はコントラストが穏やかになり、軽くやさしい印象になるためです。', bestFor: '子ども向け、春、やさしいUI' },
  { id: 'vivid', label: 'ビビッド', category: '雰囲気', result: '彩度を高く保つ', reason: '鮮やかな色ほど周囲との差が見えやすく、活発で力強い印象になるためです。', bestFor: 'イベント、ゲーム、強いアクセント' },
  { id: 'muted', label: 'くすみ', category: '雰囲気', result: '彩度を抑え、中くらいの明るさにする', reason: '色の刺激が弱まり、複数色を並べても落ち着いてまとまりやすいためです。', bestFor: '生活雑貨、秋、落ち着いたブランド' },
  { id: 'dark', label: 'ダーク', category: '雰囲気', result: '明度を低くする', reason: '黒に近づくほど重さと奥行きが生まれ、引き締まった印象になるためです。', bestFor: '夜、重厚感、ダークテーマ' },
  { id: 'mono', label: 'モノクロ', category: '雰囲気', result: '基準の色相を保ち、明度差を作る', reason: '色味を統一したまま濃淡で役割を分けられ、失敗が少ないためです。', bestFor: '初めての配色、統一感のあるUI' },
  { id: 'warm', label: '暖色', category: '雰囲気', result: '赤・橙・黄色を中心に選ぶ', reason: '火や太陽を連想する色が多く、近さ・温かさ・活気を感じやすいためです。', bestFor: '食べ物、親しみ、にぎわい' },
  { id: 'cool', label: '寒色', category: '雰囲気', result: '青・水色・紫を中心に選ぶ', reason: '水や空を連想する色が多く、静けさ・清潔さ・距離を感じやすいためです。', bestFor: '技術、医療、涼しさ、信頼感' },
  { id: 'complementary', label: '補色', category: '配色理論', result: '基準色と180°反対の色を使う', reason: '色相差が最大になり、主役とアクセントをはっきり分けられるためです。', bestFor: 'CTA、強いメリハリ、スポーツ' },
  { id: 'analogous', label: '類似色', category: '配色理論', result: '基準色の前後30〜60°を使う', reason: '近い色相には共通する色味があり、自然で一体感のある流れになるためです。', bestFor: '背景、風景、穏やかなグラデーション' },
  { id: 'triad', label: 'トライアド', category: '配色理論', result: '色相環を120°ずつ3等分する', reason: '3色の違いを保ちながら距離が均等になり、バランスを取りやすいためです。', bestFor: '図解、キャラクター、楽しい印象' },
  { id: 'tetrad', label: 'テトラード', category: '配色理論', result: '色相環を90°ずつ4等分する', reason: '4つの色相グループを作れ、情報量の多い表現にも展開しやすいためです。', bestFor: 'シリーズ、ダッシュボード、豊かな表現' },
  { id: 'split', label: 'スプリット補色', category: '配色理論', result: '反対色の両隣、150°・210°を使う', reason: '補色に近い差を残しつつ、正反対の強い衝突を避けられるためです。', bestFor: '補色が強すぎるとき、初心者の3色配色' },
];

const GLOSSARY = [
  { term: 'HEX', reading: 'ヘックス', description: '#E8789Aのように、赤・緑・青を16進数で表す形式。Webやデザインツールでよく使います。' },
  { term: 'RGB', reading: 'アールジービー', description: '光の三原色である赤・緑・青の強さで色を表します。各値は通常0〜255です。' },
  { term: 'HSL', reading: 'エイチエスエル', description: '色相・彩度・明度で色を表します。「少し明るく」のような調整に向いています。' },
  { term: 'HSV', reading: 'エイチエスブイ', description: '色相・彩度・明るさで色を表します。多くのカラーピッカーがこの考え方を使います。' },
  { term: 'CMYK', reading: 'シーエムワイケー', description: 'シアン・マゼンタ・イエロー・黒で表す印刷向けの考え方です。画面表示とは色が異なる場合があります。' },
  { term: 'Lab / LCH', reading: 'ラブ / エルシーエイチ', description: '人の見え方に近い距離で色を表す形式です。LCHは明るさ・鮮やかさ・色相に分けるため、意図を保った調整に向いています。' },
  { term: 'OKLab / OKLCH', reading: 'オーケーラブ / オーケーエルシーエイチ', description: '画面上の色を、見た目の変化がなるべく均等になるよう表す形式です。OKLCHはWebの配色や明るさの段階作りに便利です。' },
  { term: 'sRGB', reading: 'エスアールジービー', description: 'Webや一般的な画面で広く使われる色の範囲です。このツールは保存・表示の基準としてsRGBを使います。' },
  { term: 'Display-P3', reading: 'ディスプレイ・ピースリー', description: 'sRGBより鮮やかな一部の色を表せる広い色域です。対応画面やアプリによって見え方・再現範囲が異なります。' },
  { term: '色域（ガマット）', reading: 'しきいき / Gamut', description: '機器や色形式が表せる色の範囲です。範囲外の色をsRGBで扱うと、最も近い境界の色へ収められることがあります。' },
  { term: '色相', reading: 'しきそう / Hue', description: '赤・黄・緑・青のような色の種類。色相環では0〜359°の角度で表します。' },
  { term: '彩度', reading: 'さいど / Saturation', description: '色の鮮やかさ。高いほど鮮やかに、低いほど灰色に近づきます。' },
  { term: '明度・明るさ', reading: 'めいど / Lightness・Value', description: '色の明るさを示す尺度。HSLの明度とHSVの明るさは計算方法が異なります。' },
  { term: 'アルファ', reading: 'Alpha', description: '色の透明度。1または100%は不透明、0は完全な透明です。' },
  { term: '補色', reading: 'ほしょく', description: '色相環で正反対にある色。強い差が出るため、面積や彩度のバランスが大切です。' },
  { term: 'コントラスト比', reading: 'Contrast ratio', description: '文字と背景など、2色の明るさの差を1:1〜21:1で表した値。大きいほど区別しやすくなります。' },
  { term: 'WCAG', reading: 'ダブリューシーエージー', description: 'Webを多くの人が利用しやすくするための国際的なガイドライン。文字のコントラスト基準も含みます。' },
] as const;

const GUIDE_TABS: { id: EducationView; label: string }[] = [
  { id: 'start', label: '目的から選ぶ' },
  { id: 'theory', label: '色相環' },
  { id: 'modes', label: '13の生成モード' },
  { id: 'glossary', label: '用語集' },
];

const focusableSelector = 'button:not(:disabled):not([tabindex="-1"]), summary, [href]:not([tabindex="-1"]), input:not(:disabled):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';
const visibleFocusableElements = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(focusableSelector))
  .filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
const PRESENTATION_CANVAS = { r: 17, g: 19, b: 24, a: 1 };
const presentationTextColor = (value: string) => {
  const parsed = parseColor(value);
  if (!parsed) return '#111318';
  const alpha = parsed.color.a;
  return bestTextColor({
    r: parsed.color.r * alpha + PRESENTATION_CANVAS.r * (1 - alpha),
    g: parsed.color.g * alpha + PRESENTATION_CANVAS.g * (1 - alpha),
    b: parsed.color.b * alpha + PRESENTATION_CANVAS.b * (1 - alpha),
    a: 1,
  });
};
const isHarmonyMode = (mode: EducationRandomMode | undefined): mode is HarmonyMode =>
  mode === 'complementary' || mode === 'analogous' || mode === 'triad' || mode === 'tetrad' || mode === 'split';

export type ToolChooserProps = {
  activeTool?: EducationToolId;
  onSelectTool?: (tool: EducationToolId, target?: 'image') => void;
};

export function ToolChooser({ onSelectTool }: ToolChooserProps) {
  const headingId = useId();
  return (
    <section className={styles.educationBlock} aria-labelledby={headingId}>
      <header className={styles.educationSectionHeader}>
        <div>
          <p>QUICK START</p>
          <h3 id={headingId}>どのツールを使う？</h3>
        </div>
        <span className={styles.educationStep}>やりたいことから選べます</span>
      </header>
      <p className={styles.educationLead}>専門用語が分からなくても大丈夫です。いちばん近い目的を選んでください。</p>
      <div className={styles.toolChoiceList}>
        {TOOL_CHOICES.map((choice, index) => (
          <button
            key={`${choice.tool}-${index}`}
            type="button"
            className={styles.toolChoice}
            onClick={() => onSelectTool?.(choice.tool, choice.target)}
          >
            <span className={styles.toolChoiceIcon} aria-hidden="true">{choice.icon}</span>
            <span>
              <strong>{choice.goal}</strong>
              <small>{choice.reason}</small>
            </span>
            <b>{choice.answer}<span aria-hidden="true"> →</span></b>
          </button>
        ))}
      </div>
    </section>
  );
}

export type RandomModeGuideProps = {
  activeMode?: EducationRandomMode;
  onSelectMode?: (mode: EducationRandomMode) => void;
};

export function RandomModeGuide({ activeMode, onSelectMode }: RandomModeGuideProps) {
  const headingId = useId();
  return (
    <section className={styles.educationBlock} aria-labelledby={headingId}>
      <header className={styles.educationSectionHeader}>
        <div>
          <p>PALETTE MODES</p>
          <h3 id={headingId}>13の生成モードを、理由で選ぶ</h3>
        </div>
        <span className={styles.educationStep}>雰囲気 8 ＋ 配色理論 5</span>
      </header>
      <p className={styles.educationLead}>名前だけで選ばず、「なぜその見た目になるか」と使う場面から選べます。</p>
      <div className={styles.randomModeList}>
        {RANDOM_MODE_DEFINITIONS.map((item, index) => (
          <article key={item.id} className={styles.randomModeCard} data-active={activeMode === item.id ? 'true' : undefined}>
            <div className={styles.randomModeNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</div>
            <div className={styles.randomModeCopy}>
              <div className={styles.randomModeTitle}>
                <h4>{item.label}</h4>
                <span>{item.category}</span>
              </div>
              <p><b>色の動き：</b>{item.result}</p>
              <p><b>この方法を使う理由：</b>{item.reason}</p>
              <small>向いている場面：{item.bestFor}</small>
            </div>
            <button
              type="button"
              className={styles.modeSelectButton}
              aria-pressed={activeMode === item.id}
              onClick={() => onSelectMode?.(item.id)}
            >
              {activeMode === item.id ? '選択中' : 'このモードを使う'}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ColorGlossary() {
  const headingId = useId();
  return (
    <section className={styles.educationBlock} aria-labelledby={headingId}>
      <header className={styles.educationSectionHeader}>
        <div>
          <p>GLOSSARY</p>
          <h3 id={headingId}>色の用語集</h3>
        </div>
        <span className={styles.educationStep}>{GLOSSARY.length}語</span>
      </header>
      <p className={styles.educationLead}>項目を開くと、Color Toolboxで使う意味を短く確認できます。</p>
      <div className={styles.glossaryList}>
        {GLOSSARY.map((item) => (
          <details key={item.term} className={styles.glossaryItem}>
            <summary>
              <span><strong>{item.term}</strong><small>{item.reading}</small></span>
              <i aria-hidden="true">＋</i>
            </summary>
            <p>{item.description}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export type PalettePresentationProps = {
  open: boolean;
  colors: readonly PresentationColor[];
  onClose: () => void;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
};

export function PalettePresentation({
  open,
  colors,
  onClose,
  title = 'Palette Presentation',
  subtitle = '配色の全体像と、それぞれの役割を大きく表示しています。',
  footer,
}: PalettePresentationProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => closeRef.current?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = visibleFocusableElements(dialogRef.current);
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className={styles.presentationBackdrop}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.presentationDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        <header className={styles.presentationHeader}>
          <div>
            <p>COLOR TOOLBOX · PRESENTATION</p>
            <h2 id={titleId}>{title}</h2>
            <span id={descriptionId}>{subtitle}</span>
          </div>
          <div className={styles.presentationCloseArea}>
            <small>Escで終了</small>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="プレゼンテーション表示を終了">
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </header>

        <div className={styles.presentationPalette}>
          {colors.length === 0 ? (
            <p className={styles.presentationEmpty}>表示できる色がありません。マイパレットに色を追加してください。</p>
          ) : colors.map((item, index) => {
            const foreground = item.textColor ?? presentationTextColor(item.value);
            return (
              <article
                key={item.id ?? `${item.value}-${index}`}
                className={styles.presentationSwatch}
                style={{ background: item.value, color: foreground }}
              >
                <div>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  {item.role ? <small>{item.role}</small> : null}
                </div>
                <div>
                  {item.name ? <h3>{item.name}</h3> : null}
                  <code>{item.value.toUpperCase()}</code>
                  {item.note ? <p>{item.note}</p> : null}
                </div>
              </article>
            );
          })}
        </div>

        {footer ? <footer className={styles.presentationFooter}>{footer}</footer> : null}
      </div>
    </div>
  );
}

export type EducationGuideProps = {
  open: boolean;
  onClose: () => void;
  activeTool?: EducationToolId;
  onSelectTool?: (tool: EducationToolId, target?: 'image') => void;
  activeRandomMode?: EducationRandomMode;
  onSelectRandomMode?: (mode: EducationRandomMode) => void;
  baseHue?: number;
  onBaseHueChange?: (hue: number) => void;
  initialView?: EducationView;
  closeOnNavigate?: boolean;
  presentationColors?: readonly PresentationColor[];
  presentationTitle?: string;
};

export default function EducationGuide({
  open,
  onClose,
  activeTool,
  onSelectTool,
  activeRandomMode,
  onSelectRandomMode,
  baseHue,
  onBaseHueChange,
  initialView = 'start',
  closeOnNavigate = true,
  presentationColors = [],
  presentationTitle = 'My Palette',
}: EducationGuideProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const presentationTriggerRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const titleId = useId();
  const tabSetId = useId();
  const [view, setView] = useState<EducationView>(initialView);
  const [presentationOpen, setPresentationOpen] = useState(false);
  const closePresentation = useCallback(() => {
    setPresentationOpen(false);
    requestAnimationFrame(() => presentationTriggerRef.current?.focus());
  }, []);
  const closeGuide = useCallback(() => {
    setPresentationOpen(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (presentationOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeGuide();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = visibleFocusableElements(dialogRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closeGuide, open, presentationOpen]);

  if (!open) return null;

  const selectTool = (tool: EducationToolId, target?: 'image') => {
    onSelectTool?.(tool, target);
    if (closeOnNavigate && onSelectTool) closeGuide();
  };

  const selectRandomMode = (mode: EducationRandomMode) => {
    onSelectRandomMode?.(mode);
    if (closeOnNavigate && onSelectRandomMode) closeGuide();
  };

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % GUIDE_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + GUIDE_TABS.length) % GUIDE_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = GUIDE_TABS.length - 1;
    else return;
    event.preventDefault();
    const nextView = GUIDE_TABS[nextIndex].id;
    setView(nextView);
    tabRefs.current[nextIndex]?.focus();
  };

  const harmonyMode = isHarmonyMode(activeRandomMode) ? activeRandomMode : undefined;

  return (
    <div className={styles.guideBackdrop} onPointerDown={(event) => {
      if (event.target === event.currentTarget) closeGuide();
    }}>
      <aside
        ref={dialogRef}
        className={styles.guideDrawer}
        role="dialog"
        aria-modal={presentationOpen ? undefined : true}
        aria-labelledby={titleId}
        inert={presentationOpen}
      >
        <header className={styles.guideHeader}>
          <div>
            <p>BEGINNER GUIDE</p>
            <h2 id={titleId}>色選びのガイド</h2>
            <span>目的や理由から、次の操作を見つけられます。</span>
          </div>
          <button ref={closeRef} type="button" className={styles.guideCloseButton} onClick={closeGuide} aria-label="色選びのガイドを閉じる">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className={styles.guideTabs} role="tablist" aria-label="ガイドの内容">
          {GUIDE_TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => { tabRefs.current[index] = node; }}
              type="button"
              role="tab"
              id={`${tabSetId}-tab-${tab.id}`}
              aria-selected={view === tab.id}
              aria-controls={`${tabSetId}-panel-${tab.id}`}
              tabIndex={view === tab.id ? 0 : -1}
              onClick={() => setView(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.guideScrollArea}>
          {presentationColors.length > 0 ? (
            <button ref={presentationTriggerRef} type="button" className={styles.presentationLaunch} onClick={() => setPresentationOpen(true)}>
              <span aria-hidden="true">▣</span>
              <span><strong>パレットを大きく見せる</strong><small>発表・相談用のプレゼンテーション表示</small></span>
              <b aria-hidden="true">→</b>
            </button>
          ) : null}

          <div
            id={`${tabSetId}-panel-${view}`}
            role="tabpanel"
            aria-labelledby={`${tabSetId}-tab-${view}`}
            tabIndex={0}
          >
            {view === 'start' ? <ToolChooser activeTool={activeTool} onSelectTool={selectTool} /> : null}
            {view === 'theory' ? (
              <ColorTheoryWheel
                mode={harmonyMode}
                baseHue={baseHue}
                onModeChange={(mode) => onSelectRandomMode?.(mode)}
                onBaseHueChange={onBaseHueChange}
              />
            ) : null}
            {view === 'modes' ? <RandomModeGuide activeMode={activeRandomMode} onSelectMode={selectRandomMode} /> : null}
            {view === 'glossary' ? <ColorGlossary /> : null}
          </div>
        </div>
      </aside>

      <PalettePresentation
        open={presentationOpen}
        colors={presentationColors}
        title={presentationTitle}
        onClose={closePresentation}
      />
    </div>
  );
}
