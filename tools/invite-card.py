#!/usr/bin/env python3
"""
Build the images behind every Salah Buddy invite link (public/invite/).

    python3 tools/invite-card.py

  public/invite/card.jpg   1200 x 630: the card WhatsApp, Telegram and others show
                           for an invite link (the page's og:image)
  public/invite/mark.png   320 x 320: the heart alone, transparent, for the invite page
  public/invite/logo.png   256 x 256: the full logo, the page's browser icon

Everything is drawn from the master logo (assets/brand/sukoon-logo.png) in the
brand forest green, so the card matches the app icon and the in-app invite card.
The composition is centred: chats that crop the image to a square keep the heart.

Fonts: Noto Serif Display and Noto Sans (SIL OFL), from the system font folder.
"""

import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, 'assets', 'brand', 'sukoon-logo.png')
OUT = os.path.join(ROOT, 'public', 'invite')
FONTS = '/usr/share/fonts/truetype/noto'

W, H = 1200, 630
BG = (0x1F, 0x36, 0x21)          # the master logo's own background
GLOW = (0x2A, 0x47, 0x2D)        # a little lighter, behind the heart
CREAM = (0xF4, 0xEA, 0xD5)       # the heart's cream
MINT = (0xC4, 0xE6, 0xD8)        # the share cards' accent
SAGE = (0x9F, 0xB8, 0x95)
LANCZOS = Image.Resampling.LANCZOS


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def spaced(draw, xy_center, text, fnt, fill, tracking):
    """Draw letter-spaced text centred on xy_center."""
    widths = [draw.textlength(ch, font=fnt) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x = xy_center[0] - total / 2
    for ch, w in zip(text, widths):
        draw.text((x, xy_center[1]), ch, font=fnt, fill=fill, anchor='lm')
        x += w + tracking


def background():
    """Flat brand green with a soft glow behind the heart (no edges, no stripes)."""
    img = Image.new('RGB', (W, H), BG)
    glow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(glow).ellipse((W / 2 - 330, -150, W / 2 + 330, 430), fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img.paste(Image.new('RGB', (W, H), GLOW), (0, 0), glow)
    return img


def heart(size):
    """The master's artwork lifted off its square background (as tools/brand-assets.py
    does for single-colour assets), so it sits on the glow with no visible edge."""
    logo = Image.open(MASTER).convert('RGB').resize((size, size), LANCZOS)
    lo, hi = 8.0, 48.0  # colour distance: <= lo is background, >= hi is solid artwork
    alpha = Image.new('L', (size, size))
    px, ap = logo.load(), alpha.load()
    for y in range(size):
        for x in range(size):
            r, g, b = px[x, y]
            dist = ((r - BG[0]) ** 2 + (g - BG[1]) ** 2 + (b - BG[2]) ** 2) ** 0.5
            ap[x, y] = int(max(0.0, min(1.0, (dist - lo) / (hi - lo))) * 255)
    return logo, alpha


def card():
    img = background()
    d = ImageDraw.Draw(img)

    logo, mask = heart(300)
    img.paste(logo, (W // 2 - 150, -6), mask)

    spaced(d, (W / 2, 300), 'SALAH BUDDY', font('NotoSans-Bold.ttf', 21), MINT, 7)
    d.text((W / 2, 362), 'Pray together on Sukoon', font=font('NotoSerifDisplay-Regular.ttf', 66),
           fill=CREAM, anchor='mm')
    d.text((W / 2, 428), 'Five daily prayers. One shared streak.', font=font('NotoSans-Regular.ttf', 28),
           fill=SAGE, anchor='mm')

    # The five prayers of a shared day, strung on one thread like the in-app card.
    names = ['FAJR', 'DHUHR', 'ASR', 'MAGHRIB', 'ISHA']
    step, y = 132, 506
    xs = [W / 2 + (i - 2) * step for i in range(5)]
    d.line((xs[0], y, xs[-1], y), fill=(0x4E, 0x6B, 0x50), width=2)
    label = font('NotoSans-Bold.ttf', 15)
    for x, n in zip(xs, names):
        d.ellipse((x - 13, y - 13, x + 13, y + 13), fill=BG)
        d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=MINT)
        spaced(d, (x, y + 38), n, label, SAGE, 3)

    img.save(os.path.join(OUT, 'card.jpg'), quality=90, optimize=True, progressive=True)


def logo():
    Image.open(MASTER).convert('RGB').resize((256, 256), LANCZOS).save(
        os.path.join(OUT, 'logo.png'), optimize=True)


def mark():
    art, alpha = heart(320)
    art = art.convert('RGBA')
    art.putalpha(alpha)
    art.save(os.path.join(OUT, 'mark.png'), optimize=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    card()
    logo()
    mark()
    for f in ('card.jpg', 'mark.png', 'logo.png'):
        p = os.path.join(OUT, f)
        print(f, Image.open(p).size, f'{os.path.getsize(p) // 1024} KB')
