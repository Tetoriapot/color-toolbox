export type Color = { r: number; g: number; b: number; a: number };
export type HSL = { h: number; s: number; l: number };
export type HSV = { h: number; s: number; v: number };
export type CMYK = { c: number; m: number; y: number; k: number };
/** CIE L*a*b*, referenced to the D50 white point used by CSS Color 4. */
export type Lab = { l: number; a: number; b: number };
export type LCH = { l: number; c: number; h: number };
/** OKLab uses a normalized lightness in the 0..1 range. */
export type Oklab = { l: number; a: number; b: number };
export type Oklch = { l: number; c: number; h: number };
/** Gamma-encoded Display-P3 channels; CSS may provide extended values outside 0..1. */
export type DisplayP3 = { r: number; g: number; b: number };
export type ParsedColor = { color: Color; format: string };

export type ExtractionOptions = {
  count: number;
  excludeWhite: boolean;
  excludeBlack: boolean;
  excludeTransparent: boolean;
  excludeLowSaturation: boolean;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const mod = (value: number, base: number) => ((value % base) + base) % base;
const cleanZero = (value: number) => (Object.is(value, -0) ? 0 : value);

export function normalizeColor(color: Partial<Color>): Color {
  return {
    r: Math.round(clamp(Number(color.r) || 0, 0, 255)),
    g: Math.round(clamp(Number(color.g) || 0, 0, 255)),
    b: Math.round(clamp(Number(color.b) || 0, 0, 255)),
    a: clamp(Number.isFinite(color.a) ? Number(color.a) : 1, 0, 1),
  };
}

export function rgbToHsl(color: Color): HSL {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  const l = (max + min) / 2;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === r) h = 60 * mod((g - b) / delta, 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }

  return { h: cleanZero(mod(h, 360)), s: s * 100, l: l * 100 };
}

export function hslToRgb(hsl: HSL, alpha = 1): Color {
  const h = mod(hsl.h, 360);
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(mod(h / 60, 2) - 1));
  const m = l - c / 2;
  let [r, g, b] = [0, 0, 0];
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return normalizeColor({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255, a: alpha });
}

export function rgbToHsv(color: Color): HSV {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * mod((g - b) / delta, 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return { h: cleanZero(mod(h, 360)), s: max === 0 ? 0 : (delta / max) * 100, v: max * 100 };
}

export function hsvToRgb(hsv: HSV, alpha = 1): Color {
  const h = mod(hsv.h, 360);
  const s = clamp(hsv.s, 0, 100) / 100;
  const v = clamp(hsv.v, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(mod(h / 60, 2) - 1));
  const m = v - c;
  let [r, g, b] = [0, 0, 0];
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return normalizeColor({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255, a: alpha });
}

export function rgbToCmyk(color: Color): CMYK {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: ((1 - r - k) / (1 - k)) * 100,
    m: ((1 - g - k) / (1 - k)) * 100,
    y: ((1 - b - k) / (1 - k)) * 100,
    k: k * 100,
  };
}

export function cmykToRgb(cmyk: CMYK, alpha = 1): Color {
  const c = clamp(cmyk.c, 0, 100) / 100;
  const m = clamp(cmyk.m, 0, 100) / 100;
  const y = clamp(cmyk.y, 0, 100) / 100;
  const k = clamp(cmyk.k, 0, 100) / 100;
  return normalizeColor({
    r: 255 * (1 - c) * (1 - k),
    g: 255 * (1 - m) * (1 - k),
    b: 255 * (1 - y) * (1 - k),
    a: alpha,
  });
}

function parseAlpha(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  const text = raw.trim();
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value)) return null;
  const alpha = text.endsWith('%') ? value / 100 : value;
  return alpha >= 0 && alpha <= 1 ? alpha : null;
}

function parseChannel(raw: string): number | null {
  const text = raw.trim();
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value)) return null;
  const channel = text.endsWith('%') ? value * 2.55 : value;
  return channel >= 0 && channel <= 255 ? channel : null;
}

function parseHue(raw: string): number | null {
  const match = raw.trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)?$/i);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const unit = match[2]?.toLowerCase();
  if (unit === 'turn') return value * 360;
  if (unit === 'rad') return value * (180 / Math.PI);
  if (unit === 'grad') return value * 0.9;
  return value;
}

