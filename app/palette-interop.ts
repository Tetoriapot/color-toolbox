import type { Color } from './color-utils';
import type { SavedPaletteColor, StoredColor } from './project-data';

export const MAX_INTEROP_COLORS = 256;
export const MAX_INTEROP_NAME_CODE_POINTS = 80;
export const MAX_GPL_BYTES = 512 * 1024;
export const MAX_ASE_BYTES = 2 * 1024 * 1024;

// ImportedPalette is persisted as project data. Keep these limits aligned with
// the exported project-data invariants; the cross-module backup test guards it.
const PROJECT_COLOR_NAME_MAX_CODE_UNITS = 60;
const PROJECT_PALETTE_NAME_MAX_CODE_UNITS = 60;
const MAX_GPL_LINES = 4096;
const MAX_ASE_BLOCKS = 1024;
const ASE_HEADER_BYTES = 12;
const ASE_VERSION_MAJOR = 1;
const ASE_VERSION_MINOR = 0;
const ASE_COLOR_BLOCK = 0x0001;
const ASE_GROUP_START_BLOCK = 0xc001;
const ASE_GROUP_END_BLOCK = 0xc002;

export type PaletteInteropErrorCode =
  | 'empty-palette'
  | 'too-many-colors'
  | 'invalid-color'
  | 'file-too-large'
  | 'invalid-encoding'
  | 'invalid-gpl'
  | 'invalid-ase';

export class PaletteInteropError extends Error {
  readonly code: PaletteInteropErrorCode;

  constructor(code: PaletteInteropErrorCode, message: string) {
    super(message);
    this.name = 'PaletteInteropError';
    this.code = code;
  }
}

export type PaletteColorSource = Pick<StoredColor, 'color'> & Partial<Pick<StoredColor, 'name' | 'role' | 'note'>>;
export type NamedPaletteSource = {
  name?: string;
  colors: readonly PaletteColorSource[];
};
export type PaletteSource = readonly PaletteColorSource[] | NamedPaletteSource;

export type TextPaletteExport = {
  text: string;
  warnings: string[];
  mimeType: string;
  extension: string;
};

export type BinaryPaletteExport = {
  /** BlobPartに直接渡せるArrayBufferバックのバイト列。 */
  bytes: Uint8Array<ArrayBuffer>;
  warnings: string[];
  mimeType: string;
  extension: string;
};

export type ImportedPalette = {
  name: string;
  colors: SavedPaletteColor[];
  warnings: string[];
};

type NormalizedEntry = { name: string; color: Color };
type NormalizedSource = { name: string; colors: NormalizedEntry[] };

function isNamedPalette(source: PaletteSource): source is NamedPaletteSource {
  return !Array.isArray(source);
}

function wellFormedText(value: string): string {
  let result = '';
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += value[index] + value[index + 1];
        index += 1;
      } else {
        result += '\ufffd';
      }
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      result += '\ufffd';
    } else {
      result += value[index];
    }
  }
  return result;
}

function limitCodePoints(value: string, maximum = MAX_INTEROP_NAME_CODE_POINTS): string {
  return Array.from(value).slice(0, maximum).join('');
}

function limitCodeUnits(value: string, maximum: number): string {
  let result = '';
  for (const symbol of value) {
    if (result.length + symbol.length > maximum) break;
    result += symbol;
  }
  return result;
}

function cleanName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = wellFormedText(value)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return limitCodePoints(cleaned) || fallback;
}

function canonicalName(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase('en-US');
}

function uniqueNames(values: readonly string[]): string[] {
  const used = new Set<string>();
  return values.map((value) => {
    const base = limitCodePoints(value);
    let candidate = base;
    let suffix = 2;
    while (used.has(canonicalName(candidate))) {
      const ending = ` ${suffix}`;
      candidate = `${limitCodePoints(base, MAX_INTEROP_NAME_CODE_POINTS - Array.from(ending).length)}${ending}`;
      suffix += 1;
    }
    used.add(canonicalName(candidate));
    return candidate;
  });
}

