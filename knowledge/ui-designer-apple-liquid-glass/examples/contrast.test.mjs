// WCAG 2.2 contrast check for the Slice & Soul design tokens.
// Run: node --test knowledge/ui-designer-apple-liquid-glass/examples/*.test.mjs
// Node 22 built-ins only (node:test, node:assert, node:fs). No network.
//
// Formulas: W3C, Understanding SC 1.4.3 Contrast (Minimum), definitions of
// "relative luminance" (sRGB, threshold 0.04045) and "contrast ratio"
// (L1 + 0.05) / (L2 + 0.05). See ../docs/wcag-22-contrast.md.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('./slice-and-soul-tokens.css', import.meta.url), 'utf8');

// Read every primitive "--ss-*: #RRGGBB;" or "--ss-*: rgb(r g b / a);" declaration.
function readPrimitives(css) {
  const out = {};
  const re = /(--ss-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6}|rgb\(\s*\d+\s+\d+\s+\d+\s*\/\s*[0-9.]+\s*\))\s*;/g;
  for (const [, name, value] of css.matchAll(re)) {
    if (value.startsWith('#')) {
      out[name] = { rgb: [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)), alpha: 1 };
    } else {
      const [r, g, b, a] = value.match(/[0-9.]+/g).map(Number);
      out[name] = { rgb: [r, g, b], alpha: a };
    }
  }
  return out;
}

const T = readPrimitives(CSS);
const color = (name) => {
  assert.ok(T[name], `token ${name} not found in slice-and-soul-tokens.css`);
  return T[name];
};

