/**
 * The widgets' artwork as SVG strings, drawn by the widget library's SvgWidget
 * (AndroidSVG): the backdrop (a soft glow and a faint eight-fold rosette, the
 * khatam of Islamic geometry), the prayer glyphs, the progress ring around the
 * next prayer's glyph and the hairline · diamond · hairline ornament the app's
 * headers use. Pure, so the render snapshots cover it.
 *
 * Colours come in from widgets/palette (theme tokens) as hex with a separate
 * opacity, the form AndroidSVG reads most reliably.
 */

import type { PrayerKey } from '@/lib/prayerEngine';

const NS = 'xmlns="http://www.w3.org/2000/svg"';

/** Short decimals keep the strings small and the snapshots stable. */
function n(x: number): string {
  return String(Math.round(x * 100) / 100);
}

function svg(w: number, h: number, body: string, viewBox = `0 0 ${n(w)} ${n(h)}`): string {
  return `<svg ${NS} width="${n(w)}" height="${n(h)}" viewBox="${viewBox}">${body}</svg>`;
}

function polygon(points: [number, number][]): string {
  return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
}

/** The eight points of a circle of radius `r`, the first straight up. */
function octagon(r: number): [number, number][] {
  return Array.from({ length: 8 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 4;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/**
 * The rosette at (cx, cy), radius r: a circle, the eight-pointed {8/3} star in
 * it, the two squares of the Rub el Hizb inside that, and a small inner ring.
 */
function rosette(cx: number, cy: number, r: number, gold: string, opacity: number): string {
  const p = octagon(r);
  const star = polygon([0, 3, 6, 1, 4, 7, 2, 5].map((i) => p[i]));
  const q = octagon(r * 0.62);
  const squares = polygon([0, 2, 4, 6].map((i) => q[i])) + polygon([1, 3, 5, 7].map((i) => q[i]));
  return (
    `<g transform="translate(${n(cx)} ${n(cy)})" fill="none" stroke="${gold}" stroke-opacity="${opacity}" stroke-width="1" stroke-linejoin="round">` +
    `<circle r="${n(r)}"/><path d="${star}"/><path d="${squares}"/>` +
    `<circle r="${n(r * 0.3)}"/><circle r="${n(r * 1.18)}" stroke-opacity="${n(opacity * 0.6)}"/>` +
    `</g>`
  );
}

export interface BackdropColors {
  goldHex: string;
  glowHex: string;
  glowOpacity: number;
}

/**
 * The art behind a widget `w` × `h` dp: a glow from the top end corner and the
 * rosette cropped by that corner (mirrored in RTL). `twin` adds a fainter one
 * in the opposite corner, framing a verse. Transparent elsewhere: the frame's
 * gradient shows through, so a launcher that sizes the widget a little
 * differently never shows a seam.
 */
export function backdropSvg(w: number, h: number, c: BackdropColors, opts: { rtl: boolean; twin?: boolean }): string {
  const endX = opts.rtl ? 0 : w;
  const startX = opts.rtl ? w : 0;
  const r = Math.min(w, h) * 0.44;
  const body =
    `<defs><radialGradient id="g" cx="${n(endX)}" cy="0" r="${n(Math.max(w, h) * 0.9)}" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0" stop-color="${c.glowHex}" stop-opacity="${c.glowOpacity}"/>` +
    `<stop offset="1" stop-color="${c.glowHex}" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${n(w)}" height="${n(h)}" fill="url(#g)"/>` +
    rosette(endX + (opts.rtl ? r * 0.08 : -r * 0.08), r * 0.08, r, c.goldHex, 0.15) +
    (opts.twin ? rosette(startX, h, r * 0.7, c.goldHex, 0.09) : '');
  return svg(w, h, body);
}

// ── Prayer glyphs (24 × 24, stroked) ─────────────────────────────────────

const MOON = 'M20.5 13.2A8.6 8.6 0 1 1 10.8 3.5a6.7 6.7 0 0 0 9.7 9.7z';
const CLOUD = 'M17.2 20.5H9.3a3.6 3.6 0 0 1-.3-7.2 5 5 0 0 1 9.6 1.4 2.9 2.9 0 0 1-1.4 5.8z';

function rays(cx: number, cy: number, from: number, to: number, angles: number[]): string {
  return angles
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `M${n(cx + from * Math.cos(a))} ${n(cy + from * Math.sin(a))}L${n(cx + to * Math.cos(a))} ${n(cy + to * Math.sin(a))}`;
    })
    .join('');
}

/**
 * Each prayer's glyph, the app's own reading of the day: Fajr a crescent,
 * Dhuhr the full sun, Asr the sun behind a cloud, Maghrib the sun on the
 * horizon, Isha the moon and a star. `id` names the Asr cloud's mask, unique
 * within one SVG document.
 */
export function prayerGlyph(key: PrayerKey, ink: string, id = 'c'): string {
  const stroke = `fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  switch (key) {
    case 'fajr':
      return `<path d="${MOON}" ${stroke}/><path d="M3 21h7" ${stroke}/>`;
    case 'sunrise':
    case 'dhuhr':
      return `<circle cx="12" cy="12" r="4.3" ${stroke}/><path d="${rays(12, 12, 7.2, 9.8, [0, 45, 90, 135, 180, 225, 270, 315])}" ${stroke}/>`;
    case 'asr':
      // The sun shows only where the cloud (and a margin round it) is not.
      return (
        `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">` +
        `<rect width="24" height="24" fill="#fff"/><path d="${CLOUD}" fill="#000" stroke="#000" stroke-width="4"/></mask></defs>` +
        `<g mask="url(#${id})"><circle cx="9" cy="9" r="3.6" ${stroke}/><path d="${rays(9, 9, 5.8, 7.8, [135, 180, 225, 270, 315, 0])}" ${stroke}/></g>` +
        `<path d="${CLOUD}" ${stroke}/>`
      );
    case 'maghrib':
      return (
        `<path d="M7 16.5a5 5 0 0 1 10 0" ${stroke}/><path d="${rays(12, 16.5, 7.4, 9.6, [180, 225, 270, 315, 0])}" ${stroke}/>` +
        `<path d="M2.5 16.5h19M7 20h10" ${stroke}/>`
      );
    case 'isha':
      return (
        `<path d="${MOON}" fill="${ink}" transform="translate(-1 1.5) scale(.92)"/>` +
        `<path d="M18.6 2.5l.75 1.65 1.65.75-1.65.75-.75 1.65-.75-1.65-1.65-.75 1.65-.75z" fill="${ink}"/>`
      );
  }
}

