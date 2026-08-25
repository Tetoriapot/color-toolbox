import type { Color } from './color-utils';

export const PROJECT_FILE_KIND = 'color-toolbox-project';
export const PROJECT_SCHEMA_VERSION = 1;
export const APP_VERSION = '0.3.0';

export const PROJECT_EXPORT_FORMATS = ['hex', 'css', 'semantic', 'json', 'rgb'] as const;
export const PROJECT_RANDOM_MODES = [
  'random',
  'pastel',
  'vivid',
  'muted',
  'dark',
  'mono',
  'warm',
  'cool',
  'complementary',
  'analogous',
  'triad',
  'tetrad',
  'split',
] as const;
export const PROJECT_PICKER_SAMPLE_SIZES = [1, 3, 5] as const;
export const PROJECT_PICKER_RESOLUTIONS = ['optimized', 'original'] as const;
export const PROJECT_COLOR_NAME_MAX_CODE_UNITS = 60;
export const PROJECT_PALETTE_NAME_MAX_CODE_UNITS = 60;

export type ColorRole = 'primary' | 'secondary' | 'accent' | 'background' | 'surface' | 'text' | 'border' | 'custom';
export type StoredColor = { id: string; color: Color; favorite: boolean; locked: boolean; name: string; role: ColorRole; note: string };
export type SavedPaletteColor = Omit<StoredColor, 'id'>;
export type SavedPalette = { id: string; name: string; colors: SavedPaletteColor[]; createdAt: number; favorite: boolean };
export type GradientStop = { id: string; color: Color; position: number };
export type GradientType = 'linear' | 'radial' | 'conic';
export type ProjectExportFormat = typeof PROJECT_EXPORT_FORMATS[number];
export type ProjectRandomMode = typeof PROJECT_RANDOM_MODES[number];
export type ProjectPickerSampleSize = typeof PROJECT_PICKER_SAMPLE_SIZES[number];
export type ProjectPickerResolution = typeof PROJECT_PICKER_RESOLUTIONS[number];
export type ProjectCrop = { x: number; y: number; width: number; height: number };

export type ProjectSettings = {
  darkMode: boolean;
  exportFormat: ProjectExportFormat;
  extractor: {
    count: number;
    excludeWhite: boolean;
    excludeBlack: boolean;
    excludeTransparent: boolean;
    excludeLowSaturation: boolean;
    crop: ProjectCrop;
  };
  randomizer: {
    count: number;
    mode: ProjectRandomMode;
    base: Color;
  };
  picker: {
    sampleSize: ProjectPickerSampleSize;
    resolution: ProjectPickerResolution;
  };
};

export type ProjectData = {
  myColors: StoredColor[];
  recentColors: Color[];
  savedPalettes: SavedPalette[];
  gradient: { type: GradientType; angle: number; stops: GradientStop[] };
  settings: ProjectSettings;
};

export type ProjectBackup = {
  kind: typeof PROJECT_FILE_KIND;
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  appVersion: string;
  exportedAt: string;
  data: ProjectData;
};

export const COLOR_ROLE_LABELS: Record<ColorRole, string> = {
  primary: 'メイン',
  secondary: 'サブ',
  accent: 'アクセント',
  background: '背景',
  surface: '面・パネル',
  text: '文字',
  border: '境界線',
  custom: 'その他',
};

export const DEFAULT_PROJECT_SETTINGS: ProjectSettings = {
  darkMode: false,
  exportFormat: 'hex',
  extractor: {
    count: 5,
    excludeWhite: true,
    excludeBlack: false,
    excludeTransparent: true,
    excludeLowSaturation: false,
    crop: { x: 0, y: 0, width: 1, height: 1 },
  },
  randomizer: {
    count: 5,
    mode: 'pastel',
    base: { r: 232, g: 120, b: 154, a: 1 },
  },
  picker: {
    sampleSize: 1,
    resolution: 'optimized',
  },
};

