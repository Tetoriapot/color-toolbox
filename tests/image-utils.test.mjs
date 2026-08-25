import test from 'node:test';
import assert from 'node:assert/strict';
import {
  averagePixelRegion,
  detectImageFileFormat,
  fitImageDimensions,
  isHeicImageFile,
  isSupportedImageFile,
  mapPreviewPointToSource,
  normalizeCropRect,
} from '../app/image-utils.ts';

const pixelBuffer = (rows) => new Uint8ClampedArray(rows.flat(2));

test('1x1 sampling returns the selected RGBA pixel', () => {
  const pixels = pixelBuffer([[[12, 34, 56, 128]]]);
  const color = averagePixelRegion({ data: pixels }, 1, 1, 0, 0, 1);
  assert.deepEqual({ ...color, a: Number(color.a.toFixed(6)) }, { r: 12, g: 34, b: 56, a: Number((128 / 255).toFixed(6)) });
});

test('RGB averaging is alpha-weighted while alpha is averaged over the kernel', () => {
  const pixels = pixelBuffer([[
    [255, 0, 0, 255],
    [0, 0, 255, 128],
    [0, 255, 0, 0],
  ]]);
  const color = averagePixelRegion(pixels, 3, 1, 1, 0, 3);
  assert.deepEqual({ r: color.r, g: color.g, b: color.b }, { r: 170, g: 0, b: 85 });
  assert.ok(Math.abs(color.a - 383 / (3 * 255)) < Number.EPSILON);
});

test('fully transparent samples produce transparent black instead of NaN', () => {
  const pixels = new Uint8ClampedArray(5 * 5 * 4);
  pixels.fill(255);
  for (let index = 3; index < pixels.length; index += 4) pixels[index] = 0;
  assert.deepEqual(averagePixelRegion(pixels, 5, 5, 2, 2, 5), { r: 0, g: 0, b: 0, a: 0 });
});

test('sampling at an edge clamps every kernel coordinate to the nearest pixel', () => {
  const pixels = pixelBuffer([
    [[0, 0, 0, 255], [90, 0, 0, 255]],
    [[180, 0, 0, 255], [255, 0, 0, 255]],
  ]);
  // A 3x3 sample at the top-left uses pixel weights 4, 2, 2, and 1.
  assert.deepEqual(averagePixelRegion(pixels, 2, 2, 0, 0, 3), { r: 88, g: 0, b: 0, a: 1 });
});

test('sample centers are rounded then clamped and 5x5 kernels remain supported', () => {
  const pixels = new Uint8ClampedArray([24, 48, 72, 255]);
  assert.deepEqual(averagePixelRegion(pixels, 1, 1, 500.7, -30.2, 5), { r: 24, g: 48, b: 72, a: 1 });
});

test('sampling rejects invalid dimensions, sample sizes, coordinates, and short buffers', () => {
  const pixels = new Uint8ClampedArray(4);
  assert.throws(() => averagePixelRegion(pixels, 0, 1, 0, 0, 1), RangeError);
  assert.throws(() => averagePixelRegion(pixels, 1, 1, Number.NaN, 0, 1), RangeError);
  assert.throws(() => averagePixelRegion(pixels, 1, 1, 0, 0, 2), RangeError);
  assert.throws(() => averagePixelRegion(pixels, 2, 1, 0, 0, 1), RangeError);
});

test('preview coordinates scale to intrinsic source pixels', () => {
  assert.deepEqual(mapPreviewPointToSource(200, 100, 400, 200, 2000, 1000), { x: 1000, y: 500 });
  assert.deepEqual(mapPreviewPointToSource(1, 1, 3, 3, 10, 10), { x: 3, y: 3 });
  assert.deepEqual(mapPreviewPointToSource(50.25, 25.125, 100.5, 50.25, 1000, 500), { x: 500, y: 250 });
});

test('preview coordinate mapping clamps both outer edges', () => {
  assert.deepEqual(mapPreviewPointToSource(-20, 300, 400, 200, 2000, 1000), { x: 0, y: 999 });
  assert.deepEqual(mapPreviewPointToSource(400, 200, 400, 200, 2000, 1000), { x: 1999, y: 999 });
});

test('preview coordinate mapping rejects unusable geometry', () => {
  assert.throws(() => mapPreviewPointToSource(0, 0, 0, 100, 1000, 1000), RangeError);
  assert.throws(() => mapPreviewPointToSource(0, 0, 100, 100, 10.5, 10), RangeError);
  assert.throws(() => mapPreviewPointToSource(Number.POSITIVE_INFINITY, 0, 100, 100, 1000, 1000), RangeError);
});

