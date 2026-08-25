export type PickerSampleSize = 1 | 3 | 5;

export type RgbaColor = {
  r: number;
  g: number;
  b: number;
  a: number;
};

export type PixelDataLike = ArrayLike<number> | { data: ArrayLike<number> };

export type ImagePoint = { x: number; y: number };

export type FittedImageDimensions = {
  width: number;
  height: number;
  scale: number;
};

/**
 * A pixel-aligned, half-open crop rectangle. `x + width` and `y + height`
 * point just beyond the selected pixels, matching Canvas drawImage semantics.
 */
export type CropRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ImageFileLike = {
  name?: string | null;
  type?: string | null;
};

export type ImageFileFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'heic' | 'heif';

export const STANDARD_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/webp',
  'image/gif',
] as const;

export const HEIC_IMAGE_MIME_TYPES = [
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/x-heic',
  'image/x-heif',
] as const;

const MIME_FORMATS: Readonly<Record<string, ImageFileFormat>> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/pjpeg': 'jpeg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heic-sequence': 'heic',
  'image/x-heic': 'heic',
  'image/heif': 'heif',
  'image/heif-sequence': 'heif',
  'image/x-heif': 'heif',
};

const EXTENSION_FORMATS: Readonly<Record<string, ImageFileFormat>> = {
  png: 'png',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  webp: 'webp',
  gif: 'gif',
  heic: 'heic',
  heif: 'heif',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function assertDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError('Image dimensions must be positive integers.');
  }
}

function assertPositiveSize(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('Preview dimensions must be positive finite numbers.');
  }
}

function assertFinitePoint(x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new RangeError('Image coordinates must be finite numbers.');
  }
}

function asPixelData(imageData: PixelDataLike): ArrayLike<number> {
  return 'data' in imageData ? imageData.data : imageData;
}

const toByte = (value: number) => Number.isFinite(value) ? clamp(value, 0, 255) : 0;

/**
 * Samples an odd square kernel around a pixel. Pixels beyond an image edge are
 * clamped to the nearest edge pixel, so a 3x3 or 5x5 sample always contains the
 * stated number of samples. RGB channels are weighted by alpha; alpha itself is
 * the arithmetic mean of the sampled pixels.
 */
export function averagePixelRegion(
  imageData: PixelDataLike,
  width: number,
  height: number,
  x: number,
  y: number,
  size: PickerSampleSize,
): RgbaColor {
  assertDimensions(width, height);
  assertFinitePoint(x, y);
  if (size !== 1 && size !== 3 && size !== 5) {
    throw new RangeError('Sample size must be 1, 3, or 5.');
  }

  const pixels = asPixelData(imageData);
  const requiredLength = width * height * 4;
  if (pixels.length < requiredLength) {
    throw new RangeError(`Pixel data must contain at least ${requiredLength} channel values.`);
  }

  const centerX = clamp(Math.round(x), 0, width - 1);
  const centerY = clamp(Math.round(y), 0, height - 1);
  const radius = (size - 1) / 2;
  const sampleCount = size * size;
  let weightedRed = 0;
  let weightedGreen = 0;
  let weightedBlue = 0;
  let alphaWeight = 0;
  let alphaTotal = 0;

  for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
    const pixelY = clamp(centerY + offsetY, 0, height - 1);
    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      const pixelX = clamp(centerX + offsetX, 0, width - 1);
      const offset = (pixelY * width + pixelX) * 4;
      const red = toByte(Number(pixels[offset]));
      const green = toByte(Number(pixels[offset + 1]));
      const blue = toByte(Number(pixels[offset + 2]));
      const alpha = toByte(Number(pixels[offset + 3])) / 255;

      weightedRed += red * alpha;
      weightedGreen += green * alpha;
      weightedBlue += blue * alpha;
      alphaWeight += alpha;
      alphaTotal += alpha;
    }
  }

  return {
    r: alphaWeight > 0 ? Math.round(weightedRed / alphaWeight) : 0,
    g: alphaWeight > 0 ? Math.round(weightedGreen / alphaWeight) : 0,
    b: alphaWeight > 0 ? Math.round(weightedBlue / alphaWeight) : 0,
    a: alphaTotal / sampleCount,
  };
}

