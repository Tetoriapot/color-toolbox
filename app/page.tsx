'use client';

import {
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type Color,
  type HSV,
  bestTextColor,
  colorKey,
  extractDominantColors,
  formatCmyk,
  formatDisplayP3,
  formatHex,
  formatHsl,
  formatHsv,
  formatLab,
  formatLch,
  formatOklab,
  formatOklch,
  formatRgb,
  getRelativeLuminance,
  hslToRgb,
  hsvToRgb,
  mixColors,
  normalizeColor,
  parseColor,
  rgbToCmyk,
  rgbToHsl,
  rgbToHsv,
} from './color-utils';
import {
  averagePixelRegion,
  detectImageFileFormat,
  fitImageDimensions,
  isHeicImageFile,
  isSupportedImageFile,
  mapPreviewPointToSource,
  type PickerSampleSize,
} from './image-utils';
import ContrastChecker from './contrast-checker';
import EducationGuide, {
  PalettePresentation,
  RANDOM_MODE_DEFINITIONS,
  type EducationView,
  type PresentationColor,
} from './education-guide';
import PaletteInteropPanel from './palette-interop-panel';
import type { ImportedPalette } from './palette-interop';
import PrivacyDataDrawer, { type StorageCategory } from './privacy-data-drawer';
import PublicSiteFooter from './public-site-footer';
import SemanticColorRow from './semantic-color-row';
import {
  APP_VERSION,
  COLOR_ROLE_LABELS,
  DEFAULT_PROJECT_SETTINGS,
  type GradientStop,
  type GradientType,
  type ProjectData,
  type ProjectSettings,
  type SavedPalette,
  type StoredColor,
  createProjectBackup,
  isColorValue,
  migrateProjectGradient,
  migrateSavedPalette,
  migrateProjectSettings,
  migrateStoredColor,
  parseProjectBackup,
  semanticCssVariables,
} from './project-data';

type Mode = 'convert' | 'extract' | 'random' | 'picker' | 'gradient';
type RandomSlot = { id: string; color: Color; locked: boolean };
type RandomMode = 'random' | 'pastel' | 'vivid' | 'muted' | 'dark' | 'mono' | 'warm' | 'cool' | 'complementary' | 'analogous' | 'triad' | 'tetrad' | 'split';
type ExportFormat = 'hex' | 'css' | 'semantic' | 'json' | 'rgb';
type PickerVisualMode = 'field' | 'image';
type PickerResolutionMode = 'optimized' | 'original';
type PickerImageInfo = { name: string; sourceWidth: number; sourceHeight: number; canvasWidth: number; canvasHeight: number; format: string; resized: boolean };
type PickerImagePoint = { previewX: number; previewY: number; sourceX: number; sourceY: number; color: Color };
type NormalizedCrop = { x: number; y: number; width: number; height: number };
type DecodedImage = { source: CanvasImageSource; width: number; height: number; format: string; dispose: () => void };
type UpdateEntry = { id: string; date: string; dateLabel: string; tag: string; title: string; summary: string; changes: string[] };
type UndoableState = {
  myColors: StoredColor[];
  savedPalettes: SavedPalette[];
  recentColors: Color[];
  extractedColors: Color[];
  gradientStops: GradientStop[];
};
type UndoKey = keyof UndoableState;
type HistoryRecord = { label: string; before: Partial<UndoableState>; after: Partial<UndoableState> };
type HistoryStatus = { undoCount: number; redoCount: number; undoLabel: string; redoLabel: string };
type ConfirmationRequest = { title: string; message: string; confirmLabel: string; onConfirm: () => void };
type PresentationSource = 'palette' | 'random' | null;

const MAX_IMAGE_FILE_SIZE = 25 * 1024 * 1024;
const MAX_PICKER_PIXELS = 12_000_000;
const MAX_DECODED_PIXELS = 32_000_000;
const MAX_CANVAS_SIDE = 16_384;
const FULL_CROP: NormalizedCrop = { x: 0, y: 0, width: 1, height: 1 };

const UPDATE_LOG: UpdateEntry[] = [
  {
    id: 'github-pages-browser-release',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: 'NEW',
    title: 'ブラウザツールとして一般公開しました',
    summary: 'GitHub Pagesから誰でも使える公開版を提供し、利用範囲・問い合わせ・案内ページを整理しました。',
    changes: [
      'インストール不要で使えるGitHub Pages版を公開',
      '公開ツールは個人・業務で利用可能とし、独自ソースコードにはオープンソースライセンスを付与しない方針を明記',
      'お問い合わせ先をTetoriapot公式サイトへ統一',
      'ローカル版から公開版への移行案内ページを削除',
    ],
  },
  {
    id: 'public-web-readiness',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: '公開準備',
    title: 'Web公開に向けた安全・データ案内を整備しました',
    summary: '正式URL、公開時の通信、ブラウザ保存、バックアップ方法を分かりやすく確認できるようにしました。',
    changes: [
      'プライバシーポリシー、利用条件、ライセンス、お問い合わせページを追加',
      '保存データをJSONでバックアップ・復元する機能を追加',
      'セキュリティヘッダー、障害画面、公開設定の誤りを防ぐチェックを追加',
    ],
  },
  {
    id: 'p2-color-interop-learning',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: 'NEW',
    title: 'プロ形式の入出力と学習ガイドを追加しました',
    summary: 'P2として、制作ツール間の受け渡しと、色を学びながら使える案内を強化しました。',
    changes: [
      'OKLCH・Lab・LCH・Display-P3の変換とカラーコード入力に対応',
      'Tailwind・SCSSへの書き出しと、ASE・GPLのパレット入出力に対応',
      '目的別ツール案内、用語集、色相環、配色理論の理由説明を追加',
      '配色を大きく見せるプレゼンテーション表示を追加',
    ],
  },
  {
    id: 'p1-workflow-data-image',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: 'NEW',
    title: '配色確認・データ管理・画像取得を強化しました',
    summary: 'P1として、実制作で迷いやすい確認・保存・命名・画像サンプリングをまとめて改善しました。',
    changes: [
      'WCAG AA・AAAコントラスト判定、代替色候補、色覚特性プレビューを追加',
      '完全バックアップ／復元、保存内容と通信を確認できるデータ管理画面を追加',
      '色の名前・役割・メモ・固定と、セマンティックCSS変数出力を追加',
      '画像の原寸取得、3×3・5×5平均、拡大鏡、抽出範囲、対応ブラウザでのHEIC読込を追加',
    ],
  },
  {
    id: 'p0-accessibility-history',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: '改善',
    title: '見やすさと操作の安全性を改善しました',
    summary: '文字・コントラスト・操作サイズを整え、キーボード操作と操作履歴を強化しました。',
    changes: [
      '主要な操作を44px以上に拡大し、小さな補足文字も読みやすく調整',
      'ダイアログのフォーカス移動・復帰と、キーボード操作を改善',
      '元に戻す・やり直す、削除確認、パレット置換確認を追加',
    ],
  },
  {
    id: 'image-color-picker',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: '追加',
    title: '画像から色を取得できるようになりました',
    summary: 'ピッカーに画像専用のカラー取得モードを追加しました。',
    changes: [
      'ファイル選択・ドラッグ＆ドロップ・画像の貼り付けに対応',
      'クリックやドラッグで色を取得し、HEX・RGB・HSL・HSVへ即時反映',
      '透明度の取得と矢印キーによる1px単位の移動に対応',
    ],
  },
  {
    id: 'local-release',
    date: '2026-08-25',
    dateLabel: '2026.08.25',
    tag: '公開',
    title: 'Color Toolboxの初期版を公開しました',
    summary: 'カラー作業に必要な5つのツールを、ひとつの画面にまとめました。',
    changes: [
      'カラーコード変換・パレット抽出・ランダムパレットを搭載',
      'カラーピッカー・グラデーション生成・共通マイパレットを搭載',
      '画像処理と保存データはブラウザ内で完結',
    ],
  },
];

const TAB_DATA: { id: Mode; label: string; icon: string; kicker: string; title: string; description: string }[] = [
  { id: 'convert', label: '変換', icon: '⌘', kicker: 'COLOR CONVERTER', title: '色を、好きな形式へ。', description: 'カラーコードを入力すると、すべての形式に自動で変換します。' },
  { id: 'extract', label: '抽出', icon: '▧', kicker: 'PALETTE EXTRACTOR', title: '画像の中から、色を拾う。', description: '画像は外部へ送らず、このブラウザの中だけで解析します。' },
  { id: 'random', label: 'ランダム', icon: '✦', kicker: 'PALETTE GENERATOR', title: '次の配色を、見つけよう。', description: '雰囲気や配色理論を選んで、使いやすい色の組み合わせを生成します。' },
  { id: 'picker', label: 'ピッカー', icon: '⌾', kicker: 'COLOR PICKER', title: '思いどおりの色を、つくる。', description: 'カラーフィールドで調整したり、画像をクリックして色を拾ったりできます。' },
  { id: 'gradient', label: 'グラデーション', icon: '∿', kicker: 'GRADIENT STUDIO', title: 'なめらかな色の流れを、描く。', description: 'ストップと角度を整えて、そのまま使えるCSSを生成します。' },
];

const RANDOM_MODE_LABELS: { id: RandomMode; label: string; group: 'mood' | 'theory' }[] = [
  { id: 'random', label: 'ランダム', group: 'mood' },
  { id: 'pastel', label: 'パステル', group: 'mood' },
  { id: 'vivid', label: 'ビビッド', group: 'mood' },
  { id: 'muted', label: 'くすみ', group: 'mood' },
  { id: 'dark', label: 'ダーク', group: 'mood' },
  { id: 'mono', label: 'モノクロ', group: 'mood' },
  { id: 'warm', label: '暖色', group: 'mood' },
  { id: 'cool', label: '寒色', group: 'mood' },
  { id: 'complementary', label: '補色', group: 'theory' },
  { id: 'analogous', label: '類似色', group: 'theory' },
  { id: 'triad', label: 'トライアド', group: 'theory' },
  { id: 'tetrad', label: 'テトラード', group: 'theory' },
  { id: 'split', label: 'スプリット補色', group: 'theory' },
];

const hexColor = (hex: string) => parseColor(hex)!.color;
const INITIAL_COLORS: StoredColor[] = ['#E8789A', '#F4B4C7', '#8E82B8', '#596D8D', '#263449'].map((hex, index) => ({ id: `starter-${index}`, color: hexColor(hex), favorite: index === 0, locked: false, name: '', role: index === 0 ? 'primary' : 'custom', note: '' }));
const INITIAL_RANDOM: RandomSlot[] = ['#F0A2B8', '#F7D1A8', '#AFC8E8', '#B9ACD7', '#52718D'].map((hex, index) => ({ id: `random-${index}`, color: hexColor(hex), locked: false }));
const INITIAL_STOPS: GradientStop[] = [
  { id: 'stop-a', color: hexColor('#FF9A9E'), position: 0 },
  { id: 'stop-b', color: hexColor('#FAD0C4'), position: 100 },
];

const createId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const randomUnit = () => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] / 4294967296;
  }
  return Math.random();
};
const randomBetween = (min: number, max: number) => min + randomUnit() * (max - min);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wrapHue = (value: number) => ((value % 360) + 360) % 360;

async function decodeImageFile(file: File): Promise<DecodedImage> {
  const format = detectImageFileFormat(file);
  if (!format) throw new Error('unsupported-format');
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, format, dispose: () => bitmap.close() };
  } catch {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('image-decode-failed'));
        image.src = objectUrl;
      });
      return {
        source: image,
        width: image.naturalWidth,
        height: image.naturalHeight,
        format,
        dispose: () => { image.src = ''; URL.revokeObjectURL(objectUrl); },
      };
    } catch (error) {
      image.src = '';
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }
}

function makeRandomColor(mode: RandomMode, index: number, count: number, base: Color): Color {
  const baseHsl = rgbToHsl(base);
  let h = randomBetween(0, 360);
  let s = randomBetween(30, 100);
  let l = randomBetween(25, 80);

  if (mode === 'pastel') [s, l] = [randomBetween(35, 70), randomBetween(78, 90)];
  if (mode === 'vivid') [s, l] = [randomBetween(78, 100), randomBetween(45, 60)];
  if (mode === 'muted') [s, l] = [randomBetween(18, 45), randomBetween(38, 64)];
  if (mode === 'dark') [s, l] = [randomBetween(28, 75), randomBetween(12, 30)];
  if (mode === 'warm') {
    h = randomUnit() > 0.4 ? randomBetween(0, 75) : randomBetween(330, 360);
    [s, l] = [randomBetween(48, 88), randomBetween(38, 70)];
  }
  if (mode === 'cool') {
    h = randomBetween(165, 285);
    [s, l] = [randomBetween(40, 84), randomBetween(32, 70)];
  }
  if (mode === 'mono') {
    h = baseHsl.h;
    s = baseHsl.s;
    l = count === 1 ? baseHsl.l : 15 + (70 * index) / Math.max(1, count - 1);
  }

  const offsets: Partial<Record<RandomMode, number[]>> = {
    complementary: [0, 180],
    analogous: [-60, -30, 0, 30, 60],
    triad: [0, 120, 240],
    tetrad: [0, 90, 180, 270],
    split: [0, 150, 210],
  };
  if (offsets[mode]) {
    const theory = offsets[mode]!;
    h = wrapHue(baseHsl.h + theory[index % theory.length]);
    s = clamp(baseHsl.s + randomBetween(-8, 8), 36, 92);
    const cycle = Math.floor(index / theory.length);
    l = clamp(baseHsl.l + (cycle % 2 === 0 ? cycle * 9 : -cycle * 9), 25, 82);
  }
  return hslToRgb({ h, s, l });
}

const PROJECT_STORAGE_KEYS = {
  myColors: 'colorToolbox.myColors',
  recentColors: 'colorToolbox.history',
  savedPalettes: 'colorToolbox.palettes',
  settings: 'colorToolbox.settings',
  gradient: 'colorToolbox.gradient',
} as const;

function initialStoredColors() {
  return INITIAL_COLORS.map((item) => ({ ...item, color: { ...item.color } }));
}

function initialGradientStops() {
  return INITIAL_STOPS.map((stop) => ({ ...stop, color: { ...stop.color } }));
}

function migrateStoredColorCollection(value: unknown): StoredColor[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const colors: StoredColor[] = [];
  for (let index = 0; index < value.length && colors.length < 60; index += 1) {
    const migrated = migrateStoredColor(value[index], index);
    if (!migrated) continue;
    let id = migrated.id;
    while (seen.has(id)) id = createId('color');
    seen.add(id);
    colors.push({ ...migrated, id });
  }
  return colors;
}

function migrateRecentColorCollection(value: unknown): Color[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(isColorValue).map((color) => normalizeColor(color)).slice(0, 24);
}

function migrateSavedPaletteCollection(value: unknown): SavedPalette[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const palettes: SavedPalette[] = [];
  for (let index = 0; index < value.length && palettes.length < 24; index += 1) {
    const migrated = migrateSavedPalette(value[index], index);
    if (!migrated) continue;
    let id = migrated.id;
    while (seen.has(id)) id = createId('palette');
    seen.add(id);
    palettes.push({ ...migrated, id });
  }
  return palettes;
}

function projectStorageEntries(project: ProjectData): [string, string][] {
  return [
    [PROJECT_STORAGE_KEYS.myColors, JSON.stringify(project.myColors)],
    [PROJECT_STORAGE_KEYS.recentColors, JSON.stringify(project.recentColors)],
    [PROJECT_STORAGE_KEYS.savedPalettes, JSON.stringify(project.savedPalettes)],
    [PROJECT_STORAGE_KEYS.settings, JSON.stringify(project.settings)],
    [PROJECT_STORAGE_KEYS.gradient, JSON.stringify(project.gradient)],
  ];
}

