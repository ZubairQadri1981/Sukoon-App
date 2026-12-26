/**
 * Colour maths — pure, no React Native imports.
 *
 * Used by the design guard tests (__tests__/themeContrast.test.ts) to measure
 * WCAG contrast between theme tokens, and by static StyleSheets that need a
 * brand colour with an alpha (`withAlpha(BRAND.cream, 0.35)`).
 */

export interface RGBA {
  r: number; // 0–255
  g: number; // 0–255
  b: number; // 0–255
  a: number; // 0–1
}

/** Parse `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb(r,g,b)` or `rgba(r,g,b,a)`. Throws on anything else. */
export function parseColor(input: string): RGBA {
  const s = input.trim();

  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const [r, g, b] = m[1].split('').map((c) => parseInt(c + c, 16));
    return { r, g, b, a: 1 };
  }

  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (m) {
    const h = m[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: m[2] ? parseInt(m[2], 16) / 255 : 1,
    };
  }

  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (m) {
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] === undefined ? 1 : Number(m[4]),
    };
  }

  throw new Error(`parseColor: unsupported colour "${input}"`);
}

/** `rgba(r,g,b,a)` string for a colour with the given alpha (0–1). */
export function withAlpha(color: string, alpha: number): string {
  const { r, g, b } = parseColor(color);
  return `rgba(${r},${g},${b},${alpha})`;
}

const asRGBA = (c: string | RGBA): RGBA => (typeof c === 'string' ? parseColor(c) : c);

/**
 * Composite `fg` (with its own alpha) over `bg` (alpha ignored: treat `bg` as the
 * opaque surface underneath). The result is opaque. An opaque `fg` comes back unchanged.
 */
export function blend(fg: string | RGBA, bg: string | RGBA): RGBA {
  const f = asRGBA(fg);
  const b = asRGBA(bg);
  const a = f.a;
  return {
    r: f.r * a + b.r * (1 - a),
    g: f.g * a + b.g * (1 - a),
    b: f.b * a + b.b * (1 - a),
    a: 1,
  };
}

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG 2.x relative luminance of an (opaque) colour, 0 (black) – 1 (white). */
export function luminance(color: string | RGBA): number {
  const c = asRGBA(color);
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/**
 * WCAG contrast ratio (1–21) of `fg` drawn over the opaque surface `bg`.
 * A translucent `fg` is composited over `bg` first, so `rgba()` tokens measure
 * as they appear on screen. `bg` must be opaque (alpha is ignored).
 */
export function contrast(fg: string | RGBA, bg: string | RGBA): number {
  const l1 = luminance(blend(fg, bg));
  const l2 = luminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}