/**
 * Maps a point relative to a preview's top-left corner to a source-image pixel.
 * Coordinates outside the preview are clamped to the nearest source edge.
 */
export function mapPreviewPointToSource(
  previewX: number,
  previewY: number,
  previewWidth: number,
  previewHeight: number,
  sourceWidth: number,
  sourceHeight: number,
): ImagePoint {
  assertPositiveSize(previewWidth, previewHeight);
  assertDimensions(sourceWidth, sourceHeight);
  assertFinitePoint(previewX, previewY);

  const x = Math.floor(clamp(previewX / previewWidth, 0, 1) * sourceWidth);
  const y = Math.floor(clamp(previewY / previewHeight, 0, 1) * sourceHeight);
  return {
    x: clamp(x, 0, sourceWidth - 1),
    y: clamp(y, 0, sourceHeight - 1),
  };
}

/**
 * Fits intrinsic image dimensions within both a total-pixel budget and a
 * per-axis Canvas limit while preserving aspect ratio.
 */
export function fitImageDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxPixels: number,
  maxSide: number,
): FittedImageDimensions {
  assertDimensions(sourceWidth, sourceHeight);
  if (!Number.isInteger(maxPixels) || maxPixels <= 0 || !Number.isInteger(maxSide) || maxSide <= 0) {
    throw new RangeError('Image limits must be positive integers.');
  }

  const scale = Math.min(
    1,
    Math.sqrt(maxPixels / (sourceWidth * sourceHeight)),
    maxSide / sourceWidth,
    maxSide / sourceHeight,
  );
  return {
    width: Math.max(1, Math.floor(sourceWidth * scale)),
    height: Math.max(1, Math.floor(sourceHeight * scale)),
    scale,
  };
}

/**
 * Converts a drag in image coordinates to a bounded Canvas crop rectangle.
 * Forward and reverse drags are equivalent. A click or fully out-of-bounds drag
 * still resolves to the nearest single pixel.
 */
export function normalizeCropRect(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  imageWidth: number,
  imageHeight: number,
): CropRect {
  assertDimensions(imageWidth, imageHeight);
  assertFinitePoint(startX, startY);
  assertFinitePoint(endX, endY);

  const minimumX = Math.min(startX, endX);
  const maximumX = Math.max(startX, endX);
  const minimumY = Math.min(startY, endY);
  const maximumY = Math.max(startY, endY);

  const x = clamp(Math.floor(minimumX), 0, imageWidth - 1);
  const y = clamp(Math.floor(minimumY), 0, imageHeight - 1);
  let right = clamp(Math.ceil(maximumX), 0, imageWidth);
  let bottom = clamp(Math.ceil(maximumY), 0, imageHeight);

  if (right <= x) right = Math.min(imageWidth, x + 1);
  if (bottom <= y) bottom = Math.min(imageHeight, y + 1);

  return { x, y, width: right - x, height: bottom - y };
}

/**
 * Detects supported formats without trusting an extension over a meaningful MIME
 * type. Empty or generic binary MIME values intentionally fall back to the name,
 * which covers HEIC files whose type is not registered by the operating system.
 */
export function detectImageFileFormat(file: ImageFileLike): ImageFileFormat | null {
  const mime = (file.type ?? '').trim().toLowerCase().split(';', 1)[0];
  if (mime && MIME_FORMATS[mime]) return MIME_FORMATS[mime];

  const canUseExtension = !mime || mime === 'application/octet-stream' || mime === 'binary/octet-stream';
  if (!canUseExtension) return null;

  const extension = (file.name ?? '').trim().toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '';
  return EXTENSION_FORMATS[extension] ?? null;
}

export function isSupportedImageFile(file: ImageFileLike): boolean {
  return detectImageFileFormat(file) !== null;
}

export function isHeicImageFile(file: ImageFileLike): boolean {
  const format = detectImageFileFormat(file);
  return format === 'heic' || format === 'heif';
}