function replaceProjectStorage(project: ProjectData): boolean {
  const entries = projectStorageEntries(project);
  const previous = new Map<string, string | null>();
  try {
    entries.forEach(([key]) => previous.set(key, localStorage.getItem(key)));
    entries.forEach(([key, value]) => localStorage.setItem(key, value));
    return true;
  } catch {
    try {
      [...previous].reverse().forEach(([key, value]) => {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      });
    } catch {
      // The caller reports that durable restore failed; a downloaded pre-restore
      // backup remains the recovery path if browser storage itself is unavailable.
    }
    return false;
  }
}

function fallbackCopy(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  return copied;
}

function toolColorRows(color: Color) {
  const hsl = rgbToHsl(color);
  const hsv = rgbToHsv(color);
  const cmyk = rgbToCmyk(color);
  return [
    ['HEX', formatHex(color, 'never')],
    ['HEX8', formatHex(color, 'always')],
    ['RGB', formatRgb(color)],
    ['RGBA', formatRgb(color, true)],
    ['HSL', formatHsl(color)],
    ['HSLA', formatHsl(color, true)],
    ['HSV', formatHsv(color)],
    ['CMYK', formatCmyk(color)],
    ['LAB', formatLab(color)],
    ['LCH', formatLch(color)],
    ['OKLAB', formatOklab(color)],
    ['OKLCH', formatOklch(color)],
    ['DISPLAY-P3', formatDisplayP3(color)],
    ['H / S / L', `${Math.round(hsl.h)}° / ${Math.round(hsl.s)}% / ${Math.round(hsl.l)}%`],
    ['H / S / V', `${Math.round(hsv.h)}° / ${Math.round(hsv.s)}% / ${Math.round(hsv.v)}%`],
    ['C / M / Y / K', `${Math.round(cmyk.c)}% / ${Math.round(cmyk.m)}% / ${Math.round(cmyk.y)}% / ${Math.round(cmyk.k)}%`],
  ];
}

type ToolColorCardProps = {
  color: Color;
  index: number;
  label?: string;
  locked?: boolean;
  onLock?: () => void;
  onCopy: () => void;
  onAdd: () => void;
  onDetail: (trigger: HTMLButtonElement) => void;
  onDelete?: () => void;
  onMove?: (direction: -1 | 1) => void;
};

function ToolColorCard({ color, index, label, locked, onLock, onCopy, onAdd, onDetail, onDelete, onMove }: ToolColorCardProps) {
  const hex = formatHex(color);
  return (
    <article className="tool-color-card">
      <button className="tool-swatch" type="button" style={{ backgroundColor: formatRgb(color, true), color: bestTextColor(color) }} onClick={(event) => onDetail(event.currentTarget)} aria-label={`色${index + 1}、${hex}の詳細を表示`}>
        <span>{String(index + 1).padStart(2, '0')}</span>
        {locked !== undefined && <b>{locked ? 'ロック中' : 'ロックなし'}</b>}
      </button>
      <div className="tool-card-code">
        <div><small>{label ?? 'COLOR'}</small><code>{hex}</code></div>
        <button type="button" onClick={onCopy} aria-label={`${hex}をコピー`}>⧉</button>
      </div>
      <div className="tool-card-actions">
        {onLock && <button type="button" className={locked ? 'is-pressed' : ''} aria-pressed={locked} onClick={onLock}>{locked ? '🔒' : '🔓'} <span>{locked ? '固定' : 'ロック'}</span></button>}
        <button type="button" onClick={onAdd}>＋ <span>追加</span></button>
        {onMove && <button type="button" onClick={() => onMove(-1)} aria-label="左へ移動">←</button>}
        {onMove && <button type="button" onClick={() => onMove(1)} aria-label="右へ移動">→</button>}
        {onDelete && <button type="button" onClick={onDelete} aria-label={`${hex}を削除`}>×</button>}
      </div>
    </article>
  );
}