test('image fitting preserves images that are already within both limits', () => {
  assert.deepEqual(fitImageDimensions(1200, 800, 12_000_000, 16_384), { width: 1200, height: 800, scale: 1 });
});

test('image fitting respects the total-pixel budget', () => {
  const fitted = fitImageDimensions(8000, 6000, 12_000_000, 16_384);
  assert.ok(fitted.width * fitted.height <= 12_000_000);
  assert.ok(Math.abs(fitted.width / fitted.height - 4 / 3) < 0.001);
});

test('image fitting also constrains extreme panoramas by Canvas side length', () => {
  const fitted = fitImageDimensions(100_000, 320, 12_000_000, 16_384);
  assert.equal(fitted.width, 16_384);
  assert.ok(fitted.height >= 1 && fitted.height <= 53);
  assert.ok(fitted.width * fitted.height <= 12_000_000);
});

test('image fitting rejects invalid dimensions and limits', () => {
  assert.throws(() => fitImageDimensions(0, 100, 1000, 100), RangeError);
  assert.throws(() => fitImageDimensions(100, 100, 0, 100), RangeError);
  assert.throws(() => fitImageDimensions(100, 100, 1000, 2.5), RangeError);
});

test('crop normalization yields the same half-open rectangle for reverse drags', () => {
  const forward = normalizeCropRect(3, 2, 8, 6, 20, 10);
  const reverse = normalizeCropRect(8, 6, 3, 2, 20, 10);
  assert.deepEqual(forward, { x: 3, y: 2, width: 5, height: 4 });
  assert.deepEqual(reverse, forward);
});

test('crop normalization clamps out-of-bounds coordinates', () => {
  assert.deepEqual(normalizeCropRect(-50, -10, 120, 80, 100, 60), { x: 0, y: 0, width: 100, height: 60 });
  assert.deepEqual(normalizeCropRect(120, 80, 150, 90, 100, 60), { x: 99, y: 59, width: 1, height: 1 });
});

test('a click and a subpixel drag always select at least one pixel', () => {
  assert.deepEqual(normalizeCropRect(10, 12, 10, 12, 100, 100), { x: 10, y: 12, width: 1, height: 1 });
  assert.deepEqual(normalizeCropRect(4.2, 7.8, 4.3, 7.9, 100, 100), { x: 4, y: 7, width: 1, height: 1 });
});

test('standard image formats are detected from MIME types', () => {
  assert.equal(detectImageFileFormat({ name: 'no-extension', type: 'image/png' }), 'png');
  assert.equal(detectImageFileFormat({ name: 'photo.bin', type: 'image/jpeg; charset=binary' }), 'jpeg');
  assert.equal(detectImageFileFormat({ name: 'picture', type: 'image/webp' }), 'webp');
  assert.equal(detectImageFileFormat({ name: 'animation', type: 'image/gif' }), 'gif');
});

test('standard image formats fall back to case-insensitive extensions for generic MIME types', () => {
  assert.equal(detectImageFileFormat({ name: 'PHOTO.JPEG', type: '' }), 'jpeg');
  assert.equal(detectImageFileFormat({ name: 'asset.webp', type: 'application/octet-stream' }), 'webp');
  assert.equal(detectImageFileFormat({ name: 'still.GIF' }), 'gif');
});

test('HEIC and HEIF are detected from MIME types and extensions', () => {
  const examples = [
    { file: { name: 'capture.bin', type: 'image/heic' }, format: 'heic' },
    { file: { name: 'capture.bin', type: 'image/heif-sequence' }, format: 'heif' },
    { file: { name: 'IMG_1000.HEIC', type: '' }, format: 'heic' },
    { file: { name: 'IMG_1001.heif', type: 'application/octet-stream' }, format: 'heif' },
  ];
  for (const { file, format } of examples) {
    assert.equal(detectImageFileFormat(file), format);
    assert.equal(isSupportedImageFile(file), true);
    assert.equal(isHeicImageFile(file), true);
  }
});

test('unsupported and meaningfully mismatched MIME types are rejected', () => {
  const examples = [
    { name: 'vector.svg', type: 'image/svg+xml' },
    { name: 'renamed.jpg', type: 'image/avif' },
    { name: 'document.txt', type: 'text/plain' },
    { name: 'no-extension', type: '' },
  ];
  for (const file of examples) {
    assert.equal(detectImageFileFormat(file), null);
    assert.equal(isSupportedImageFile(file), false);
    assert.equal(isHeicImageFile(file), false);
  }
});