function uniqueProjectNames(values: readonly string[]): string[] {
  const used = new Set<string>();
  return values.map((value, index) => {
    const base = limitCodeUnits(value, PROJECT_COLOR_NAME_MAX_CODE_UNITS) || `Swatch ${index + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(canonicalName(candidate))) {
      const ending = ` ${suffix}`;
      candidate = `${limitCodeUnits(base, PROJECT_COLOR_NAME_MAX_CODE_UNITS - ending.length)}${ending}`;
      suffix += 1;
    }
    used.add(canonicalName(candidate));
    return candidate;
  });
}

function projectPaletteName(value: string, fallback: string): string {
  return limitCodeUnits(value, PROJECT_PALETTE_NAME_MAX_CODE_UNITS) || fallback;
}

function isFiniteChannel(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
}

function normalizeRgb(color: Partial<Color>): Color {
  const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));
  return {
    r: Math.round(clamp(Number(color.r) || 0, 0, 255)),
    g: Math.round(clamp(Number(color.g) || 0, 0, 255)),
    b: Math.round(clamp(Number(color.b) || 0, 0, 255)),
    a: clamp(Number.isFinite(color.a) ? Number(color.a) : 1, 0, 1),
  };
}

function normalizeInteropColor(value: unknown, index: number): Color {
  if (!value || typeof value !== 'object') {
    throw new PaletteInteropError('invalid-color', `${index + 1}色目のカラーデータが不正です。`);
  }
  const color = value as Partial<Color>;
  if (!isFiniteChannel(color.r, 0, 255)
    || !isFiniteChannel(color.g, 0, 255)
    || !isFiniteChannel(color.b, 0, 255)
    || !isFiniteChannel(color.a, 0, 1)) {
    throw new PaletteInteropError('invalid-color', `${index + 1}色目のRGBA値が範囲外または不正です。`);
  }
  return normalizeRgb(color);
}

function normalizeSource(source: PaletteSource, fallbackName = 'Color Toolbox'): NormalizedSource {
  const namedPalette = isNamedPalette(source) ? source : null;
  const rawColors: readonly PaletteColorSource[] = namedPalette ? namedPalette.colors : source as readonly PaletteColorSource[];
  if (rawColors.length === 0) {
    throw new PaletteInteropError('empty-palette', '少なくとも1色が必要です。');
  }
  if (rawColors.length > MAX_INTEROP_COLORS) {
    throw new PaletteInteropError('too-many-colors', `カラーは${MAX_INTEROP_COLORS}色までです。`);
  }
  const names = uniqueNames(rawColors.map((entry, index) => cleanName(entry.name, `Swatch ${index + 1}`)));
  return {
    name: cleanName(namedPalette?.name, fallbackName),
    colors: rawColors.map((entry, index) => ({
      name: names[index],
      color: normalizeInteropColor(entry.color, index),
    })),
  };
}

function formatHex(color: Color, includeAlpha = true): string {
  const parts = [color.r, color.g, color.b];
  if (includeAlpha && color.a < 1) parts.push(Math.round(color.a * 255));
  return `#${parts.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function alphaLossWarning(colors: readonly NormalizedEntry[], format: 'GPL' | 'ASE'): string[] {
  const count = colors.filter(({ color }) => color.a < 1).length;
  return count === 0
    ? []
    : [`${format}形式は透明度を保持できないため、${count}色のRGB値のみを書き出しました。`];
}

function escapeCssComment(value: string): string {
  return value.replace(/\*\//g, '* /');
}

function identifierBase(value: string, index: number): string {
  const normalized = value
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
  const identifier = limitCodePoints(normalized, 60) || `swatch-${index + 1}`;
  return /^\p{N}/u.test(identifier) ? `swatch-${identifier}` : identifier;
}

function uniqueIdentifiers(entries: readonly NormalizedEntry[]): string[] {
  const used = new Set<string>();
  return entries.map((entry, index) => {
    const base = identifierBase(entry.name, index);
    let candidate = base;
    let suffix = 2;
    while (used.has(canonicalName(candidate))) {
      candidate = `${limitCodePoints(base, 60 - String(suffix).length - 1)}-${suffix}`;
      suffix += 1;
    }
    used.add(canonicalName(candidate));
    return candidate;
  });
}

/** Tailwind CSS v4のテーマ変数。HEX8によりalphaも保持する。 */
export function exportTailwindTheme(source: PaletteSource, fallbackName = 'Color Toolbox'): TextPaletteExport {
  const palette = normalizeSource(source, fallbackName);
  const identifiers = uniqueIdentifiers(palette.colors);
  const lines = [
    `/* Color Toolbox palette: ${escapeCssComment(palette.name)} */`,
    '/* Tailwind CSS v4 theme variables; alpha is preserved as #RRGGBBAA. */',
    '@theme {',
    ...palette.colors.flatMap((entry, index) => [
      `  /* ${escapeCssComment(entry.name)} */`,
      `  --color-${identifiers[index]}: ${formatHex(entry.color)};`,
    ]),
    '}',
    '',
  ];
  return { text: lines.join('\n'), warnings: [], mimeType: 'text/css;charset=utf-8', extension: 'css' };
}

/** SCSS変数。HEX8によりalphaも保持する。 */
export function exportScssVariables(source: PaletteSource, fallbackName = 'Color Toolbox'): TextPaletteExport {
  const palette = normalizeSource(source, fallbackName);
  const identifiers = uniqueIdentifiers(palette.colors);
  const lines = [
    `/* Color Toolbox palette: ${escapeCssComment(palette.name)}; alpha is preserved as #RRGGBBAA. */`,
    ...palette.colors.map((entry, index) => `$${identifiers[index]}: ${formatHex(entry.color)}; /* ${escapeCssComment(entry.name)} */`),
    '',
  ];
  return { text: lines.join('\n'), warnings: [], mimeType: 'text/x-scss;charset=utf-8', extension: 'scss' };
}

/** GIMP GPLはalphaチャンネルを持たないため、RGBのみを出力する。 */
export function exportGimpPalette(source: PaletteSource, fallbackName = 'Color Toolbox'): TextPaletteExport {
  const palette = normalizeSource(source, fallbackName);
  const warnings = alphaLossWarning(palette.colors, 'GPL');
  const lines = [
    'GIMP Palette',
    `Name: ${palette.name}`,
    `Columns: ${Math.min(16, Math.max(1, Math.ceil(Math.sqrt(palette.colors.length))))}`,
    '# Generated by Color Toolbox. GPL stores RGB only; alpha is not included.',
    ...palette.colors.map(({ name, color }) => `${String(color.r).padStart(3)} ${String(color.g).padStart(3)} ${String(color.b).padStart(3)}\t${name}`),
    '',
  ];
  return { text: lines.join('\n'), warnings, mimeType: 'text/plain;charset=utf-8', extension: 'gpl' };
}

function concatBytes(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const size = parts.reduce((total, part) => total + part.byteLength, 0);
  const output = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.byteLength;
  }
  return output;
}

function numberBytes(size: 2 | 4, value: number, float = false): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  if (float) view.setFloat32(0, value, false);
  else if (size === 2) view.setUint16(0, value, false);
  else view.setUint32(0, value, false);
  return bytes;
}

function asciiBytes(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(Array.from(value, (character) => character.charCodeAt(0)));
}

function aseNameBytes(name: string): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(2 + (name.length + 1) * 2);
  const view = new DataView(output.buffer);
  view.setUint16(0, name.length + 1, false);
  for (let index = 0; index < name.length; index += 1) view.setUint16(2 + index * 2, name.charCodeAt(index), false);
  view.setUint16(output.byteLength - 2, 0, false);
  return output;
}