// W3C relative luminance for an 8-bit sRGB colour.
export function relativeLuminance([r8, g8, b8]) {
  const lin = (c8) => {
    const c = c8 / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r8) + 0.7152 * lin(g8) + 0.0722 * lin(b8);
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Source-over alpha compositing of a translucent tint over an opaque backdrop.
export function composite(tint, alpha, backdrop) {
  return tint.map((c, i) => Math.round(alpha * c + (1 - alpha) * backdrop[i]));
}

const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

test('formula sanity: known reference values', () => {
  assert.equal(contrastRatio(BLACK, WHITE).toFixed(2), '21.00');
  assert.equal(contrastRatio(WHITE, WHITE), 1);
  // #767676 on white is the commonly cited lightest grey that passes 4.5:1.
  assert.ok(contrastRatio([0x76, 0x76, 0x76], WHITE) >= 4.5);
  assert.ok(contrastRatio([0x77, 0x77, 0x77], WHITE) < 4.5);
});

// Normal-size text pairs on opaque surfaces: [foreground, background].
const OPAQUE_TEXT_PAIRS = [
  // light
  ['--ss-light-text', '--ss-light-bg'],
  ['--ss-light-text', '--ss-light-surface'],
  ['--ss-light-text', '--ss-light-glass-fallback'],
  ['--ss-light-text-secondary', '--ss-light-bg'],
  ['--ss-light-text-secondary', '--ss-light-surface'],
  ['--ss-light-text-secondary', '--ss-light-glass-fallback'],
  ['--ss-light-brand', '--ss-light-bg'],
  ['--ss-light-brand', '--ss-light-surface'],
  ['--ss-light-brand', '--ss-light-glass-fallback'],
  ['--ss-light-on-brand', '--ss-light-brand'],
  ['--ss-light-basil', '--ss-light-bg'],
  ['--ss-light-basil', '--ss-light-surface'],
  // dark
  ['--ss-dark-text', '--ss-dark-bg'],
  ['--ss-dark-text', '--ss-dark-surface'],
  ['--ss-dark-text', '--ss-dark-glass-fallback'],
  ['--ss-dark-text-secondary', '--ss-dark-bg'],
  ['--ss-dark-text-secondary', '--ss-dark-surface'],
  ['--ss-dark-text-secondary', '--ss-dark-glass-fallback'],
  ['--ss-dark-brand', '--ss-dark-bg'],
  ['--ss-dark-brand', '--ss-dark-surface'],
  ['--ss-dark-brand', '--ss-dark-glass-fallback'],
  ['--ss-dark-on-button', '--ss-dark-button'],
  ['--ss-dark-basil', '--ss-dark-bg'],
  ['--ss-dark-basil', '--ss-dark-surface'],
  // increased contrast
  ['--ss-hc-light-text', '--ss-hc-light-bg'],
  ['--ss-hc-light-text-secondary', '--ss-hc-light-bg'],
  ['--ss-hc-light-brand', '--ss-hc-light-bg'],
  ['--ss-light-on-brand', '--ss-hc-light-brand'],
  ['--ss-hc-dark-text', '--ss-hc-dark-bg'],
  ['--ss-hc-dark-text-secondary', '--ss-hc-dark-bg'],
  ['--ss-hc-dark-brand', '--ss-hc-dark-bg'],
  ['--ss-hc-dark-text', '--ss-dark-button'],
];

for (const [fg, bg] of OPAQUE_TEXT_PAIRS) {
  test(`normal text ${fg} on ${bg} >= 4.5:1`, () => {
    const ratio = contrastRatio(color(fg).rgb, color(bg).rgb);
    assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
  });
}

// Text on the translucent glass tint. The backdrop is unknown (content scrolls
// underneath), so test the worst case. Relative luminance rises monotonically
// with each channel, and blur/saturate keep channels inside 0..255, so:
//  - dark text: worst backdrop is pure black (darkest possible composite);
//  - light text: worst backdrop is pure white (lightest possible composite).
const GLASS_TEXT_CASES = [
  { tint: '--ss-light-glass-tint', backdrop: BLACK, fgs: ['--ss-light-text', '--ss-light-text-secondary', '--ss-light-brand'] },
  { tint: '--ss-dark-glass-tint', backdrop: WHITE, fgs: ['--ss-dark-text', '--ss-dark-text-secondary', '--ss-dark-brand'] },
];

for (const { tint, backdrop, fgs } of GLASS_TEXT_CASES) {
  for (const fg of fgs) {
    test(`normal text ${fg} on ${tint} over worst-case ${backdrop === BLACK ? 'black' : 'white'} backdrop >= 4.5:1`, () => {
      const t = color(tint);
      assert.ok(t.alpha < 1, `${tint} should be translucent`);
      const surface = composite(t.rgb, t.alpha, backdrop);
      const ratio = contrastRatio(color(fg).rgb, surface);
      assert.ok(ratio >= 4.5, `${fg} on ${tint} over backdrop is ${ratio.toFixed(2)}:1`);
    });
  }
}

// Focus ring against the page and surfaces: 3:1 target for non-text UI
// (SC 1.4.11, carried over from WCAG 2.1; text not re-read this session).
for (const [ring, bgs] of [
  ['--ss-light-focus', ['--ss-light-bg', '--ss-light-surface']],
  ['--ss-dark-focus', ['--ss-dark-bg', '--ss-dark-surface']],
]) {
  for (const bg of bgs) {
    test(`focus ring ${ring} on ${bg} >= 3:1`, () => {
      const ratio = contrastRatio(color(ring).rgb, color(bg).rgb);
      assert.ok(ratio >= 3, `${ring} on ${bg} is ${ratio.toFixed(2)}:1`);
    });
  }
}

test('CSS keeps the solid fallbacks for unsupported browsers and user preferences', () => {
  assert.match(CSS, /@supports \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
  assert.match(CSS, /@media \(prefers-reduced-transparency: reduce\)/);
  assert.match(CSS, /@media \(prefers-contrast: more\)/);
  // The reduced-transparency rule must come after @supports so it wins the cascade.
  assert.ok(CSS.indexOf('prefers-reduced-transparency: reduce') > CSS.indexOf('@supports'));
});
