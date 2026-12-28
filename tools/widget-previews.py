#!/usr/bin/env python3
"""
Draw the widget picker previews (what Android shows in "Widgets" before the
widget is placed) from the widgets' own trees:

    python3 tools/widget-previews.py

    widgets/previews/prayer.png   "Sukoon · Prayer Times", 2×2
    widgets/previews/ayah.png     "Sukoon · Daily Ayah", 4×2

tools/widget-previews/previews.preview.ts builds each widget with the real
widgets/*.tsx (light theme, English) and writes it as HTML
(tools/widget-previews/html.ts); headless Chrome screenshots it at 3× (dp × 3
px) on a transparent page, and Pillow trims it to size and packs it to a
dithered palette PNG (libimagequant). Needs Node, Google Chrome (or
CHROME=/path) and Pillow built with libimagequant.

Re-run after changing either widget's look, then rebuild (the plugin copies the
PNGs into android/ at prebuild).
"""

import os
import shutil
import subprocess
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'widgets', 'previews')
CHROME = os.environ.get('CHROME', 'google-chrome')
# Headless Chrome's page is shorter than its window; leave room and trim after.
SLACK = 400


def main():
    html = tempfile.mkdtemp(prefix='sukoon-previews-')
    try:
        subprocess.run(
            ['npx', 'jest', '-c', 'tools/widget-previews/jest.config.js', '--silent'],
            cwd=ROOT, check=True, env={**os.environ, 'PREVIEW_HTML_DIR': html},
        )
        os.makedirs(OUT, exist_ok=True)
        for name in ('prayer', 'ayah'):
            w, h = (int(x) for x in open(os.path.join(html, f'{name}.size')).read().split(','))
            shot = os.path.join(html, f'{name}.png')
            subprocess.run(
                [CHROME, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
                 '--allow-file-access-from-files', '--default-background-color=00000000',
                 f'--window-size={w},{h + SLACK}', f'--screenshot={shot}',
                 'file://' + os.path.join(html, f'{name}.html')],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            img = Image.open(shot).convert('RGBA').crop((0, 0, w, h))
            path = os.path.join(OUT, f'{name}.png')
            img.quantize(colors=256, method=Image.Quantize.LIBIMAGEQUANT, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)
            print(f'{os.path.relpath(path, ROOT)}  {w} × {h} px, {os.path.getsize(path) // 1024} KB')
    finally:
        shutil.rmtree(html, ignore_errors=True)


if __name__ == '__main__':
    main()