function aseBlock(type: number, body: Uint8Array): Uint8Array<ArrayBuffer> {
  return concatBytes([numberBytes(2, type), numberBytes(4, body.byteLength), body]);
}

/** Adobe ASE 1.0。RGBスウォッチを出力し、非対応のalphaは警告とともに除外する。 */
export function exportAdobeAse(source: PaletteSource, fallbackName = 'Color Toolbox'): BinaryPaletteExport {
  const palette = normalizeSource(source, fallbackName);
  const blocks: Uint8Array<ArrayBuffer>[] = [aseBlock(ASE_GROUP_START_BLOCK, aseNameBytes(palette.name))];
  for (const entry of palette.colors) {
    const body = concatBytes([
      aseNameBytes(entry.name),
      asciiBytes('RGB '),
      numberBytes(4, entry.color.r / 255, true),
      numberBytes(4, entry.color.g / 255, true),
      numberBytes(4, entry.color.b / 255, true),
      numberBytes(2, 2),
    ]);
    blocks.push(aseBlock(ASE_COLOR_BLOCK, body));
  }
  blocks.push(aseBlock(ASE_GROUP_END_BLOCK, new Uint8Array()));
  const header = concatBytes([
    asciiBytes('ASEF'),
    numberBytes(2, ASE_VERSION_MAJOR),
    numberBytes(2, ASE_VERSION_MINOR),
    numberBytes(4, blocks.length),
  ]);
  return {
    bytes: concatBytes([header, ...blocks]),
    warnings: alphaLossWarning(palette.colors, 'ASE'),
    mimeType: 'application/octet-stream',
    extension: 'ase',
  };
}