function parsePercent(raw: string): number | null {
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

function parseCssNumber(raw: string): { value: number; percent: boolean } | null {
  const match = raw.trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%)?$/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? { value, percent: Boolean(match[2]) } : null;
}

function parseLabLightness(raw: string): number | null {
  const parsed = parseCssNumber(raw);
  return parsed ? clamp(parsed.value, 0, 100) : null;
}

function parseOklabLightness(raw: string): number | null {
  const parsed = parseCssNumber(raw);
  if (!parsed) return null;
  const value = parsed.percent ? parsed.value / 100 : parsed.value;
  return clamp(value, 0, 1);
}

function parseColorAxis(raw: string, percentageMaximum: number): number | null {
  const parsed = parseCssNumber(raw);
  if (!parsed) return null;
  return parsed.percent ? parsed.value * percentageMaximum / 100 : parsed.value;
}

function parseChroma(raw: string, percentageMaximum: number): number | null {
  const value = parseColorAxis(raw, percentageMaximum);
  return value === null ? null : Math.max(0, value);
}

function parseUnitInterval(raw: string): number | null {
  const parsed = parseCssNumber(raw);
  if (!parsed) return null;
  // CSS Color 4 permits out-of-range coordinates. They remain meaningful until
  // the final conversion into this app's finite, gamut-clipped sRGB Color type.
  return parsed.percent ? parsed.value / 100 : parsed.value;
}

function parseCssAlpha(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  const parsed = parseCssNumber(raw);
  if (!parsed) return null;
  return clamp(parsed.percent ? parsed.value / 100 : parsed.value, 0, 1);
}

