import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bestTextColor,
  colorKey,
  displayP3ToRgb,
  extractDominantColors,
  findAccessibleColor,
  formatDisplayP3,
  formatHex,
  formatLab,
  formatLch,
  formatOklab,
  formatOklch,
  getContrastRatio,
  hslToRgb,
  hsvToRgb,
  labToRgb,
  lchToRgb,
  mapDisplayPointToPixel,
  oklabToRgb,
  oklchToRgb,
  parseColor,
  rgbToCmyk,
  rgbToDisplayP3,
  rgbToHsl,
  rgbToHsv,
  rgbToLab,
  rgbToLch,
  rgbToOklab,
  rgbToOklch,
  simulateColorVision,
} from '../app/color-utils.ts';

const reference = { r: 232, g: 120, b: 154, a: 1 };
const assertApprox = (actual, expected, tolerance, label = '') => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected}, received ${actual}`);
};

test('HEX shorthand and HEX8 normalize correctly', () => {
  assert.equal(formatHex(parseColor('#abc').color), '#AABBCC');
  assert.equal(formatHex(parseColor('#abcd').color, 'always'), '#AABBCCDD');
  assert.equal(formatHex(parseColor('#11223380').color, 'always'), '#11223380');
});

test('reference color conversions match the product brief', () => {
  const parsed = parseColor('#E8789A');
  assert.deepEqual(parsed.color, reference);
  const hsl = rgbToHsl(parsed.color);
  const hsv = rgbToHsv(parsed.color);
  const cmyk = rgbToCmyk(parsed.color);
  assert.deepEqual([Math.round(hsl.h), Math.round(hsl.s), Math.round(hsl.l)], [342, 71, 69]);
  assert.deepEqual([Math.round(hsv.h), Math.round(hsv.s), Math.round(hsv.v)], [342, 48, 91]);
  assert.deepEqual([Math.round(cmyk.c), Math.round(cmyk.m), Math.round(cmyk.y), Math.round(cmyk.k)], [0, 48, 34, 9]);
});

test('black CMYK conversion avoids division by zero', () => {
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0, a: 1 }), { c: 0, m: 0, y: 0, k: 100 });
});

test('dynamic swatch text selects the higher-contrast foreground', () => {
  const darkText = { r: 17, g: 19, b: 24, a: 1 };
  const lightText = { r: 255, g: 255, b: 255, a: 1 };
  const samples = ['#E8789A', '#F4B4C7', '#8E82B8', '#596D8D', '#263449', '#FFFFFF', '#000000'];
  for (const sample of samples) {
    const background = parseColor(sample).color;
    const selected = bestTextColor(background) === '#111318' ? darkText : lightText;
    const alternative = selected === darkText ? lightText : darkText;
    assert.ok(getContrastRatio(background, selected) >= getContrastRatio(background, alternative), sample);
  }
  assert.equal(bestTextColor(parseColor('#E8789A').color), '#111318');
});

test('WCAG contrast ratios stay on the expected threshold boundaries', () => {
  const black = parseColor('#000000').color;
  const white = parseColor('#FFFFFF').color;
  assert.equal(getContrastRatio(black, white), 21);
  assert.equal(getContrastRatio(white, black), 21);
  assert.equal(getContrastRatio(white, white), 1);

  assert.ok(getContrastRatio(parseColor('#949494').color, white) >= 3);
  assert.ok(getContrastRatio(parseColor('#959595').color, white) < 3);
  assert.ok(getContrastRatio(parseColor('#767676').color, white) >= 4.5);
  assert.ok(getContrastRatio(parseColor('#777777').color, white) < 4.5);
  assert.ok(getContrastRatio(parseColor('#595959').color, white) >= 7);
  assert.ok(getContrastRatio(parseColor('#5A5A5A').color, white) < 7);
});

test('accessible alternatives meet the target while staying near the source color', () => {
  const source = parseColor('#777777').color;
  const white = parseColor('#FFFFFF').color;
  const suggestion = findAccessibleColor(source, white, 4.5);
  assert.equal(formatHex(suggestion), '#767676');
  assert.ok(getContrastRatio(suggestion, white) >= 4.5);

  const squaredDistance = (first, second) => (first.r - second.r) ** 2 + (first.g - second.g) ** 2 + (first.b - second.b) ** 2;
  assert.ok(squaredDistance(suggestion, source) < squaredDistance(parseColor('#000000').color, source));

  const alreadyPassing = parseColor('#595959').color;
  assert.deepEqual(findAccessibleColor(alreadyPassing, white, 7), alreadyPassing);

  const backgroundSuggestion = findAccessibleColor(white, source, 4.5);
  assert.ok(getContrastRatio(backgroundSuggestion, source) >= 4.5);
  assert.ok(squaredDistance(backgroundSuggestion, white) < squaredDistance(parseColor('#000000').color, white));
});

test('color-vision simulation uses stable full-severity linear-RGB transforms', () => {
  const red = { ...parseColor('#FF0000').color, a: 0.4 };
  assert.deepEqual(simulateColorVision(red, 'none'), red);
  assert.deepEqual(simulateColorVision(red, 'protanopia'), { r: 109, g: 95, b: 0, a: 0.4 });
  assert.deepEqual(simulateColorVision(red, 'deuteranopia'), { r: 163, g: 144, b: 0, a: 0.4 });
  assert.deepEqual(simulateColorVision(red, 'tritanopia'), { r: 255, g: 0, b: 15, a: 0.4 });

  for (const mode of ['protanopia', 'deuteranopia', 'tritanopia']) {
    assert.deepEqual(simulateColorVision(parseColor('#000000').color, mode), parseColor('#000000').color);
    assert.deepEqual(simulateColorVision(parseColor('#FFFFFF').color, mode), parseColor('#FFFFFF').color);
    const gray = simulateColorVision(parseColor('#808080').color, mode);
    assert.ok(Math.max(gray.r, gray.g, gray.b) - Math.min(gray.r, gray.g, gray.b) <= 1, mode);
  }
});

test('supported textual formats parse to stable colors', () => {
  const samples = [
    'rgb(232, 120, 154)',
    '232, 120, 154',
    'hsl(342, 71%, 69%)',
    'hsv(342, 48%, 91%)',
    'cmyk(0%, 48%, 34%, 9%)',
  ];
  for (const sample of samples) assert.ok(parseColor(sample), sample);
  assert.equal(parseColor('rgb(999, 0, 0)'), null);
  assert.equal(parseColor('not-a-color'), null);
});

test('HSL and HSV round trips stay within one RGB channel value', () => {
  const hslRoundTrip = hslToRgb(rgbToHsl(reference));
  const hsvRoundTrip = hsvToRgb(rgbToHsv(reference));
  for (const channel of ['r', 'g', 'b']) {
    assert.ok(Math.abs(hslRoundTrip[channel] - reference[channel]) <= 1);
    assert.ok(Math.abs(hsvRoundTrip[channel] - reference[channel]) <= 1);
  }
});

test('CSS Color 4 reference conversions use D50 Lab and high-precision OKLab/P3 values', () => {
  const red = parseColor('#FF0000').color;
  const lab = rgbToLab(red);
  const lch = rgbToLch(red);
  const oklab = rgbToOklab(red);
  const oklch = rgbToOklch(red);
  const p3 = rgbToDisplayP3(red);

  // Reference values from the W3C CSS Color 4 conversion algorithms.
  assertApprox(lab.l, 54.29054, 0.00002, 'Lab L');
  assertApprox(lab.a, 80.80493, 0.00002, 'Lab a');
  assertApprox(lab.b, 69.89099, 0.00002, 'Lab b');
  assertApprox(lch.c, 106.8372, 0.00002, 'LCH C');
  assertApprox(lch.h, 40.85767, 0.00002, 'LCH h');
  assertApprox(oklab.l, 0.6279553606, 1e-9, 'OKLab L');
  assertApprox(oklab.a, 0.2248630611, 1e-9, 'OKLab a');
  assertApprox(oklab.b, 0.1258462985, 1e-9, 'OKLab b');
  assertApprox(oklch.c, 0.2576833077, 1e-9, 'OKLCH C');
  assertApprox(oklch.h, 29.23388519, 1e-8, 'OKLCH h');
  assertApprox(p3.r, 0.9174875573, 1e-9, 'Display-P3 r');
  assertApprox(p3.g, 0.2002868077, 1e-9, 'Display-P3 g');
  assertApprox(p3.b, 0.1385605912, 1e-9, 'Display-P3 b');
});

test('perceptual and Display-P3 conversions preserve sRGB colors on round trip', () => {
  const samples = ['#000000', '#FFFFFF', '#E8789A', '#176B87', '#00FF00', '#0000FF'];
  const converters = [
    (color) => labToRgb(rgbToLab(color), color.a),
    (color) => lchToRgb(rgbToLch(color), color.a),
    (color) => oklabToRgb(rgbToOklab(color), color.a),
    (color) => oklchToRgb(rgbToOklch(color), color.a),
    (color) => displayP3ToRgb(rgbToDisplayP3(color), color.a),
  ];

  for (const sample of samples) {
    const source = { ...parseColor(sample).color, a: 0.37 };
    for (const convert of converters) {
      const result = convert(source);
      for (const channel of ['r', 'g', 'b']) {
        assert.ok(Math.abs(result[channel] - source[channel]) <= 1, `${sample} ${channel}`);
      }
      assert.equal(result.a, 0.37);
    }
  }
});

test('modern CSS color functions parse alpha and formatter output round-trips', () => {
  const source = { ...reference, a: 0.42 };
  const formats = [formatLab, formatLch, formatOklab, formatOklch, formatDisplayP3];

  for (const format of formats) {
    const css = format(source);
    assert.match(css, / \/ 0\.42\)$/);
    const parsed = parseColor(css);
    assert.ok(parsed, css);
    for (const channel of ['r', 'g', 'b']) {
      assert.ok(Math.abs(parsed.color[channel] - source[channel]) <= 1, `${css} ${channel}`);
    }
    assert.equal(parsed.color.a, source.a);
  }

  assert.deepEqual(parseColor('lab(54.29054% 80.80493 69.89099 / 25%)'), {
    color: { r: 255, g: 0, b: 0, a: 0.25 },
    format: 'LAB',
  });
  assert.deepEqual(parseColor('oklch(62.795536% 0.257683 29.2339deg / .5)'), {
    color: { r: 255, g: 0, b: 0, a: 0.5 },
    format: 'OKLCH',
  });
  assert.deepEqual(parseColor('color(display-p3 91.748756% 20.028681% 13.856059% / .75)'), {
    color: { r: 255, g: 0, b: 0, a: 0.75 },
    format: 'DISPLAY-P3',
  });
  for (const invalid of [
    'lab(50%, 0, 0)',
    'lch(50%, 20, 30)',
    'oklab(0.5, 0, 0)',
    'oklch(0.5, 0.2, 30)',
    'color(display-p3, 1, 0, 0)',
  ]) assert.equal(parseColor(invalid), null, invalid);
});

test('Display-P3 accepts finite out-of-range CSS coordinates and clips only at bounded sRGB output', () => {
  const wideGreen = parseColor('color(display-p3 0 1 0 / 40%)');
  assert.deepEqual(wideGreen, { color: { r: 0, g: 255, b: 0, a: 0.4 }, format: 'DISPLAY-P3' });

  const extended = parseColor('color(display-p3 1.2 -0.1 0.5)');
  assert.deepEqual(extended, { color: { r: 255, g: 0, b: 125, a: 1 }, format: 'DISPLAY-P3' });
  assert.equal(parseColor('color(display-p3 NaN 0 0)'), null);
  assert.equal(parseColor('color(display-p3 Infinity 0 0)'), null);

  const invalidDirectInput = displayP3ToRgb({ r: Number.NaN, g: 0, b: 0 }, 0.3);
  assert.deepEqual(invalidDirectInput, { r: 0, g: 0, b: 0, a: 0.3 });
});

test('modern color-space endpoints and achromatic hues remain stable', () => {
  const black = parseColor('#000').color;
  const white = parseColor('#fff').color;
  assert.deepEqual(rgbToLab(black), { l: 0, a: 0, b: 0 });
  assert.equal(rgbToLch(black).h, 0);
  assert.deepEqual(rgbToOklab(black), { l: 0, a: 0, b: 0 });
  assert.equal(rgbToOklch(black).h, 0);
  assertApprox(rgbToLab(white).l, 100, 1e-10, 'white Lab L');
  assertApprox(rgbToOklab(white).l, 1, 1e-7, 'white OKLab L');
  for (const value of Object.values(rgbToDisplayP3(white))) assertApprox(value, 1, 1e-12, 'white P3');

  assert.deepEqual(parseColor('lab(120% 0 0 / 120%)'), {
    color: { r: 255, g: 255, b: 255, a: 1 },
    format: 'LAB',
  });
  assert.deepEqual(parseColor('oklab(-0.2 0 0 / -20%)'), {
    color: { r: 0, g: 0, b: 0, a: 0 },
    format: 'OKLAB',
  });
  assert.deepEqual(parseColor('lch(50% -20 30)'), {
    color: { r: 119, g: 119, b: 119, a: 1 },
    format: 'LCH',
  });
});

test('palette extraction finds deterministic red and blue clusters', () => {
  const pixels = new Uint8ClampedArray(4 * 200);
  for (let index = 0; index < 200; index += 1) {
    const offset = index * 4;
    pixels[offset] = index < 100 ? 255 : 0;
    pixels[offset + 1] = 0;
    pixels[offset + 2] = index < 100 ? 0 : 255;
    pixels[offset + 3] = 255;
  }
  const options = { count: 2, excludeWhite: false, excludeBlack: false, excludeTransparent: true, excludeLowSaturation: false };
  const first = extractDominantColors(pixels, options);
  const second = extractDominantColors(pixels, options);
  assert.deepEqual(first.map(colorKey).sort(), ['#0000FFFF', '#FF0000FF']);
  assert.deepEqual(first, second);
});

test('palette extraction returns an empty result when filters exclude all pixels', () => {
  const white = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
  const result = extractDominantColors(white, { count: 5, excludeWhite: true, excludeBlack: false, excludeTransparent: true, excludeLowSaturation: false });
  assert.deepEqual(result, []);
});

test('display coordinates map to intrinsic image pixels across zoom levels', () => {
  assert.deepEqual(mapDisplayPointToPixel(200, 100, 400, 200, 2000, 1000), { x: 1000, y: 500 });
  assert.deepEqual(mapDisplayPointToPixel(0, 0, 400, 200, 2000, 1000), { x: 0, y: 0 });
  assert.deepEqual(mapDisplayPointToPixel(400, 200, 400, 200, 2000, 1000), { x: 1999, y: 999 });
  assert.deepEqual(mapDisplayPointToPixel(-20, 250, 400, 200, 2000, 1000), { x: 0, y: 999 });
});