function textInput(input: string | Uint8Array, maximumBytes: number): string {
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).byteLength > maximumBytes) {
      throw new PaletteInteropError('file-too-large', `ファイルは${maximumBytes}バイトまでです。`);
    }
    return input;
  }
  if (input.byteLength > maximumBytes) {
    throw new PaletteInteropError('file-too-large', `ファイルは${maximumBytes}バイトまでです。`);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(input);
  } catch {
    throw new PaletteInteropError('invalid-encoding', 'GPLファイルはUTF-8で読み込んでください。');
  }
}

function importedColors(entries: readonly NormalizedEntry[]): { colors: SavedPaletteColor[]; renamedCount: number } {
  const names = uniqueProjectNames(entries.map(({ name }) => name));
  return {
    colors: entries.map(({ color }, index) => ({
      color,
      favorite: false,
      locked: false,
      name: names[index],
      role: 'custom',
      note: '',
    })),
    renamedCount: entries.filter((entry, index) => entry.name !== names[index]).length,
  };
}

function projectNameWarning(renamedCount: number, paletteRenamed: boolean): string[] {
  const targets = [paletteRenamed ? 'パレット名' : '', renamedCount ? `${renamedCount}色の名前` : ''].filter(Boolean);
  return targets.length
    ? [`プロジェクト互換性のため、${targets.join('と')}を60文字以内の一意な名前へ調整しました。`]
    : [];
}

function invalidGpl(message: string): never {
  throw new PaletteInteropError('invalid-gpl', message);
}