/** A glyph on its own, `size` dp square, at `opacity`. */
export function glyphSvg(key: PrayerKey, size: number, ink: string, opacity = 1): string {
  return svg(size, size, `<g opacity="${n(opacity)}">${prayerGlyph(key, ink)}</g>`, '0 0 24 24');
}

/**
 * The next prayer's glyph in a ring that fills, clockwise from the top, as the
 * time since the last prayer runs towards it (`fraction` 0..1). A clock is not
 * mirrored in RTL, so neither is this.
 */
export function ringSvg(key: PrayerKey, size: number, fraction: number, c: { goldHex: string; inkHex: string }): string {
  const sw = 3;
  const r = size / 2 - sw / 2 - 0.5;
  const mid = size / 2;
  const f = Math.min(1, Math.max(0, fraction));
  // An explicit clockwise arc from the top: renderers disagree on which way a
  // <circle> runs, so a dash along one is not reliable.
  const a = f * 2 * Math.PI;
  const arcStroke = `fill="none" stroke="${c.goldHex}" stroke-width="${sw}" stroke-linecap="round"`;
  const arc =
    f >= 0.995
      ? `<circle cx="${n(mid)}" cy="${n(mid)}" r="${n(r)}" ${arcStroke}/>`
      : f > 0.01
        ? `<path d="M${n(mid)} ${n(mid - r)}A${n(r)} ${n(r)} 0 ${f > 0.5 ? 1 : 0} 1 ${n(mid + r * Math.sin(a))} ${n(mid - r * Math.cos(a))}" ${arcStroke}/>`
        : '';
  const g = size * 0.46;
  const body =
    `<circle cx="${n(mid)}" cy="${n(mid)}" r="${n(r)}" fill="${c.goldHex}" fill-opacity=".1" stroke="${c.inkHex}" stroke-opacity=".16" stroke-width="${sw}"/>` +
    arc +
    `<g transform="translate(${n(mid - g / 2)} ${n(mid - g / 2)}) scale(${n(g / 24)})">${prayerGlyph(key, c.goldHex)}</g>`;
  return svg(size, size, body);
}

/** The empty state's badge: a map pin in a soft gold disc, `size` dp square. */
export function pinBadgeSvg(size: number, c: { goldHex: string; inkHex: string }): string {
  const mid = size / 2;
  const g = size * 0.5;
  return svg(
    size,
    size,
    `<circle cx="${n(mid)}" cy="${n(mid)}" r="${n(mid - 2)}" fill="${c.goldHex}" fill-opacity=".14" stroke="${c.inkHex}" stroke-opacity=".16" stroke-width="2"/>` +
      `<g transform="translate(${n(mid - g / 2)} ${n(mid - g / 2)}) scale(${n(g / 24)})" fill="none" stroke="${c.goldHex}" stroke-width="2" stroke-linejoin="round">` +
      `<path d="${PIN}"/><circle cx="12" cy="10.3" r="2.3"/></g>`,
  );
}

const PIN = 'M12 21.5s-6.5-5.8-6.5-11.2a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11.2-6.5 11.2z';

/** A map pin, `size` dp square. */
export function pinSvg(size: number, ink: string, opacity: number): string {
  return svg(
    size,
    size,
    `<g fill="none" stroke="${ink}" stroke-opacity="${opacity}" stroke-width="2" stroke-linejoin="round">` +
      `<path d="${PIN}"/><circle cx="12" cy="10.3" r="2.3"/></g>`,
    '0 0 24 24',
  );
}

/** A small eight-pointed star, the Daily Ayah's mark. */
export function starSvg(size: number, ink: string): string {
  const p = octagon(10);
  // Alternate outer and inner points, the inner ones turned half a step.
  const pts: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    pts.push(p[k]);
    const a = -Math.PI / 2 + ((k + 0.5) * Math.PI) / 4;
    pts.push([4.4 * Math.cos(a), 4.4 * Math.sin(a)]);
  }
  return svg(size, size, `<path d="${polygon(pts)}" fill="${ink}" transform="translate(12 12)"/>`, '0 0 24 24');
}

/** Hairline · diamond · hairline, as under the app's headers; `w` × 10 dp. */
export function ornamentSvg(w: number, gold: string): string {
  const mid = w / 2;
  const line = Math.max(8, mid - 12);
  return svg(
    w,
    10,
    `<path d="M0 5H${n(line)}M${n(w - line)} 5H${n(w)}" stroke="${gold}" stroke-opacity=".4" stroke-width="1"/>` +
      `<path d="M${n(mid)} 1.2L${n(mid + 3.8)} 5 ${n(mid)} 8.8 ${n(mid - 3.8)} 5z" fill="${gold}" fill-opacity=".75"/>`,
  );
}
