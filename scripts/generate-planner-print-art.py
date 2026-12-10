"""Рисунки для печати планировщика: «Нежность», «Бархат», «Айвори».

Берёт картинки самих шаблонов из frontend/public/invite/<id>/assets и собирает из них
шесть файлов темы (crown, sprig, border, rule, wash, bloom) в backend/assets/print-art/planner/<id>/.
Файлы — палитровый PNG с альфой: PDFKit читает только PNG и JPEG. Ничего не сгенерировано ИИ;
пятна акварели и разделители, которых в шаблоне нет, рисуются здесь же кодом.

Запуск из корня репозитория: python scripts/generate-planner-print-art.py
Размеры (w, h) каждого файла надо держать в sync с art(...) в backend/src/lib/planner/print/themes.ts —
скрипт печатает их в конце.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = 'frontend/public/invite'
OUT = 'backend/assets/print-art/planner'
CROWN, SPRIG = (1356, 642), (552, 172)   # как у «Пудры»: от этих пропорций считается вёрстка


def load(tpl, name):
    for ext in ('webp', 'png', 'jpg'):
        p = f'{SRC}/{tpl}/assets/{name}.{ext}'
        if os.path.exists(p):
            return Image.open(p).convert('RGBA')
    raise FileNotFoundError(name)


def fit_in(im, size, h_ratio=1.0):
    """Рисунок по центру прозрачного холста size: вписан по высоте (и по ширине, если не влез)."""
    w, h = size
    s = min(w / im.width, h * h_ratio / im.height)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    canvas.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im)
    return canvas


def trim(im):
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    return im.crop(box) if box else im


def tint(im, rgb, alpha=1.0):
    """Однотонный рисунок: цвет rgb, форма — из тёмного/альфы исходника."""
    a = np.asarray(im.getchannel('A'), dtype=float)
    lum = 1 - np.asarray(im.convert('L'), dtype=float) / 255   # чёрный штрих → 1
    out = np.zeros((*a.shape, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = (a * lum * alpha).clip(0, 255)
    return Image.fromarray(out, 'RGBA')


def blob(size, rgb, peak, seed):
    """Мягкое акварельное пятно: несколько размытых эллипсов, самое плотное — в середине."""
    rng = np.random.default_rng(seed)
    m = Image.new('L', size, 0)
    d = ImageDraw.Draw(m)
    w, h = size
    for _ in range(6):
        cx, cy = w * rng.uniform(0.3, 0.7), h * rng.uniform(0.3, 0.7)
        rx, ry = w * rng.uniform(0.18, 0.34), h * rng.uniform(0.18, 0.34)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=int(rng.uniform(120, 255)))
    m = m.filter(ImageFilter.GaussianBlur(w * 0.09))
    a = np.asarray(m, dtype=float)
    a = a / max(a.max(), 1) * peak
    # края всегда в ноль, чтобы пятно не обрезалось рамкой файла
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.clip(np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) / (w * 0.12), 0, 1)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = (a * edge).clip(0, 255)
    return Image.fromarray(out, 'RGBA')


def paper_patch(size, peak, corner=False):
    """Кусок тиснёной бумаги «Айвори» с растушёванными краями; corner — плотнее к правому верхнему углу."""
    p = load('ivory', 'paper')
    s = max(size[0] / p.width, size[1] / p.height) * 1.6
    p = p.resize((round(p.width * s), round(p.height * s)), Image.LANCZOS).crop((0, 0, *size))
    a = np.asarray(p.convert('L'), dtype=float)
    a = (a - a.mean()) * 3.2 + 235                       # усилить тиснение: на белом листе оно еле видно
    rgb = np.stack([a * 0.985, a * 0.955, a * 0.9], -1).clip(0, 255)
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w]
    if corner:
        r = np.hypot((xx - w) / (w * 0.95), yy / (h * 0.95))
    else:
        r = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2))
    alpha = (np.clip(1 - r, 0, 1) ** 0.9 * peak).clip(0, 255)
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def rule(size, rgb, motif):
    """Линия с затуханием к краям и знаком посередине: ромб или сердце."""
    w, h = size
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    px = im.load()
    mid, gap = w // 2, h * 0.9
    for x in range(w):
        dist = abs(x - mid)
        if dist < gap:
            continue
        t = (dist - gap) / (w / 2 - gap)
        a = int(255 * (1 - t) ** 0.7)
        for dy in (-1, 0):
            px[x, h // 2 + dy] = (*rgb, a)
    d = ImageDraw.Draw(im)
    r = h * 0.34
    if motif == 'diamond':
        d.polygon([(mid, h / 2 - r), (mid + r, h / 2), (mid, h / 2 + r), (mid - r, h / 2)], fill=(*rgb, 255))
        for k in (-1, 1):
            c = mid + k * r * 2.6
            q = r * 0.5
            d.polygon([(c, h / 2 - q), (c + q, h / 2), (c, h / 2 + q), (c - q, h / 2)], fill=(*rgb, 255))
    else:
        heart = tint(fit_in(load('ivory', 'heart'), (round(h * 1.1), round(h * 0.95))), rgb)
        im.alpha_composite(heart, (mid - heart.width // 2, round(h / 2 - heart.height / 2)))
    return im


def save(img, tpl, name, flat=False):
    """flat=True — без палитры: у мягких пятен 256 цветов дают видимые ступеньки по краю."""
    os.makedirs(f'{OUT}/{tpl}', exist_ok=True)
    if flat:
        img.save(f'{OUT}/{tpl}/{name}.png', optimize=True)
        print(f"{tpl}/{name}: {img.width}x{img.height}")
        return
    q = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    q.save(f'{OUT}/{tpl}/{name}.png', optimize=True)
    print(f"{tpl}/{name}: {img.width}x{img.height}")


# ── Нежность: акварель, роспись по бежевому ───────────────────────────────────
save(fit_in(load('tenderness', 'roses-paper'), CROWN), 'tenderness', 'crown')
save(fit_in(load('tenderness', 'roses-paper'), SPRIG), 'tenderness', 'sprig')
save(load('tenderness', 'garland'), 'tenderness', 'border')
save(load('tenderness', 'divider'), 'tenderness', 'rule')
save(blob((333, 334), (232, 196, 176), 120, 11), 'tenderness', 'wash', flat=True)
save(load('tenderness', 'flowers'), 'tenderness', 'bloom')

# ── Бархат: бордо и золото ───────────────────────────────────────────
bq = load('velvet', 'bouquet')
save(fit_in(bq, CROWN), 'velvet', 'crown')
save(fit_in(bq, SPRIG), 'velvet', 'sprig')
save(rule((2732, 90), (168, 124, 84), 'diamond'), 'velvet', 'border')
save(rule((1181, 96), (168, 124, 84), 'diamond'), 'velvet', 'rule')
save(blob((333, 334), (190, 130, 146), 52, 23), 'velvet', 'wash', flat=True)
save(bq, 'velvet', 'bloom')

# ── Айвори: тиснёная бумага, голуби, сердце ──────────────────────────────────
doves = tint(load('ivory', 'doves'), (43, 43, 43), 0.92)
save(fit_in(doves, CROWN), 'ivory', 'crown')
save(fit_in(tint(load('ivory', 'heart'), (156, 139, 120)), SPRIG, 0.7), 'ivory', 'sprig')
save(rule((2732, 90), (156, 139, 120), 'heart'), 'ivory', 'border')
save(rule((1181, 96), (156, 139, 120), 'heart'), 'ivory', 'rule')
save(paper_patch((333, 334), 235), 'ivory', 'wash', flat=True)
save(paper_patch((501, 510), 255, corner=True), 'ivory', 'bloom', flat=True)