const MAX_MY_COLORS = 60;
const MAX_RECENT_COLORS = 24;
const MAX_SAVED_PALETTES = 24;
const MAX_SAVED_PALETTE_COLORS = 60;
const MIN_GRADIENT_STOPS = 2;
const MAX_GRADIENT_STOPS = 8;
const MAX_ID_LENGTH = 120;
const MAX_COLOR_NAME_LENGTH = PROJECT_COLOR_NAME_MAX_CODE_UNITS;
const MAX_COLOR_NOTE_LENGTH = 240;
const MAX_PALETTE_NAME_LENGTH = PROJECT_PALETTE_NAME_MAX_CODE_UNITS;

const COLOR_ROLES = new Set<ColorRole>(Object.keys(COLOR_ROLE_LABELS) as ColorRole[]);
const GRADIENT_TYPES = new Set<GradientType>(['linear', 'radial', 'conic']);
const EXPORT_FORMATS = new Set<ProjectExportFormat>(PROJECT_EXPORT_FORMATS);
const RANDOM_MODES = new Set<ProjectRandomMode>(PROJECT_RANDOM_MODES);
const PICKER_SAMPLE_SIZES = new Set<ProjectPickerSampleSize>(PROJECT_PICKER_SAMPLE_SIZES);
const PICKER_RESOLUTIONS = new Set<ProjectPickerResolution>(PROJECT_PICKER_RESOLUTIONS);
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const normalizeProjectColor = (color: Color): Color => ({
  r: Math.round(clamp(Number(color.r) || 0, 0, 255)),
  g: Math.round(clamp(Number(color.g) || 0, 0, 255)),
  b: Math.round(clamp(Number(color.b) || 0, 0, 255)),
  a: clamp(Number.isFinite(color.a) ? Number(color.a) : 1, 0, 1),
});
const formatProjectHex = (color: Color) => {
  const normalized = normalizeProjectColor(color);
  const parts = [normalized.r, normalized.g, normalized.b];
  if (normalized.a < 0.999) parts.push(Math.round(normalized.a * 255));
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

export function isColorValue(value: unknown): value is Color {
  if (!isRecord(value)) return false;
  return ['r', 'g', 'b', 'a'].every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]))
    && Number(value.r) >= 0 && Number(value.r) <= 255
    && Number(value.g) >= 0 && Number(value.g) <= 255
    && Number(value.b) >= 0 && Number(value.b) <= 255
    && Number(value.a) >= 0 && Number(value.a) <= 1;
}

const cleanText = (value: unknown, maxLength: number) => typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
const cleanId = (value: unknown, prefix: string, index: number) => typeof value === 'string' && value.trim()
  ? value.trim().slice(0, MAX_ID_LENGTH)
  : `${prefix}-${Date.now().toString(36)}-${index}`;
const cleanRole = (value: unknown): ColorRole => typeof value === 'string' && COLOR_ROLES.has(value as ColorRole) ? value as ColorRole : 'custom';
const isIntegerInRange = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const isNumberInRange = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export function migrateStoredColor(value: unknown, index: number, prefix = 'color'): StoredColor | null {
  if (!isRecord(value) || !isColorValue(value.color)) return null;
  return {
    id: cleanId(value.id, prefix, index),
    color: normalizeProjectColor(value.color),
    favorite: Boolean(value.favorite),
    locked: Boolean(value.locked),
    name: cleanText(value.name, MAX_COLOR_NAME_LENGTH),
    role: cleanRole(value.role),
    note: cleanText(value.note, MAX_COLOR_NOTE_LENGTH),
  };
}

function migrateSavedPaletteColor(value: unknown, index: number): SavedPaletteColor | null {
  if (isColorValue(value)) return { color: normalizeProjectColor(value), favorite: false, locked: false, name: '', role: 'custom', note: '' };
  const migrated = migrateStoredColor({ ...(isRecord(value) ? value : {}), id: `saved-${index}` }, index, 'saved');
  if (!migrated) return null;
  const { id: _id, ...saved } = migrated;
  void _id;
  return saved;
}

export function migrateSavedPalette(value: unknown, index: number): SavedPalette | null {
  if (!isRecord(value) || !Array.isArray(value.colors)) return null;
  const colors = value.colors.map(migrateSavedPaletteColor).filter((color): color is SavedPaletteColor => Boolean(color)).slice(0, MAX_SAVED_PALETTE_COLORS);
  if (!colors.length) return null;
  return {
    id: cleanId(value.id, 'palette', index),
    name: cleanText(value.name, MAX_PALETTE_NAME_LENGTH) || `パレット ${index + 1}`,
    colors,
    createdAt: typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) && value.createdAt >= 0
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.trunc(value.createdAt))
      : Date.now(),
    favorite: Boolean(value.favorite),
  };
}