/** GPLを厳密に読み込む。透明度は形式に存在しないため常に1となる。 */
export function importGimpPalette(input: string | Uint8Array): ImportedPalette {
  const text = textInput(input, MAX_GPL_BYTES).replace(/^\ufeff/, '');
  if (wellFormedText(text) !== text) invalidGpl('GPLファイルのUnicodeサロゲートペアが不正です。');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) invalidGpl('GPLファイルに無効な制御文字が含まれています。');
  const lines = text.split(/\r?\n/);
  if (lines.length > MAX_GPL_LINES) invalidGpl('GPLファイルの行数が上限を超えています。');
  if (lines.shift()?.trim() !== 'GIMP Palette') invalidGpl('GIMP Paletteヘッダーがありません。');

  let paletteName = 'GIMP Palette';
  let hasName = false;
  let hasColumns = false;
  const entries: NormalizedEntry[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('Name:')) {
      if (entries.length > 0) invalidGpl(`${index + 2}行目: Nameはカラーより前に指定してください。`);
      if (hasName) invalidGpl(`${index + 2}行目: Nameが重複しています。`);
      hasName = true;
      const rawName = line.slice(5).trim();
      if (Array.from(rawName).length > MAX_INTEROP_NAME_CODE_POINTS) invalidGpl(`${index + 2}行目: Nameが長すぎます。`);
      paletteName = cleanName(rawName, paletteName);
      continue;
    }
    if (line.startsWith('Columns:')) {
      if (entries.length > 0) invalidGpl(`${index + 2}行目: Columnsはカラーより前に指定してください。`);
      if (hasColumns) invalidGpl(`${index + 2}行目: Columnsが重複しています。`);
      hasColumns = true;
      const columns = line.slice(8).trim();
      if (!/^\d{1,3}$/.test(columns) || Number(columns) < 1 || Number(columns) > 256) {
        invalidGpl(`${index + 2}行目: Columnsが不正です。`);
      }
      continue;
    }
    const match = raw.match(/^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*?))?\s*$/);
    if (!match) invalidGpl(`${index + 2}行目: RGBカラー行が不正です。`);
    const channels = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (channels.some((channel) => channel < 0 || channel > 255)) invalidGpl(`${index + 2}行目: RGB値は0〜255で指定してください。`);
    if (entries.length >= MAX_INTEROP_COLORS) {
      throw new PaletteInteropError('too-many-colors', `カラーは${MAX_INTEROP_COLORS}色までです。`);
    }
    const rawName = match[4]?.trim() ?? '';
    if (Array.from(rawName).length > MAX_INTEROP_NAME_CODE_POINTS) invalidGpl(`${index + 2}行目: カラー名が長すぎます。`);
    entries.push({
      name: cleanName(rawName, `Swatch ${entries.length + 1}`),
      color: { r: channels[0], g: channels[1], b: channels[2], a: 1 },
    });
  }
  if (entries.length === 0) invalidGpl('GPLファイルにカラーがありません。');
  const names = uniqueNames(entries.map(({ name }) => name));
  const colors = entries.map((entry, index) => ({ ...entry, name: names[index] }));
  const imported = importedColors(colors);
  const compatiblePaletteName = projectPaletteName(paletteName, 'GIMP Palette');
  return {
    name: compatiblePaletteName,
    colors: imported.colors,
    warnings: ['GPL形式に透明度情報はないため、すべて不透明として読み込みました。', ...projectNameWarning(imported.renamedCount, compatiblePaletteName !== paletteName)],
  };
}

function binaryInput(input: ArrayBuffer | Uint8Array): Uint8Array {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength > MAX_ASE_BYTES) {
    throw new PaletteInteropError('file-too-large', `ASEファイルは${MAX_ASE_BYTES}バイトまでです。`);
  }
  return bytes;
}

function invalidAse(message: string): never {
  throw new PaletteInteropError('invalid-ase', message);
}

function decodeUtf16BeName(view: DataView, offset: number, end: number): { name: string; offset: number } {
  if (offset + 2 > end) invalidAse('ASE名の長さがありません。');
  const length = view.getUint16(offset, false);
  offset += 2;
  if (length < 1 || length > MAX_INTEROP_NAME_CODE_POINTS * 2 + 1 || offset + length * 2 > end) {
    invalidAse('ASE名の長さが不正です。');
  }
  const units: number[] = [];
  for (let index = 0; index < length; index += 1) units.push(view.getUint16(offset + index * 2, false));
  offset += length * 2;
  if (units.at(-1) !== 0 || units.slice(0, -1).includes(0)) invalidAse('ASE名がNULLで正しく終端されていません。');
  let name = '';
  for (let index = 0; index < units.length - 1; index += 1) {
    const unit = units[index];
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = units[index + 1];
      if (!(next >= 0xdc00 && next <= 0xdfff)) invalidAse('ASE名のUnicodeサロゲートペアが不正です。');
      name += String.fromCharCode(unit, next);
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      invalidAse('ASE名のUnicodeサロゲートペアが不正です。');
    } else {
      name += String.fromCharCode(unit);
    }
  }
  if (/[\u0000-\u001f\u007f-\u009f]/.test(name)) invalidAse('ASE名に無効な制御文字が含まれています。');
  if (Array.from(name).length > MAX_INTEROP_NAME_CODE_POINTS) invalidAse('ASE名が長すぎます。');
  return { name: cleanName(name, ''), offset };
}