export function parseColor(input: string): ParsedColor | null {
  const text = input.trim();
  if (!text) return null;
  if (text.toLowerCase() === 'transparent') return { color: { r: 0, g: 0, b: 0, a: 0 }, format: 'NAME' };

  const hex = text.match(/^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hex) {
    let raw = hex[1];
    if (raw.length <= 4) raw = raw.split('').map((part) => part + part).join('');
    const hasAlpha = raw.length === 8;
    return {
      color: {
        r: Number.parseInt(raw.slice(0, 2), 16),
        g: Number.parseInt(raw.slice(2, 4), 16),
        b: Number.parseInt(raw.slice(4, 6), 16),
        a: hasAlpha ? Number.parseInt(raw.slice(6, 8), 16) / 255 : 1,
      },
      format: hasAlpha ? 'HEX8' : 'HEX',
    };
  }

  const functionMatch = text.match(/^([a-z]+)\((.*)\)$/i);
  if (functionMatch) {
    const name = functionMatch[1].toLowerCase();
    const body = functionMatch[2].trim();
    const slashParts = body.split('/').map((part) => part.trim());
    if (slashParts.length > 2 || slashParts.some((part) => !part)) return null;
    const usesCommas = slashParts[0].includes(',');
    const components = usesCommas
      ? slashParts[0].split(',').map((part) => part.trim())
      : slashParts[0].split(/\s+/).filter(Boolean);
    let alphaText: string | undefined = slashParts[1];

    if (!usesCommas && name === 'lab' && components.length === 3) {
      const l = parseLabLightness(components[0]);
      const a = parseColorAxis(components[1], 125);
      const b = parseColorAxis(components[2], 125);
      const alpha = parseCssAlpha(alphaText);
      if (l !== null && a !== null && b !== null && alpha !== null) {
        return { color: labToRgb({ l, a, b }, alpha), format: 'LAB' };
      }
    }

    if (!usesCommas && name === 'lch' && components.length === 3) {
      const l = parseLabLightness(components[0]);
      const c = parseChroma(components[1], 150);
      const h = parseHue(components[2]);
      const alpha = parseCssAlpha(alphaText);
      if (l !== null && c !== null && h !== null && alpha !== null) {
        return { color: lchToRgb({ l, c, h }, alpha), format: 'LCH' };
      }
    }

    if (!usesCommas && name === 'oklab' && components.length === 3) {
      const l = parseOklabLightness(components[0]);
      const a = parseColorAxis(components[1], 0.4);
      const b = parseColorAxis(components[2], 0.4);
      const alpha = parseCssAlpha(alphaText);
      if (l !== null && a !== null && b !== null && alpha !== null) {
        return { color: oklabToRgb({ l, a, b }, alpha), format: 'OKLAB' };
      }
    }

    if (!usesCommas && name === 'oklch' && components.length === 3) {
      const l = parseOklabLightness(components[0]);
      const c = parseChroma(components[1], 0.4);
      const h = parseHue(components[2]);
      const alpha = parseCssAlpha(alphaText);
      if (l !== null && c !== null && h !== null && alpha !== null) {
        return { color: oklchToRgb({ l, c, h }, alpha), format: 'OKLCH' };
      }
    }

    if (!usesCommas && name === 'color' && components.length === 4 && components[0].toLowerCase() === 'display-p3') {
      const channels = components.slice(1).map(parseUnitInterval);
      const alpha = parseCssAlpha(alphaText);
      if (channels.every((value) => value !== null) && alpha !== null) {
        return {
          color: displayP3ToRgb({ r: channels[0]!, g: channels[1]!, b: channels[2]! }, alpha),
          format: 'DISPLAY-P3',
        };
      }
    }

    if ((name === 'rgb' || name === 'rgba') && (components.length === 3 || components.length === 4)) {
      if (components.length === 4) alphaText = components.pop();
      const channels = components.map(parseChannel);
      const alpha = parseAlpha(alphaText);
      if (channels.every((value) => value !== null) && alpha !== null) {
        return { color: normalizeColor({ r: channels[0]!, g: channels[1]!, b: channels[2]!, a: alpha }), format: alpha < 1 || name === 'rgba' ? 'RGBA' : 'RGB' };
      }
    }

    if ((name === 'hsl' || name === 'hsla') && (components.length === 3 || components.length === 4)) {
      if (components.length === 4) alphaText = components.pop();
      const h = parseHue(components[0]);
      const s = parsePercent(components[1]);
      const l = parsePercent(components[2]);
      const alpha = parseAlpha(alphaText);
      if (h !== null && s !== null && l !== null && alpha !== null) {
        return { color: hslToRgb({ h, s, l }, alpha), format: alpha < 1 || name === 'hsla' ? 'HSLA' : 'HSL' };
      }
    }

    if ((name === 'hsv' || name === 'hsb') && components.length === 3) {
      const h = parseHue(components[0]);
      const s = parsePercent(components[1]);
      const v = parsePercent(components[2]);
      const alpha = parseAlpha(alphaText);
      if (h !== null && s !== null && v !== null && alpha !== null) {
        return { color: hsvToRgb({ h, s, v }, alpha), format: name.toUpperCase() };
      }
    }

    if (name === 'cmyk' && components.length === 4) {
      const values = components.map(parsePercent);
      if (values.every((value) => value !== null)) {
        return { color: cmykToRgb({ c: values[0]!, m: values[1]!, y: values[2]!, k: values[3]! }), format: 'CMYK' };
      }
    }
  }

  const bareRgb = text.match(/^\s*(\d{1,3}(?:\.\d+)?)\s*,\s*(\d{1,3}(?:\.\d+)?)\s*,\s*(\d{1,3}(?:\.\d+)?)\s*$/);
  if (bareRgb) {
    const channels = bareRgb.slice(1).map(Number);
    if (channels.every((value) => value >= 0 && value <= 255)) {
      return { color: normalizeColor({ r: channels[0], g: channels[1], b: channels[2], a: 1 }), format: 'RGB' };
    }
  }

  return null;
}