export function migrateProjectGradient(raw: unknown): ProjectData['gradient'] | null {
  if (!isRecord(raw) || !Array.isArray(raw.stops)) return null;
  const seen = new Set<string>();
  const stops: GradientStop[] = [];
  for (let index = 0; index < raw.stops.length && stops.length < MAX_GRADIENT_STOPS; index += 1) {
    const value = raw.stops[index];
    if (!isRecord(value) || !isColorValue(value.color) || typeof value.position !== 'number' || !Number.isFinite(value.position)) continue;
    let id = cleanId(value.id, 'stop', index);
    if (seen.has(id)) id = `stop-${Date.now().toString(36)}-${index}`;
    while (seen.has(id)) id = `${id}-copy`;
    seen.add(id);
    stops.push({ id, color: normalizeProjectColor(value.color), position: clamp(value.position, 0, 100) });
  }
  if (stops.length < MIN_GRADIENT_STOPS) return null;
  const type = typeof raw.type === 'string' && GRADIENT_TYPES.has(raw.type as GradientType) ? raw.type as GradientType : 'linear';
  const angle = typeof raw.angle === 'number' && Number.isFinite(raw.angle) ? clamp(raw.angle, 0, 360) : 135;
  return { type, angle, stops };
}

export function migrateProjectSettings(raw: unknown): ProjectSettings {
  const value = isRecord(raw) ? raw : {};
  const extractor = isRecord(value.extractor) ? value.extractor : {};
  const crop = isRecord(extractor.crop) ? extractor.crop : {};
  const randomizer = isRecord(value.randomizer) ? value.randomizer : {};
  const picker = isRecord(value.picker) ? value.picker : {};
  const cropX = isNumberInRange(crop.x, 0, 1 - Number.EPSILON) ? crop.x : DEFAULT_PROJECT_SETTINGS.extractor.crop.x;
  const cropY = isNumberInRange(crop.y, 0, 1 - Number.EPSILON) ? crop.y : DEFAULT_PROJECT_SETTINGS.extractor.crop.y;
  const cropWidth = isNumberInRange(crop.width, Number.MIN_VALUE, 1 - cropX) ? crop.width : 1 - cropX;
  const cropHeight = isNumberInRange(crop.height, Number.MIN_VALUE, 1 - cropY) ? crop.height : 1 - cropY;
  return {
    darkMode: typeof value.darkMode === 'boolean' ? value.darkMode : DEFAULT_PROJECT_SETTINGS.darkMode,
    exportFormat: typeof value.exportFormat === 'string' && EXPORT_FORMATS.has(value.exportFormat as ProjectExportFormat)
      ? value.exportFormat as ProjectExportFormat
      : DEFAULT_PROJECT_SETTINGS.exportFormat,
    extractor: {
      count: isIntegerInRange(extractor.count, 2, 12) ? extractor.count : DEFAULT_PROJECT_SETTINGS.extractor.count,
      excludeWhite: typeof extractor.excludeWhite === 'boolean' ? extractor.excludeWhite : DEFAULT_PROJECT_SETTINGS.extractor.excludeWhite,
      excludeBlack: typeof extractor.excludeBlack === 'boolean' ? extractor.excludeBlack : DEFAULT_PROJECT_SETTINGS.extractor.excludeBlack,
      excludeTransparent: typeof extractor.excludeTransparent === 'boolean' ? extractor.excludeTransparent : DEFAULT_PROJECT_SETTINGS.extractor.excludeTransparent,
      excludeLowSaturation: typeof extractor.excludeLowSaturation === 'boolean' ? extractor.excludeLowSaturation : DEFAULT_PROJECT_SETTINGS.extractor.excludeLowSaturation,
      crop: {
        x: cropX,
        y: cropY,
        width: cropWidth || DEFAULT_PROJECT_SETTINGS.extractor.crop.width,
        height: cropHeight || DEFAULT_PROJECT_SETTINGS.extractor.crop.height,
      },
    },
    randomizer: {
      count: isIntegerInRange(randomizer.count, 2, 12) ? randomizer.count : DEFAULT_PROJECT_SETTINGS.randomizer.count,
      mode: typeof randomizer.mode === 'string' && RANDOM_MODES.has(randomizer.mode as ProjectRandomMode)
        ? randomizer.mode as ProjectRandomMode
        : DEFAULT_PROJECT_SETTINGS.randomizer.mode,
      base: isColorValue(randomizer.base) ? normalizeProjectColor(randomizer.base) : { ...DEFAULT_PROJECT_SETTINGS.randomizer.base },
    },
    picker: {
      sampleSize: typeof picker.sampleSize === 'number' && PICKER_SAMPLE_SIZES.has(picker.sampleSize as ProjectPickerSampleSize)
        ? picker.sampleSize as ProjectPickerSampleSize
        : DEFAULT_PROJECT_SETTINGS.picker.sampleSize,
      resolution: typeof picker.resolution === 'string' && PICKER_RESOLUTIONS.has(picker.resolution as ProjectPickerResolution)
        ? picker.resolution as ProjectPickerResolution
        : DEFAULT_PROJECT_SETTINGS.picker.resolution,
    },
  };
}

