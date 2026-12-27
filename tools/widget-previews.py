#!/usr/bin/env python3
"""
Draw the widget picker previews (what Android shows in "Widgets" before the
widget is placed):

    python3 tools/widget-previews.py

    widgets/previews/prayer.png   "Sukoon · Prayer Times" at its 2×2 default
    widgets/previews/ayah.png     "Sukoon · Daily Ayah" at its 4×2 default

They mirror widgets/PrayerWidget.tsx (small layout) and widgets/AyahWidget.tsx
at 3× (dp × 3 px), in the light theme. Colours are read from
constants/theme.ts and the verse from assets/content/daily-ayahs.json, so
nothing here is typed by hand twice. Arabic is shaped with Pillow's raqm
layout (needs libraqm) in the bundled UthmanicHafs font.

Re-run after changing either widget's look, then rebuild (the plugin copies the
PNGs into android/ at prebuild).
"""

import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont, features

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'widgets', 'previews')
S = 3  # px per dp

LATIN = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf'
LATIN_BOLD = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'
ARABIC = os.path.join(ROOT, 'assets', 'fonts', 'UthmanicHafs.ttf')


def light_tokens():
    src = open(os.path.join(ROOT, 'constants', 'theme.ts'), encoding='utf-8').read()
    light = src[src.index('export const lightTheme'):src.index('export const darkTheme')]
    grad = re.search(r"headerGradient:\s*\[([^\]]+)\]", light).group(1)
    stops = re.findall(r"'(#[0-9A-Fa-f]{6})'", grad)
    warm = re.search(r"onHeroWarm:\s*'(#[0-9A-Fa-f]{6})'", light).group(1)
    text = re.search(r"textOnDark:\s*'(#[0-9A-Fa-f]{6})'", light).group(1)
    return stops[0], stops[2], warm, text


def rgb(hex_):
    return tuple(int(hex_[i:i + 2], 16) for i in (1, 3, 5))


def card(w_dp, h_dp, c_from, c_to):
    """The widget frame: TL→BR gradient, 22 dp corners, on transparency."""
    w, h = w_dp * S, h_dp * S
    a, b = rgb(c_from), rgb(c_to)
    grad = Image.new('RGB', (w, h))
    px = grad.load()
    for y in range(h):
        for x in range(w):
            t = (x / (w - 1) + y / (h - 1)) / 2
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius=22 * S, fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(grad, (0, 0), mask)
    return out


def font(path, sp, **kw):
    return ImageFont.truetype(path, round(sp * S), **kw)


def with_alpha(hex_, a):
    return rgb(hex_) + (round(255 * a),)


def wrap(draw, text, f, width):
    words, lines, line = text.split(), [], ''
    for w in words:
        trial = f'{line} {w}'.strip()
        if draw.textlength(trial, font=f) <= width:
            line = trial
        else:
            lines.append(line)
            line = w
    lines.append(line)
    return lines


def prayer(c_from, c_to, warm, text):
    img = card(110, 110, c_from, c_to)
    d = ImageDraw.Draw(img)
    x, y = 14 * S, 14 * S
    d.text((x, y), 'Next prayer', font=font(LATIN, 12), fill=with_alpha(text, 0.74))
    d.text((x, y + 18 * S), 'Asr', font=font(LATIN_BOLD, 24), fill=rgb(text))
    d.text((x, y + 50 * S), '3:45 PM', font=font(LATIN_BOLD, 16), fill=rgb(warm))
    d.text((x, y + 70 * S), 'in 1 h 20 m', font=font(LATIN, 12), fill=with_alpha(text, 0.88))
    return img


def ayah(c_from, c_to, warm, text):
    data = json.load(open(os.path.join(ROOT, 'assets', 'content', 'daily-ayahs.json'), encoding='utf-8'))
    a = next(v for v in data['ayahs'] if (v['surah'], v['ayah']) == (94, 5))
    w_dp, h_dp, pad_x = 250, 110, 16
    img = card(w_dp, h_dp, c_from, c_to)
    d = ImageDraw.Draw(img)
    inner = (w_dp - 2 * pad_x) * S
    ar = font(ARABIC, 18, layout_engine=ImageFont.Layout.RAQM)
    aw = d.textlength(a['arabic'], font=ar, direction='rtl', language='ar')
    d.text(((w_dp * S - aw) / 2, 10 * S), a['arabic'], font=ar, fill=rgb(text), direction='rtl', language='ar')
    en = font(LATIN, 13)
    for i, line in enumerate(wrap(d, a['en'], en, inner)[:2]):
        d.text((pad_x * S, (44 + i * 17) * S), line, font=en, fill=with_alpha(text, 0.88))
    ref = f"{a['surahName']} {a['surah']}:{a['ayah']}"
    d.text((pad_x * S, (h_dp - 12 - 12) * S), ref, font=font(LATIN, 11), fill=rgb(warm))
    mark = font(LATIN_BOLD, 10)
    mw = d.textlength('Sukoon', font=mark)
    d.text(((w_dp - pad_x) * S - mw, (h_dp - 12 - 11) * S), 'Sukoon', font=mark, fill=with_alpha(text, 0.6))
    return img


def main():
    if not features.check('raqm'):
        sys.exit('Pillow has no raqm layout: Arabic would not be shaped. Install libraqm.')
    os.makedirs(OUT, exist_ok=True)
    tokens = light_tokens()
    for name, draw in (('prayer', prayer), ('ayah', ayah)):
        path = os.path.join(OUT, f'{name}.png')
        draw(*tokens).save(path, optimize=True)
        print('wrote', os.path.relpath(path, ROOT))


if __name__ == '__main__':
    main()