function aseFloat(view: DataView, offset: number, minimum: number, maximum: number): number {
  const value = view.getFloat32(offset, false);
  if (!Number.isFinite(value) || value < minimum || value > maximum) invalidAse('ASEのカラー成分が範囲外です。');
  return value;
}

function labToRgb(l: number, a: number, b: number): Color {
  const pivotInverse = (value: number) => {
    const cube = value ** 3;
    return cube > 216 / 24389 ? cube : (116 * value - 16) / (24389 / 27);
  };
  const fy = (l + 16) / 116;
  const x50 = 0.96422 * pivotInverse(fy + a / 500);
  const y50 = pivotInverse(fy);
  const z50 = 0.82521 * pivotInverse(fy - b / 200);
  const x = 0.9555766 * x50 - 0.0230393 * y50 + 0.0631636 * z50;
  const y = -0.0282895 * x50 + 1.0099416 * y50 + 0.0210077 * z50;
  const z = 0.0122982 * x50 - 0.020483 * y50 + 1.3299098 * z50;
  const gamma = (value: number) => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return normalizeRgb({
    r: gamma(3.2404542 * x - 1.5371385 * y - 0.4985314 * z) * 255,
    g: gamma(-0.969266 * x + 1.8760108 * y + 0.041556 * z) * 255,
    b: gamma(0.0556434 * x - 0.2040259 * y + 1.0572252 * z) * 255,
    a: 1,
  });
}

function readAseColor(view: DataView, start: number, end: number, fallback: string): NormalizedEntry {
  const decoded = decodeUtf16BeName(view, start, end);
  let offset = decoded.offset;
  if (offset + 4 > end) invalidAse('ASEカラーモデルがありません。');
  const model = String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
  offset += 4;
  let color: Color;
  if (model === 'RGB ') {
    if (offset + 14 !== end) invalidAse('ASE RGBブロックの長さが不正です。');
    color = normalizeRgb({
      r: aseFloat(view, offset, 0, 1) * 255,
      g: aseFloat(view, offset + 4, 0, 1) * 255,
      b: aseFloat(view, offset + 8, 0, 1) * 255,
      a: 1,
    });
    offset += 12;
  } else if (model === 'CMYK') {
    if (offset + 18 !== end) invalidAse('ASE CMYKブロックの長さが不正です。');
    const c = aseFloat(view, offset, 0, 1);
    const m = aseFloat(view, offset + 4, 0, 1);
    const y = aseFloat(view, offset + 8, 0, 1);
    const k = aseFloat(view, offset + 12, 0, 1);
    color = normalizeRgb({ r: 255 * (1 - c) * (1 - k), g: 255 * (1 - m) * (1 - k), b: 255 * (1 - y) * (1 - k), a: 1 });
    offset += 16;
  } else if (model === 'Gray') {
    if (offset + 6 !== end) invalidAse('ASE Grayブロックの長さが不正です。');
    const gray = aseFloat(view, offset, 0, 1) * 255;
    color = normalizeRgb({ r: gray, g: gray, b: gray, a: 1 });
    offset += 4;
  } else if (model === 'LAB ') {
    if (offset + 14 !== end) invalidAse('ASE LABブロックの長さが不正です。');
    const l = aseFloat(view, offset, 0, 1) * 100;
    const a = aseFloat(view, offset + 4, -128, 127);
    const b = aseFloat(view, offset + 8, -128, 127);
    color = labToRgb(l, a, b);
    offset += 12;
  } else {
    invalidAse(`未対応のASEカラーモデルです: ${JSON.stringify(model)}`);
  }
  const colorType = view.getUint16(offset, false);
  if (colorType > 2) invalidAse('ASEカラー種別が不正です。');
  return { name: cleanName(decoded.name, fallback), color };
}