function cloneColor(color: Color): Color {
  return { r: color.r, g: color.g, b: color.b, a: color.a };
}

function cloneStoredColor(item: StoredColor): StoredColor {
  return { ...item, color: cloneColor(item.color) };
}

function cloneSavedPaletteColor(item: SavedPaletteColor): SavedPaletteColor {
  return { ...item, color: cloneColor(item.color) };
}

function cloneProjectData(data: ProjectData): ProjectData {
  return {
    myColors: data.myColors.map(cloneStoredColor),
    recentColors: data.recentColors.map(cloneColor),
    savedPalettes: data.savedPalettes.map((palette) => ({ ...palette, colors: palette.colors.map(cloneSavedPaletteColor) })),
    gradient: {
      type: data.gradient.type,
      angle: data.gradient.angle,
      stops: data.gradient.stops.map((stop) => ({ ...stop, color: cloneColor(stop.color) })),
    },
    settings: {
      darkMode: data.settings.darkMode,
      exportFormat: data.settings.exportFormat,
      extractor: { ...data.settings.extractor, crop: { ...data.settings.extractor.crop } },
      randomizer: { ...data.settings.randomizer, base: cloneColor(data.settings.randomizer.base) },
      picker: { ...data.settings.picker },
    },
  };
}

export function createProjectBackup(data: ProjectData): ProjectBackup {
  return {
    kind: PROJECT_FILE_KIND,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data: cloneProjectData(data),
  };
}

class ProjectSchemaError extends Error {}

function schemaError(path: string, detail: string): never {
  throw new ProjectSchemaError(`${path}: ${detail}`);
}

function strictRecord(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!isRecord(value)) schemaError(path, 'オブジェクトではありません。');
  const actualKeys = Object.keys(value);
  const missing = keys.filter((key) => !Object.prototype.hasOwnProperty.call(value, key));
  const extras = actualKeys.filter((key) => !keys.includes(key));
  if (missing.length) schemaError(path, `必須項目がありません（${missing.join(', ')}）。`);
  if (extras.length) schemaError(path, `未対応の項目があります（${extras.join(', ')}）。`);
  return value;
}

function strictString(value: unknown, path: string, minLength: number, maxLength: number): string {
  if (typeof value !== 'string' || value.length < minLength || value.length > maxLength || (minLength > 0 && !value.trim())) {
    schemaError(path, `${minLength}〜${maxLength}文字の文字列ではありません。`);
  }
  return value;
}

function strictBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') schemaError(path, '真偽値ではありません。');
  return value;
}

function strictNumber(value: unknown, path: string, min: number, max: number): number {
  if (!isNumberInRange(value, min, max)) schemaError(path, `${min}〜${max}の有限な数値ではありません。`);
  return value;
}

