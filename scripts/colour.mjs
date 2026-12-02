// Colour maths shared by ramps.mjs and check.mjs: sRGB <-> OKLab/OKLCH, WCAG luminance
// and contrast, colour-blindness simulation. No dependencies.

const D = Math.PI / 180;
const clamp01 = c => Math.min(1, Math.max(0, c));

export const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const toGamma = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export const hexToLin = hex => [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
export const linToHex = rgb => '#' + rgb
  .map(c => Math.round(clamp01(toGamma(clamp01(c))) * 255).toString(16).padStart(2, '0'))
  .join('').toUpperCase();

// WCAG 2 relative luminance and contrast ratio.
export const lumOfLin = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const luminance = hex => lumOfLin(hexToLin(hex));
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

// OKLab (Björn Ottosson, 2020).
export function linToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
export function oklabToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}
export const hexToOklab = hex => linToOklab(hexToLin(hex));
export const hexToOklch = hex => {
  const [L, a, b] = hexToOklab(hex);
  return [L, Math.hypot(a, b), (Math.atan2(b, a) / D + 360) % 360];
};
export const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// The most chromatic in-gamut colour with relative luminance Y at OKLCH hue h, chroma at most C.
// Lightness is solved for the luminance, so a ramp step's contrast is exact, not approximate.
const rgbAt = (L, C, h) => oklabToLin([L, C * Math.cos(h * D), C * Math.sin(h * D)]);
const inGamut = rgb => rgb.every(c => c >= -1e-7 && c <= 1 + 1e-7);
function lightnessFor(Y, C, h) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (lumOfLin(rgbAt(mid, C, h)) < Y) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
export function atLuminance(Y, h, C) {
  const at = c => rgbAt(lightnessFor(Y, c, h), c, h);
  if (inGamut(at(C))) return linToHex(at(C));
  let lo = 0, hi = C;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(at(mid))) lo = mid; else hi = mid;
  }
  return linToHex(at(lo));
}

// Colour-blindness simulation: Machado, Oliveira and Fernandes (2009) at full severity,
// applied in linear RGB — the same matrices the Laqua Studio palette v0.4 page uses.
export const VIEWS = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
};
export function simulate(hex, view) {
  const [r, g, b] = hexToLin(hex);
  if (!view) return [r, g, b];
  const m = VIEWS[view];
  return [0, 1, 2].map(i => clamp01(m[i * 3] * r + m[i * 3 + 1] * g + m[i * 3 + 2] * b));
}
export const seenAs = (hex, view) => linToOklab(simulate(hex, view));