export default function Home() {
  const [mode, setMode] = useState<Mode>('convert');
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState({ id: 0, message: '' });
  const [detailColor, setDetailColor] = useState<Color | null>(null);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideInitialView, setGuideInitialView] = useState<EducationView>('start');
  const [guideInstance, setGuideInstance] = useState(0);
  const [presentationSource, setPresentationSource] = useState<PresentationSource>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>({ undoCount: 0, redoCount: 0, undoLabel: '', redoLabel: '' });
  const [hydrated, setHydrated] = useState(false);
  const updatesMenuButtonRef = useRef<HTMLButtonElement>(null);
  const privacyMenuButtonRef = useRef<HTMLButtonElement>(null);
  const projectFileInputRef = useRef<HTMLInputElement>(null);
  const colorDetailTriggerRef = useRef<HTMLElement | null>(null);
  const confirmationTriggerRef = useRef<HTMLElement | null>(null);
  const guideTriggerRef = useRef<HTMLElement | null>(null);
  const presentationTriggerRef = useRef<HTMLElement | null>(null);
  const undoStackRef = useRef<HistoryRecord[]>([]);
  const redoStackRef = useRef<HistoryRecord[]>([]);
  const storageFailureAnnouncedRef = useRef(false);
  const remoteStorageNoticeTimerRef = useRef<number | null>(null);
  const undoableStateRef = useRef<UndoableState>({
    myColors: INITIAL_COLORS,
    savedPalettes: [],
    recentColors: [],
    extractedColors: [],
    gradientStops: INITIAL_STOPS,
  });

  const [myColors, setMyColors] = useState<StoredColor[]>(INITIAL_COLORS);
  const [recentColors, setRecentColors] = useState<Color[]>([]);
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteName, setPaletteName] = useState('');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('hex');
  const [draggedColorId, setDraggedColorId] = useState<string | null>(null);

  const [converterInput, setConverterInput] = useState('#E8789A');
  const [converterColor, setConverterColor] = useState<Color>(hexColor('#E8789A'));
  const converterParsed = useMemo(() => parseColor(converterInput), [converterInput]);

  const [extractCount, setExtractCount] = useState(5);
  const [excludeWhite, setExcludeWhite] = useState(true);
  const [excludeBlack, setExcludeBlack] = useState(false);
  const [excludeTransparent, setExcludeTransparent] = useState(true);
  const [excludeLowSaturation, setExcludeLowSaturation] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageSize, setImageSize] = useState('');
  const [extractImageInfo, setExtractImageInfo] = useState<{ width: number; height: number } | null>(null);
  const [extractCrop, setExtractCrop] = useState<NormalizedCrop>(FULL_CROP);
  const [hasSourceFile, setHasSourceFile] = useState(false);
  const [extractedColors, setExtractedColors] = useState<Color[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceFileRef = useRef<File | null>(null);
  const imageUrlRef = useRef('');
  const imageJobRef = useRef(0);

  const [randomCount, setRandomCount] = useState(5);
  const [randomMode, setRandomMode] = useState<RandomMode>('pastel');
  const [randomBase, setRandomBase] = useState<Color>(hexColor('#E8789A'));
  const [randomSlots, setRandomSlots] = useState<RandomSlot[]>(INITIAL_RANDOM);

  const [pickerHsv, setPickerHsv] = useState<HSV>({ h: 342, s: 48, v: 91 });
  const [pickerAlpha, setPickerAlpha] = useState(1);
  const pickerColor = useMemo(() => hsvToRgb(pickerHsv, pickerAlpha), [pickerHsv, pickerAlpha]);
  const pickerHsl = useMemo(() => rgbToHsl(pickerColor), [pickerColor]);
  const [pickerHexDraft, setPickerHexDraft] = useState(formatHex(pickerColor));
  const svRef = useRef<HTMLDivElement>(null);
  const [pickerVisualMode, setPickerVisualMode] = useState<PickerVisualMode>('field');
  const [pickerImageInfo, setPickerImageInfo] = useState<PickerImageInfo | null>(null);
  const [pickerImagePoint, setPickerImagePoint] = useState<PickerImagePoint | null>(null);
  const [pickerImageError, setPickerImageError] = useState('');
  const [pickerImageLoading, setPickerImageLoading] = useState(false);
  const [pickerImageDragActive, setPickerImageDragActive] = useState(false);
  const [pickerSampleSize, setPickerSampleSize] = useState<PickerSampleSize>(1);
  const [pickerResolutionMode, setPickerResolutionMode] = useState<PickerResolutionMode>('optimized');
  const pickerImageCanvasRef = useRef<HTMLCanvasElement>(null);
  const pickerMagnifierCanvasRef = useRef<HTMLCanvasElement>(null);
  const pickerSampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pickerImageInputRef = useRef<HTMLInputElement>(null);
  const pickerImageJobRef = useRef(0);
  const pickerImageSourceRef = useRef<DecodedImage | null>(null);
  const resetPickerMagnifier = useCallback(() => {
    const magnifier = pickerMagnifierCanvasRef.current;
    if (!magnifier) return;
    magnifier.width = 1;
    magnifier.height = 1;
  }, []);

  const [gradientType, setGradientType] = useState<GradientType>('linear');
  const [gradientAngle, setGradientAngle] = useState(135);
  const [gradientStops, setGradientStops] = useState<GradientStop[]>(INITIAL_STOPS);
  const [selectedStopId, setSelectedStopId] = useState('stop-a');

  const currentTab = TAB_DATA.find((tab) => tab.id === mode)!;
  const activeColor = mode === 'picker' ? pickerColor : mode === 'random' ? randomSlots[0]?.color ?? converterColor : converterColor;
  const randomModeDefinition = RANDOM_MODE_DEFINITIONS.find((item) => item.id === randomMode)!;
  const palettePresentationColors = useMemo<PresentationColor[]>(() => myColors.map((item) => ({
    id: item.id,
    value: formatHex(item.color),
    name: item.name || undefined,
    role: COLOR_ROLE_LABELS[item.role],
    note: item.note || undefined,
  })), [myColors]);
  const randomPresentationColors = useMemo<PresentationColor[]>(() => randomSlots.map((slot, index) => ({
    id: slot.id,
    value: formatHex(slot.color),
    name: `${randomModeDefinition.label} ${index + 1}`,
    role: slot.locked ? '固定色' : '生成色',
  })), [randomModeDefinition.label, randomSlots]);

  const showToast = useCallback((message: string) => setToast({ id: Date.now() + Math.random(), message }), []);
  const closePalettePresentation = useCallback(() => {
    setPresentationSource(null);
    window.requestAnimationFrame(() => {
      const trigger = presentationTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById('main-workspace')?.focus();
    });
  }, []);
  const openPalettePresentation = (source: Exclude<PresentationSource, null>, trigger: HTMLElement) => {
    presentationTriggerRef.current = trigger;
    setPresentationSource(source);
  };
  const closeEducationGuide = useCallback(() => {
    setGuideOpen(false);
    window.requestAnimationFrame(() => {
      const trigger = guideTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById('main-workspace')?.focus();
    });
  }, []);
  const syncHistoryStatus = useCallback(() => {
    const undoRecord = undoStackRef.current.at(-1);
    const redoRecord = redoStackRef.current.at(-1);
    setHistoryStatus({
      undoCount: undoStackRef.current.length,
      redoCount: redoStackRef.current.length,
      undoLabel: undoRecord?.label ?? '',
      redoLabel: redoRecord?.label ?? '',
    });
  }, []);
  const captureUndoState = useCallback((keys: UndoKey[], source = undoableStateRef.current): Partial<UndoableState> => {
    const snapshot: Partial<UndoableState> = {};
    keys.forEach((key) => {
      if (key === 'myColors') snapshot.myColors = source.myColors;
      if (key === 'savedPalettes') snapshot.savedPalettes = source.savedPalettes;
      if (key === 'recentColors') snapshot.recentColors = source.recentColors;
      if (key === 'extractedColors') snapshot.extractedColors = source.extractedColors;
      if (key === 'gradientStops') snapshot.gradientStops = source.gradientStops;
    });
    return snapshot;
  }, []);
  const restoreUndoState = useCallback((snapshot: Partial<UndoableState>) => {
    undoableStateRef.current = { ...undoableStateRef.current, ...snapshot };
    if (snapshot.myColors !== undefined) setMyColors(snapshot.myColors);
    if (snapshot.savedPalettes !== undefined) setSavedPalettes(snapshot.savedPalettes);
    if (snapshot.recentColors !== undefined) setRecentColors(snapshot.recentColors);
    if (snapshot.extractedColors !== undefined) setExtractedColors(snapshot.extractedColors);
    if (snapshot.gradientStops !== undefined) {
      setGradientStops(snapshot.gradientStops);
      setSelectedStopId((current) => snapshot.gradientStops!.some((stop) => stop.id === current) ? current : (snapshot.gradientStops![0]?.id ?? ''));
    }
  }, []);
  const applyProjectSettings = useCallback((settings: ProjectSettings) => {
    setDarkMode(settings.darkMode);
    setExportFormat(settings.exportFormat);
    setExtractCount(settings.extractor.count);
    setExcludeWhite(settings.extractor.excludeWhite);
    setExcludeBlack(settings.extractor.excludeBlack);
    setExcludeTransparent(settings.extractor.excludeTransparent);
    setExcludeLowSaturation(settings.extractor.excludeLowSaturation);
    setExtractCrop(settings.extractor.crop);
    setRandomCount(settings.randomizer.count);
    setRandomMode(settings.randomizer.mode);
    setRandomBase(settings.randomizer.base);
    setRandomSlots(Array.from({ length: settings.randomizer.count }, (_, index) => INITIAL_RANDOM[index] ?? {
      id: createId('random'),
      color: makeRandomColor(settings.randomizer.mode, index, settings.randomizer.count, settings.randomizer.base),
      locked: false,
    }));
    setPickerSampleSize(settings.picker.sampleSize);
    setPickerResolutionMode(settings.picker.resolution);
  }, []);
  const applyProjectGradient = useCallback((gradient: ProjectData['gradient']) => {
    setGradientType(gradient.type);
    setGradientAngle(gradient.angle);
    restoreUndoState({ gradientStops: gradient.stops });
  }, [restoreUndoState]);
  const clearOperationHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryStatus();
  }, [syncHistoryStatus]);
  const persistStorageCategory = useCallback((key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      storageFailureAnnouncedRef.current = false;
    } catch {
      if (!storageFailureAnnouncedRef.current) showToast('ブラウザ保存を利用できません');
      storageFailureAnnouncedRef.current = true;
    }
  }, [showToast]);
  const commitHistory = useCallback((label: string, after: Partial<UndoableState>) => {
    const keys = Object.keys(after) as UndoKey[];
    if (!keys.length) return;
    const before = captureUndoState(keys);
    undoStackRef.current.push({ label, before, after });
    if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    redoStackRef.current = [];
    restoreUndoState(after);
    syncHistoryStatus();
  }, [captureUndoState, restoreUndoState, syncHistoryStatus]);
  const undoHistory = useCallback(() => {
    const record = undoStackRef.current.pop();
    if (!record) return;
    redoStackRef.current.push(record);
    restoreUndoState(record.before);
    syncHistoryStatus();
    showToast(`「${record.label}」を元に戻しました`);
  }, [restoreUndoState, showToast, syncHistoryStatus]);
  const redoHistory = useCallback(() => {
    const record = redoStackRef.current.pop();
    if (!record) return;
    undoStackRef.current.push(record);
    restoreUndoState(record.after);
    syncHistoryStatus();
    showToast(`「${record.label}」をやり直しました`);
  }, [restoreUndoState, showToast, syncHistoryStatus]);
  const closeUpdates = useCallback(() => {
    setUpdatesOpen(false);
    window.requestAnimationFrame(() => updatesMenuButtonRef.current?.focus());
  }, []);
  const closePrivacy = useCallback(() => {
    setPrivacyOpen(false);
    window.requestAnimationFrame(() => privacyMenuButtonRef.current?.focus());
  }, []);
  const openColorDetail = useCallback((color: Color, trigger?: HTMLElement) => {
    colorDetailTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setUpdatesOpen(false);
    setPrivacyOpen(false);
    setDetailColor(color);
  }, []);
  const closeColorDetail = useCallback(() => {
    setDetailColor(null);
    window.requestAnimationFrame(() => {
      const trigger = colorDetailTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById('main-workspace')?.focus();
    });
  }, []);
  const requestConfirmation = useCallback((request: ConfirmationRequest) => {
    confirmationTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmation(request);
  }, []);
  const closeConfirmation = useCallback(() => {
    setConfirmation(null);
    window.requestAnimationFrame(() => {
      const trigger = confirmationTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById('main-workspace')?.focus();
    });
  }, []);
  const runConfirmation = () => {
    const action = confirmation;
    if (!action) return;
    setConfirmation(null);
    action.onConfirm();
    window.requestAnimationFrame(() => {
      const trigger = confirmationTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById('main-workspace')?.focus();
    });
  };
  useEffect(() => {
    if (!toast.message) return;
    const timer = window.setTimeout(() => setToast((current) => current.id === toast.id ? { ...current, message: '' } : current), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    undoableStateRef.current = { myColors, savedPalettes, recentColors, extractedColors, gradientStops };
  }, [extractedColors, gradientStops, myColors, recentColors, savedPalettes]);

  /* State below is synchronized from browser-owned systems: derived picker text,
     URL state, localStorage, and document theme. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setPickerHexDraft(formatHex(pickerColor));
  }, [pickerColor]);

  useEffect(() => {
    const fromHash = window.location.hash.replace('#', '') as Mode;
    if (TAB_DATA.some((tab) => tab.id === fromHash)) setMode(fromHash);
    if (new URLSearchParams(window.location.search).get('panel') === 'data') setPrivacyOpen(true);
    let failedCategories = 0;
    const readCategory = (key: string, apply: (value: unknown) => boolean) => {
      try {
        const stored = localStorage.getItem(key);
        if (stored === null) return;
        if (!apply(JSON.parse(stored))) throw new Error('invalid-storage-category');
      } catch {
        failedCategories += 1;
      }
    };
    readCategory(PROJECT_STORAGE_KEYS.myColors, (value) => {
      const colors = migrateStoredColorCollection(value);
      if (!colors) return false;
      setMyColors(colors);
      return true;
    });
    readCategory(PROJECT_STORAGE_KEYS.recentColors, (value) => {
      const colors = migrateRecentColorCollection(value);
      if (!colors) return false;
      setRecentColors(colors);
      return true;
    });
    readCategory(PROJECT_STORAGE_KEYS.savedPalettes, (value) => {
      const palettes = migrateSavedPaletteCollection(value);
      if (!palettes) return false;
      setSavedPalettes(palettes);
      return true;
    });
    readCategory(PROJECT_STORAGE_KEYS.settings, (value) => {
      applyProjectSettings(migrateProjectSettings(value));
      return true;
    });
    readCategory(PROJECT_STORAGE_KEYS.gradient, (value) => {
      const gradient = migrateProjectGradient(value);
      if (!gradient) return false;
      applyProjectGradient(gradient);
      return true;
    });
    if (failedCategories) showToast(`${failedCategories}件の保存カテゴリを読み込めなかったため、該当項目だけ初期状態にしました`);
    setHydrated(true);
  }, [applyProjectGradient, applyProjectSettings, showToast]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

  useEffect(() => {
    if (hydrated) persistStorageCategory(PROJECT_STORAGE_KEYS.myColors, myColors);
  }, [hydrated, myColors, persistStorageCategory]);
  useEffect(() => {
    if (hydrated) persistStorageCategory(PROJECT_STORAGE_KEYS.recentColors, recentColors);
  }, [hydrated, persistStorageCategory, recentColors]);
  useEffect(() => {
    if (hydrated) persistStorageCategory(PROJECT_STORAGE_KEYS.savedPalettes, savedPalettes);
  }, [hydrated, persistStorageCategory, savedPalettes]);
  useEffect(() => {
    if (!hydrated) return;
    persistStorageCategory(PROJECT_STORAGE_KEYS.settings, {
      darkMode,
      exportFormat,
      extractor: { count: extractCount, excludeWhite, excludeBlack, excludeTransparent, excludeLowSaturation, crop: extractCrop },
      randomizer: { count: randomCount, mode: randomMode, base: randomBase },
      picker: { sampleSize: pickerSampleSize, resolution: pickerResolutionMode },
    });
  }, [darkMode, excludeBlack, excludeLowSaturation, excludeTransparent, excludeWhite, exportFormat, extractCount, extractCrop, hydrated, persistStorageCategory, pickerResolutionMode, pickerSampleSize, randomBase, randomCount, randomMode]);
  useEffect(() => {
    if (hydrated) persistStorageCategory(PROJECT_STORAGE_KEYS.gradient, { type: gradientType, angle: gradientAngle, stops: gradientStops });
  }, [gradientAngle, gradientStops, gradientType, hydrated, persistStorageCategory]);

  useEffect(() => {
    if (!hydrated) return;
    const announceRemoteSync = () => {
      if (remoteStorageNoticeTimerRef.current !== null) window.clearTimeout(remoteStorageNoticeTimerRef.current);
      remoteStorageNoticeTimerRef.current = window.setTimeout(() => {
        showToast('別のタブで変更された保存データを同期しました');
        remoteStorageNoticeTimerRef.current = null;
      }, 80);
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== localStorage) return;
      try {
        if (event.key === null) {
          restoreUndoState({ myColors: initialStoredColors(), recentColors: [], savedPalettes: [], gradientStops: initialGradientStops() });
          setGradientType('linear');
          setGradientAngle(135);
          applyProjectSettings(DEFAULT_PROJECT_SETTINGS);
        } else if (event.key === PROJECT_STORAGE_KEYS.myColors) {
          const colors = event.newValue === null ? initialStoredColors() : migrateStoredColorCollection(JSON.parse(event.newValue));
          if (!colors) throw new Error('invalid-colors');
          restoreUndoState({ myColors: colors });
        } else if (event.key === PROJECT_STORAGE_KEYS.recentColors) {
          const colors = event.newValue === null ? [] : migrateRecentColorCollection(JSON.parse(event.newValue));
          if (!colors) throw new Error('invalid-history');
          restoreUndoState({ recentColors: colors });
        } else if (event.key === PROJECT_STORAGE_KEYS.savedPalettes) {
          const palettes = event.newValue === null ? [] : migrateSavedPaletteCollection(JSON.parse(event.newValue));
          if (!palettes) throw new Error('invalid-palettes');
          restoreUndoState({ savedPalettes: palettes });
        } else if (event.key === PROJECT_STORAGE_KEYS.settings) {
          applyProjectSettings(event.newValue === null ? DEFAULT_PROJECT_SETTINGS : migrateProjectSettings(JSON.parse(event.newValue)));
        } else if (event.key === PROJECT_STORAGE_KEYS.gradient) {
          const gradient = event.newValue === null
            ? { type: 'linear' as const, angle: 135, stops: initialGradientStops() }
            : migrateProjectGradient(JSON.parse(event.newValue));
          if (!gradient) throw new Error('invalid-gradient');
          applyProjectGradient(gradient);
        } else return;
        clearOperationHistory();
        announceRemoteSync();
      } catch {
        showToast('別のタブから届いた保存データを検証できませんでした');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (remoteStorageNoticeTimerRef.current !== null) window.clearTimeout(remoteStorageNoticeTimerRef.current);
    };
  }, [applyProjectGradient, applyProjectSettings, clearOperationHistory, hydrated, restoreUndoState, showToast]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!detailColor && !updatesOpen && !privacyOpen && !confirmation) return;
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (confirmation) closeConfirmation();
      else if (privacyOpen) closePrivacy();
      else if (updatesOpen) closeUpdates();
      else closeColorDetail();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [closeColorDetail, closeConfirmation, closePrivacy, closeUpdates, confirmation, detailColor, privacyOpen, updatesOpen]);

  useEffect(() => {
    if (!updatesOpen && !privacyOpen && !detailColor && !confirmation) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [confirmation, detailColor, privacyOpen, updatesOpen]);

  useEffect(() => {
    const handleHistoryShortcut = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || (!event.ctrlKey && !event.metaKey) || event.repeat || confirmation || detailColor || privacyOpen || updatesOpen || guideOpen || presentationSource) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey && undoStackRef.current.length) {
        event.preventDefault();
        undoHistory();
      } else if ((key === 'y' || (key === 'z' && event.shiftKey)) && redoStackRef.current.length) {
        event.preventDefault();
        redoHistory();
      }
    };
    window.addEventListener('keydown', handleHistoryShortcut);
    return () => window.removeEventListener('keydown', handleHistoryShortcut);
  }, [confirmation, detailColor, guideOpen, presentationSource, privacyOpen, redoHistory, undoHistory, updatesOpen]);

  const touchRecent = useCallback((color: Color) => {
    setRecentColors((current) => {
      const next = [color, ...current.filter((item) => colorKey(item) !== colorKey(color))].slice(0, 24);
      undoableStateRef.current = { ...undoableStateRef.current, recentColors: next };
      return next;
    });
  }, []);

  const copyText = useCallback(async (text: string, color?: Color) => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else if (!fallbackCopy(text)) throw new Error('copy failed');
      if (color) touchRecent(color);
      showToast(`${text.length > 48 ? '内容' : text} をコピーしました`);
    } catch {
      if (fallbackCopy(text)) {
        if (color) touchRecent(color);
        showToast('コピーしました');
      } else showToast('コピーできませんでした');
    }
  }, [showToast, touchRecent]);

  const addColorsToPalette = useCallback((colors: Color[], label = '色をパレットに追加') => {
    const unique = [...new Map(colors.map((color) => {
      const normalized = normalizeColor(color);
      return [colorKey(normalized), normalized] as const;
    })).values()];
    if (!unique.length) {
      showToast('追加する色がありません');
      return;
    }
    const current = undoableStateRef.current.myColors;
    const currentKeys = new Set(current.map((item) => colorKey(item.color)));
    const additions = unique.filter((color) => !currentKeys.has(colorKey(color)));
    if (!additions.length) {
      showToast(unique.length === 1 ? `${formatHex(unique[0])} は登録済みです` : '追加できる新しい色がありません');
      return;
    }
    const available = Math.max(0, 60 - current.length);
    const accepted = additions.slice(0, available);
    if (!accepted.length) {
      showToast('マイパレットは60色までです。不要な色を削除してから追加してください');
      return;
    }
    const nextColors = [...current, ...accepted.map((color) => ({ id: createId('color'), color, favorite: false, locked: false, name: '', role: 'custom' as const, note: '' }))];
    commitHistory(label, { myColors: nextColors });
    const additionKeys = new Set(accepted.map(colorKey));
    setRecentColors((currentRecent) => {
      const next = [...accepted, ...currentRecent.filter((item) => !additionKeys.has(colorKey(item)))].slice(0, 24);
      undoableStateRef.current = { ...undoableStateRef.current, recentColors: next };
      return next;
    });
    const limitMessage = accepted.length < additions.length ? `（上限のため${accepted.length}色）` : '';
    showToast(accepted.length === 1 ? `${formatHex(accepted[0])} をパレットに追加しました${limitMessage}` : `${accepted.length}色をパレットに追加しました${limitMessage}`);
  }, [commitHistory, showToast]);

  const addToPalette = useCallback((color: Color) => {
    addColorsToPalette([color], '色をパレットに追加');
  }, [addColorsToPalette]);

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode);
    window.history.replaceState(null, '', `#${nextMode}`);
  };

  const openEducationGuide = (view: EducationView = 'start', trigger?: HTMLElement) => {
    guideTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setDetailColor(null);
    setPrivacyOpen(false);
    setUpdatesOpen(false);
    setGuideInitialView(view);
    setGuideInstance((current) => current + 1);
    setGuideOpen(true);
  };

  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_DATA.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_DATA.length) % TAB_DATA.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_DATA.length - 1;
    else return;
    event.preventDefault();
    switchMode(TAB_DATA[nextIndex].id);
    document.getElementById(`tab-${TAB_DATA[nextIndex].id}`)?.focus();
  };

  const handleDialogKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!event.currentTarget.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const processImage = useCallback(async (file: File, refreshPreview = true) => {
    const jobId = ++imageJobRef.current;
    if (!isSupportedImageFile(file)) {
      setAnalyzing(false);
      setImageError('PNG・JPG・WebP・GIF・HEICの画像を選んでください。');
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setAnalyzing(false);
      setImageError('25MB以下の画像を選んでください。');
      return;
    }
    setAnalyzing(true);
    setImageError('');
    let decoded: DecodedImage | null = null;
    try {
      decoded = await decodeImageFile(file);
      if (jobId !== imageJobRef.current) return;
      if (!decoded.width || !decoded.height || decoded.width * decoded.height > MAX_DECODED_PIXELS) throw new Error('decoded-image-too-large');

      const crop = refreshPreview ? FULL_CROP : extractCrop;
      const sourceX = Math.floor(decoded.width * crop.x);
      const sourceY = Math.floor(decoded.height * crop.y);
      const sourceRight = Math.max(sourceX + 1, Math.min(decoded.width, Math.ceil(decoded.width * (crop.x + crop.width))));
      const sourceBottom = Math.max(sourceY + 1, Math.min(decoded.height, Math.ceil(decoded.height * (crop.y + crop.height))));
      const sourceWidth = sourceRight - sourceX;
      const sourceHeight = sourceBottom - sourceY;
      const fitted = fitImageDimensions(sourceWidth, sourceHeight, 65_536, MAX_CANVAS_SIDE);
      const { width, height } = fitted;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('canvas unavailable');
      context.drawImage(decoded.source, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
      const data = context.getImageData(0, 0, width, height).data;
      const colors = extractDominantColors(data, { count: extractCount, excludeWhite, excludeBlack, excludeTransparent, excludeLowSaturation });
      if (jobId !== imageJobRef.current) return;
      setExtractedColors(colors);
      setImageSize(`${decoded.width.toLocaleString()} × ${decoded.height.toLocaleString()} px${crop.width < 1 || crop.height < 1 ? '・指定範囲を解析' : ''}`);
      if (refreshPreview) {
        let previewBlob: Blob = file;
        if (isHeicImageFile(file)) {
          const previewSize = fitImageDimensions(decoded.width, decoded.height, 4_000_000, MAX_CANVAS_SIDE);
          const previewCanvas = document.createElement('canvas');
          previewCanvas.width = previewSize.width;
          previewCanvas.height = previewSize.height;
          const previewContext = previewCanvas.getContext('2d');
          if (!previewContext) throw new Error('canvas unavailable');
          previewContext.drawImage(decoded.source, 0, 0, previewCanvas.width, previewCanvas.height);
          previewBlob = await new Promise<Blob>((resolve, reject) => previewCanvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('preview unavailable')), 'image/png'));
          if (jobId !== imageJobRef.current) return;
        }
        if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
        const nextUrl = URL.createObjectURL(previewBlob);
        imageUrlRef.current = nextUrl;
        setImageUrl(nextUrl);
        setImageName(file.name || '貼り付けた画像');
        setExtractImageInfo({ width: decoded.width, height: decoded.height });
        setExtractCrop(FULL_CROP);
        sourceFileRef.current = file;
        setHasSourceFile(true);
      }
      if (!colors.length) setImageError('条件に合う色が見つかりませんでした。除外設定を減らして再抽出してください。');
      else showToast(`${colors.length}色を抽出しました`);
    } catch (error) {
      if (jobId !== imageJobRef.current) return;
      const message = error instanceof Error ? error.message : '';
      if (message === 'decoded-image-too-large') setImageError('展開後が32メガピクセルを超えるため処理できません。画像を縮小してからお試しください。');
      else if (isHeicImageFile(file)) setImageError('このブラウザではHEIC画像を読み込めませんでした。写真アプリでJPEG・PNGへ書き出してからお試しください。');
      else setImageError('画像を読み込めませんでした。別の画像でお試しください。');
      if (refreshPreview) setExtractedColors([]);
    } finally {
      decoded?.dispose();
      if (jobId === imageJobRef.current) setAnalyzing(false);
    }
  }, [excludeBlack, excludeLowSaturation, excludeTransparent, excludeWhite, extractCount, extractCrop, showToast]);

  const processPickerImage = useCallback(async (file: File) => {
    setPickerVisualMode('image');
    setPickerImageDragActive(false);
    const jobId = ++pickerImageJobRef.current;
    if (!isSupportedImageFile(file)) {
      setPickerImageLoading(false);
      setPickerImageError('PNG・JPG・WebP・GIF・HEICの画像を選んでください。');
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setPickerImageLoading(false);
      setPickerImageError('25MB以下の画像を選んでください。');
      return;
    }

    setPickerImageLoading(true);
    setPickerImageError('');
    let decoded: DecodedImage | null = null;

    try {
      decoded = await decodeImageFile(file);
      if (jobId !== pickerImageJobRef.current) return;
      const { width: sourceWidth, height: sourceHeight } = decoded;
      if (!sourceWidth || !sourceHeight) throw new Error('empty-image');
      if (sourceWidth * sourceHeight > MAX_DECODED_PIXELS) throw new Error('decoded-image-too-large');

      const previewSize = fitImageDimensions(sourceWidth, sourceHeight, MAX_PICKER_PIXELS, MAX_CANVAS_SIDE);
      const canvasWidth = previewSize.width;
      const canvasHeight = previewSize.height;
      const visibleCanvas = pickerImageCanvasRef.current;
      const visibleContext = visibleCanvas?.getContext('2d', { willReadFrequently: true });
      if (!visibleCanvas || !visibleContext) throw new Error('picker canvas unavailable');
      visibleCanvas.width = canvasWidth;
      visibleCanvas.height = canvasHeight;
      visibleContext.drawImage(decoded.source, 0, 0, canvasWidth, canvasHeight);
      visibleContext.getImageData(0, 0, 1, 1);

      pickerImageSourceRef.current?.dispose();
      pickerImageSourceRef.current = decoded;
      decoded = null;

      setPickerImageInfo({
        name: file.name || '貼り付けた画像',
        sourceWidth,
        sourceHeight,
        canvasWidth,
        canvasHeight,
        format: detectImageFileFormat(file)?.toUpperCase() ?? 'IMAGE',
        resized: canvasWidth !== sourceWidth || canvasHeight !== sourceHeight,
      });
      setPickerImagePoint(null);
      resetPickerMagnifier();
      showToast('画像を読み込みました。クリックして色を取得できます');
    } catch (error) {
      if (jobId === pickerImageJobRef.current) {
        const message = error instanceof Error ? error.message : '';
        if (message === 'decoded-image-too-large') setPickerImageError('展開後が32メガピクセルを超えるため処理できません。画像を縮小してからお試しください。');
        else if (isHeicImageFile(file)) setPickerImageError('このブラウザではHEIC画像を読み込めませんでした。写真アプリでJPEG・PNGへ書き出してからお試しください。');
        else setPickerImageError('画像を読み込めませんでした。別の画像でお試しください。');
      }
    } finally {
      decoded?.dispose();
      if (jobId === pickerImageJobRef.current) setPickerImageLoading(false);
    }
  }, [resetPickerMagnifier, showToast]);

  useEffect(() => {
    const pickerImageActive = mode === 'picker' && pickerVisualMode === 'image';
    if (mode !== 'extract' && !pickerImageActive) return;
    const paste = (event: ClipboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      const file = [...(event.clipboardData?.files ?? [])].find(isSupportedImageFile)
        ?? [...(event.clipboardData?.items ?? [])].find((item) => item.kind === 'file' && (item.type.startsWith('image/') || !item.type))?.getAsFile();
      if (file) {
        event.preventDefault();
        if (pickerImageActive) void processPickerImage(file);
        else void processImage(file);
      }
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [mode, pickerVisualMode, processImage, processPickerImage]);

  useEffect(() => () => {
    imageJobRef.current += 1;
    pickerImageJobRef.current += 1;
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    pickerImageSourceRef.current?.dispose();
    pickerImageSourceRef.current = null;
  }, []);

  const moveExtracted = (index: number, direction: -1 | 1) => {
    const current = undoableStateRef.current.extractedColors;
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    commitHistory('抽出色を並べ替え', { extractedColors: next });
  };

  const requestDeleteExtractedColor = (index: number, color: Color) => {
    requestConfirmation({
      title: '抽出色を削除しますか？',
      message: `${formatHex(color)} を抽出結果から削除します。削除後も「元に戻す」で復元できます。`,
      confirmLabel: '削除する',
      onConfirm: () => {
        const current = undoableStateRef.current.extractedColors;
        const resolvedIndex = colorKey(current[index] ?? color) === colorKey(color) ? index : current.findIndex((item) => colorKey(item) === colorKey(color));
        if (resolvedIndex < 0) return;
        commitHistory('抽出色を削除', { extractedColors: current.filter((_, colorIndex) => colorIndex !== resolvedIndex) });
        showToast(`${formatHex(color)} を抽出結果から削除しました`);
      },
    });
  };

  const regenerateRandom = useCallback(() => {
    setRandomSlots((current) => Array.from({ length: randomCount }, (_, index) => {
      const existing = current[index];
      if (existing?.locked) return existing;
      return { id: existing?.id ?? createId('random'), color: makeRandomColor(randomMode, index, randomCount, randomBase), locked: false };
    }));
    showToast('新しいパレットを生成しました');
  }, [randomBase, randomCount, randomMode, showToast]);

  const changeRandomMode = (nextMode: RandomMode) => {
    setRandomMode(nextMode);
    setRandomSlots((current) => Array.from({ length: randomCount }, (_, index) => {
      const existing = current[index];
      if (existing?.locked) return existing;
      return { id: existing?.id ?? createId('random'), color: makeRandomColor(nextMode, index, randomCount, randomBase), locked: false };
    }));
    const label = RANDOM_MODE_LABELS.find((item) => item.id === nextMode)?.label ?? nextMode;
    showToast(`${label}モードでパレットを生成しました`);
  };

  const changeRandomBase = (nextBase: Color) => {
    const previousHsl = rgbToHsl(randomBase);
    const nextHsl = rgbToHsl(nextBase);
    setRandomBase(nextBase);
    const theoryMode = ['complementary', 'analogous', 'triad', 'tetrad', 'split'].includes(randomMode);
    if (randomMode !== 'mono' && !theoryMode) return;
    setRandomSlots((current) => current.map((slot) => {
      if (slot.locked) return slot;
      const slotHsl = rgbToHsl(slot.color);
      const adjusted = randomMode === 'mono'
        ? { h: nextHsl.h, s: nextHsl.s, l: slotHsl.l }
        : {
            h: wrapHue(slotHsl.h + nextHsl.h - previousHsl.h),
            s: clamp(slotHsl.s + nextHsl.s - previousHsl.s, 0, 100),
            l: clamp(slotHsl.l + nextHsl.l - previousHsl.l, 0, 100),
          };
      return { ...slot, color: hslToRgb(adjusted, slot.color.a) };
    }));
  };

  const changeRandomCount = (nextCount: number) => {
    setRandomCount(nextCount);
    setRandomSlots((current) => Array.from({ length: nextCount }, (_, index) => current[index] ?? { id: createId('random'), color: makeRandomColor(randomMode, index, nextCount, randomBase), locked: false }));
  };

  const updatePickerFromColor = (color: Color) => {
    const hsv = rgbToHsv(color);
    setPickerHsv((current) => ({ h: hsv.s === 0 ? current.h : hsv.h, s: hsv.s, v: hsv.v }));
    setPickerAlpha(color.a);
  };

  const renderPickerMagnifier = (
    previewX: number,
    previewY: number,
    sourceX: number,
    sourceY: number,
    sampleSize: PickerSampleSize,
    resolutionMode: PickerResolutionMode,
  ) => {
    const magnifier = pickerMagnifierCanvasRef.current;
    const preview = pickerImageCanvasRef.current;
    const decoded = pickerImageSourceRef.current;
    const imageSource = resolutionMode === 'original' ? decoded?.source : preview;
    const imageWidth = resolutionMode === 'original' ? decoded?.width : preview?.width;
    const imageHeight = resolutionMode === 'original' ? decoded?.height : preview?.height;
    const centerX = resolutionMode === 'original' ? sourceX : previewX;
    const centerY = resolutionMode === 'original' ? sourceY : previewY;
    if (!magnifier || !imageSource || !imageWidth || !imageHeight) return;
    const context = magnifier.getContext('2d');
    if (!context) return;
    const cells = 11;
    const cellSize = 12;
    const radius = Math.floor(cells / 2);
    magnifier.width = cells * cellSize;
    magnifier.height = cells * cellSize;
    context.clearRect(0, 0, magnifier.width, magnifier.height);
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, magnifier.width, magnifier.height);
    context.imageSmoothingEnabled = false;
    for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        const pixelX = clamp(centerX + offsetX, 0, imageWidth - 1);
        const pixelY = clamp(centerY + offsetY, 0, imageHeight - 1);
        context.drawImage(imageSource, pixelX, pixelY, 1, 1, (offsetX + radius) * cellSize, (offsetY + radius) * cellSize, cellSize, cellSize);
      }
    }
    context.strokeStyle = 'rgba(255,255,255,.28)';
    context.lineWidth = 1;
    for (let index = 1; index < cells; index += 1) {
      context.beginPath(); context.moveTo(index * cellSize + .5, 0); context.lineTo(index * cellSize + .5, magnifier.height); context.stroke();
      context.beginPath(); context.moveTo(0, index * cellSize + .5); context.lineTo(magnifier.width, index * cellSize + .5); context.stroke();
    }
    const sampleRadius = (sampleSize - 1) / 2;
    context.strokeStyle = '#FFFFFF';
    context.lineWidth = 2;
    context.strokeRect((radius - sampleRadius) * cellSize + 1, (radius - sampleRadius) * cellSize + 1, sampleSize * cellSize - 2, sampleSize * cellSize - 2);
    context.strokeStyle = '#111318';
    context.lineWidth = 1;
    context.strokeRect((radius - sampleRadius) * cellSize + 2.5, (radius - sampleRadius) * cellSize + 2.5, sampleSize * cellSize - 5, sampleSize * cellSize - 5);
  };

  const samplePickerImageAt = (
    x: number,
    y: number,
    sourceOverride?: { x: number; y: number },
    sampleSize = pickerSampleSize,
    resolutionMode = pickerResolutionMode,
  ) => {
    const canvas = pickerImageCanvasRef.current;
    if (!canvas || !pickerImageInfo || !canvas.width || !canvas.height) return;
    const pixelX = clamp(Math.round(x), 0, canvas.width - 1);
    const pixelY = clamp(Math.round(y), 0, canvas.height - 1);
    const sourcePoint = sourceOverride ?? mapPreviewPointToSource(pixelX + .5, pixelY + .5, canvas.width, canvas.height, pickerImageInfo.sourceWidth, pickerImageInfo.sourceHeight);
    try {
      const radius = (sampleSize - 1) / 2;
      let color: Color;
      if (resolutionMode === 'original') {
        const decoded = pickerImageSourceRef.current;
        if (!decoded) throw new Error('source unavailable');
        const left = Math.max(0, sourcePoint.x - radius);
        const top = Math.max(0, sourcePoint.y - radius);
        const right = Math.min(decoded.width - 1, sourcePoint.x + radius);
        const bottom = Math.min(decoded.height - 1, sourcePoint.y + radius);
        const width = right - left + 1;
        const height = bottom - top + 1;
        const scratch = pickerSampleCanvasRef.current ?? document.createElement('canvas');
        pickerSampleCanvasRef.current = scratch;
        if (scratch.width !== width) scratch.width = width;
        if (scratch.height !== height) scratch.height = height;
        const context = scratch.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('canvas unavailable');
        context.drawImage(decoded.source, left, top, width, height, 0, 0, width, height);
        color = averagePixelRegion(context.getImageData(0, 0, width, height), width, height, sourcePoint.x - left, sourcePoint.y - top, sampleSize);
      } else {
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('canvas unavailable');
        const left = Math.max(0, pixelX - radius);
        const top = Math.max(0, pixelY - radius);
        const right = Math.min(canvas.width - 1, pixelX + radius);
        const bottom = Math.min(canvas.height - 1, pixelY + radius);
        const width = right - left + 1;
        const height = bottom - top + 1;
        color = averagePixelRegion(context.getImageData(left, top, width, height), width, height, pixelX - left, pixelY - top, sampleSize);
      }
      updatePickerFromColor(color);
      setPickerImagePoint({ previewX: pixelX, previewY: pixelY, sourceX: sourcePoint.x, sourceY: sourcePoint.y, color });
      renderPickerMagnifier(pixelX, pixelY, sourcePoint.x, sourcePoint.y, sampleSize, resolutionMode);
      setPickerImageError('');
    } catch {
      setPickerImageError('この位置の色を取得できませんでした。');
    }
  };

  const updatePickerImageFromPointer = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const point = mapPreviewPointToSource(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
      canvas.width,
      canvas.height,
    );
    samplePickerImageAt(point.x, point.y);
  };

  const handlePickerImageKey = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (!pickerImageInfo || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    if (pickerResolutionMode === 'original') {
      const currentX = pickerImagePoint?.sourceX ?? Math.floor(pickerImageInfo.sourceWidth / 2);
      const currentY = pickerImagePoint?.sourceY ?? Math.floor(pickerImageInfo.sourceHeight / 2);
      const sourceX = clamp(currentX + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0), 0, pickerImageInfo.sourceWidth - 1);
      const sourceY = clamp(currentY + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0), 0, pickerImageInfo.sourceHeight - 1);
      samplePickerImageAt(
        ((sourceX + .5) / pickerImageInfo.sourceWidth) * pickerImageInfo.canvasWidth - .5,
        ((sourceY + .5) / pickerImageInfo.sourceHeight) * pickerImageInfo.canvasHeight - .5,
        { x: sourceX, y: sourceY },
      );
    } else {
      const currentX = pickerImagePoint?.previewX ?? Math.floor(pickerImageInfo.canvasWidth / 2);
      const currentY = pickerImagePoint?.previewY ?? Math.floor(pickerImageInfo.canvasHeight / 2);
      samplePickerImageAt(
        currentX + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        currentY + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
      );
    }
  };

  const handlePickerImageDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setPickerImageDragActive(false);
    const file = [...event.dataTransfer.files][0];
    if (file) void processPickerImage(file);
  };

  const clearPickerImage = () => {
    pickerImageJobRef.current += 1;
    pickerImageSourceRef.current?.dispose();
    pickerImageSourceRef.current = null;
    const canvas = pickerImageCanvasRef.current;
    if (canvas) {
      canvas.width = 1;
      canvas.height = 1;
    }
    if (pickerImageInputRef.current) pickerImageInputRef.current.value = '';
    resetPickerMagnifier();
    setPickerImageInfo(null);
    setPickerImagePoint(null);
    setPickerImageError('');
    setPickerImageLoading(false);
    setPickerImageDragActive(false);
  };

  const updateSvFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setPickerHsv((current) => ({ ...current, s: clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100), v: clamp((1 - (event.clientY - rect.top) / rect.height) * 100, 0, 100) }));
  };

  const handleSvKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 1;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    setPickerHsv((current) => ({
      ...current,
      s: clamp(current.s + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0), 0, 100),
      v: clamp(current.v + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0), 0, 100),
    }));
  };

  const sortedStops = useMemo(() => [...gradientStops].sort((a, b) => a.position - b.position), [gradientStops]);
  const stopString = sortedStops.map((stop) => `${formatRgb(stop.color, stop.color.a < 0.999)} ${Math.round(stop.position)}%`).join(', ');
  const gradientValue = gradientType === 'linear'
    ? `linear-gradient(${gradientAngle}deg, ${stopString})`
    : gradientType === 'radial'
      ? `radial-gradient(circle at center, ${stopString})`
      : `conic-gradient(from ${gradientAngle}deg at center, ${stopString})`;
  const gradientCss = `background: ${gradientValue};`;

  const updateGradientStop = (id: string, patch: Partial<GradientStop>) => {
    setGradientStops((current) => current.map((stop) => stop.id === id ? { ...stop, ...patch } : stop));
  };

  const addGradientStop = () => {
    const currentStops = undoableStateRef.current.gradientStops;
    if (currentStops.length >= 8) {
      showToast('ストップは8色までです');
      return;
    }
    const currentSorted = [...currentStops].sort((a, b) => a.position - b.position);
    let widest = { start: currentSorted[0], end: currentSorted[1], gap: currentSorted[1].position - currentSorted[0].position };
    for (let index = 1; index < currentSorted.length - 1; index += 1) {
      const gap = currentSorted[index + 1].position - currentSorted[index].position;
      if (gap > widest.gap) widest = { start: currentSorted[index], end: currentSorted[index + 1], gap };
    }
    const position = Math.round((widest.start.position + widest.end.position) / 2);
    const stop = { id: createId('stop'), color: mixColors(widest.start.color, widest.end.color), position };
    commitHistory('グラデーションストップを追加', { gradientStops: [...currentStops, stop] });
    setSelectedStopId(stop.id);
  };

  const removeGradientStop = (id: string) => {
    if (gradientStops.length <= 2) {
      showToast('グラデーションには2色以上必要です');
      return;
    }
    const stop = gradientStops.find((item) => item.id === id);
    if (!stop) return;
    requestConfirmation({
      title: 'カラーストップを削除しますか？',
      message: `${formatHex(stop.color)} のストップを削除します。削除後も「元に戻す」で復元できます。`,
      confirmLabel: '削除する',
      onConfirm: () => {
        const current = undoableStateRef.current.gradientStops;
        if (current.length <= 2 || !current.some((item) => item.id === id)) return;
        const next = current.filter((item) => item.id !== id);
        commitHistory('グラデーションストップを削除', { gradientStops: next });
        setSelectedStopId(next[0].id);
        showToast('カラーストップを削除しました');
      },
    });
  };

  const paletteText = useMemo(() => {
    const colors = myColors.map((item) => item.color);
    if (exportFormat === 'semantic') return semanticCssVariables(myColors);
    if (exportFormat === 'css') return `:root {\n${colors.map((color, index) => `  --color-${index + 1}: ${formatHex(color)};`).join('\n')}\n}`;
    if (exportFormat === 'json') return JSON.stringify({ colors: colors.map((color) => formatHex(color)) }, null, 2);
    if (exportFormat === 'rgb') return colors.map((color) => formatRgb(color)).join('\n');
    return colors.map((color) => formatHex(color)).join('\n');
  }, [exportFormat, myColors]);

  const downloadPalettePng = () => {
    if (!myColors.length) {
      showToast('PNGにする色がありません');
      return;
    }
    const canvas = document.createElement('canvas');
    const width = Math.max(1200, myColors.length * 140);
    const swatchHeight = 340;
    canvas.width = width;
    canvas.height = 480;
    const context = canvas.getContext('2d');
    if (!context) return;
    const cardWidth = width / myColors.length;
    myColors.forEach((item, index) => {
      context.fillStyle = formatRgb(item.color, true);
      context.fillRect(index * cardWidth, 0, Math.ceil(cardWidth), swatchHeight);
    });
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, swatchHeight, width, 140);
    context.fillStyle = '#1B1D22';
    context.font = `${Math.max(20, Math.min(34, 180 / myColors.length))}px ui-monospace, monospace`;
    context.textAlign = 'center';
    myColors.forEach((item, index) => context.fillText(formatHex(item.color), index * cardWidth + cardWidth / 2, 418));
    const link = document.createElement('a');
    link.download = 'color-toolbox-palette.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('PNGをダウンロードしました');
  };

  const saveNamedPalette = () => {
    const name = paletteName.trim();
    if (!name) {
      showToast('パレット名を入力してください');
      return;
    }
    if (!myColors.length) {
      showToast('登録する色がありません');
      return;
    }
    const currentPalettes = undoableStateRef.current.savedPalettes;
    if (currentPalettes.length >= 24) {
      showToast('名前付きパレットは24件までです。不要なパレットを削除してください');
      return;
    }
    const currentColors = undoableStateRef.current.myColors;
    const palette: SavedPalette = {
      id: createId('palette'),
      name: name.slice(0, 60),
      colors: currentColors.map(({ id: _id, ...item }) => {
        void _id;
        return item;
      }),
      createdAt: Date.now(),
      favorite: false,
    };
    commitHistory('名前付きパレットを登録', { savedPalettes: [palette, ...currentPalettes] });
    setPaletteName('');
    showToast(`「${name}」を名前付きで登録しました`);
  };

  const moveMyColor = (id: string, direction: -1 | 1) => {
    const current = undoableStateRef.current.myColors;
    const index = current.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return;
    if (current[index].locked || current[target].locked) {
      showToast('固定色をまたぐ並べ替えはできません');
      return;
    }
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    commitHistory('マイパレットを並べ替え', { myColors: next });
  };

  const dropMyColor = (targetId: string) => {
    if (!draggedColorId || draggedColorId === targetId) return;
    const current = undoableStateRef.current.myColors;
    const from = current.findIndex((item) => item.id === draggedColorId);
    const to = current.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) {
      setDraggedColorId(null);
      return;
    }
    if (current.slice(Math.min(from, to), Math.max(from, to) + 1).some((item) => item.locked)) {
      setDraggedColorId(null);
      showToast('固定色をまたぐ並べ替えはできません');
      return;
    }
    const next = [...current];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commitHistory('マイパレットを並べ替え', { myColors: next });
    setDraggedColorId(null);
  };

  const toggleMyColorFavorite = (id: string) => {
    const current = undoableStateRef.current.myColors;
    if (!current.some((item) => item.id === id)) return;
    commitHistory('色のお気に入りを変更', { myColors: current.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item) });
  };

  const updateMyColorMetadata = (id: string, patch: Partial<Pick<StoredColor, 'name' | 'role' | 'note' | 'locked'>>, label: string) => {
    const current = undoableStateRef.current.myColors;
    const target = current.find((item) => item.id === id);
    if (!target) return;
    const nextItem = { ...target, ...patch };
    if (target.name === nextItem.name && target.role === nextItem.role && target.note === nextItem.note && target.locked === nextItem.locked) return;
    commitHistory(label, { myColors: current.map((item) => item.id === id ? nextItem : item) });
    showToast(label);
  };

  const updateMyColorDraft = (id: string, patch: Partial<Pick<StoredColor, 'name' | 'note'>>) => {
    const current = undoableStateRef.current.myColors;
    const target = current.find((item) => item.id === id);
    if (!target) return;
    const next = current.map((item) => item.id === id ? { ...item, ...patch } : item);
    undoableStateRef.current = { ...undoableStateRef.current, myColors: next };
    setMyColors(next);
  };

  const commitMyColorDraft = (
    id: string,
    beforePatch: Partial<Pick<StoredColor, 'name' | 'note'>>,
    afterPatch: Partial<Pick<StoredColor, 'name' | 'note'>>,
    label: string,
  ) => {
    const current = undoableStateRef.current.myColors;
    const target = current.find((item) => item.id === id);
    if (!target) return;
    const beforeItem = { ...target, ...beforePatch };
    const afterItem = { ...target, ...afterPatch };
    const before = current.map((item) => item.id === id ? beforeItem : item);
    const after = current.map((item) => item.id === id ? afterItem : item);
    const changed = beforeItem.name !== afterItem.name || beforeItem.note !== afterItem.note;
    if (!changed) {
      restoreUndoState({ myColors: after });
      return;
    }
    undoStackRef.current.push({ label, before: { myColors: before }, after: { myColors: after } });
    if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    redoStackRef.current = [];
    restoreUndoState({ myColors: after });
    syncHistoryStatus();
    showToast(label);
  };

  const requestDeleteMyColor = (item: StoredColor) => {
    if (item.locked) {
      showToast('固定を解除してから削除してください');
      return;
    }
    requestConfirmation({
      title: 'マイパレットから削除しますか？',
      message: `${formatHex(item.color)} をマイパレットから削除します。削除後も「元に戻す」で復元できます。`,
      confirmLabel: '削除する',
      onConfirm: () => {
        const current = undoableStateRef.current.myColors;
        if (!current.some((color) => color.id === item.id)) return;
        commitHistory('マイパレットの色を削除', { myColors: current.filter((color) => color.id !== item.id) });
        showToast(`${formatHex(item.color)} をマイパレットから削除しました`);
      },
    });
  };

  const toggleSavedPaletteFavorite = (id: string) => {
    const current = undoableStateRef.current.savedPalettes;
    if (!current.some((item) => item.id === id)) return;
    commitHistory('名前付きパレットのお気に入りを変更', { savedPalettes: current.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item) });
  };

  const requestLoadSavedPalette = (palette: SavedPalette) => {
    requestConfirmation({
      title: 'マイパレットを置き換えますか？',
      message: `現在の${undoableStateRef.current.myColors.length}色を「${palette.name}」の${palette.colors.length}色へ置き換えます。置換後も「元に戻す」で復元できます。`,
      confirmLabel: '置き換える',
      onConfirm: () => {
        const exists = undoableStateRef.current.savedPalettes.some((item) => item.id === palette.id);
        if (!exists) return;
        const next = palette.colors.map((color) => ({ id: createId('color'), ...color }));
        commitHistory('名前付きパレットを読み込み', { myColors: next });
        showToast(`「${palette.name}」をマイパレットに読み込みました`);
      },
    });
  };

  const requestImportInteropPalette = (imported: ImportedPalette, sourceLabel: string) => {
    const warning = imported.warnings.length ? ` 注意：${imported.warnings.join(' ')}` : '';
    requestConfirmation({
      title: '読み込んだパレットへ置き換えますか？',
      message: `${sourceLabel}から検証した「${imported.name}」の${imported.colors.length}色へ、現在の${undoableStateRef.current.myColors.length}色を置き換えます。置換後も「元に戻す」で復元できます。${warning}`,
      confirmLabel: '読み込む',
      onConfirm: () => {
        const next = imported.colors.map((color) => ({ id: createId('color'), ...color }));
        commitHistory('外部パレットを読み込み', { myColors: next });
        setPaletteName(imported.name);
        showToast(`「${imported.name}」の${next.length}色を読み込みました`);
      },
    });
  };

  const requestDeleteSavedPalette = (palette: SavedPalette) => {
    requestConfirmation({
      title: '名前付きパレットを削除しますか？',
      message: `「${palette.name}」を保存一覧から削除します。削除後も「元に戻す」で復元できます。`,
      confirmLabel: '削除する',
      onConfirm: () => {
        const current = undoableStateRef.current.savedPalettes;
        if (!current.some((item) => item.id === palette.id)) return;
        commitHistory('名前付きパレットを削除', { savedPalettes: current.filter((item) => item.id !== palette.id) });
        showToast(`「${palette.name}」を削除しました`);
      },
    });
  };

  const requestClearRecentColors = () => {
    requestConfirmation({
      title: '最近使った色を消去しますか？',
      message: '最近使った色をすべて消去します。マイパレットと名前付きパレットには影響しません。',
      confirmLabel: '履歴を消去',
      onConfirm: () => {
        undoableStateRef.current = { ...undoableStateRef.current, recentColors: [] };
        setRecentColors([]);
        showToast('最近使った色の履歴を消去しました');
      },
    });
  };

  const currentProjectData = (): ProjectData => ({
    myColors,
    recentColors,
    savedPalettes,
    gradient: { type: gradientType, angle: gradientAngle, stops: gradientStops },
    settings: {
      darkMode,
      exportFormat,
      extractor: { count: extractCount, excludeWhite, excludeBlack, excludeTransparent, excludeLowSaturation, crop: extractCrop },
      randomizer: { count: randomCount, mode: randomMode, base: randomBase },
      picker: { sampleSize: pickerSampleSize, resolution: pickerResolutionMode },
    },
  });

  const downloadProjectBackup = (prefix = 'color-toolbox-project', announce = true) => {
    try {
      const candidate = createProjectBackup(currentProjectData());
      const validation = parseProjectBackup(candidate);
      if (!validation.ok) {
        showToast(`バックアップ前の検証に失敗しました: ${validation.error}`);
        return false;
      }
      const blob = new Blob([JSON.stringify(validation.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (announce) showToast('完全バックアップJSONを保存しました');
      return true;
    } catch {
      showToast('バックアップJSONを保存できませんでした');
      return false;
    }
  };

  const restoreProjectFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      showToast('復元ファイルは2MB以下にしてください');
      return;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      showToast('JSONファイルを読み取れませんでした');
      return;
    }
    const result = parseProjectBackup(raw);
    if (!result.ok) {
      showToast(`復元できません: ${result.error}`);
      return;
    }
    const project = result.backup.data;
    requestConfirmation({
      title: 'バックアップから復元しますか？',
      message: `現在のデータを退避してから、${project.myColors.length}色・名前付きパレット${project.savedPalettes.length}件を復元します。画像ファイルは復元対象に含まれません。`,
      confirmLabel: '復元する',
      onConfirm: () => {
        if (!downloadProjectBackup('color-toolbox-before-restore', false)) return;
        if (!replaceProjectStorage(project)) {
          showToast('ブラウザ保存へ安全に書き込めなかったため、復元を中止しました');
          return;
        }
        imageJobRef.current += 1;
        if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
        imageUrlRef.current = '';
        sourceFileRef.current = null;
        if (fileInputRef.current) fileInputRef.current.value = '';
        setImageUrl('');
        setImageName('');
        setImageSize('');
        setExtractImageInfo(null);
        setHasSourceFile(false);
        setImageError('');
        setAnalyzing(false);
        clearPickerImage();
        setPickerVisualMode('field');
        restoreUndoState({
          myColors: project.myColors,
          recentColors: project.recentColors,
          savedPalettes: project.savedPalettes,
          extractedColors: [],
          gradientStops: project.gradient.stops,
        });
        setGradientType(project.gradient.type);
        setGradientAngle(project.gradient.angle);
        applyProjectSettings(project.settings);
        clearOperationHistory();
        showToast(`v${result.backup.appVersion} のバックアップを復元しました`);
      },
    });
  };

  const requestResetAllData = () => {
    requestConfirmation({
      title: 'すべてのユーザーデータを消去しますか？',
      message: 'マイパレット、最近色、お気に入り、名前付きパレット、グラデーション、設定、メモリ上の画像と元に戻す履歴を消去し、スターター5色の初期状態へ戻します。ダウンロード済みファイルは削除されません。',
      confirmLabel: 'すべて消去',
      onConfirm: () => {
        let storageCleared = true;
        try {
          for (let index = localStorage.length - 1; index >= 0; index -= 1) {
            const key = localStorage.key(index);
            if (key?.startsWith('colorToolbox.')) localStorage.removeItem(key);
          }
        } catch {
          storageCleared = false;
        }
        imageJobRef.current += 1;
        if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
        imageUrlRef.current = '';
        sourceFileRef.current = null;
        if (fileInputRef.current) fileInputRef.current.value = '';
        setImageUrl('');
        setImageName('');
        setImageSize('');
        setExtractImageInfo(null);
        setExtractCrop(FULL_CROP);
        setHasSourceFile(false);
        setImageError('');
        setAnalyzing(false);
        clearPickerImage();
        setPickerVisualMode('field');
        restoreUndoState({ myColors: INITIAL_COLORS.map((item) => ({ ...item, color: { ...item.color } })), recentColors: [], savedPalettes: [], extractedColors: [], gradientStops: INITIAL_STOPS.map((stop) => ({ ...stop, color: { ...stop.color } })) });
        setGradientType('linear');
        setGradientAngle(135);
        setDarkMode(DEFAULT_PROJECT_SETTINGS.darkMode);
        setExportFormat(DEFAULT_PROJECT_SETTINGS.exportFormat);
        setExtractCount(DEFAULT_PROJECT_SETTINGS.extractor.count);
        setExcludeWhite(DEFAULT_PROJECT_SETTINGS.extractor.excludeWhite);
        setExcludeBlack(DEFAULT_PROJECT_SETTINGS.extractor.excludeBlack);
        setExcludeTransparent(DEFAULT_PROJECT_SETTINGS.extractor.excludeTransparent);
        setExcludeLowSaturation(DEFAULT_PROJECT_SETTINGS.extractor.excludeLowSaturation);
        setRandomCount(DEFAULT_PROJECT_SETTINGS.randomizer.count);
        setRandomMode(DEFAULT_PROJECT_SETTINGS.randomizer.mode);
        setRandomBase(DEFAULT_PROJECT_SETTINGS.randomizer.base);
        setRandomSlots(INITIAL_RANDOM.map((slot) => ({ ...slot, color: { ...slot.color } })));
        setPickerSampleSize(DEFAULT_PROJECT_SETTINGS.picker.sampleSize);
        setPickerResolutionMode(DEFAULT_PROJECT_SETTINGS.picker.resolution);
        clearOperationHistory();
        showToast(storageCleared ? 'すべてのユーザーデータを消去しました' : '画面を初期化しましたが、ブラウザ保存の消去を確認できませんでした');
      },
    });
  };

  const storageBytes = useMemo(() => {
    const snapshot = JSON.stringify({
      myColors,
      recentColors,
      savedPalettes,
      gradient: { type: gradientType, angle: gradientAngle, stops: gradientStops },
      settings: {
        darkMode,
        exportFormat,
        extractor: { count: extractCount, excludeWhite, excludeBlack, excludeTransparent, excludeLowSaturation, crop: extractCrop },
        randomizer: { count: randomCount, mode: randomMode, base: randomBase },
        picker: { sampleSize: pickerSampleSize, resolution: pickerResolutionMode },
      },
    });
    return new TextEncoder().encode(snapshot).byteLength;
  }, [darkMode, excludeBlack, excludeLowSaturation, excludeTransparent, excludeWhite, exportFormat, extractCount, extractCrop, gradientAngle, gradientStops, gradientType, myColors, pickerResolutionMode, pickerSampleSize, randomBase, randomCount, randomMode, recentColors, savedPalettes]);
  const storageCategories: StorageCategory[] = [
    { label: 'マイパレット', detail: '名前・役割・メモ・固定・お気に入りを含む', count: `${myColors.length} 色` },
    { label: '最近使った色', detail: 'コピーまたは追加した色の履歴', count: `${recentColors.length} 色` },
    { label: '名前付きパレット', detail: '保存した色とセマンティック情報', count: `${savedPalettes.length} 件` },
    { label: 'グラデーション', detail: 'タイプ・角度・カラーストップ', count: `${gradientStops.length} stop` },
    { label: 'ツール設定', detail: '表示、抽出、ランダム、画像取得の設定', count: '保存中' },
  ];

  const updateExtractCrop = (key: keyof NormalizedCrop, percent: number) => {
    const value = clamp(Number.isFinite(percent) ? percent / 100 : 0, 0, 1);
    setExtractCrop((current) => {
      if (key === 'x') {
        const x = Math.min(value, .99);
        return { ...current, x, width: Math.min(current.width, 1 - x) };
      }
      if (key === 'y') {
        const y = Math.min(value, .99);
        return { ...current, y, height: Math.min(current.height, 1 - y) };
      }
      if (key === 'width') return { ...current, width: clamp(value, .01, 1 - current.x) };
      return { ...current, height: clamp(value, .01, 1 - current.y) };
    });
  };

  const converterRows = toolColorRows(converterColor).slice(0, 13);
  const modalOpen = Boolean(detailColor || updatesOpen || privacyOpen || confirmation || guideOpen || presentationSource);

  return (
    <div className="app-shell" style={{ '--accent': formatHex(activeColor, 'never') } as CSSProperties}>
      <a className="skip-link" href="#main-workspace" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}>メインコンテンツへ移動</a>
      <header className="topbar" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}>
        <a className="brand" href="#convert" onClick={() => switchMode('convert')} aria-label="Color Toolbox ホーム">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>Color Toolbox</span>
          <small>WEB</small>
        </a>
        <nav className="tabs" role="tablist" aria-label="ツール切り替え">
          {TAB_DATA.map((tab, index) => (
            <button id={`tab-${tab.id}`} className={mode === tab.id ? 'tab active' : 'tab'} key={tab.id} type="button" role="tab" aria-selected={mode === tab.id} aria-controls={`panel-${tab.id}`} tabIndex={mode === tab.id ? 0 : -1} onClick={() => switchMode(tab.id)} onKeyDown={(event) => handleTabKey(event, index)}>
              <span aria-hidden="true">{tab.icon}</span>{tab.label}
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <button className="icon-button guide-menu-button" type="button" aria-label="色選びのガイドを開く" aria-haspopup="dialog" aria-expanded={guideOpen} onClick={(event) => openEducationGuide('start', event.currentTarget)}>
            <span aria-hidden="true">?</span>
          </button>
          <button ref={updatesMenuButtonRef} className="updates-menu-button" type="button" aria-label="更新情報を開く" aria-haspopup="dialog" aria-expanded={updatesOpen} aria-controls="updates-panel" onClick={() => { setDetailColor(null); setPrivacyOpen(false); setUpdatesOpen(true); }}>
            <span aria-hidden="true">↻</span><span className="updates-label-full">更新情報</span><span className="updates-label-short">更新</span><b>NEW</b>
          </button>
          <button className="icon-button" aria-label={darkMode ? 'ライトモードに切り替え' : 'ダークモードに切り替え'} type="button" onClick={() => setDarkMode((current) => !current)}>{darkMode ? '☀' : '☾'}</button>
          <button ref={privacyMenuButtonRef} className="privacy-pill" type="button" aria-haspopup="dialog" aria-expanded={privacyOpen} aria-controls="privacy-data-panel" onClick={() => { setDetailColor(null); setUpdatesOpen(false); setPrivacyOpen(true); }}><span aria-hidden="true">●</span><span className="privacy-label-full">画像も端末内で処理</span><span className="privacy-label-short">データ</span></button>
        </div>
      </header>
      <input ref={projectFileInputRef} hidden type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) void restoreProjectFile(file); event.target.value = ''; }} />

      <main id="main-workspace" tabIndex={-1} inert={modalOpen} aria-hidden={modalOpen ? true : undefined}>
      <section className="workspace">
        <div className="section-heading">
          <div>
            <p className="eyebrow"><span /> {currentTab.kicker}</p>
            <h1>{currentTab.title}</h1>
            <p>{currentTab.description}</p>
          </div>
          <div className="workspace-meta">
            <span className="mode-number">0{TAB_DATA.findIndex((tab) => tab.id === mode) + 1} / 05</span>
            <div className="history-actions" role="group" aria-label="操作履歴">
              <button type="button" aria-disabled={!historyStatus.undoCount} aria-label={historyStatus.undoLabel ? `${historyStatus.undoLabel}を元に戻す` : '元に戻す操作はありません'} aria-keyshortcuts="Control+Z Meta+Z" onClick={() => { if (historyStatus.undoCount) undoHistory(); }}><span aria-hidden="true">↶</span> 元に戻す</button>
              <button type="button" aria-disabled={!historyStatus.redoCount} aria-label={historyStatus.redoLabel ? `${historyStatus.redoLabel}をやり直す` : 'やり直す操作はありません'} aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z" onClick={() => { if (historyStatus.redoCount) redoHistory(); }}><span aria-hidden="true">↷</span> やり直す</button>
            </div>
          </div>
        </div>

        {mode === 'convert' && (
          <section className="mode-panel" id="panel-convert" role="tabpanel" aria-labelledby="tab-convert">
            <div className="converter-grid">
              <section className="panel input-panel" aria-labelledby="color-input-title">
                <div className="panel-label"><span id="color-input-title">カラーを入力</span><small>{converterParsed ? `${converterParsed.format}として認識` : '形式を自動判別'}</small></div>
                <div className={`color-input-wrap ${!converterParsed ? 'has-error' : ''}`}>
                  <input aria-label="変換するカラーコード" spellCheck={false} value={converterInput} onChange={(event) => { const value = event.target.value; setConverterInput(value); const parsed = parseColor(value); if (parsed) setConverterColor(parsed.color); }} />
                  <input className="native-color" aria-label="カラーピッカーで色を選ぶ" type="color" value={formatHex(converterColor, 'never')} onChange={(event) => { const color = hexColor(event.target.value); setConverterColor(color); setConverterInput(formatHex(color)); }} />
                </div>
                <p className={converterParsed ? 'input-hint' : 'input-hint error-text'}>{converterParsed ? 'HEX・RGB・HSL・HSV・CMYK・Lab・LCH・OKLab・OKLCH・Display-P3に対応' : 'カラーコードを認識できません。入力例：#E8789A または oklch(70% 0.16 350)'}</p>
                <button className="swatch-preview" type="button" style={{ backgroundColor: formatRgb(converterColor, true), color: bestTextColor(converterColor) }} onClick={(event) => openColorDetail(converterColor, event.currentTarget)} aria-label={`${formatHex(converterColor)}の色詳細を表示`}>
                  <span>現在のカラー</span><strong>{formatHex(converterColor)}</strong><small>クリックで詳細</small>
                </button>
                <button className="primary-button" type="button" onClick={() => addToPalette(converterColor)}>＋ マイパレットに追加</button>
                {myColors.length > 0 && <div className="inline-palette"><span>パレットから選択</span><div>{myColors.slice(0, 10).map((item) => <button key={item.id} type="button" style={{ backgroundColor: formatRgb(item.color, true) }} aria-label={`${formatHex(item.color)}を入力`} onClick={() => { setConverterColor(item.color); setConverterInput(formatHex(item.color)); }} />)}</div></div>}
              </section>

              <section className="panel output-panel" aria-labelledby="converted-title">
                <div className="panel-label"><span id="converted-title">変換結果</span><button type="button" onClick={() => copyText(converterRows.map(([label, value]) => `${label}: ${value}`).join('\n'), converterColor)}>すべてコピー</button></div>
                <div className="value-list">
                  {converterRows.map(([label, output]) => (
                    <button className="value-row" key={label} type="button" aria-label={`${label}をコピー`} onClick={() => copyText(output, converterColor)}>
                      <span>{label}</span><code>{output}</code><b aria-hidden="true">⧉</b>
                    </button>
                  ))}
                </div>
                <p className="technical-note">Lab/LCHはD50、Display-P3はD65を基準に変換します。内部表示はsRGBのため、範囲外の入力色はsRGB境界へクリップされます。CMYKは簡易換算、HEX8は #RRGGBBAA 形式です。</p>
              </section>
            </div>
          </section>
        )}

        <div className="persistent-contrast" hidden={mode !== 'convert'}>
          <ContrastChecker onAdd={addToPalette} onCopy={(text, color) => { void copyText(text, color); }} />
        </div>

        {mode === 'extract' && (
          <section className="mode-panel" id="panel-extract" role="tabpanel" aria-labelledby="tab-extract">
            <div className="extract-layout">
              <section className="panel extract-source-panel">
                {!imageUrl ? (
                  <div className={`drop-zone ${analyzing ? 'is-loading' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) void processImage(file); }}>
                    <span className="upload-symbol" aria-hidden="true">↥</span>
                    <h2>画像をここにドロップ</h2>
                    <p>または、クリップボードから貼り付け</p>
                    <button type="button" className="secondary-button" onClick={() => fileInputRef.current?.click()}>画像を選択</button>
                    <small>PNG・JPG・WebP・GIF・HEIC（対応ブラウザ） / 最大25MB</small>
                  </div>
                ) : (
                  <div className="image-preview-wrap">
                    <div className="image-preview-media" style={extractImageInfo ? { aspectRatio: `${extractImageInfo.width} / ${extractImageInfo.height}`, width: `min(100%, ${Math.max(1, 290 * extractImageInfo.width / extractImageInfo.height)}px)` } : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl} alt={`${imageName}のプレビュー`} />
                      <span className="extract-crop-overlay" style={{ left: `${extractCrop.x * 100}%`, top: `${extractCrop.y * 100}%`, width: `${extractCrop.width * 100}%`, height: `${extractCrop.height * 100}%` }} aria-hidden="true" />
                    </div>
                    {analyzing && <div className="image-analyzing"><span /><b>画像を解析しています…</b></div>}
                    <div className="image-meta"><div><strong>{imageName}</strong><small>{imageSize}</small></div><button type="button" onClick={() => fileInputRef.current?.click()}>画像を変更</button></div>
                  </div>
                )}
                <input ref={fileInputRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.heic,.heif" onChange={(event) => { const file = event.target.files?.[0]; if (file) void processImage(file); event.target.value = ''; }} />
                {imageError && <p className="notice error-notice" role="alert">{imageError}</p>}
                <div className="extract-settings">
                  <div className="setting-row"><div><b>抽出する色数</b><small>画像から見つける代表色</small></div><div className="segmented compact">{[5, 6, 8, 10, 12].map((count) => <button type="button" key={count} disabled={analyzing} className={extractCount === count ? 'active' : ''} onClick={() => setExtractCount(count)}>{count}</button>)}</div></div>
                  {hasSourceFile && <fieldset className="crop-settings" disabled={analyzing}><legend>解析する範囲（画像に対する%）</legend><div className="crop-input-grid">{([['x', '左'], ['y', '上'], ['width', '幅'], ['height', '高さ']] as const).map(([key, label]) => <label key={key}><span>{label}</span><input type="number" min={key === 'width' || key === 'height' ? 1 : 0} max="100" value={Math.round(extractCrop[key] * 100)} onChange={(event) => updateExtractCrop(key, Number(event.target.value))} /><b>%</b></label>)}</div><button type="button" className="ghost-button crop-reset" onClick={() => setExtractCrop(FULL_CROP)}>画像全体に戻す</button></fieldset>}
                  <fieldset disabled={analyzing}><legend>除外する色</legend><label><input type="checkbox" checked={excludeWhite} onChange={(event) => setExcludeWhite(event.target.checked)} /><span>白に近い色</span></label><label><input type="checkbox" checked={excludeBlack} onChange={(event) => setExcludeBlack(event.target.checked)} /><span>黒に近い色</span></label><label><input type="checkbox" checked={excludeTransparent} onChange={(event) => setExcludeTransparent(event.target.checked)} /><span>透明色</span></label><label><input type="checkbox" checked={excludeLowSaturation} onChange={(event) => setExcludeLowSaturation(event.target.checked)} /><span>彩度の低い色</span></label></fieldset>
                  {hasSourceFile && <button className="primary-button" type="button" disabled={analyzing} onClick={() => { if (sourceFileRef.current) void processImage(sourceFileRef.current, false); }}>{analyzing ? '解析中…' : '設定を反映して再抽出'}</button>}
                </div>
              </section>

              <section className="panel extracted-panel">
                <div className="panel-label"><span>抽出パレット</span>{extractedColors.length > 0 && <button type="button" onClick={() => addColorsToPalette(extractedColors, '抽出パレットを追加')}>すべて追加</button>}</div>
                {extractedColors.length ? (
                  <div className="tool-color-grid extracted-grid">{extractedColors.map((color, index) => <ToolColorCard key={`${colorKey(color)}-${index}`} color={color} index={index} label="EXTRACTED" onCopy={() => copyText(formatHex(color), color)} onAdd={() => addToPalette(color)} onDetail={(trigger) => openColorDetail(color, trigger)} onDelete={() => requestDeleteExtractedColor(index, color)} onMove={(direction) => moveExtracted(index, direction)} />)}</div>
                ) : (
                  <div className="empty-result"><span aria-hidden="true">◌</span><h3>抽出した色がここに並びます</h3><p>左のエリアへ画像を置いてください。</p></div>
                )}
              </section>
            </div>
          </section>
        )}

        {mode === 'random' && (
          <section className="mode-panel" id="panel-random" role="tabpanel" aria-labelledby="tab-random">
            <div className="random-toolbar panel">
              <div className="toolbar-group mode-choice"><span>生成モード</span><div className="select-wrap"><select value={randomMode} onChange={(event) => changeRandomMode(event.target.value as RandomMode)} aria-label="ランダムパレット生成モード"><optgroup label="雰囲気">{RANDOM_MODE_LABELS.filter((item) => item.group === 'mood').map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup><optgroup label="配色理論">{RANDOM_MODE_LABELS.filter((item) => item.group === 'theory').map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup></select></div></div>
              <div className="toolbar-group"><span>色数</span><div className="range-with-value"><input type="range" min="2" max="12" value={randomCount} onChange={(event) => changeRandomCount(Number(event.target.value))} aria-label="生成する色数" /><output>{randomCount}色</output></div></div>
              {(randomMode === 'mono' || ['complementary', 'analogous', 'triad', 'tetrad', 'split'].includes(randomMode)) && <div className="toolbar-group base-color-setting"><span>基準色</span><div><input type="color" value={formatHex(randomBase, 'never')} onChange={(event) => changeRandomBase(hexColor(event.target.value))} /><code>{formatHex(randomBase)}</code></div></div>}
              <button className="generate-button" type="button" onClick={regenerateRandom}><span aria-hidden="true">✦</span> 生成する</button>
            </div>
            <div className="random-summary"><p><b>{randomModeDefinition.label}</b> の配色</p><span>{randomSlots.filter((slot) => slot.locked).length ? `${randomSlots.filter((slot) => slot.locked).length}色をロック中` : '気に入った色はロックできます'}</span></div>
            <aside className="random-learning-note" aria-labelledby="random-learning-title">
              <div><span>生成理由</span><h2 id="random-learning-title">{randomModeDefinition.result}</h2></div>
              <p>{randomModeDefinition.reason}</p>
              <small>向いている場面：{randomModeDefinition.bestFor}</small>
              <button type="button" onClick={(event) => openEducationGuide('theory', event.currentTarget)}>色相環と13モードを見る →</button>
            </aside>
            <div className={`tool-color-grid random-grid count-${Math.min(randomSlots.length, 6)}`}>{randomSlots.map((slot, index) => <ToolColorCard key={slot.id} color={slot.color} index={index} locked={slot.locked} onLock={() => setRandomSlots((current) => current.map((item) => item.id === slot.id ? { ...item, locked: !item.locked } : item))} onCopy={() => copyText(formatHex(slot.color), slot.color)} onAdd={() => addToPalette(slot.color)} onDetail={(trigger) => openColorDetail(slot.color, trigger)} />)}</div>
            <div className="random-footer-actions"><button className="secondary-button" type="button" onClick={() => addColorsToPalette(randomSlots.map((slot) => slot.color), 'ランダムパレットを追加')}>＋ すべてパレットに追加</button><button className="ghost-button" type="button" onClick={() => setRandomSlots((current) => [...current].sort(() => randomUnit() - 0.5))}>並びだけシャッフル</button><button className="ghost-button" type="button" onClick={(event) => openPalettePresentation('random', event.currentTarget)}>▣ プレゼン表示</button></div>
          </section>
        )}

        {mode === 'picker' && (
          <section className="mode-panel" id="panel-picker" role="tabpanel" aria-labelledby="tab-picker">
            <div className="picker-grid">
              <section className="panel visual-picker-panel">
                <div className="panel-label"><span>カラーソース</span><small>{pickerVisualMode === 'image' ? '画像上をクリックまたはドラッグ' : 'ドラッグまたは矢印キーで調整'}</small></div>
                <div className="segmented picker-source-switch" aria-label="カラーの選び方">
                  <button className={pickerVisualMode === 'field' ? 'active' : ''} type="button" aria-pressed={pickerVisualMode === 'field'} onClick={() => setPickerVisualMode('field')}>カラーフィールド</button>
                  <button className={pickerVisualMode === 'image' ? 'active' : ''} type="button" aria-pressed={pickerVisualMode === 'image'} onClick={() => setPickerVisualMode('image')}>画像から取得</button>
                </div>

                <div className={`picker-source-view ${pickerVisualMode !== 'field' ? 'is-hidden' : ''}`}>
                  <div ref={svRef} className="sv-plane" tabIndex={0} role="group" aria-roledescription="2次元カラーピッカー" aria-label={`彩度 ${Math.round(pickerHsv.s)}%、明るさ ${Math.round(pickerHsv.v)}%。左右キーで彩度、上下キーで明るさを調整`} style={{ backgroundColor: `hsl(${pickerHsv.h} 100% 50%)` }} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); updateSvFromPointer(event); }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updateSvFromPointer(event); }} onKeyDown={handleSvKey}>
                    <span className="sv-cursor" style={{ left: `${pickerHsv.s}%`, top: `${100 - pickerHsv.v}%`, backgroundColor: formatRgb(pickerColor, true) }} />
                  </div>
                  <label className="slider-control hue-control"><span>HUE <output>{Math.round(pickerHsv.h)}°</output></span><input type="range" min="0" max="359" value={pickerHsv.h} onChange={(event) => setPickerHsv((current) => ({ ...current, h: Number(event.target.value) }))} /></label>
                  <label className="slider-control alpha-control" style={{ '--picker-color': formatHex({ ...pickerColor, a: 1 }) } as CSSProperties}><span>ALPHA <output>{Math.round(pickerAlpha * 100)}%</output></span><input type="range" min="0" max="100" value={Math.round(pickerAlpha * 100)} onChange={(event) => setPickerAlpha(Number(event.target.value) / 100)} /></label>
                </div>

                <div
                  className={`picker-source-view picker-image-source ${pickerVisualMode !== 'image' ? 'is-hidden' : ''} ${pickerImageDragActive ? 'drag-active' : ''}`}
                  onDragEnter={(event) => { event.preventDefault(); setPickerImageDragActive(true); }}
                  onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setPickerImageDragActive(true); }}
                  onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPickerImageDragActive(false); }}
                  onDrop={handlePickerImageDrop}
                  aria-busy={pickerImageLoading}
                >
                  <input ref={pickerImageInputRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.heic,.heif" onChange={(event) => { const file = event.target.files?.[0]; if (file) void processPickerImage(file); event.target.value = ''; }} />

                  {!pickerImageInfo && (
                    <button className="picker-image-drop" type="button" disabled={pickerImageLoading} onClick={() => pickerImageInputRef.current?.click()}>
                      {pickerImageLoading ? (
                        <><span className="picker-image-drop-spinner" aria-hidden="true">◌</span><strong>画像を読み込み中…</strong><span>ブラウザ内で画像を準備しています</span></>
                      ) : (
                        <><span className="picker-image-drop-icon" aria-hidden="true">⌾</span><strong>画像をクリックして色を取得</strong><span>ここにドロップ、貼り付け、またはファイルを選択</span><b>画像を選ぶ</b><small>PNG・JPG・WebP・GIF・HEIC（対応ブラウザ） ／ 最大25MB</small></>
                      )}
                    </button>
                  )}

                  {pickerImageInfo && (
                    <div className="picker-image-toolbar">
                      <div><strong title={pickerImageInfo.name}>{pickerImageInfo.name}</strong><small>{pickerImageInfo.format}・{pickerImageInfo.sourceWidth.toLocaleString()} × {pickerImageInfo.sourceHeight.toLocaleString()} px{pickerImageInfo.resized ? `・軽量表示 ${pickerImageInfo.canvasWidth.toLocaleString()} × ${pickerImageInfo.canvasHeight.toLocaleString()}` : '・原寸表示'}</small></div>
                      <div><button type="button" onClick={() => pickerImageInputRef.current?.click()}>変更</button><button type="button" onClick={clearPickerImage}>削除</button></div>
                    </div>
                  )}

                  {pickerImageInfo && <div className="picker-sampling-controls">
                    <div><span>取得精度</span><div className="segmented" role="group" aria-label="画像から色を取得する精度"><button type="button" aria-pressed={pickerResolutionMode === 'optimized'} className={pickerResolutionMode === 'optimized' ? 'active' : ''} onClick={() => { setPickerResolutionMode('optimized'); if (pickerImagePoint) samplePickerImageAt(pickerImagePoint.previewX, pickerImagePoint.previewY, undefined, pickerSampleSize, 'optimized'); }}>軽量</button><button type="button" aria-pressed={pickerResolutionMode === 'original'} className={pickerResolutionMode === 'original' ? 'active' : ''} onClick={() => { setPickerResolutionMode('original'); if (pickerImagePoint) samplePickerImageAt(pickerImagePoint.previewX, pickerImagePoint.previewY, { x: pickerImagePoint.sourceX, y: pickerImagePoint.sourceY }, pickerSampleSize, 'original'); }}>原寸</button></div></div>
                    <div><span>取得範囲</span><div className="segmented" role="group" aria-label="平均する画像ピクセルの範囲">{([1, 3, 5] as PickerSampleSize[]).map((size) => <button type="button" key={size} aria-pressed={pickerSampleSize === size} className={pickerSampleSize === size ? 'active' : ''} onClick={() => { setPickerSampleSize(size); if (pickerImagePoint) samplePickerImageAt(pickerImagePoint.previewX, pickerImagePoint.previewY, pickerResolutionMode === 'original' ? { x: pickerImagePoint.sourceX, y: pickerImagePoint.sourceY } : undefined, size, pickerResolutionMode); }}>{size === 1 ? '1 px' : `${size}×${size} 平均`}</button>)}</div></div>
                  </div>}

                  <div className={`picker-image-stage ${pickerImageInfo ? '' : 'is-hidden'}`}>
                    <div
                      className="picker-image-canvas-wrap"
                      style={pickerImageInfo ? {
                        width: `${Math.min(pickerImageInfo.canvasWidth, 410 * pickerImageInfo.canvasWidth / pickerImageInfo.canvasHeight)}px`,
                        aspectRatio: `${pickerImageInfo.canvasWidth} / ${pickerImageInfo.canvasHeight}`,
                      } : undefined}
                    >
                      <canvas
                        ref={pickerImageCanvasRef}
                        className="picker-image-canvas"
                        tabIndex={pickerImageInfo ? 0 : -1}
                        role="group"
                        aria-roledescription="画像カラーピッカー"
                        aria-label={pickerImageInfo ? `${pickerImageInfo.name}。${pickerResolutionMode === 'original' ? '原寸' : '軽量'}の${pickerSampleSize === 1 ? '1ピクセル' : `${pickerSampleSize}掛ける${pickerSampleSize}平均`}で取得。クリックまたはドラッグで色を取得。${pickerResolutionMode === 'original' ? '矢印キーで原寸画像上を1ピクセル、Shiftと矢印キーで10ピクセル移動' : '矢印キーで軽量表示上を1ピクセル、Shiftと矢印キーで10ピクセル移動。原寸画像上では複数ピクセル進む場合があります'}` : '画像カラーピッカー'}
                        onPointerDown={(event) => { event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId); updatePickerImageFromPointer(event); }}
                        onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updatePickerImageFromPointer(event); }}
                        onPointerUp={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
                        onKeyDown={handlePickerImageKey}
                      />
                      {pickerImagePoint && pickerImageInfo && (
                        <span
                          className="picker-image-crosshair"
                          style={{
                            left: `${((pickerImagePoint.previewX + 0.5) / pickerImageInfo.canvasWidth) * 100}%`,
                            top: `${((pickerImagePoint.previewY + 0.5) / pickerImageInfo.canvasHeight) * 100}%`,
                            '--sample-color': formatRgb(pickerImagePoint.color, true),
                          } as CSSProperties}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className={pickerImagePoint ? 'picker-magnifier' : 'picker-magnifier is-empty'}><canvas ref={pickerMagnifierCanvasRef} aria-hidden="true" /><span>{pickerImagePoint ? `${pickerResolutionMode === 'original' ? '原寸' : '軽量'} ${pickerSampleSize === 1 ? '1 px' : `${pickerSampleSize}×${pickerSampleSize} 平均`}` : '色を取得すると拡大表示'}</span></div>
                    {pickerImageLoading && <div className="picker-image-loading"><span aria-hidden="true">◌</span>画像を読み込み中…</div>}
                  </div>

                  {pickerImageInfo && (
                    <div className="picker-image-result" aria-live="polite">
                      {pickerImagePoint ? (
                        <><span style={{ backgroundColor: formatRgb(pickerImagePoint.color, true) }} /><div><strong>{formatHex(pickerImagePoint.color)}</strong><small>{pickerResolutionMode === 'original' ? '原寸' : '軽量'}・{pickerSampleSize === 1 ? '1 px' : `${pickerSampleSize}×${pickerSampleSize} 平均`} ／ X {pickerImagePoint.sourceX.toLocaleString()}・Y {pickerImagePoint.sourceY.toLocaleString()} から取得</small></div></>
                      ) : (
                        <p>画像上をクリックしてください。ドラッグで連続して色を拾えます。</p>
                      )}
                    </div>
                  )}
                  {pickerImageError && <p className="picker-image-error" role="alert">{pickerImageError}</p>}
                  <p className="picker-image-privacy"><span aria-hidden="true">▣</span> 画像は外部へ送信されず、このブラウザ内だけで処理されます。表示色はブラウザがCanvasへ変換したRGBA値です。</p>
                </div>
              </section>

              <section className="panel picker-values-panel">
                <div className="picker-current" style={{ backgroundColor: formatRgb(pickerColor, true), color: bestTextColor({ ...pickerColor, a: 1 }) }}><span>現在のカラー</span><strong>{formatHex(pickerColor)}</strong><button type="button" onClick={() => copyText(formatHex(pickerColor), pickerColor)}>⧉ コピー</button></div>
                <div className="numeric-fields">
                  <label className="wide-field"><span>HEX</span><input value={pickerHexDraft} spellCheck={false} onChange={(event) => { setPickerHexDraft(event.target.value); const parsed = parseColor(event.target.value); if (parsed) updatePickerFromColor(parsed.color); }} onBlur={() => setPickerHexDraft(formatHex(pickerColor))} /></label>
                  {(['r', 'g', 'b'] as const).map((channel) => <label key={channel}><span>{channel.toUpperCase()}</span><input type="number" min="0" max="255" value={pickerColor[channel]} onChange={(event) => updatePickerFromColor({ ...pickerColor, [channel]: clamp(Number(event.target.value), 0, 255) })} /></label>)}
                  <label><span>H</span><input type="number" min="0" max="359" value={Math.round(pickerHsv.h)} onChange={(event) => setPickerHsv((current) => ({ ...current, h: wrapHue(Number(event.target.value)) }))} /></label>
                  <label><span>S</span><input type="number" min="0" max="100" value={Math.round(pickerHsl.s)} onChange={(event) => updatePickerFromColor(hslToRgb({ ...pickerHsl, s: clamp(Number(event.target.value), 0, 100) }, pickerAlpha))} /></label>
                  <label><span>L</span><input type="number" min="0" max="100" value={Math.round(pickerHsl.l)} onChange={(event) => updatePickerFromColor(hslToRgb({ ...pickerHsl, l: clamp(Number(event.target.value), 0, 100) }, pickerAlpha))} /></label>
                  <label><span>ALPHA</span><input type="number" min="0" max="100" value={Math.round(pickerAlpha * 100)} onChange={(event) => setPickerAlpha(clamp(Number(event.target.value) / 100, 0, 1))} /></label>
                </div>
                <div className="picker-conversions">{toolColorRows(pickerColor).slice(2, 13).map(([label, value]) => <button key={label} type="button" onClick={() => copyText(value, pickerColor)}><span>{label}</span><code>{value}</code><b>⧉</b></button>)}</div>
                <button className="primary-button" type="button" onClick={() => addToPalette(pickerColor)}>＋ この色をマイパレットに追加</button>
              </section>
            </div>
          </section>
        )}

        {mode === 'gradient' && (
          <section className="mode-panel" id="panel-gradient" role="tabpanel" aria-labelledby="tab-gradient">
            <div className="gradient-preview" style={{ background: gradientValue }}><span>GRADIENT PREVIEW</span><button type="button" onClick={() => copyText(gradientCss)}>CSSをコピー ⧉</button></div>
            <div className="gradient-work-grid">
              <section className="panel gradient-controls">
                <div className="control-block"><div className="control-title"><span>タイプ</span></div><div className="segmented">{(['linear', 'radial', 'conic'] as const).map((type) => <button key={type} className={gradientType === type ? 'active' : ''} type="button" onClick={() => setGradientType(type)}>{type[0].toUpperCase() + type.slice(1)}</button>)}</div></div>
                {(gradientType === 'linear' || gradientType === 'conic') && <div className="control-block"><div className="control-title"><span>{gradientType === 'linear' ? '角度' : '開始角度'}</span><output>{gradientAngle}°</output></div><input className="angle-range" type="range" min="0" max="360" value={gradientAngle} onChange={(event) => setGradientAngle(Number(event.target.value))} /><div className="direction-grid">{[['↑', 0], ['↗', 45], ['→', 90], ['↘', 135], ['↓', 180], ['↙', 225], ['←', 270], ['↖', 315]].map(([arrow, angle]) => <button key={angle} type="button" className={gradientAngle === angle ? 'active' : ''} onClick={() => setGradientAngle(Number(angle))} aria-label={`${angle}度`}>{arrow}</button>)}</div></div>}
                <div className="control-block stop-editor"><div className="control-title"><span>カラーストップ</span><button type="button" onClick={addGradientStop} disabled={gradientStops.length >= 8}>＋ 追加</button></div><div className="stop-rail" style={{ background: gradientValue }}>{sortedStops.map((stop) => <button key={stop.id} className={selectedStopId === stop.id ? 'stop-handle selected' : 'stop-handle'} type="button" style={{ left: `${stop.position}%`, backgroundColor: formatRgb(stop.color, true) }} aria-label={`${formatHex(stop.color)}、位置${stop.position}%`} onClick={() => setSelectedStopId(stop.id)} onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)} onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const rail = event.currentTarget.parentElement!.getBoundingClientRect(); updateGradientStop(stop.id, { position: clamp(((event.clientX - rail.left) / rail.width) * 100, 0, 100) }); }} />)}</div>
                  <div className="stop-list">{sortedStops.map((stop, index) => <div className={selectedStopId === stop.id ? 'stop-row selected' : 'stop-row'} key={stop.id} onClick={() => setSelectedStopId(stop.id)}><span className="drag-dots" aria-hidden="true">⋮⋮</span><input type="color" aria-label={`ストップ${index + 1}の色`} value={formatHex(stop.color, 'never')} onChange={(event) => updateGradientStop(stop.id, { color: hexColor(event.target.value) })} /><input className="stop-hex" aria-label={`ストップ${index + 1}のHEX`} value={formatHex(stop.color)} onChange={(event) => { const parsed = parseColor(event.target.value); if (parsed) updateGradientStop(stop.id, { color: parsed.color }); }} /><label><input type="number" min="0" max="100" value={Math.round(stop.position)} onChange={(event) => updateGradientStop(stop.id, { position: clamp(Number(event.target.value), 0, 100) })} /><span>%</span></label>{myColors.length > 0 && <select aria-label={`ストップ${index + 1}をパレットから選択`} value="" onChange={(event) => { const color = parseColor(event.target.value); if (color) updateGradientStop(stop.id, { color: color.color }); }}><option value="">パレット</option>{myColors.map((item) => <option key={item.id} value={formatHex(item.color)}>{formatHex(item.color)}</option>)}</select>}<button type="button" aria-label={`ストップ${index + 1}を削除`} onClick={(event) => { event.stopPropagation(); removeGradientStop(stop.id); }}>×</button></div>)}</div>
                </div>
              </section>
              <section className="panel css-output-panel"><div className="panel-label"><span>生成されたCSS</span><button type="button" onClick={() => copyText(gradientCss)}>コピー</button></div><pre><code>{gradientCss.replace(', ', ',\n  ').replace(/, /g, ',\n  ')}</code></pre><div className="css-sample"><span>このまま background プロパティに貼り付けられます。</span><button type="button" onClick={() => copyText(gradientCss)}>CSSをコピー ⧉</button></div></section>
            </div>
          </section>
        )}
      </section>

      <section className={`palette-dock ${paletteOpen ? 'is-open' : ''}`} aria-labelledby="my-palette-heading">
        <div className="dock-heading">
          <div><span className="dock-icon" aria-hidden="true">▦</span><div><h2 id="my-palette-heading">マイパレット <small>{myColors.length}</small></h2><p>すべてのツールで共通して使える、あなたの色置き場です</p></div></div>
          <div className="dock-main-actions"><button type="button" onClick={() => addToPalette(activeColor)}>＋ 現在の色を追加</button><button type="button" disabled={!myColors.length} onClick={(event) => openPalettePresentation('palette', event.currentTarget)}>▣ プレゼン表示</button><button type="button" aria-expanded={paletteOpen} onClick={() => setPaletteOpen((current) => !current)}>{paletteOpen ? '閉じる ↑' : '管理・出力 →'}</button></div>
        </div>
        <div className="palette-strip">
          {myColors.map((item, index) => (
            <article className={item.locked ? 'mini-swatch is-locked' : 'mini-swatch'} key={item.id} draggable={!item.locked} onDragStart={() => setDraggedColorId(item.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => dropMyColor(item.id)}>
              <button className="mini-color" type="button" style={{ backgroundColor: formatRgb(item.color, true), color: bestTextColor(item.color) }} onClick={(event) => openColorDetail(item.color, event.currentTarget)} aria-label={`色${index + 1}、${formatHex(item.color)}の詳細を表示`}><span>{item.locked ? '🔒' : index + 1}</span>{item.favorite && <b>★</b>}</button>
              <div><code>{formatHex(item.color)}</code><button type="button" onClick={() => copyText(formatHex(item.color), item.color)} aria-label={`${formatHex(item.color)}をコピー`}>⧉</button></div>
              <footer><button type="button" onClick={() => moveMyColor(item.id, -1)} aria-label="左へ移動">←</button><button type="button" onClick={() => toggleMyColorFavorite(item.id)} aria-label={item.favorite ? 'お気に入りを解除' : 'お気に入りに追加'} aria-pressed={item.favorite}>{item.favorite ? '★' : '☆'}</button><button type="button" onClick={() => moveMyColor(item.id, 1)} aria-label="右へ移動">→</button><button type="button" onClick={() => requestDeleteMyColor(item)} aria-label={`${formatHex(item.color)}を削除`}>×</button></footer>
            </article>
          ))}
          {!myColors.length && <button className="add-swatch wide" type="button" onClick={() => addToPalette(activeColor)}><span>＋</span>現在の色を追加</button>}
          <button className="add-swatch" type="button" onClick={() => addToPalette(activeColor)}><span>＋</span>色を追加</button>
        </div>

        {paletteOpen && <div className="palette-manager">
          <section className="manager-section semantic-section"><div className="manager-title"><div><h3>色の意味と用途</h3><p>名前・役割・メモを付けて、実装時に伝わるパレットへ整えます。固定した色は並べ替えと削除から保護されます。</p></div></div>{myColors.length ? <div className="semantic-color-list">{myColors.map((item, index) => <SemanticColorRow key={item.id} item={item} index={index} onPatch={updateMyColorMetadata} onDraft={updateMyColorDraft} onCommitDraft={commitMyColorDraft} />)}</div> : <p className="empty-inline">色を追加するとセマンティック情報を編集できます。</p>}</section>
          <section className="manager-section"><div className="manager-title"><div><h3>パレットを出力</h3><p>用途に合わせてコピー、またはPNGとしてダウンロードできます。</p></div></div><div className="export-row"><select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as ExportFormat)} aria-label="パレット出力形式"><option value="hex">HEX リスト</option><option value="css">連番 CSS Variables</option><option value="semantic">セマンティック CSS Variables</option><option value="json">JSON</option><option value="rgb">RGB リスト</option></select><button type="button" className="secondary-button" onClick={() => copyText(paletteText)}>テキストをコピー</button><button type="button" className="primary-button inline" onClick={downloadPalettePng}>PNGとして保存</button></div><pre className="palette-export-preview"><code>{paletteText || 'パレットに色を追加すると、ここに出力内容が表示されます。'}</code></pre></section>
          <PaletteInteropPanel items={myColors} paletteName={paletteName.trim() || 'マイパレット'} onCopy={(text) => { void copyText(text); }} onImport={requestImportInteropPalette} onNotify={showToast} />
          <section className="manager-section"><div className="manager-title"><div><h3>名前付きパレット</h3><p>今の色の並びと意味情報をブラウザ内に登録します。</p></div></div><div className="save-palette-row"><input value={paletteName} maxLength={60} placeholder="例：キャラクターA" aria-label="パレット名" onChange={(event) => setPaletteName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') saveNamedPalette(); }} /><button className="secondary-button" type="button" onClick={saveNamedPalette}>名前を付けて登録</button></div>{savedPalettes.length > 0 && <div className="saved-palettes">{savedPalettes.map((palette) => <article key={palette.id}><div><button type="button" className="favorite-palette" aria-label={palette.favorite ? 'お気に入りを解除' : 'お気に入りに追加'} onClick={() => toggleSavedPaletteFavorite(palette.id)}>{palette.favorite ? '★' : '☆'}</button><div><h4>{palette.name}</h4><small>{new Date(palette.createdAt).toLocaleDateString('ja-JP')}・{palette.colors.length}色</small></div></div><div className="saved-swatches">{palette.colors.slice(0, 10).map((item, index) => <span key={`${colorKey(item.color)}-${index}`} style={{ backgroundColor: formatRgb(item.color, true) }} />)}</div><footer><button type="button" onClick={() => requestLoadSavedPalette(palette)}>読み込む</button><button type="button" onClick={() => requestDeleteSavedPalette(palette)}>削除</button></footer></article>)}</div>}</section>
          <section className="manager-section recent-section"><div className="manager-title"><div><h3>最近使った色</h3><p>コピーや追加をした色を、新しい順に24色まで表示します。</p></div>{recentColors.length > 0 && <button type="button" onClick={requestClearRecentColors}>履歴を消去</button>}</div>{recentColors.length ? <div className="recent-strip">{recentColors.map((color) => <button key={colorKey(color)} type="button" style={{ backgroundColor: formatRgb(color, true) }} aria-label={`${formatHex(color)}の詳細を表示`} onClick={(event) => openColorDetail(color, event.currentTarget)}><span>{formatHex(color)}</span></button>)}</div> : <p className="empty-inline">まだ履歴はありません。</p>}</section>
        </div>}
      </section>
      </main>

      <div className="site-footer-wrap" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}>
        <PublicSiteFooter />
      </div>

      <EducationGuide
        key={`education-guide-${guideInstance}`}
        open={guideOpen}
        onClose={closeEducationGuide}
        activeTool={mode}
        onSelectTool={(tool, target) => {
          if (tool === 'picker' && target === 'image') setPickerVisualMode('image');
          switchMode(tool);
        }}
        activeRandomMode={randomMode}
        onSelectRandomMode={(nextMode) => { changeRandomMode(nextMode); switchMode('random'); }}
        baseHue={rgbToHsl(randomBase).h}
        onBaseHueChange={(hue) => {
          const current = rgbToHsl(randomBase);
          changeRandomBase(hslToRgb({ ...current, h: hue }, randomBase.a));
        }}
        presentationColors={palettePresentationColors}
        presentationTitle="マイパレット"
        initialView={guideInitialView}
      />

      <PalettePresentation
        open={presentationSource !== null}
        colors={presentationSource === 'random' ? randomPresentationColors : palettePresentationColors}
        title={presentationSource === 'random' ? `${randomModeDefinition.label} パレット` : 'マイパレット'}
        subtitle={presentationSource === 'random' ? randomModeDefinition.reason : '保存中の色・名前・役割・メモを、発表や相談向けに大きく表示しています。'}
        onClose={closePalettePresentation}
        footer={presentationSource === 'random' ? <p>向いている場面：{randomModeDefinition.bestFor}</p> : undefined}
      />

      {privacyOpen && (
        <div className="drawer-backdrop updates-backdrop" inert={Boolean(confirmation)} aria-hidden={confirmation ? true : undefined} onClick={(event) => { if (event.target === event.currentTarget) closePrivacy(); }}>
          <PrivacyDataDrawer version={APP_VERSION} storageBytes={storageBytes} categories={storageCategories} onClose={closePrivacy} onBackup={() => downloadProjectBackup()} onRestore={() => projectFileInputRef.current?.click()} onReset={requestResetAllData} onKeyDown={handleDialogKey} />
        </div>
      )}

      {updatesOpen && (
        <div className="drawer-backdrop updates-backdrop" onClick={(event) => { if (event.target === event.currentTarget) closeUpdates(); }}>
          <aside id="updates-panel" className="updates-drawer" role="dialog" aria-modal="true" aria-labelledby="updates-title" aria-describedby="updates-description" onKeyDown={handleDialogKey}>
            <header className="updates-header">
              <div><p>WHAT&apos;S NEW</p><h2 id="updates-title">更新情報</h2><span id="updates-description">Color Toolbox の追加機能と改善履歴</span></div>
              <button type="button" autoFocus onClick={closeUpdates} aria-label="更新情報を閉じる">×</button>
            </header>
            <div className="updates-scroll">
              <ol className="updates-list">
                {UPDATE_LOG.map((entry) => (
                  <li key={entry.id}>
                    <article className={entry.tag === 'NEW' ? 'update-entry is-new' : 'update-entry'}>
                      <div className="update-meta"><time dateTime={entry.date}>{entry.dateLabel}</time><span>{entry.tag}</span></div>
                      <h3>{entry.title}</h3>
                      <p>{entry.summary}</p>
                      <ul>{entry.changes.map((change) => <li key={change}>{change}</li>)}</ul>
                    </article>
                  </li>
                ))}
              </ol>
              <footer className="updates-footer"><span>WEB EDITION</span><p>公開版の機能追加、安全対策、改善内容を掲載しています。</p></footer>
            </div>
          </aside>
        </div>
      )}

      {confirmation && (
        <div className="drawer-backdrop confirmation-backdrop" onClick={(event) => { if (event.target === event.currentTarget) closeConfirmation(); }}>
          <section className="confirmation-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" onKeyDown={handleDialogKey}>
            <span className="confirmation-icon" aria-hidden="true">!</span>
            <p>確認</p>
            <h2 id="confirmation-title">{confirmation.title}</h2>
            <p id="confirmation-description">{confirmation.message}</p>
            <div className="confirmation-actions">
              <button className="secondary-button" type="button" autoFocus onClick={closeConfirmation}>キャンセル</button>
              <button className="danger-button" type="button" onClick={runConfirmation}>{confirmation.confirmLabel}</button>
            </div>
          </section>
        </div>
      )}

      {detailColor && (
        <div className="drawer-backdrop" onClick={(event) => { if (event.target === event.currentTarget) closeColorDetail(); }}>
          <aside className="color-drawer" role="dialog" aria-modal="true" aria-labelledby="color-detail-title" onKeyDown={handleDialogKey}>
            <header><div><p>COLOR DETAIL</p><h2 id="color-detail-title">{formatHex(detailColor)}</h2></div><button type="button" autoFocus onClick={closeColorDetail} aria-label="色詳細を閉じる">×</button></header>
            <button className="drawer-swatch" type="button" style={{ backgroundColor: formatRgb(detailColor, true), color: bestTextColor({ ...detailColor, a: 1 }) }} onClick={() => copyText(formatHex(detailColor), detailColor)}><span>クリックでHEXをコピー</span><strong>{formatHex(detailColor)}</strong></button>
            <div className="drawer-values">{toolColorRows(detailColor).slice(0, 13).map(([label, value]) => <button type="button" key={label} onClick={() => copyText(value, detailColor)}><span>{label}</span><code>{value}</code><b>⧉</b></button>)}</div>
            <div className="drawer-stats"><div><span>透明度</span><strong>{Math.round(detailColor.a * 100)}%</strong></div><div><span>HSL明度</span><strong>{Math.round(rgbToHsl(detailColor).l)}%</strong></div><div><span>色相</span><strong>{Math.round(rgbToHsl(detailColor).h)}°</strong></div><div><span>相対輝度</span><strong>{getRelativeLuminance(detailColor).toFixed(3)}</strong></div></div>
            <button className="primary-button" type="button" onClick={() => addToPalette(detailColor)}>＋ マイパレットに追加</button>
          </aside>
        </div>
      )}

      <div className={`toast ${toast.message ? 'show' : ''}`} role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true">✓</span>{toast.message}</div>
    </div>
  );
}
