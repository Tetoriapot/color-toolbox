import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  DEFAULT_PROJECT_SETTINGS,
  PROJECT_RANDOM_MODES,
  createProjectBackup,
  migrateProjectGradient,
  migrateProjectSettings,
  migrateSavedPalette,
  migrateStoredColor,
  parseProjectBackup,
  semanticCssVariables,
} from '../app/project-data.ts';

const pink = { r: 232, g: 120, b: 154, a: 1 };
const blue = { r: 38, g: 52, b: 73, a: 1 };

function storedColor(overrides = {}) {
  return {
    id: 'color-1',
    color: { ...pink },
    favorite: false,
    locked: false,
    name: 'Brand Pink',
    role: 'primary',
    note: '主要なアクション',
    ...overrides,
  };
}

function savedColor(overrides = {}) {
  const { id: _id, ...item } = storedColor(overrides);
  void _id;
  return item;
}

function projectData(overrides = {}) {
  return {
    myColors: [storedColor()],
    recentColors: [{ ...blue }],
    savedPalettes: [{
      id: 'palette-1',
      name: 'ブランド',
      colors: [savedColor()],
      createdAt: 1_777_000_000_000,
      favorite: true,
    }],
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { id: 'stop-1', color: { ...pink }, position: 0 },
        { id: 'stop-2', color: { ...blue }, position: 100 },
      ],
    },
    settings: {
      darkMode: true,
      exportFormat: 'semantic',
      extractor: {
        count: 8,
        excludeWhite: true,
        excludeBlack: false,
        excludeTransparent: true,
        excludeLowSaturation: false,
        crop: { x: 0.1, y: 0.2, width: 0.7, height: 0.6 },
      },
      randomizer: {
        count: 7,
        mode: 'analogous',
        base: { ...pink },
      },
      picker: {
        sampleSize: 3,
        resolution: 'original',
      },
    },
    ...overrides,
  };
}

function validBackup() {
  return createProjectBackup(projectData());
}

function clone(value) {
  return structuredClone(value);
}

test('application version and a complete project backup round-trip exactly', () => {
  assert.equal(APP_VERSION, '0.3.0');
  const source = projectData();
  const backup = createProjectBackup(source);
  source.myColors[0].name = 'mutated after export';
  source.gradient.stops[0].color.r = 0;

  assert.equal(backup.data.myColors[0].name, 'Brand Pink');
  assert.equal(backup.data.gradient.stops[0].color.r, 232);
  const parsed = parseProjectBackup(backup);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.backup, backup);
});

test('empty user collections are valid project data', () => {
  const backup = createProjectBackup(projectData({ myColors: [], recentColors: [], savedPalettes: [] }));
  const parsed = parseProjectBackup(backup);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.backup.data.myColors, []);
  assert.deepEqual(parsed.backup.data.recentColors, []);
  assert.deepEqual(parsed.backup.data.savedPalettes, []);
});

test('every randomizer mode and export format accepted by the UI is valid', () => {
  for (const mode of PROJECT_RANDOM_MODES) {
    const backup = validBackup();
    backup.data.settings.randomizer.mode = mode;
    assert.equal(parseProjectBackup(backup).ok, true, mode);
  }
  for (const format of ['hex', 'css', 'semantic', 'json', 'rgb']) {
    const backup = validBackup();
    backup.data.settings.exportFormat = format;
    assert.equal(parseProjectBackup(backup).ok, true, format);
  }
});

test('legacy stored colors receive safe semantic defaults', () => {
  const migrated = migrateStoredColor({ id: 'legacy', color: pink, favorite: 1 }, 0);
  assert.deepEqual(migrated, {
    id: 'legacy',
    color: pink,
    favorite: true,
    locked: false,
    name: '',
    role: 'custom',
    note: '',
  });
  assert.equal(migrateStoredColor({ id: 'broken', color: { r: 999, g: 0, b: 0, a: 1 } }, 0), null);
});

test('legacy named palettes migrate raw colors without dropping valid entries', () => {
  const migrated = migrateSavedPalette({
    id: 'legacy-palette',
    name: '旧パレット',
    colors: [pink, blue],
    createdAt: 123,
  }, 0);
  assert.equal(migrated.colors.length, 2);
  assert.deepEqual(migrated.colors[0], {
    color: pink,
    favorite: false,
    locked: false,
    name: '',
    role: 'custom',
    note: '',
  });
  assert.equal(migrated.favorite, false);
});