function strictInteger(value: unknown, path: string, min: number, max: number): number {
  if (!isIntegerInRange(value, min, max)) schemaError(path, `${min}〜${max}の整数ではありません。`);
  return value;
}

function strictColor(value: unknown, path: string): Color {
  const color = strictRecord(value, path, ['r', 'g', 'b', 'a']);
  return {
    r: strictNumber(color.r, `${path}.r`, 0, 255),
    g: strictNumber(color.g, `${path}.g`, 0, 255),
    b: strictNumber(color.b, `${path}.b`, 0, 255),
    a: strictNumber(color.a, `${path}.a`, 0, 1),
  };
}

function strictRole(value: unknown, path: string): ColorRole {
  if (typeof value !== 'string' || !COLOR_ROLES.has(value as ColorRole)) schemaError(path, '未対応の色の役割です。');
  return value as ColorRole;
}

function strictStoredColor(value: unknown, path: string): StoredColor {
  const item = strictRecord(value, path, ['id', 'color', 'favorite', 'locked', 'name', 'role', 'note']);
  return {
    id: strictString(item.id, `${path}.id`, 1, MAX_ID_LENGTH),
    color: strictColor(item.color, `${path}.color`),
    favorite: strictBoolean(item.favorite, `${path}.favorite`),
    locked: strictBoolean(item.locked, `${path}.locked`),
    name: strictString(item.name, `${path}.name`, 0, MAX_COLOR_NAME_LENGTH),
    role: strictRole(item.role, `${path}.role`),
    note: strictString(item.note, `${path}.note`, 0, MAX_COLOR_NOTE_LENGTH),
  };
}

function strictSavedPaletteColor(value: unknown, path: string): SavedPaletteColor {
  const item = strictRecord(value, path, ['color', 'favorite', 'locked', 'name', 'role', 'note']);
  return {
    color: strictColor(item.color, `${path}.color`),
    favorite: strictBoolean(item.favorite, `${path}.favorite`),
    locked: strictBoolean(item.locked, `${path}.locked`),
    name: strictString(item.name, `${path}.name`, 0, MAX_COLOR_NAME_LENGTH),
    role: strictRole(item.role, `${path}.role`),
    note: strictString(item.note, `${path}.note`, 0, MAX_COLOR_NOTE_LENGTH),
  };
}

function strictArray(value: unknown, path: string, minLength: number, maxLength: number): unknown[] {
  if (!Array.isArray(value) || value.length < minLength || value.length > maxLength) {
    schemaError(path, `${minLength}〜${maxLength}件の配列ではありません。`);
  }
  return value;
}

function ensureUniqueIds(items: { id: string }[], path: string) {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) schemaError(path, `ID「${item.id}」が重複しています。`);
    seen.add(item.id);
  }
}

function strictSavedPalette(value: unknown, path: string): SavedPalette {
  const palette = strictRecord(value, path, ['id', 'name', 'colors', 'createdAt', 'favorite']);
  const colors = strictArray(palette.colors, `${path}.colors`, 1, MAX_SAVED_PALETTE_COLORS)
    .map((item, index) => strictSavedPaletteColor(item, `${path}.colors[${index}]`));
  return {
    id: strictString(palette.id, `${path}.id`, 1, MAX_ID_LENGTH),
    name: strictString(palette.name, `${path}.name`, 1, MAX_PALETTE_NAME_LENGTH),
    colors,
    createdAt: strictInteger(palette.createdAt, `${path}.createdAt`, 0, Number.MAX_SAFE_INTEGER),
    favorite: strictBoolean(palette.favorite, `${path}.favorite`),
  };
}

function strictGradientStop(value: unknown, path: string): GradientStop {
  const stop = strictRecord(value, path, ['id', 'color', 'position']);
  return {
    id: strictString(stop.id, `${path}.id`, 1, MAX_ID_LENGTH),
    color: strictColor(stop.color, `${path}.color`),
    position: strictNumber(stop.position, `${path}.position`, 0, 100),
  };
}