export function formatHex(color: Color, alpha: 'never' | 'always' | 'auto' = 'auto'): string {
  const normalized = normalizeColor(color);
  const parts = [normalized.r, normalized.g, normalized.b];
  if (alpha === 'always' || (alpha === 'auto' && normalized.a < 0.999)) parts.push(Math.round(normalized.a * 255));
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export const colorKey = (color: Color) => formatHex(color, 'always');

export function formatRgb(color: Color, forceAlpha = false): string {
  const normalized = normalizeColor(color);
  return forceAlpha || normalized.a < 0.999
    ? `rgba(${normalized.r}, ${normalized.g}, ${normalized.b}, ${Number(normalized.a.toFixed(2))})`
    : `rgb(${normalized.r}, ${normalized.g}, ${normalized.b})`;
}

export function formatHsl(color: Color, forceAlpha = false): string {
  const hsl = rgbToHsl(color);
  const values = `${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`;
  return forceAlpha || color.a < 0.999 ? `hsla(${values}, ${Number(color.a.toFixed(2))})` : `hsl(${values})`;
}

export function formatHsv(color: Color): string {
  const hsv = rgbToHsv(color);
  return `hsv(${Math.round(hsv.h)}, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%)`;
}

export function formatCmyk(color: Color): string {
  const cmyk = rgbToCmyk(color);
  return `cmyk(${Math.round(cmyk.c)}%, ${Math.round(cmyk.m)}%, ${Math.round(cmyk.y)}%, ${Math.round(cmyk.k)}%)`;
}

// CSS Color 4 transfer functions are sign-preserving so that out-of-gamut
// coordinates can travel through a conversion before being gamut clipped.
const srgbToLinear = (channel: number) => {
  const magnitude = Math.abs(channel);
  return magnitude <= 0.04045
    ? channel / 12.92
    : Math.sign(channel) * ((magnitude + 0.055) / 1.055) ** 2.4;
};
const linearToSrgb = (channel: number) => {
  const magnitude = Math.abs(channel);
  return magnitude <= 0.0031308
    ? channel * 12.92
    : Math.sign(channel) * (1.055 * magnitude ** (1 / 2.4) - 0.055);
};

type Vector3 = readonly [number, number, number];
type Matrix3 = readonly [Vector3, Vector3, Vector3];

const multiplyMatrix3 = (matrix: Matrix3, vector: Vector3): [number, number, number] => [
  matrix[0][0] * vector[0] + matrix[0][1] * vector[1] + matrix[0][2] * vector[2],
  matrix[1][0] * vector[0] + matrix[1][1] * vector[1] + matrix[1][2] * vector[2],
  matrix[2][0] * vector[0] + matrix[2][1] * vector[1] + matrix[2][2] * vector[2],
];

// Matrices and reference whites below are the CSS Color 4 sample-code values.
const LINEAR_SRGB_TO_XYZ_D65: Matrix3 = [
  [0.4123907992659595, 0.35758433938387796, 0.1804807884018343],
  [0.21263900587151036, 0.7151686787677559, 0.07219231536073371],
  [0.01933081871559185, 0.11919477979462599, 0.9505321522496607],
];

const XYZ_D65_TO_LINEAR_SRGB: Matrix3 = [
  [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
  [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
  [0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
];

const XYZ_D65_TO_XYZ_D50: Matrix3 = [
  [1.0479297925449969, 0.022946870601609652, -0.05019226628920524],
  [0.02962780877005599, 0.9904344267538799, -0.017073799063418826],
  [-0.009243058152591178, 0.015055144896577895, 0.7518742814281371],
];

const XYZ_D50_TO_XYZ_D65: Matrix3 = [
  [0.9554734527042182, -0.023098536874261423, 0.0632593086610217],
  [-0.028369706963208136, 1.0099954580058226, 0.021041398966943008],
  [0.012314001688319899, -0.020507696433477912, 1.3303659366080753],
];

const LINEAR_DISPLAY_P3_TO_XYZ_D65: Matrix3 = [
  [0.4865709486482162, 0.26566769316909306, 0.1982172852343625],
  [0.2289745640697488, 0.6917385218365064, 0.079286914093745],
  [0, 0.04511338185890264, 1.043944368900976],
];

const XYZ_D65_TO_LINEAR_DISPLAY_P3: Matrix3 = [
  [2.493496911941425, -0.9313836179191239, -0.40271078445071684],
  [-0.8294889695615747, 1.7626640603183463, 0.023624685841943577],
  [0.03584583024378447, -0.07617238926804182, 0.9568845240076872],
];

const D50_WHITE: Vector3 = [0.9642956764295677, 1, 0.8251046025104601];
const LAB_DELTA = 6 / 29;
const LAB_DELTA_CUBED = LAB_DELTA ** 3;
const LAB_LINEAR_SCALE = 1 / (3 * LAB_DELTA ** 2);

function colorToLinearSrgb(color: Color): [number, number, number] {
  const normalized = normalizeColor(color);
  return [normalized.r, normalized.g, normalized.b].map((channel) => srgbToLinear(channel / 255)) as [number, number, number];
}

function linearSrgbToColor(channels: Vector3, alpha = 1): Color {
  const encoded = channels.map(linearToSrgb);
  if (!encoded.every(Number.isFinite) || !Number.isFinite(alpha)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  // Color intentionally represents bounded sRGB. Wide-gamut inputs are
  // converted first, then explicitly clipped here (rather than per matrix step).
  return normalizeColor({
    r: clamp(encoded[0], 0, 1) * 255,
    g: clamp(encoded[1], 0, 1) * 255,
    b: clamp(encoded[2], 0, 1) * 255,
    a: alpha,
  });
}

function labForward(value: number): number {
  return value > LAB_DELTA_CUBED
    ? Math.cbrt(value)
    : LAB_LINEAR_SCALE * value + 4 / 29;
}

function labInverse(value: number): number {
  return value > LAB_DELTA
    ? value ** 3
    : 3 * LAB_DELTA ** 2 * (value - 4 / 29);
}

/** Convert bounded sRGB to CIELAB using Bradford adaptation from D65 to D50. */
export function rgbToLab(color: Color): Lab {
  const xyzD65 = multiplyMatrix3(LINEAR_SRGB_TO_XYZ_D65, colorToLinearSrgb(color));
  const xyzD50 = multiplyMatrix3(XYZ_D65_TO_XYZ_D50, xyzD65);
  const f = xyzD50.map((coordinate, index) => labForward(coordinate / D50_WHITE[index]));
  return {
    l: cleanZero(116 * f[1] - 16),
    a: cleanZero(500 * (f[0] - f[1])),
    b: cleanZero(200 * (f[1] - f[2])),
  };
}

/** Convert D50 CIELAB to the app's explicitly clipped sRGB Color. */
export function labToRgb(lab: Lab, alpha = 1): Color {
  if (![lab.l, lab.a, lab.b, alpha].every(Number.isFinite)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  const f1 = (lab.l + 16) / 116;
  const xyzD50: Vector3 = [
    D50_WHITE[0] * labInverse(f1 + lab.a / 500),
    D50_WHITE[1] * labInverse(f1),
    D50_WHITE[2] * labInverse(f1 - lab.b / 200),
  ];
  const xyzD65 = multiplyMatrix3(XYZ_D50_TO_XYZ_D65, xyzD50);
  return linearSrgbToColor(multiplyMatrix3(XYZ_D65_TO_LINEAR_SRGB, xyzD65), alpha);
}

export function labToLch(lab: Lab): LCH {
  const c = Math.hypot(lab.a, lab.b);
  return { l: lab.l, c, h: c < 1e-12 ? 0 : cleanZero(mod(Math.atan2(lab.b, lab.a) * 180 / Math.PI, 360)) };
}

export function lchToLab(lch: LCH): Lab {
  const radians = mod(lch.h, 360) * Math.PI / 180;
  return { l: lch.l, a: lch.c * Math.cos(radians), b: lch.c * Math.sin(radians) };
}

export function rgbToLch(color: Color): LCH {
  return labToLch(rgbToLab(color));
}

export function lchToRgb(lch: LCH, alpha = 1): Color {
  if (![lch.l, lch.c, lch.h, alpha].every(Number.isFinite)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  return labToRgb(lchToLab(lch), alpha);
}

export function rgbToOklab(color: Color): Oklab {
  const [r, g, b] = colorToLinearSrgb(color);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: cleanZero(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s),
    a: cleanZero(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s),
    b: cleanZero(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s),
  };
}

export function oklabToRgb(oklab: Oklab, alpha = 1): Color {
  if (![oklab.l, oklab.a, oklab.b, alpha].every(Number.isFinite)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  const lRoot = oklab.l + 0.3963377774 * oklab.a + 0.2158037573 * oklab.b;
  const mRoot = oklab.l - 0.1055613458 * oklab.a - 0.0638541728 * oklab.b;
  const sRoot = oklab.l - 0.0894841775 * oklab.a - 1.291485548 * oklab.b;
  const l = lRoot ** 3;
  const m = mRoot ** 3;
  const s = sRoot ** 3;
  return linearSrgbToColor([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ], alpha);
}

export function oklabToOklch(oklab: Oklab): Oklch {
  const c = Math.hypot(oklab.a, oklab.b);
  return { l: oklab.l, c, h: c < 1e-12 ? 0 : cleanZero(mod(Math.atan2(oklab.b, oklab.a) * 180 / Math.PI, 360)) };
}

export function oklchToOklab(oklch: Oklch): Oklab {
  const radians = mod(oklch.h, 360) * Math.PI / 180;
  return { l: oklch.l, a: oklch.c * Math.cos(radians), b: oklch.c * Math.sin(radians) };
}

export function rgbToOklch(color: Color): Oklch {
  return oklabToOklch(rgbToOklab(color));
}

export function oklchToRgb(oklch: Oklch, alpha = 1): Color {
  if (![oklch.l, oklch.c, oklch.h, alpha].every(Number.isFinite)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  return oklabToRgb(oklchToOklab(oklch), alpha);
}

/** Convert sRGB to a gamma-encoded Display-P3 triplet without quantization. */
export function rgbToDisplayP3(color: Color): DisplayP3 {
  const xyzD65 = multiplyMatrix3(LINEAR_SRGB_TO_XYZ_D65, colorToLinearSrgb(color));
  const p3 = multiplyMatrix3(XYZ_D65_TO_LINEAR_DISPLAY_P3, xyzD65).map(linearToSrgb);
  return {
    r: clamp(Math.abs(p3[0]) < 1e-14 ? 0 : p3[0], 0, 1),
    g: clamp(Math.abs(p3[1]) < 1e-14 ? 0 : p3[1], 0, 1),
    b: clamp(Math.abs(p3[2]) < 1e-14 ? 0 : p3[2], 0, 1),
  };
}

/** Convert finite Display-P3 coordinates, then clip once to bounded sRGB. */
export function displayP3ToRgb(p3: DisplayP3, alpha = 1): Color {
  if (![p3.r, p3.g, p3.b, alpha].every(Number.isFinite)) {
    return normalizeColor({ r: 0, g: 0, b: 0, a: Number.isFinite(alpha) ? alpha : 1 });
  }
  const linearP3: Vector3 = [srgbToLinear(p3.r), srgbToLinear(p3.g), srgbToLinear(p3.b)];
  const xyzD65 = multiplyMatrix3(LINEAR_DISPLAY_P3_TO_XYZ_D65, linearP3);
  return linearSrgbToColor(multiplyMatrix3(XYZ_D65_TO_LINEAR_SRGB, xyzD65), alpha);
}

function formatCssNumber(value: number, precision = 5): string {
  const finite = Number.isFinite(value) ? cleanZero(value) : 0;
  return Number(finite.toFixed(precision)).toString();
}

function formatModernAlpha(color: Color): string {
  const alpha = normalizeColor(color).a;
  return alpha < 0.999999 ? ` / ${formatCssNumber(alpha, 5)}` : '';
}

export function formatLab(color: Color): string {
  const lab = rgbToLab(color);
  return `lab(${formatCssNumber(lab.l)}% ${formatCssNumber(lab.a)} ${formatCssNumber(lab.b)}${formatModernAlpha(color)})`;
}

export function formatLch(color: Color): string {
  const lch = rgbToLch(color);
  return `lch(${formatCssNumber(lch.l)}% ${formatCssNumber(lch.c)} ${formatCssNumber(lch.h)}${formatModernAlpha(color)})`;
}

export function formatOklab(color: Color): string {
  const oklab = rgbToOklab(color);
  return `oklab(${formatCssNumber(oklab.l * 100)}% ${formatCssNumber(oklab.a)} ${formatCssNumber(oklab.b)}${formatModernAlpha(color)})`;
}

export function formatOklch(color: Color): string {
  const oklch = rgbToOklch(color);
  return `oklch(${formatCssNumber(oklch.l * 100)}% ${formatCssNumber(oklch.c)} ${formatCssNumber(oklch.h)}${formatModernAlpha(color)})`;
}

export function formatDisplayP3(color: Color): string {
  const p3 = rgbToDisplayP3(color);
  return `color(display-p3 ${formatCssNumber(p3.r, 6)} ${formatCssNumber(p3.g, 6)} ${formatCssNumber(p3.b, 6)}${formatModernAlpha(color)})`;
}

export function getRelativeLuminance(color: Color): number {
  const normalized = normalizeColor(color);
  return 0.2126 * srgbToLinear(normalized.r / 255)
    + 0.7152 * srgbToLinear(normalized.g / 255)
    + 0.0722 * srgbToLinear(normalized.b / 255);
}

export function getContrastRatio(first: Color, second: Color): number {
  const firstLuminance = getRelativeLuminance(first);
  const secondLuminance = getRelativeLuminance(second);
  return (Math.max(firstLuminance, secondLuminance) + 0.05) / (Math.min(firstLuminance, secondLuminance) + 0.05);
}

export function bestTextColor(color: Color): '#111318' | '#FFFFFF' {
  const normalized = normalizeColor(color);
  const background = normalized.a < 0.999
    ? {
        r: normalized.r * normalized.a + 255 * (1 - normalized.a),
        g: normalized.g * normalized.a + 255 * (1 - normalized.a),
        b: normalized.b * normalized.a + 255 * (1 - normalized.a),
        a: 1,
      }
    : { ...normalized, a: 1 };
  const dark = { r: 17, g: 19, b: 24, a: 1 };
  const light = { r: 255, g: 255, b: 255, a: 1 };
  return getContrastRatio(background, dark) >= getContrastRatio(background, light) ? '#111318' : '#FFFFFF';
}

export type ColorVisionMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

type ColorVisionMatrix = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

// Machado, Oliveira and Fernandes (2009), complete dichromacy (severity 1.0).
// These matrices operate on linear-light RGB, not gamma-encoded sRGB channels.
const COLOR_VISION_MATRICES: Record<Exclude<ColorVisionMode, 'none'>, ColorVisionMatrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulateColorVision(color: Color, mode: ColorVisionMode): Color {
  const normalized = normalizeColor(color);
  if (mode === 'none') return normalized;
  const matrix = COLOR_VISION_MATRICES[mode];
  const channels = [normalized.r, normalized.g, normalized.b].map((channel) => srgbToLinear(channel / 255));
  const transformed = matrix.map((row) => row.reduce((sum, coefficient, index) => sum + coefficient * channels[index], 0));
  return normalizeColor({
    r: linearToSrgb(clamp(transformed[0], 0, 1)) * 255,
    g: linearToSrgb(clamp(transformed[1], 0, 1)) * 255,
    b: linearToSrgb(clamp(transformed[2], 0, 1)) * 255,
    a: normalized.a,
  });
}

export function findAccessibleColor(color: Color, against: Color, targetRatio = 4.5): Color {
  const normalized = normalizeColor({ ...color, a: 1 });
  const fixed = normalizeColor({ ...against, a: 1 });
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const white = { r: 255, g: 255, b: 255, a: 1 };
  const target = clamp(Number.isFinite(targetRatio) ? targetRatio : 4.5, 1, 21);
  if (getContrastRatio(normalized, fixed) >= target) return normalized;

  const interpolate = (endpoint: Color, amount: number) => normalizeColor({
    r: normalized.r + (endpoint.r - normalized.r) * amount,
    g: normalized.g + (endpoint.g - normalized.g) * amount,
    b: normalized.b + (endpoint.b - normalized.b) * amount,
    a: 1,
  });
  const distanceSquared = (candidate: Color) => (candidate.r - normalized.r) ** 2
    + (candidate.g - normalized.g) ** 2
    + (candidate.b - normalized.b) ** 2;
  const searchTowards = (endpoint: Color): Color | null => {
    if (getContrastRatio(endpoint, fixed) < target) return null;
    let failingAmount = 0;
    let passingAmount = 1;
    // The rounded candidate at passingAmount is kept as a known-good bound.
    // Searching both neutral directions avoids assuming that only darkening works.
    for (let iteration = 0; iteration < 32; iteration += 1) {
      const midpoint = (failingAmount + passingAmount) / 2;
      if (getContrastRatio(interpolate(endpoint, midpoint), fixed) >= target) passingAmount = midpoint;
      else failingAmount = midpoint;
    }
    return interpolate(endpoint, passingAmount);
  };

  const candidates = [searchTowards(black), searchTowards(white)].filter((candidate): candidate is Color => candidate !== null);
  if (candidates.length) {
    return candidates.reduce((nearest, candidate) => distanceSquared(candidate) < distanceSquared(nearest) ? candidate : nearest);
  }

  // Some requested ratios are mathematically impossible against a fixed mid-tone.
  // In that case return the endpoint with the greatest available contrast.
  return getContrastRatio(black, fixed) >= getContrastRatio(white, fixed) ? black : white;
}

export function mapDisplayPointToPixel(
  relativeX: number,
  relativeY: number,
  displayWidth: number,
  displayHeight: number,
  pixelWidth: number,
  pixelHeight: number,
): { x: number; y: number } {
  if (displayWidth <= 0 || displayHeight <= 0 || pixelWidth <= 0 || pixelHeight <= 0) {
    return { x: 0, y: 0 };
  }

  const x = Math.floor(clamp(relativeX / displayWidth, 0, 1) * pixelWidth);
  const y = Math.floor(clamp(relativeY / displayHeight, 0, 1) * pixelHeight);
  return {
    x: clamp(x, 0, pixelWidth - 1),
    y: clamp(y, 0, pixelHeight - 1),
  };
}

type Bucket = { r: number; g: number; b: number; a: number; weight: number };

const distanceSquared = (a: Bucket, b: Bucket) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;

export function extractDominantColors(data: Uint8ClampedArray, options: ExtractionOptions): Color[] {
  const histogram = new Map<number, { r: number; g: number; b: number; a: number; weight: number }>();

  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3] / 255;
    if (alpha === 0 || (options.excludeTransparent && alpha <= 0.08)) continue;
    const color = { r: data[index], g: data[index + 1], b: data[index + 2], a: alpha };
    const hsv = rgbToHsv(color);
    if (options.excludeWhite && hsv.v >= 94 && hsv.s <= 12) continue;
    if (options.excludeBlack && hsv.v <= 8) continue;
    if (options.excludeLowSaturation && hsv.s < 8) continue;
    const key = (color.r >> 3) * 1024 + (color.g >> 3) * 32 + (color.b >> 3);
    const weight = options.excludeTransparent ? 1 : Math.max(0.08, alpha);
    const bucket = histogram.get(key) ?? { r: 0, g: 0, b: 0, a: 0, weight: 0 };
    bucket.r += color.r * weight;
    bucket.g += color.g * weight;
    bucket.b += color.b * weight;
    bucket.a += alpha * weight;
    bucket.weight += weight;
    histogram.set(key, bucket);
  }

  const points: Bucket[] = [...histogram.values()].map((bucket) => ({
    r: bucket.r / bucket.weight,
    g: bucket.g / bucket.weight,
    b: bucket.b / bucket.weight,
    a: bucket.a / bucket.weight,
    weight: bucket.weight,
  }));
  if (!points.length) return [];

  points.sort((a, b) => b.weight - a.weight);
  const clusterCount = Math.min(options.count, points.length);
  const centers: Bucket[] = [points[0]];
  while (centers.length < clusterCount) {
    let best = points[0];
    let bestScore = -1;
    for (const point of points) {
      const nearest = Math.min(...centers.map((center) => distanceSquared(point, center)));
      const score = nearest * Math.sqrt(point.weight);
      if (score > bestScore) {
        bestScore = score;
        best = point;
      }
    }
    centers.push({ ...best });
  }

  let clusterWeights = new Array(clusterCount).fill(0);
  for (let iteration = 0; iteration < 7; iteration += 1) {
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, a: 0, weight: 0 }));
    for (const point of points) {
      let nearestIndex = 0;
      let nearestDistance = Number.POSITIVE_INFINITY;
      centers.forEach((center, centerIndex) => {
        const distance = distanceSquared(point, center);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = centerIndex;
        }
      });
      const target = sums[nearestIndex];
      target.r += point.r * point.weight;
      target.g += point.g * point.weight;
      target.b += point.b * point.weight;
      target.a += point.a * point.weight;
      target.weight += point.weight;
    }
    clusterWeights = sums.map((sum) => sum.weight);
    sums.forEach((sum, index) => {
      if (sum.weight > 0) centers[index] = { r: sum.r / sum.weight, g: sum.g / sum.weight, b: sum.b / sum.weight, a: sum.a / sum.weight, weight: sum.weight };
    });
  }

  return centers
    .map((center, index) => ({ center, weight: clusterWeights[index] }))
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map(({ center }) => normalizeColor(center));
}

export function mixColors(first: Color, second: Color, amount = 0.5): Color {
  const ratio = clamp(amount, 0, 1);
  return normalizeColor({
    r: first.r + (second.r - first.r) * ratio,
    g: first.g + (second.g - first.g) * ratio,
    b: first.b + (second.b - first.b) * ratio,
    a: first.a + (second.a - first.a) * ratio,
  });
}