test('legacy timestamps and gradients normalize to strict project invariants', () => {
  const palette = migrateSavedPalette({
    id: 'legacy-palette',
    name: '旧パレット',
    colors: [pink],
    createdAt: 123.9,
  }, 0);
  assert.equal(palette.createdAt, 123);

  const gradient = migrateProjectGradient({
    type: 'unknown',
    angle: 999,
    stops: [
      { id: 'duplicate', color: pink, position: -10 },
      { id: 'duplicate', color: blue, position: 120 },
      { id: 'invalid', color: pink, position: Number.NaN },
    ],
  });
  assert.equal(gradient.type, 'linear');
  assert.equal(gradient.angle, 360);
  assert.deepEqual(gradient.stops.map((stop) => stop.position), [0, 100]);
  assert.equal(new Set(gradient.stops.map((stop) => stop.id)).size, 2);

  const backup = createProjectBackup(projectData({ savedPalettes: [palette], gradient }));
  assert.equal(parseProjectBackup(backup).ok, true);
});

test('partial and malformed legacy settings are completed from defaults', () => {
  const legacy = migrateProjectSettings({
    darkMode: true,
    exportFormat: 'semantic',
    extractor: { count: 99, excludeWhite: false, crop: { x: 0.25, width: 0 } },
    randomizer: { count: 12, mode: 'invalid', base: { r: -1, g: 0, b: 0, a: 1 } },
    picker: { sampleSize: 5, resolution: 'invalid' },
  });
  assert.equal(legacy.darkMode, true);
  assert.equal(legacy.exportFormat, 'semantic');
  assert.equal(legacy.extractor.count, DEFAULT_PROJECT_SETTINGS.extractor.count);
  assert.equal(legacy.extractor.excludeWhite, false);
  assert.equal(legacy.extractor.crop.x, 0.25);
  assert.equal(legacy.extractor.crop.width, 0.75);
  assert.equal(legacy.randomizer.count, 12);
  assert.equal(legacy.randomizer.mode, DEFAULT_PROJECT_SETTINGS.randomizer.mode);
  assert.deepEqual(legacy.randomizer.base, DEFAULT_PROJECT_SETTINGS.randomizer.base);
  assert.equal(legacy.picker.sampleSize, 5);
  assert.equal(legacy.picker.resolution, DEFAULT_PROJECT_SETTINGS.picker.resolution);

  const darkOnly = migrateProjectSettings({ darkMode: true });
  assert.deepEqual(darkOnly, { ...DEFAULT_PROJECT_SETTINGS, darkMode: true });
});

test('future, older, wrong-kind, missing and extra schema fields are rejected', () => {
  const future = validBackup();
  future.schemaVersion = 2;
  const futureResult = parseProjectBackup(future);
  assert.equal(futureResult.ok, false);
  assert.match(futureResult.error, /新しい形式/);

  const older = validBackup();
  older.schemaVersion = 0;
  assert.equal(parseProjectBackup(older).ok, false);

  const wrongKind = validBackup();
  wrongKind.kind = 'some-other-file';
  assert.equal(parseProjectBackup(wrongKind).ok, false);

  const missing = validBackup();
  delete missing.data.settings.picker;
  assert.equal(parseProjectBackup(missing).ok, false);

  const extra = validBackup();
  extra.data.settings.unversionedSetting = true;
  assert.equal(parseProjectBackup(extra).ok, false);
});