function strictGradient(value: unknown, path: string): ProjectData['gradient'] {
  const gradient = strictRecord(value, path, ['type', 'angle', 'stops']);
  if (typeof gradient.type !== 'string' || !GRADIENT_TYPES.has(gradient.type as GradientType)) schemaError(`${path}.type`, '未対応のグラデーション形式です。');
  const stops = strictArray(gradient.stops, `${path}.stops`, MIN_GRADIENT_STOPS, MAX_GRADIENT_STOPS)
    .map((item, index) => strictGradientStop(item, `${path}.stops[${index}]`));
  ensureUniqueIds(stops, `${path}.stops`);
  return {
    type: gradient.type as GradientType,
    angle: strictNumber(gradient.angle, `${path}.angle`, 0, 360),
    stops,
  };
}

function strictSettings(value: unknown, path: string): ProjectSettings {
  const settings = strictRecord(value, path, ['darkMode', 'exportFormat', 'extractor', 'randomizer', 'picker']);
  if (typeof settings.exportFormat !== 'string' || !EXPORT_FORMATS.has(settings.exportFormat as ProjectExportFormat)) schemaError(`${path}.exportFormat`, '未対応の出力形式です。');

  const extractor = strictRecord(settings.extractor, `${path}.extractor`, ['count', 'excludeWhite', 'excludeBlack', 'excludeTransparent', 'excludeLowSaturation', 'crop']);
  const crop = strictRecord(extractor.crop, `${path}.extractor.crop`, ['x', 'y', 'width', 'height']);
  const width = strictNumber(crop.width, `${path}.extractor.crop.width`, 0, 1);
  const height = strictNumber(crop.height, `${path}.extractor.crop.height`, 0, 1);
  const x = strictNumber(crop.x, `${path}.extractor.crop.x`, 0, 1);
  const y = strictNumber(crop.y, `${path}.extractor.crop.y`, 0, 1);
  if (width <= 0) schemaError(`${path}.extractor.crop.width`, '0より大きい必要があります。');
  if (height <= 0) schemaError(`${path}.extractor.crop.height`, '0より大きい必要があります。');
  if (x + width > 1 + Number.EPSILON * 4) schemaError(`${path}.extractor.crop`, 'x + width が1を超えています。');
  if (y + height > 1 + Number.EPSILON * 4) schemaError(`${path}.extractor.crop`, 'y + height が1を超えています。');

  const randomizer = strictRecord(settings.randomizer, `${path}.randomizer`, ['count', 'mode', 'base']);
  if (typeof randomizer.mode !== 'string' || !RANDOM_MODES.has(randomizer.mode as ProjectRandomMode)) schemaError(`${path}.randomizer.mode`, '未対応のランダム生成モードです。');

  const picker = strictRecord(settings.picker, `${path}.picker`, ['sampleSize', 'resolution']);
  if (typeof picker.sampleSize !== 'number' || !PICKER_SAMPLE_SIZES.has(picker.sampleSize as ProjectPickerSampleSize)) schemaError(`${path}.picker.sampleSize`, '1、3、5のいずれでもありません。');
  if (typeof picker.resolution !== 'string' || !PICKER_RESOLUTIONS.has(picker.resolution as ProjectPickerResolution)) schemaError(`${path}.picker.resolution`, '未対応の画像解像度です。');

  return {
    darkMode: strictBoolean(settings.darkMode, `${path}.darkMode`),
    exportFormat: settings.exportFormat as ProjectExportFormat,
    extractor: {
      count: strictInteger(extractor.count, `${path}.extractor.count`, 2, 12),
      excludeWhite: strictBoolean(extractor.excludeWhite, `${path}.extractor.excludeWhite`),
      excludeBlack: strictBoolean(extractor.excludeBlack, `${path}.extractor.excludeBlack`),
      excludeTransparent: strictBoolean(extractor.excludeTransparent, `${path}.extractor.excludeTransparent`),
      excludeLowSaturation: strictBoolean(extractor.excludeLowSaturation, `${path}.extractor.excludeLowSaturation`),
      crop: {
        x,
        y,
        width,
        height,
      },
    },
    randomizer: {
      count: strictInteger(randomizer.count, `${path}.randomizer.count`, 2, 12),
      mode: randomizer.mode as ProjectRandomMode,
      base: strictColor(randomizer.base, `${path}.randomizer.base`),
    },
    picker: {
      sampleSize: picker.sampleSize as ProjectPickerSampleSize,
      resolution: picker.resolution as ProjectPickerResolution,
    },
  };
}

