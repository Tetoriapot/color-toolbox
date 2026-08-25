import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ASE_BYTES,
  MAX_GPL_BYTES,
  MAX_INTEROP_COLORS,
  MAX_INTEROP_NAME_CODE_POINTS,
  PaletteInteropError,
  exportAdobeAse,
  exportGimpPalette,
  exportScssVariables,
  exportTailwindTheme,
  importAdobeAse,
  importGimpPalette,
} from '../app/palette-interop.ts';
import {
  DEFAULT_PROJECT_SETTINGS,
  PROJECT_COLOR_NAME_MAX_CODE_UNITS,
  PROJECT_PALETTE_NAME_MAX_CODE_UNITS,
  createProjectBackup,
  parseProjectBackup,
} from '../app/project-data.ts';

const swatch = (name, color = { r: 18, g: 52, b: 86, a: 1 }) => ({
  id: `id-${name}`,
  name,
  color,
  favorite: false,
  locked: false,
  role: 'custom',
  note: '',
});

const concat = (...parts) => {
  const output = new Uint8Array(parts.reduce((size, part) => size + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.byteLength;
  }
  return output;
};

const integerBytes = (size, value) => {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  if (size === 2) view.setUint16(0, value, false);
  else view.setUint32(0, value, false);
  return bytes;
};

const floatBytes = (value) => {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setFloat32(0, value, false);
  return bytes;
};

const aseName = (name) => {
  const bytes = new Uint8Array(2 + (name.length + 1) * 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, name.length + 1, false);
  for (let index = 0; index < name.length; index += 1) view.setUint16(2 + index * 2, name.charCodeAt(index), false);
  return bytes;
};

const aseBlock = (type, body) => concat(integerBytes(2, type), integerBytes(4, body.byteLength), body);
const aseColorBlock = (name, model, components) => aseBlock(1, concat(
  aseName(name),
  new TextEncoder().encode(model),
  ...components.map(floatBytes),
  integerBytes(2, 2),
));
const aseFile = (...blocks) => concat(
  new TextEncoder().encode('ASEF'),
  integerBytes(2, 1),
  integerBytes(2, 0),
  integerBytes(4, blocks.length),
  ...blocks,
);

test('Tailwind export uses current v4 @theme variables and preserves Unicode and alpha', () => {
  const result = exportTailwindTheme({
    name: 'ブランド */ テーマ',
    colors: [
      swatch('メイン 色', { r: 255, g: 0, b: 128, a: 0.5 }),
      swatch('メイン 色', { r: 0, g: 64, b: 255, a: 1 }),
    ],
  });

  assert.match(result.text, /^\/\* Color Toolbox palette:/);
  assert.match(result.text, /@theme \{/);
  assert.match(result.text, /--color-メイン-色: #FF008080;/);
  assert.match(result.text, /--color-メイン-色-2: #0040FF;/);
  assert.doesNotMatch(result.text, /\*\/ テーマ/);
  assert.equal(result.extension, 'css');
  assert.deepEqual(result.warnings, []);
});

test('SCSS export creates safe unique variables and preserves alpha as HEX8', () => {
  const result = exportScssVariables([
    swatch('123 / Accent', { r: 1, g: 2, b: 3, a: 0.25 }),
    swatch('123 / accent', { r: 4, g: 5, b: 6, a: 1 }),
  ]);
  assert.match(result.text, /\$swatch-123-accent: #01020340;/);
  assert.match(result.text, /\$swatch-123-accent-2: #040506;/);
  assert.equal(result.extension, 'scss');
});

test('GPL export and import round-trip Unicode RGB, de-duplicate names, and explicitly drop alpha', () => {
  const exported = exportGimpPalette({
    name: '日本語パレット 🎨',
    colors: [
      swatch('あか', { r: 255, g: 10, b: 20, a: 0.2 }),
      swatch('あか', { r: 5, g: 6, b: 7, a: 1 }),
    ],
  });
  assert.match(exported.text, /^GIMP Palette\nName: 日本語パレット 🎨/m);
  assert.match(exported.warnings[0], /1色.*RGB/);

  const imported = importGimpPalette(new TextEncoder().encode(exported.text));
  assert.equal(imported.name, '日本語パレット 🎨');
  assert.deepEqual(imported.colors.map(({ name }) => name), ['あか', 'あか 2']);
  assert.deepEqual(imported.colors.map(({ color }) => color), [
    { r: 255, g: 10, b: 20, a: 1 },
    { r: 5, g: 6, b: 7, a: 1 },
  ]);
  assert.equal(imported.colors[0].role, 'custom');
  assert.match(imported.warnings[0], /すべて不透明/);
});

test('GPL import accepts BOM and CRLF but rejects malformed headers, channels, metadata, and UTF-8', () => {
  const valid = '\uFEFFGIMP Palette\r\nName: Test\r\nColumns: 2\r\n255 0 0 Red\r\n';
  assert.equal(importGimpPalette(valid).colors.length, 1);

  for (const invalid of [
    'Name: no header\n0 0 0 Black',
    'GIMP Palette\n256 0 0 Broken',
    'GIMP Palette\nColumns: 0\n0 0 0 Black',
    'GIMP Palette\nUnexpected metadata\n0 0 0 Black',
    'GIMP Palette\n',
  ]) {
    assert.throws(() => importGimpPalette(invalid), (error) => error instanceof PaletteInteropError && error.code === 'invalid-gpl');
  }
  assert.throws(
    () => importGimpPalette(Uint8Array.from([0x47, 0x49, 0x4d, 0x50, 0x20, 0x50, 0x61, 0x6c, 0x65, 0x74, 0x74, 0x65, 0x0a, 0xff])),
    (error) => error instanceof PaletteInteropError && error.code === 'invalid-encoding',
  );
});

test('GPL import treats duplicate names case-insensitively and returns SavedPaletteColor-shaped data', () => {
  const imported = importGimpPalette('GIMP Palette\n1 2 3 Brand\n4 5 6 brand\n7 8 9\n');
  assert.deepEqual(imported.colors.map(({ name }) => name), ['Brand', 'brand 2', 'Swatch 3']);
  assert.deepEqual(
    Object.keys(imported.colors[0]).sort(),
    ['color', 'favorite', 'locked', 'name', 'note', 'role'],
  );
});

test('ASE export and import round-trip Unicode names and RGB while reporting alpha loss', () => {
  const exported = exportAdobeAse({
    name: 'パレット 🌈',
    colors: [
      swatch('青 💧', { r: 12, g: 34, b: 250, a: 0.4 }),
      swatch('青 💧', { r: 200, g: 100, b: 2, a: 1 }),
    ],
  });
  assert.equal(new TextDecoder().decode(exported.bytes.subarray(0, 4)), 'ASEF');
  assert.match(exported.warnings[0], /1色.*RGB/);

  const imported = importAdobeAse(exported.bytes);
  assert.equal(imported.name, 'パレット 🌈');
  assert.deepEqual(imported.colors.map(({ name }) => name), ['青 💧', '青 💧 2']);
  assert.deepEqual(imported.colors.map(({ color }) => color), [
    { r: 12, g: 34, b: 250, a: 1 },
    { r: 200, g: 100, b: 2, a: 1 },
  ]);
  assert.match(imported.warnings[0], /すべて不透明/);
});

test('ASE parser respects a Uint8Array byte offset', () => {
  const exported = exportAdobeAse([swatch('Offset', { r: 7, g: 8, b: 9, a: 1 })]).bytes;
  const padded = new Uint8Array(exported.byteLength + 10);
  padded.fill(0xaa);
  padded.set(exported, 5);
  const imported = importAdobeAse(padded.subarray(5, 5 + exported.byteLength));
  assert.deepEqual(imported.colors[0].color, { r: 7, g: 8, b: 9, a: 1 });
});

test('ASE import converts standard CMYK, Gray, and D50 LAB models to opaque sRGB', () => {
  const imported = importAdobeAse(aseFile(
    aseColorBlock('CMYK red', 'CMYK', [0, 1, 1, 0]),
    aseColorBlock('Gray', 'Gray', [0.5]),
    aseColorBlock('LAB white', 'LAB ', [1, 0, 0]),
  ));
  assert.deepEqual(imported.colors[0].color, { r: 255, g: 0, b: 0, a: 1 });
  assert.deepEqual(imported.colors[1].color, { r: 128, g: 128, b: 128, a: 1 });
  assert.deepEqual(imported.colors[2].color, { r: 255, g: 255, b: 255, a: 1 });
});

test('ASE import strictly rejects bad magic, version, lengths, unknown blocks, trailing data, and malformed Unicode', () => {
  const original = exportAdobeAse({ name: 'Palette', colors: [swatch('Red')] }).bytes;
  const corruptions = [];

  const badMagic = original.slice();
  badMagic[0] = 0;
  corruptions.push(badMagic);

  const badVersion = original.slice();
  new DataView(badVersion.buffer).setUint16(4, 2, false);
  corruptions.push(badVersion);

  corruptions.push(original.slice(0, -1));

  const badLength = original.slice();
  new DataView(badLength.buffer).setUint32(14, 0xffffffff, false);
  corruptions.push(badLength);

  const unknownBlock = original.slice();
  new DataView(unknownBlock.buffer).setUint16(12, 0x9999, false);
  corruptions.push(unknownBlock);

  const trailing = new Uint8Array(original.byteLength + 1);
  trailing.set(original);
  corruptions.push(trailing);

  const malformedUnicode = original.slice();
  new DataView(malformedUnicode.buffer).setUint16(20, 0xd800, false);
  corruptions.push(malformedUnicode);

  for (const invalid of corruptions) {
    assert.throws(() => importAdobeAse(invalid), (error) => error instanceof PaletteInteropError && error.code === 'invalid-ase');
  }
});

test('exports reject empty, excessive, non-finite, and out-of-range palette data', () => {
  assert.throws(() => exportTailwindTheme([]), (error) => error instanceof PaletteInteropError && error.code === 'empty-palette');
  assert.throws(
    () => exportScssVariables(Array.from({ length: MAX_INTEROP_COLORS + 1 }, (_, index) => swatch(String(index)))),
    (error) => error instanceof PaletteInteropError && error.code === 'too-many-colors',
  );
  for (const color of [
    { r: Number.NaN, g: 0, b: 0, a: 1 },
    { r: 256, g: 0, b: 0, a: 1 },
    { r: 0, g: 0, b: 0, a: -0.1 },
  ]) {
    assert.throws(() => exportGimpPalette([swatch('Bad', color)]), (error) => error instanceof PaletteInteropError && error.code === 'invalid-color');
  }
});

test('import byte limits are enforced before parsing', () => {
  assert.throws(
    () => importGimpPalette(new Uint8Array(MAX_GPL_BYTES + 1)),
    (error) => error instanceof PaletteInteropError && error.code === 'file-too-large',
  );
  assert.throws(
    () => importAdobeAse(new Uint8Array(MAX_ASE_BYTES + 1)),
    (error) => error instanceof PaletteInteropError && error.code === 'file-too-large',
  );
});

test('GPL and ASE imports enforce the 256-color palette limit', () => {
  const gpl = `GIMP Palette\n${Array.from({ length: MAX_INTEROP_COLORS + 1 }, (_, index) => `0 0 0 C${index}`).join('\n')}`;
  assert.throws(
    () => importGimpPalette(gpl),
    (error) => error instanceof PaletteInteropError && error.code === 'too-many-colors',
  );

  const oneColorBlock = aseColorBlock('Repeated', 'RGB ', [0, 0, 0]);
  const ase = aseFile(...Array.from({ length: MAX_INTEROP_COLORS + 1 }, () => oneColorBlock));
  assert.throws(
    () => importAdobeAse(ase),
    (error) => error instanceof PaletteInteropError && error.code === 'too-many-colors',
  );
});

test('GPL and ASE imports reject names beyond the shared Unicode code-point limit', () => {
  const longName = '🎨'.repeat(MAX_INTEROP_NAME_CODE_POINTS + 1);
  assert.throws(
    () => importGimpPalette(`GIMP Palette\n0 0 0 ${longName}\n`),
    (error) => error instanceof PaletteInteropError && error.code === 'invalid-gpl',
  );
  assert.throws(
    () => importAdobeAse(aseFile(aseColorBlock(longName, 'RGB ', [0, 0, 0]))),
    (error) => error instanceof PaletteInteropError && error.code === 'invalid-ase',
  );
});

test('GPL and ASE imports remain strict project-backup compatible at Unicode name boundaries', () => {
  const longSwatchName = '🎨'.repeat(31);
  const longPaletteName = '🌈'.repeat(31);
  const gpl = importGimpPalette(`GIMP Palette\nName: ${longPaletteName}\n1 2 3 ${longSwatchName}\n4 5 6 ${longSwatchName}\n`);
  const ase = importAdobeAse(exportAdobeAse({
    name: longPaletteName,
    colors: [swatch(longSwatchName), swatch(longSwatchName)],
  }).bytes);

  for (const [source, imported] of [['GPL', gpl], ['ASE', ase]]) {
    assert.ok(imported.warnings.some((warning) => /60文字以内/.test(warning)), `${source} normalization warning`);
    assert.ok(imported.name.length <= PROJECT_PALETTE_NAME_MAX_CODE_UNITS, `${source} palette name`);
    assert.equal(imported.name.isWellFormed(), true, `${source} palette Unicode`);
    assert.equal(new Set(imported.colors.map(({ name }) => name.toLocaleLowerCase('en-US'))).size, imported.colors.length, `${source} unique names`);
    for (const color of imported.colors) {
      assert.ok(color.name.length <= PROJECT_COLOR_NAME_MAX_CODE_UNITS, `${source} swatch name`);
      assert.equal(color.name.isWellFormed(), true, `${source} swatch Unicode`);
    }

    const project = {
      myColors: imported.colors.map((color, index) => ({ id: `${source.toLowerCase()}-${index}`, ...color })),
      recentColors: [],
      savedPalettes: [],
      gradient: {
        type: 'linear',
        angle: 135,
        stops: [
          { id: 'stop-a', color: { r: 0, g: 0, b: 0, a: 1 }, position: 0 },
          { id: 'stop-b', color: { r: 255, g: 255, b: 255, a: 1 }, position: 100 },
        ],
      },
      settings: structuredClone(DEFAULT_PROJECT_SETTINGS),
    };
    assert.equal(parseProjectBackup(createProjectBackup(project)).ok, true, `${source} backup round-trip`);
  }
});