test('invalid nested values reject the whole backup instead of being filtered or clamped', () => {
  const cases = [
    ['color channel', (backup) => { backup.data.myColors[0].color.r = 256; }],
    ['non-finite number', (backup) => { backup.data.recentColors[0].a = Number.NaN; }],
    ['unknown role', (backup) => { backup.data.myColors[0].role = 'hero'; }],
    ['long color name', (backup) => { backup.data.myColors[0].name = 'x'.repeat(61); }],
    ['long note', (backup) => { backup.data.myColors[0].note = 'x'.repeat(241); }],
    ['empty palette name', (backup) => { backup.data.savedPalettes[0].name = ''; }],
    ['fractional createdAt', (backup) => { backup.data.savedPalettes[0].createdAt = 1.5; }],
    ['invalid saved color', (backup) => { backup.data.savedPalettes[0].colors[0].color = { r: 0, g: 0, b: 0, a: 2 }; }],
    ['gradient angle', (backup) => { backup.data.gradient.angle = 361; }],
    ['gradient position', (backup) => { backup.data.gradient.stops[0].position = -1; }],
    ['extractor count', (backup) => { backup.data.settings.extractor.count = 1; }],
    ['crop x', (backup) => { backup.data.settings.extractor.crop.x = 1.1; }],
    ['zero crop width', (backup) => { backup.data.settings.extractor.crop.width = 0; }],
    ['crop beyond image', (backup) => { backup.data.settings.extractor.crop.x = 0.6; backup.data.settings.extractor.crop.width = 0.5; }],
    ['randomizer count', (backup) => { backup.data.settings.randomizer.count = 2.5; }],
    ['randomizer mode', (backup) => { backup.data.settings.randomizer.mode = 'square'; }],
    ['picker sample', (backup) => { backup.data.settings.picker.sampleSize = 7; }],
    ['picker resolution', (backup) => { backup.data.settings.picker.resolution = 'huge'; }],
  ];
  for (const [name, mutate] of cases) {
    const backup = validBackup();
    mutate(backup);
    assert.equal(parseProjectBackup(backup).ok, false, name);
  }
});

test('all collection limits and duplicate IDs are enforced', () => {
  const tooManyColors = validBackup();
  tooManyColors.data.myColors = Array.from({ length: 61 }, (_, index) => storedColor({ id: `color-${index}` }));
  assert.equal(parseProjectBackup(tooManyColors).ok, false);

  const tooManyRecent = validBackup();
  tooManyRecent.data.recentColors = Array.from({ length: 25 }, () => pink);
  assert.equal(parseProjectBackup(tooManyRecent).ok, false);

  const tooManyPalettes = validBackup();
  tooManyPalettes.data.savedPalettes = Array.from({ length: 25 }, (_, index) => ({
    ...validBackup().data.savedPalettes[0],
    id: `palette-${index}`,
  }));
  assert.equal(parseProjectBackup(tooManyPalettes).ok, false);

  const tooManySavedColors = validBackup();
  tooManySavedColors.data.savedPalettes[0].colors = Array.from({ length: 61 }, () => savedColor());
  assert.equal(parseProjectBackup(tooManySavedColors).ok, false);

  for (const stopCount of [1, 9]) {
    const invalidStops = validBackup();
    invalidStops.data.gradient.stops = Array.from({ length: stopCount }, (_, index) => ({
      id: `stop-${index}`,
      color: pink,
      position: Math.min(100, index * 10),
    }));
    assert.equal(parseProjectBackup(invalidStops).ok, false, `${stopCount} stops`);
  }

  for (const mutate of [
    (backup) => { backup.data.myColors.push(storedColor({ id: 'color-1' })); },
    (backup) => { backup.data.savedPalettes.push({ ...clone(backup.data.savedPalettes[0]), name: 'duplicate' }); },
    (backup) => { backup.data.gradient.stops[1].id = 'stop-1'; },
  ]) {
    const duplicate = validBackup();
    mutate(duplicate);
    assert.equal(parseProjectBackup(duplicate).ok, false);
  }
});

test('semantic CSS uses roles, custom names, deterministic suffixes, Unicode and HEX8', () => {
  const css = semanticCssVariables([
    storedColor({ id: 'a', role: 'primary', name: 'Main' }),
    storedColor({ id: 'b', role: 'primary', name: 'Main duplicate' }),
    storedColor({ id: 'c', role: 'custom', name: 'Brand Pink' }),
    storedColor({ id: 'd', role: 'custom', name: 'ブランド ピンク' }),
    storedColor({ id: 'e', role: 'custom', name: '', color: { r: 1, g: 2, b: 3, a: 0.5 } }),
  ]);
  assert.match(css, /--color-primary: #E8789A;/);
  assert.match(css, /--color-primary-2: #E8789A;/);
  assert.match(css, /--color-brand-pink: #E8789A;/);
  assert.match(css, /--color-ブランド-ピンク: #E8789A;/);
  assert.match(css, /--color-5: #01020380;/);
});

test('semantic CSS comments cannot break out through notes or line breaks', () => {
  const css = semanticCssVariables([
    storedColor({ note: 'safe */ body { color: red; }\nnext line' }),
  ]);
  assert.doesNotMatch(css, /\*\/ body/);
  assert.doesNotMatch(css, /\nnext line/);
  assert.match(css, /safe \* \/ body/);
});