function strictProjectData(value: unknown, path: string): ProjectData {
  const data = strictRecord(value, path, ['myColors', 'recentColors', 'savedPalettes', 'gradient', 'settings']);
  const myColors = strictArray(data.myColors, `${path}.myColors`, 0, MAX_MY_COLORS)
    .map((item, index) => strictStoredColor(item, `${path}.myColors[${index}]`));
  ensureUniqueIds(myColors, `${path}.myColors`);
  const recentColors = strictArray(data.recentColors, `${path}.recentColors`, 0, MAX_RECENT_COLORS)
    .map((item, index) => strictColor(item, `${path}.recentColors[${index}]`));
  const savedPalettes = strictArray(data.savedPalettes, `${path}.savedPalettes`, 0, MAX_SAVED_PALETTES)
    .map((item, index) => strictSavedPalette(item, `${path}.savedPalettes[${index}]`));
  ensureUniqueIds(savedPalettes, `${path}.savedPalettes`);
  return {
    myColors,
    recentColors,
    savedPalettes,
    gradient: strictGradient(data.gradient, `${path}.gradient`),
    settings: strictSettings(data.settings, `${path}.settings`),
  };
}

export function parseProjectBackup(value: unknown): { ok: true; backup: ProjectBackup } | { ok: false; error: string } {
  try {
    if (!isRecord(value) || value.kind !== PROJECT_FILE_KIND) schemaError('project', 'Color ToolboxのプロジェクトJSONではありません。');
    if (!Number.isInteger(value.schemaVersion)) schemaError('project.schemaVersion', '整数ではありません。');
    if (Number(value.schemaVersion) > PROJECT_SCHEMA_VERSION) {
      schemaError('project.schemaVersion', `このアプリより新しい形式です（version ${String(value.schemaVersion)}）。`);
    }
    if (value.schemaVersion !== PROJECT_SCHEMA_VERSION) schemaError('project.schemaVersion', `未対応のデータ形式です（version ${String(value.schemaVersion)}）。`);
    const project = strictRecord(value, 'project', ['kind', 'schemaVersion', 'appVersion', 'exportedAt', 'data']);
    const appVersion = strictString(project.appVersion, 'project.appVersion', 1, 30);
    const exportedAt = strictString(project.exportedAt, 'project.exportedAt', 1, 40);
    const exportedDate = new Date(exportedAt);
    if (!Number.isFinite(exportedDate.getTime()) || exportedDate.toISOString() !== exportedAt) schemaError('project.exportedAt', 'ISO 8601形式の日時ではありません。');
    return {
      ok: true,
      backup: {
        kind: PROJECT_FILE_KIND,
        schemaVersion: PROJECT_SCHEMA_VERSION,
        appVersion,
        exportedAt,
        data: strictProjectData(project.data, 'project.data'),
      },
    };
  } catch (error) {
    if (error instanceof ProjectSchemaError) return { ok: false, error: error.message };
    return { ok: false, error: 'プロジェクトデータを検証できませんでした。' };
  }
}

function cssTokenBase(item: StoredColor, index: number) {
  if (item.role !== 'custom') return `color-${item.role}`;
  const semanticName = item.name
    .toLocaleLowerCase('ja-JP')
    .normalize('NFKC')
    .replace(/[^\p{Letter}\p{Number}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return semanticName ? `color-${semanticName}` : `color-${index + 1}`;
}

function safeCssComment(value: string) {
  return value.replace(/\*\//g, '* /').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function semanticCssVariables(items: StoredColor[]): string {
  const counts = new Map<string, number>();
  const lines = items.map((item, index) => {
    const base = cssTokenBase(item, index);
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    const token = count === 1 ? base : `${base}-${count}`;
    const comment = safeCssComment([item.name, COLOR_ROLE_LABELS[item.role], item.note].filter(Boolean).join(' / '));
    return `  --${token}: ${formatProjectHex(item.color)};${comment ? ` /* ${comment} */` : ''}`;
  });
  return `:root {\n${lines.join('\n')}\n}`;
}