/** ASE 1.0をブロック長・件数・名前・数値範囲まで厳密に検証する。alphaは常に1となる。 */
export function importAdobeAse(input: ArrayBuffer | Uint8Array): ImportedPalette {
  const bytes = binaryInput(input);
  if (bytes.byteLength < ASE_HEADER_BYTES) invalidAse('ASEファイルが短すぎます。');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'ASEF') invalidAse('ASEFヘッダーがありません。');
  if (view.getUint16(4, false) !== ASE_VERSION_MAJOR || view.getUint16(6, false) !== ASE_VERSION_MINOR) {
    invalidAse('ASEバージョン1.0のみ読み込めます。');
  }
  const blockCount = view.getUint32(8, false);
  if (blockCount < 1 || blockCount > MAX_ASE_BLOCKS) invalidAse('ASEブロック数が不正です。');

  let offset = ASE_HEADER_BYTES;
  let paletteName = 'Adobe ASE';
  let groupDepth = 0;
  const entries: NormalizedEntry[] = [];
  for (let blockIndex = 0; blockIndex < blockCount; blockIndex += 1) {
    if (offset + 6 > bytes.byteLength) invalidAse('ASEブロックヘッダーが途切れています。');
    const blockType = view.getUint16(offset, false);
    const blockLength = view.getUint32(offset + 2, false);
    const start = offset + 6;
    const end = start + blockLength;
    if (end < start || end > bytes.byteLength) invalidAse('ASEブロック長がファイル範囲を超えています。');
    if (blockType === ASE_GROUP_START_BLOCK) {
      if (groupDepth >= 16) invalidAse('ASEグループの入れ子が深すぎます。');
      const decoded = decodeUtf16BeName(view, start, end);
      if (decoded.offset !== end) invalidAse('ASEグループブロックに余分なデータがあります。');
      if (groupDepth === 0 && decoded.name) paletteName = decoded.name;
      groupDepth += 1;
    } else if (blockType === ASE_GROUP_END_BLOCK) {
      if (blockLength !== 0 || groupDepth === 0) invalidAse('ASEグループ終了ブロックが不正です。');
      groupDepth -= 1;
    } else if (blockType === ASE_COLOR_BLOCK) {
      if (entries.length >= MAX_INTEROP_COLORS) {
        throw new PaletteInteropError('too-many-colors', `カラーは${MAX_INTEROP_COLORS}色までです。`);
      }
      entries.push(readAseColor(view, start, end, `Swatch ${entries.length + 1}`));
    } else {
      invalidAse(`未定義のASEブロック種別です: 0x${blockType.toString(16).padStart(4, '0')}`);
    }
    offset = end;
  }
  if (offset !== bytes.byteLength) invalidAse('ASEファイル末尾に余分なデータがあります。');
  if (groupDepth !== 0) invalidAse('ASEグループが閉じられていません。');
  if (entries.length === 0) invalidAse('ASEファイルにカラーがありません。');
  const names = uniqueNames(entries.map(({ name }) => name));
  const colors = entries.map((entry, index) => ({ ...entry, name: names[index] }));
  const imported = importedColors(colors);
  const compatiblePaletteName = projectPaletteName(paletteName, 'Adobe ASE');
  return {
    name: compatiblePaletteName,
    colors: imported.colors,
    warnings: ['ASE形式に透明度情報はないため、すべて不透明として読み込みました。', ...projectNameWarning(imported.renamedCount, compatiblePaletteName !== paletteName)],
  };
}
