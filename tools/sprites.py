"""魔物の絵を tools/base の10体から組み立て、js/sprites.js に書き出す。
実行: python tools/sprites.py [確認用一覧画像の出力先]   (要 pillow numpy)
土台は左向き。ゲームでは右向きが基準なので、書き出すときに左右を反転する。"""
import base64, io, json, math, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
R = os.path.dirname(os.path.abspath(__file__)); PX, PY = 90, 130; CW, CH = 330 + PX * 2, 480 + PY + 20; SS = 3
def load(k):
    a = Image.open(f'{R}/base/{k}.png'); o = Image.new('RGBA', (CW, CH)); o.paste(a, (PX, PY)); n = np.asarray(o).copy(); n[..., 3] = np.where(n[..., 3] < 14, 0, n[..., 3]); return Image.fromarray(n)
B = {k: load(k) for k in 'goblin slime wolf spider skeleton bat orc warlock minotaur dragon'.split()}
_m = Image.new('L', (CW, CH), 255); ImageDraw.Draw(_m).ellipse([298 + PX, 158 + PY, 350 + PX, 238 + PY], fill=0) # 参考画像の端で切れている翼の縁を、膜のくぼみに見せる
B['dragon'].putalpha(ImageChops.multiply(B['dragon'].getchannel('A'), _m.filter(ImageFilter.GaussianBlur(.8))))
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
P = lambda pts: [(x + PX, y + PY) for x, y in pts]
over = lambda *l: __import__('functools').reduce(Image.alpha_composite, l)
def mask(pts, blur=1.5): # 多角形(土台の座標)の内側
    m = Image.new('L', (CW, CH)); ImageDraw.Draw(m).polygon(P(pts), fill=255); return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m
def cut(im, pts, inside=True, blur=1.2):
    m = mask(pts, blur); m = m if inside else ImageChops.invert(m); o = im.copy(); o.putalpha(ImageChops.multiply(im.getchannel('A'), m)); return o
def hsv(im):
    a = np.asarray(im).astype('f') / 255; mx = a[..., :3].max(-1); mn = a[..., :3].min(-1); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; return h, d / (mx + 1e-6), mx, a[..., 3]
def tint(im, col, amt=1, hue=None, smin=0, bright=1, gamma=1, area=None): # 明暗を残して色を差し替える。hue=(下,上) の色だけを対象にできる
    h, s, v, _ = hsv(im); a = np.asarray(im).astype('f'); c = np.array(rgb(col), 'f'); w = np.full(h.shape, float(amt), 'f')
    if hue: lo, hi = hue; w *= np.where((h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi), 1, 0)
    if smin: w *= np.clip((s - smin) / .08, 0, 1)
    if area is not None: w *= np.asarray(area).astype('f') / 255
    w = np.asarray(Image.fromarray((w * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))).astype('f') / 255
    l = np.clip(a[..., :3] @ np.array([.3, .59, .11], 'f') / 255, 0, 1) ** gamma * bright * 2; t = np.where(l[..., None] < 1, c * l[..., None], c + (255 - c) * np.clip(l[..., None] - 1, 0, 1) * .8)
    a[..., :3] = a[..., :3] * (1 - w[..., None]) + np.clip(t, 0, 255) * w[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def tone(im, b=1, c=1): a = np.asarray(im).astype('f'); a[..., :3] = np.clip((a[..., :3] - 110) * c + 110 * b + (a[..., :3] * (b - 1)) * .5, 0, 255); return Image.fromarray(a.astype('uint8'))
def glow(im, col, r=9, amt=.75): a = im.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(min(255, v * amt))); g = Image.new('RGBA', im.size, rgb(col) + (0,)); g.putalpha(a); return over(g, im)
rng = np.random.default_rng(4); NOISE = np.asarray(Image.fromarray((rng.random((CH // 5 + 1, CW // 5 + 1)) * 255).astype('uint8')).resize((CW, CH), 3)).astype('f') / 255
def paint(pts, col, shade=.55, edge=2.2, curve=True, light=(-.5, -.8), line='#15121c'): # 筆致に合わせた陰影つきの面
    q = P(pts); big = Image.new('L', (CW * SS, CH * SS)); f = smooth(q) if curve else q; ImageDraw.Draw(big).polygon([(x * SS, y * SS) for x, y in f], fill=255); m = big.resize((CW, CH), Image.LANCZOS)
    A = np.asarray(m).astype('f') / 255; ins = np.asarray(m.filter(ImageFilter.GaussianBlur(7))).astype('f') / 255; gy, gx = np.gradient(ins); lit = -(gx * light[0] + gy * light[1]) * -9
    ys = [p[1] for p in q]; yy = (np.arange(CH, dtype='f')[:, None] - min(ys)) / (max(ys) - min(ys) + 1); l = 1.12 - shade * .5 * yy + lit * 1.1 + (NOISE - .5) * .28; c = np.array(rgb(col), 'f')
    o = np.zeros((CH, CW, 4), 'f'); o[..., :3] = np.clip(c * np.clip(l, .25, 1.7)[..., None], 0, 255); er = np.asarray(m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(edge * .45))).astype('f') / 255; e = np.clip((1 - er) * 1.5, 0, 1)[..., None] * .85; o[..., :3] = o[..., :3] * (1 - e) + np.array(rgb(line), 'f') * e; o[..., 3] = A * 255; return Image.fromarray(o.astype('uint8'))
def smooth(p, n=6): # Catmull-Rom
    o = []; L = len(p)
    for i in range(L):
        a, b, c, d = (np.array(p[(i + k) % L], 'f') for k in (-1, 0, 1, 2))
        for j in range(n): t = j / n; o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o
def move(im, dx=0, dy=0, s=1, rot=0, at=(165, 240), flip=False): # at を中心に拡大・回転し、(dx,dy) ずらす
    ax, ay = at[0] + PX, at[1] + PY; r = math.radians(rot); co, si = math.cos(r) / s, math.sin(r) / s; f = -1 if flip else 1; X, Y = ax + dx, ay + dy
    return im.transform(im.size, Image.AFFINE, (f * co, f * si, ax - f * (co * X + si * Y), -si, co, ay - (-si * X + co * Y)), Image.BICUBIC)
def soft(pts, col, blur=6, a=255): m = Image.new('L', (CW, CH)); ImageDraw.Draw(m).polygon(P(pts), fill=a); o = Image.new('RGBA', (CW, CH), rgb(col) + (0,)); o.putalpha(m.filter(ImageFilter.GaussianBlur(blur))); return o
def dot(x, y, r, col, blur=0, a=255, ry=None): ry = ry or r; return soft([(x + math.cos(i / 24 * 6.283) * r, y + math.sin(i / 24 * 6.283) * ry) for i in range(24)], col, blur, a)
def orb(x, y, r, col): return over(dot(x, y, r * 2, col, r * .8, 150), dot(x, y, r, col, .8), dot(x, y, r * .6, '#ffffff', r * .3, 150), dot(x - r * .3, y - r * .3, r * .22, '#ffffff', .6))
def eyes(im, pts, col, r=4): return over(im, *[over(dot(x, y, r * 2.2, col, r, 190), dot(x, y, r, col, .8), dot(x, y, r * .45, '#ffffff', .5, 220)) for x, y in pts])
# ---- 装備 ----
def crown(x, y, w, col='#e0a92e', gem='#c4202c', rot=0, tall=1):
    h = w * .95 * tall; z = [paint([(x - w, y), (x - w * 1.12, y - h * .9), (x - w * .55, y - h * .42), (x - w * .3, y - h * 1.05), (x, y - h * .5), (x + w * .3, y - h * 1.05), (x + w * .55, y - h * .42), (x + w * 1.12, y - h * .9), (x + w, y), (x, y + w * .22)], col, curve=False), paint([(x - w, y - h * .16), (x, y + w * .02), (x + w, y - h * .16), (x + w, y + 1), (x, y + w * .24), (x - w, y + 1)], col, .2, 1.6, False)]
    z += [orb(x, y + w * .02, max(2.6, w * .15), gem)] + [dot(x + s * w * .62, y - w * .04, max(1.6, w * .08), '#7ee0ea', .5) for s in (-1, 1)]; return move(over(*z), rot=rot, at=(x, y))
def cape(l, t, r, col, foot=392, w=1, fur=None): # 肩から背へ広がる外套(体の後ろに敷く)
    m = (l + r) / 2; W = (r - l) * .62 * w + 34; o = paint([(l, t + 6), (m, t - 10), (r, t + 4), (m + W * .95, (t + foot) / 2), (m + W * 1.08, foot - 8), (m + W * .7, foot - 20), (m + W * .4, foot + 2), (m, foot - 14), (m - W * .4, foot + 2), (m - W * .72, foot - 18), (m - W * 1.02, foot - 6), (m - W * .8, (t + foot) / 2)], col, .9, 2.4)
    for i in (-.62, -.28, .1, .45, .76): o = over(o, clip(soft([(m + i * W * .4, t + 20), (m + i * W + 7, foot), (m + i * W - 7, foot)], '#08060c', 4, 120), o))
    return over(o, paint([(l - 8, t + 12), (m, t - 14), (r + 8, t + 10), (r + 2, t + 26), (m, t + 10), (l - 4, t + 28)], fur, .3)) if fur else o
def clip(im, by): o = im.copy(); o.putalpha(ImageChops.multiply(im.getchannel('A'), by.getchannel('A'))); return o
def helm(x, y, w, col='#8a929c', plume=None, horns=None, rot=-8):
    z = []
    if horns: z += [paint([(x + s * w * .75, y - w * .35), (x + s * w * 1.5, y - w * .9), (x + s * w * 1.55, y - w * 1.75), (x + s * w * 1.95, y - w * .8), (x + s * w * 1.05, y + w * .15)], horns, .3) for s in (-1, 1)]
    if plume: z.append(paint([(x - w * .2, y - w * .85), (x + w * .5, y - w * 1.8), (x + w * 1.8, y - w * 1.5), (x + w * 2.3, y - w * .3), (x + w * 1.5, y - w * .85), (x + w * .5, y - w * .6)], plume, .6))
    z += [paint([(x - w * 1.08, y + w * .28), (x - w * .95, y - w * .55), (x, y - w * 1.05), (x + w * .95, y - w * .55), (x + w * 1.12, y + w * .55), (x + w * .72, y + w * .7), (x + w * .5, y + w * .1), (x, y - w * .08), (x - w * .6, y + w * .02)], col, .5), paint([(x - w * .12, y - w * 1.02), (x + w * .12, y - w * 1.02), (x + w * .06, y - w * .02), (x - w * .1, y - w * .02)], col, 0, 1.6)]; return move(over(*z), rot=rot, at=(x, y))
def pauldron(x, y, w, col='#7d8590', spike=None):
    z = [paint([(x - w * .15 + i * w * .4, y - w * .5), (x + i * w * .55, y - w * 1.35), (x + w * .15 + i * w * .4, y - w * .5)], spike, .3) for i in (-1, 0, 1)] if spike else []
    return over(*z, *[paint([(x - w * k, y + d + w * .3), (x - w * .8 * k, y + d - w * .45), (x, y + d - w * .75), (x + w * .8 * k, y + d - w * .45), (x + w * k, y + d + w * .3), (x, y + d + w * .1)], col, .5) for k, d in ((.92, w * .55), (1, 0))])
def plate(body, pts, col, belt='#caa04a'):
    o = clip(paint(pts, col, .6), body)
    if not belt: return o
    m = sum(p[0] for p in pts) / len(pts); t = min(p[1] for p in pts); b = max(p[1] for p in pts); return over(o, clip(soft([(m - 2, t + 8), (m + 2, t + 8), (m + 2, b - 4), (m - 2, b - 4)], '#0c0a12', 1, 170), o), clip(dot(m, (t + b) / 2 - 6, 6, belt, 1), o))
def flames(pts, s=1, cols=('#d8361c', '#ff8a2a', '#ffe08a')):
    z = []
    for i, (x, y) in enumerate(pts):
        for q, c in zip((1, .68, .36), cols): z.append(soft([(x - 11 * s * q, y), (x - 13 * s * q, y - 15 * s * q), (x - 3 * s * q + (i % 2) * 5, y - 44 * s * q), (x + 5 * s * q, y - 20 * s * q), (x + 12 * s * q, y - 12 * s * q), (x + 10 * s * q, y), (x, y + 5)], c, 1.5, 235))
    f = over(*z); return over(glow(f, '#ff6a1a', 8, .5))
def ice(pts, s=1): return over(*[over(paint([(x - 8 * s, y), (x + r * s * .7, y - 44 * s), (x + 9 * s, y - 2)], '#a9dcf2', .1, 1.8, False, line='#3a6f94'), soft([(x - 3 * s, y - 5), (x + r * s * .7, y - 38 * s), (x + 1 * s, y - 5)], '#ffffff', 1, 190)) for x, y, r in pts])
def orbit(cols, x, y, w): return over(*[orb(x + w * math.cos(a), y + w * .35 * math.sin(a), 8, c) for c, a in zip(cols, (.4, 2.5, 4.4))])
def star(x, y, r): return over(dot(x, y, r * 1.1, '#cfd6ff', r * .7, 120), soft([(x, y - r), (x + r * .2, y - r * .2), (x + r, y), (x + r * .2, y + r * .2), (x, y + r), (x - r * .2, y + r * .2), (x - r, y), (x - r * .2, y - r * .2)], '#fff3c0', .5))
# ---- 土台から取り出す部位(握り手の位置を H にそろえる) ----
spear = [(8, 150), (44, 150), (72, 278), (62, 282), (58, 262), (40, 250)]; spear2 = [(76, 306), (92, 300), (104, 335), (84, 338)]
gsk = cut(cut(B['goblin'], [(5, 145), (48, 145), (80, 279), (60, 287), (30, 245)], False), [(75, 311), (94, 303), (108, 340), (80, 340)], False)
osk = cut(cut(B['orc'], [(0, 100), (62, 100), (70, 212), (52, 214), (38, 206), (0, 200)], False), [(58, 246), (84, 242), (92, 310), (50, 312)], False)
wsk = cut(cut(B['warlock'], [(0, 60), (108, 60), (108, 198), (93, 224), (76, 229), (0, 229)], False), [(82, 250), (98, 246), (116, 345), (100, 345)], False)
ssk = cut(cut(B['skeleton'], [(0, 140), (32, 140), (90, 252), (78, 268), (58, 262)], False), [(84, 288), (96, 282), (112, 305), (92, 306)], False)
STAFF = cut(B['warlock'], [(20, 80), (92, 80), (92, 165), (94, 226), (100, 250), (118, 345), (100, 345), (76, 240), (66, 170)]); SWORD = cut(B['skeleton'], [(0, 140), (32, 140), (90, 250), (102, 262), (112, 305), (92, 306), (72, 282), (56, 262)])
AXE = cut(B['minotaur'], [(0, 120), (70, 120), (80, 226), (102, 292), (82, 300), (60, 236), (46, 262), (0, 220)]); WINGL = cut(B['bat'], [(0, 100), (112, 100), (116, 180), (108, 230), (0, 235)]); WINGR = cut(B['bat'], [(180, 100), (322, 100), (322, 235), (190, 225), (176, 180)])
SKULL = cut(B['skeleton'], [(120, 115), (178, 115), (180, 160), (166, 190), (132, 190)]); DWING = cut(B['dragon'], [(150, 118), (330, 118), (330, 300), (245, 278), (206, 240), (194, 205)]); HORNS = over(cut(B['minotaur'], [(60, 40), (100, 40), (128, 100), (112, 124), (78, 100)]), cut(B['minotaur'], [(160, 40), (220, 40), (215, 95), (172, 116), (164, 98)]))
def staff(col, x, y, s=1, rot=0): return move(tint(STAFF, col, 1, (215, 330), .22, 1.15), x - 88, y - 236, s, rot, (88, 236))
def sword(x, y, s=1, rot=0, col=None): w = move(SWORD, x - 86, y - 276, s, rot, (86, 276)); return glow(tint(w, col, .8, bright=1.2), col, 5, .7) if col else w
def axe(x, y, s=1, rot=0, col=None): w = move(AXE, x - 76, y - 240, s, rot, (76, 240)); return tint(w, col, .6, bright=1.15) if col else w
def bow(x, y): a = paint([(x + 34, y - 78), (x - 6, y - 52), (x - 20, y), (x - 6, y + 52), (x + 34, y + 78), (x + 2, y + 50), (x - 10, y), (x + 2, y - 50)], '#8a5a30', .3); return over(soft([(x + 33, y - 76), (x + 35, y - 76), (x + 35, y + 76), (x + 33, y + 76)], '#e8e2d0', .5), a, paint([(x - 46, y - 2), (x + 40, y - 2), (x + 40, y + 2), (x - 46, y + 2)], '#c9b48a', 0, 1, False), paint([(x - 62, y), (x - 44, y - 7), (x - 44, y + 7)], '#c9ced4', 0, 1.4, False))
def wings(col, x, y, s=1): l = tint(WINGL, col, .85, bright=1.1); r = tint(WINGR, col, .85, bright=1.1); return over(move(l, x - 118, y - 190, s, 0, (118, 190)), move(r, x - 178, y - 190, s, 0, (178, 190)))
def face(hair='#e8e4ec', skin='#e6d2cf', eye='#e0202c', fang=True): # 頭巾の中の顔(土台: 魔術師)
    z = [dot(142, 150, 17, skin, 1.5, 255, 22), dot(152, 156, 12, '#8a6470', 5, 90, 18), paint([(118, 152), (120, 124), (142, 114), (166, 126), (166, 176), (158, 172), (156, 142), (142, 132), (132, 146), (126, 176)], hair, .3, 1.5), dot(134, 150, 5, '#3a1a28', 1.2, 200, 3.4), dot(149, 150, 5, '#3a1a28', 1.2, 200, 3.4), dot(134, 150, 2.6, eye, .5), dot(149, 150, 2.6, eye, .5), soft([(134, 165), (147, 164), (141, 168)], '#7a2030', .6)]
    if fang: z += [soft([(136, 165), (138, 165), (137, 171)], '#ffffff', .3), soft([(143, 165), (145, 165), (144, 171)], '#ffffff', .3)]
    return over(*z)
GREEN = (50, 120)
gob = lambda skin=None, cloth=None, b=None, br=1: (lambda i: tint(i, cloth, .85, (0, 50), 0, 1.3, area=mask([(100, 280), (225, 280), (225, 360), (100, 360)])) if cloth else i)(tint(b or B['goblin'], skin, .85, GREEN, .12, br) if skin else (b or B['goblin']))
def orc(skin=None, cloth=None, b=None, br=1): i = b or B['orc']; i = tint(i, skin, .9, GREEN, .12, br) if skin else i; return tint(i, cloth, .85, (0, 50), 0, 1.3, area=mask([(100, 236), (228, 236), (228, 345), (100, 345)])) if cloth else i
robe = lambda col, b=None, br=1: tint(b or B['warlock'], col, .95, (215, 330), .1, br)
def mino(skin=None, cloth=None, br=1, horn=None): i = B['minotaur']; h = mask([(60, 40), (215, 40), (205, 110), (180, 118), (112, 118), (75, 118)]); i = tint(i, skin, .9, (0, 60), .1, br, area=ImageChops.invert(h)) if skin else i; i = tint(i, horn, .85, area=h, bright=1.1) if horn else i; return tint(i, cloth, .85, (0, 60), 0, 1.2, area=mask([(130, 240), (240, 240), (240, 350), (130, 350)])) if cloth else i
wolf = lambda col=None, br=1, g=1, amt=.85: tint(B['wolf'], col, amt, bright=br, gamma=g) if col else B['wolf']
spid = lambda col=None, mark=None, br=1: (lambda i: tint(i, mark, 1, (340, 25), .3, 1.5) if mark else i)(tint(B['spider'], col, .8, (200, 335), 0, br) if col else B['spider'])
skel = lambda col=None, b=None, br=1: tint(b or B['skeleton'], col, .75, bright=br) if col else (b or B['skeleton'])
belly = mask([(60, 235), (112, 215), (140, 290), (150, 345), (100, 345)], 4)
drag = lambda col=None, bel=None, wing=None, br=1: (lambda i: tint(i, wing, .8, area=mask([(168, 130), (330, 130), (330, 300), (205, 262), (190, 230)], 5), bright=1.1) if wing else i)((lambda i: tint(i, bel, .8, (15, 60), 0, 1.05, area=belly) if bel else i)(tint(B['dragon'], col, .92, (330, 22), .22, br) if col else B['dragon']))
def spikes(col): return over(*[paint([(x - 7, y + 4), (x + r, y - 24), (x + 8, y + 5)], col, .2, 1.6, False) for x, y, r in ((118, 175, 10), (128, 200, 12), (134, 226, 14), (225, 296, 8), (248, 306, 8), (270, 322, 10))])
def second(wing, **k): return tone(move(tint(DWING, wing, .85, bright=.9), k.get('dx', -62), k.get('dy', -4), k.get('s', .95), k.get('rot', 0), (178, 250), True), .8)
def heads(im, col=None): # 三つ首
    h = cut(im, [(20, 175), (112, 165), (120, 215), (112, 262), (70, 312), (20, 308)], True, 4); return over(move(tone(h, .82), 36, -58, .95, 8, (90, 240)), im, move(h, 40, 34, .92, -14, (90, 240)))
def torso(i, x=150, y=258, s=.8): return move(cut(i, [(20, 60), (260, 60), (260, 262), (200, 282), (150, 286), (100, 280), (20, 262)], True, 3), x - 150, y - 262, s, 0, (150, 262))
def torn(im): # 朽ちた翼
    m = Image.new('L', (CW, CH), 255); d = ImageDraw.Draw(m)
    for x, y, a, b in ((218, 172, 9, 14), (246, 205, 11, 17), (212, 218, 7, 11), (278, 218, 9, 15), (270, 170, 7, 9), (238, 248, 8, 8)): d.ellipse([x + PX - a, y + PY - b, x + PX + a, y + PY + b], fill=0)
    o = im.copy(); o.putalpha(ImageChops.multiply(im.getchannel('A'), m.filter(ImageFilter.GaussianBlur(1)))); return o
ST, DK, GD, BL = '#8d96a2', '#3c3a4c', '#d9a441', '#7c1a2a'
chestG = [(118, 246), (150, 236), (208, 226), (214, 262), (206, 290), (150, 290), (132, 274)]; chestO = [(112, 196), (150, 180), (212, 168), (222, 210), (208, 246), (130, 246), (112, 222)]; chestM = [(130, 200), (170, 180), (238, 170), (246, 215), (232, 250), (150, 252), (128, 228)]
rib = [(130, 196), (165, 184), (206, 194), (200, 236), (180, 250), (148, 246)]
def build():
    o = {}; b = B
    # ゴブリン
    o['goblin'] = b['goblin']; i = gob('#7d8f3a', '#7a3b2c'); o['highgoblin'] = over(i, plate(i, chestG, '#8a6238'), helm(146, 186, 31, '#96704a'))
    i = gob('#7fa27a', '#3d4f9c', gsk); hat = over(paint([(96, 192), (146, 176), (200, 184), (192, 200), (146, 194), (104, 204)], '#34458c', .3), paint([(112, 188), (128, 150), (170, 96), (190, 108), (172, 130), (182, 186), (146, 178)], '#3f53a8', .6), paint([(113, 188), (146, 176), (182, 184), (181, 175), (146, 167), (115, 180)], GD, 0, 1.4)); o['goblinmage'] = over(staff('#ff7a2a', 78, 292, .95), i, hat)
    i = gob('#5f7f38', '#6b2432', gsk); o['goblingeneral'] = over(cape(140, 226, 222, '#8c1a2a'), sword(78, 292, 1.05), i, plate(i, chestG, ST), pauldron(208, 236, 26, ST), helm(146, 186, 32, ST, '#c4202c'))
    i = gob('#74903a', BL, gsk); o['goblinking'] = over(cape(134, 222, 226, '#7c1a2a', fur='#e2d8c6', w=1.15), axe(78, 292, .82), i, pauldron(206, 238, 22, GD), crown(147, 178, 27, rot=-6))
    i = gob('#4b6e5a', '#2b1a34', gsk, .95); o['goblinlord'] = glow(over(cape(130, 220, 230, '#3a1a52', fur='#8f7aa8', w=1.3), sword(78, 292, 1.25, 0, '#c46af0'), eyes(i, [(131, 206), (153, 207)], '#ff4a2a', 3.4), plate(i, chestG, DK), pauldron(208, 234, 30, DK, '#b9a7c9'), crown(147, 178, 29, '#c9743a', '#c46af0', -6, 1.25)), '#8a3ad0', 9, .55)
    # スライム
    s = b['slime']; top = [(96, 262), (130, 240), (172, 240), (212, 262)]
    o['slime'] = s; o['poisonslime'] = over(tint(s, '#8a3fb0', .95, bright=.95), *[over(dot(x, y, r, '#b8f04a', 1.5, 200), dot(x - r * .3, y - r * .3, r * .3, '#ffffff', 1, 180)) for x, y, r in ((190, 300, 10), (76, 340, 7), (210, 348, 8), (124, 275, 6), (168, 345, 5), (244, 362, 5))])
    o['metalslime'] = tone(tint(s, '#98a2ac', 1, gamma=1.5, bright=1.35), 1, 1.35); i = tint(s, '#d8451a', 1, gamma=1.1, bright=1.05); o['magmaslime'] = glow(over(flames([(110, 268), (150, 250), (192, 262)], 1.15), i, clip(over(*[soft(p, '#ffd05a', 2, 230) for p in ([(70, 330), (92, 345), (120, 340), (92, 350)], [(180, 280), (200, 300), (196, 330), (206, 302)], [(170, 350), (200, 342), (232, 358), (200, 350)])]), i)), '#ff6a1a', 10, .6)
    o['kingslime'] = over(tint(s, '#2fa38c', .95, bright=1.05), crown(152, 246, 36)); o['emperorslime'] = glow(over(cape(88, 262, 220, '#5c1230', 378, .82, '#e6dcd0'), tint(s, '#c42a5a', .95), crown(152, 246, 40, tall=1.2, gem='#7ee0ea')), '#ff4a7a', 10, .6)
    # 魔狼
    we = [(63, 238), (32 + 3, 243)]; o['direwolf'] = b['wolf']; o['shadowwolf'] = glow(eyes(wolf('#33285c', .8, 1.15), [(64, 241)], '#c45aff', 3.6), '#5a2ab0', 9, .7)
    i = wolf('#5c2018', .85, 1.1); o['hellhound'] = over(flames([(108, 178), (140, 162), (172, 176), (200, 200), (228, 232)], 1), eyes(i, [(64, 241)], '#ffd24a', 3.8), flames([(306, 318)], .6)); i = wolf('#a9cfe6', 1.35, .85); o['frostwolf'] = over(ice([(108, 178, -6), (136, 162, 2), (164, 170, 10), (192, 190, 16)]), eyes(i, [(64, 241)], '#2a9ae0', 3.6))
    i = eyes(wolf('#4a3038', .85, 1.1), [(64, 241)], '#ff4a2a', 4); o['cerberus'] = over(heads(i), paint([(94, 300), (124, 306), (138, 288), (134, 280), (120, 296), (96, 290)], '#9a7a3a', .2)); i = eyes(wolf('#dfe9f4', 1.5, .8), [(64, 241)], '#2a8aff', 4.2); o['fenrir'] = glow(over(ice([(96, 180, -10), (120, 160, -4), (146, 152, 4), (172, 164, 12), (198, 186, 18), (222, 212, 22)], 1.25), i), '#6ad0ff', 11, .7)
    # 大蜘蛛
    o['spider'] = b['spider']; o['venomspider'] = spid('#5a7a2a', '#d05ae0', 1.15); i = spid('#8d98a4', '#c9d2da', 1.35); o['ironspider'] = over(tone(i, 1.05, 1.25), *[clip(paint([(140 + d, 214 - d * .3), (190, 184 + d * .9), (244 - d, 214 - d * .2), (240 - d, 226), (190, 198 + d * .9), (144 + d, 226)], '#aab4be', .3), i) for d in (0, 16, 32)])
    lady = lambda r, h, e: over(robe(r, wsk), face(h, eye=e, fang=False)); o['arachne'] = over(spid('#4a2a4c', '#c42a4a', 1), torso(lady('#8c2440', '#2a1a28', '#e0202c'), 148, 268, .82)); o['queenspider'] = over(spid('#7c1a2a', '#f0b83a', 1.15), crown(150, 256, 22))
    o['abyssspider'] = glow(over(spid('#241a4c', '#a04af0', .85), torso(over(lady('#4a2a9a', '#cfc0ee', '#ff5aff'), crown(144, 110, 24, '#a070d8', '#ff5aff', tall=1.3)), 148, 268, .95)), '#7a2ad8', 10, .7)
    # 不死者
    o['skeleton'] = b['skeleton']; ns = cut(ssk, [(196, 200), (275, 200), (275, 335), (204, 335)], False, 2); o['skelarcher'] = over(cape(134, 196, 204, '#3f5a30', 350, .8), bow(84, 278), ns, paint([(114, 146), (120, 118), (150, 106), (186, 120), (190, 176), (206, 200), (172, 196), (172, 150), (150, 134), (126, 140)], '#4d6236', .5))
    o['skelknight'] = over(b['skeleton'], plate(b['skeleton'], rib, ST), pauldron(205, 196, 20), pauldron(128, 200, 17), helm(150, 146, 26, ST), tint(cut(b['skeleton'], [(196, 200), (275, 200), (275, 335), (204, 335)]), '#4a62a0', .7, bright=1.6))
    dead = lambda r, bone, e: over(robe(r, wsk), dot(142, 148, 23, '#0c0a12', 3), move(eyes(skel(bone, SKULL, 1.05), [(143, 157), (160, 156)], e, 3.2), -8, -6, .82, 0, (150, 153))); o['lich'] = over(staff('#4ad8e8', 88, 236, 1.05), dead('#2f4a78', '#e2e6da', '#5af0ff'), crown(150, 112, 22, '#9aa4ae', '#5af0ff'))
    i = skel('#b9b0a4', ns); o['deathknight'] = over(cape(126, 190, 212, '#4c0f1c', w=1.1), sword(90, 280, 1.3, 0, '#e0303a'), eyes(i, [(143, 157), (160, 156)], '#ff3a2a', 3.4), plate(i, rib, DK), paint([(140, 252), (200, 250), (206, 300), (170, 320), (136, 300)], DK, .6), pauldron(208, 196, 26, DK, '#6b6480'), pauldron(126, 200, 21, DK), helm(150, 146, 28, DK, '#a3182c', '#8f8898'))
    o['undeadking'] = glow(over(cape(112, 172, 206, '#2a1240', w=1.25, fur='#8f98a4'), staff('#5af08a', 88, 236, 1.15), dead('#4a1f5c', '#ece4cc', '#5aff9a'), crown(150, 114, 28, tall=1.3, gem='#5af08a')), '#3ad878', 9, .55)
    # 吸血鬼
    o['bat'] = b['bat']; o['bigbat'] = tint(b['bat'], '#7a5a44', .85, bright=1.25); i = tint(b['bat'], '#4a4a9c', .85, bright=1.15); o['eyebat'] = over(i, dot(147, 194, 27, '#15101c', 1.5), dot(147, 194, 24, '#ece4dc', 1), dot(155, 200, 18, '#9a8088', 6, 90), dot(144, 195, 13, '#c4202c', 1), dot(144, 195, 8, '#ff7a4a', 2, 160), dot(144, 195, 5, '#120a10', .8, 255, 10), dot(139, 189, 3.5, '#ffffff', .8))
    vamp = lambda r, h, sk='#e6d2cf': over(robe(r, wsk), face(h, sk)); o['vampire'] = vamp('#6b1a2c', '#e4e0ea'); o['vampirelord'] = over(wings('#7c1a28', 158, 190, 1.0), sword(88, 236, 1, 0, '#e0303a'), vamp('#8c1626', '#2a1a22'), paint([(118, 196), (142, 210), (172, 192), (178, 204), (144, 224), (112, 206)], GD, .2)); o['trueancestor'] = glow(over(wings('#4a1a5c', 158, 180, 1.22), vamp('#3a1030', '#f0d88a', '#f0e2de'), paint([(114, 196), (142, 212), (176, 192), (184, 206), (144, 228), (106, 208)], '#d8c8b0', .2), crown(150, 112, 25, '#c42a38', '#ffffff', tall=1.25)), '#e0203a', 10, .6)
    # オーク
    o['orc'] = b['orc']; i = orc('#8a7a3a', '#5a2f1c'); o['highorc'] = over(i, clip(soft([(112, 146), (150, 150), (150, 156), (112, 153)], '#c4202c', 1, 200), i), pauldron(212, 176, 24, '#7a5a3c', '#e2d8c6'), helm(131, 134, 29, '#7d7466'))
    i = orc('#5f8a7c', '#8a6434', osk); feather = over(*[move(paint([(x - 5, y), (x - 8, y - 26), (x, y - 46), (x + 8, y - 26), (x + 5, y)], c, .3), rot=r, at=(x, y)) for x, y, r, c in ((118, 124, 24, '#c4502a'), (140, 116, -2, '#e8dcc0'), (160, 122, -26, '#c4502a'))]); o['orcshaman'] = over(staff('#5af0a0', 66, 228, 1.1), feather, eyes(i, [(120, 146), (139, 147)], '#7affb0', 2.6), *[paint([(x - 4, y), (x, y + 16), (x + 4, y)], '#ece2cc', .2, 1.4) for x, y in ((130, 196), (146, 202), (162, 202), (178, 197))])
    i = orc('#5f7f3c', '#5a2430'); o['orcgeneral'] = over(cape(126, 172, 226, '#7c1a2a'), i, plate(i, chestO, '#7a838e'), pauldron(214, 178, 30, '#7a838e'), helm(131, 134, 31, '#7a838e', '#c4202c'))
    i = orc('#4f7a4a', BL, osk); o['orcking'] = over(cape(122, 168, 230, '#8c1a2a', w=1.15, fur='#e2d8c6'), axe(66, 230, 1.05), i, pauldron(214, 180, 27, GD), crown(132, 122, 29, rot=-5)); i = orc('#8a4438', '#241a24', osk); o['orclord'] = glow(over(cape(118, 164, 234, '#2a1420', w=1.3, fur='#8f8a90'), sword(66, 230, 1.45, 0, '#ff8a2a'), eyes(i, [(120, 146), (139, 147)], '#ffc24a', 3), plate(i, chestO, DK), pauldron(216, 176, 34, DK, '#c98a5a'), crown(132, 122, 31, '#c4502a', '#ffd24a', -5, 1.3)), '#ff5a2a', 9, .55)
    # 魔術師
    trim = lambda c: clip(over(soft([(112, 230), (192, 226), (192, 235), (112, 240)], c, 1, 220), soft([(116, 186), (142, 206), (176, 182), (178, 190), (143, 215), (113, 194)], c, 1, 220), soft([(85, 372), (150, 384), (262, 372), (262, 382), (150, 395), (85, 383)], c, 1.2, 220)), b['warlock'])
    o['warlock'] = b['warlock']; i = robe('#b83a1c', wsk, 1.15); o['pyromancer'] = over(staff('#ff6a1a', 88, 236), flames([(60, 112)], .8), eyes(i, [(135, 147), (150, 146)], '#ffc24a', 3), trim('#e0a92e')); o['icewitch'] = over(staff('#8ae8ff', 88, 236), ice([(44, 112, -8), (60, 104, 0), (76, 112, 8)], .7), over(robe('#4a9ac8', wsk, 1.2), face('#e4f4ff', '#f0e2e4', '#2a8ac8', False)))
    o['necromancer'] = over(staff('#6af08a', 88, 236), dead('#2f4a3c', '#ece4cc', '#6aff8a')); beard = paint([(126, 160), (142, 168), (160, 160), (158, 200), (142, 238), (130, 200)], '#e8e6ea', .4)
    hat2 = over(paint([(92, 132), (142, 116), (200, 124), (206, 138), (146, 134), (98, 146)], '#2f3a8c', .3), paint([(112, 128), (130, 80), (176, 20), (198, 34), (178, 62), (184, 126), (146, 118)], '#3a48a8', .6), paint([(112, 128), (146, 117), (184, 125), (183, 115), (146, 107), (115, 119)], GD, 0, 1.4)); o['archmage'] = over(cape(112, 176, 200, '#22285c'), staff('#5ae0ff', 88, 236, 1.15), eyes(robe('#3a48a0', wsk, 1.15), [(135, 147), (150, 146)], '#7ee8ff', 3), trim('#e0c060'), beard, hat2)
    i = eyes(robe('#3a1f52', wsk, .95), [(135, 147), (150, 146)], '#ff6aff', 3.8); o['magusking'] = glow(over(cape(108, 172, 206, '#5c1a5c', w=1.3, fur='#d8c8e4'), staff('#ff6aff', 88, 236, 1.25), i, trim('#e0b040'), crown(150, 112, 27, tall=1.3, gem='#ff6aff'), orbit(['#ff7a2a', '#6ae0ff', '#ffe05a'], 160, 170, 105)), '#b04ae0', 9, .5)
    # ミノタウロス
    me = [(128, 138), (152, 136)]; o['minotaur'] = b['minotaur']; o['redminotaur'] = eyes(mino('#a3301c', '#2a1a18', 1.15, '#d02a20'), me, '#ffe08a', 3); i = mino('#7a5a48'); o['armorminotaur'] = over(i, plate(i, chestM, '#8a929c'), pauldron(240, 182, 34, '#8a929c'), pauldron(116, 204, 22, '#8a929c'), plate(i, [(110, 300), (150, 270), (150, 318), (118, 338)], '#8a929c', None), plate(i, [(212, 280), (262, 300), (258, 336), (226, 330)], '#8a929c', None))
    i = mino('#5c4a60', '#2a3048'); o['minogeneral'] = over(cape(140, 170, 252, '#8c1a2a'), i, plate(i, chestM, '#4f628a'), pauldron(240, 182, 34, '#4f628a', '#c9ced4')); o['minoking'] = over(cape(134, 166, 256, '#8c1a2a', w=1.15, fur='#e2d8c6'), mino('#7a4428', BL, 1.1, '#e8b84a'), pauldron(238, 186, 28, GD), crown(146, 112, 27))
    i = eyes(mino('#2f2a3c', '#4c0f1c', .85, '#ff8a2a'), me, '#ff5a2a', 4); o['gozu'] = glow(over(cape(130, 162, 262, '#3a0c18', w=1.25), flames([(150, 104), (182, 118), (206, 140), (228, 160)], 1.2), i, pauldron(240, 184, 34, DK, '#ff8a2a'), crown(146, 112, 28, '#c4502a', '#ffd24a', tall=1.2)), '#ff4a1a', 11, .65)
    # 竜
    i = drag('#5f9a3a', '#e8e2a8', '#a8c86a', 1.15); hd = cut(i, [(20, 120), (120, 110), (124, 190), (100, 232), (20, 245)], True, 4); o['babydragon'] = over(i, move(hd, 8, 2, 1.42, 0, (98, 212))); o['wyvern'] = over(second('#a87a40'), drag('#8a6a3c', '#ead8b4', '#b98a4a', 1.15)); o['dragon'] = b['dragon']
    o['icedragon'] = over(second('#a8dcf0'), drag('#4aa0cc', '#f0faff', '#b8e4f4', 1.25), ice([(118, 178, 8), (128, 204, 12), (136, 230, 14), (226, 298, 6), (250, 308, 8), (272, 324, 10)], .7)); o['blackdragon'] = glow(over(second('#5a2a78', s=1.05), eyes(drag('#2c2638', '#6a5a78', '#6a3488', .85), [(66, 196)], '#ff4a2a', 3.6), spikes('#a878c8')), '#6a2aa0', 9, .5)
    o['dragonking'] = glow(over(second('#b02a30', s=1.15), eyes(drag('#d09a2a', '#fff0c4', '#b83438', 1.2), [(66, 196)], '#ff3a2a', 3.4), spikes('#d8303a'), crown(84, 174, 21, '#ffd75a', '#d8202a', 14, 1.2)), '#ffc23a', 11, .6)
    # 合体種
    r = over(gob(None, '#7a3b2c'), helm(146, 186, 31, '#96704a')); r = cut(r, [(0, 100), (300, 100), (300, 300), (222, 322), (190, 340), (120, 335), (90, 345), (0, 345)], True, 2); o['gobrider'] = over(move(r, 18, -140, .86, 0, (150, 300)), b['wolf'], paint([(118, 172), (170, 164), (208, 196), (196, 212), (160, 196), (126, 194)], '#7a3b2c', .4), move(cut(gob(None, '#7a3b2c'), [(105, 285), (225, 285), (225, 330), (185, 345), (120, 335)], True, 2), 14, -138, .86, 0, (150, 300)))
    sk = move(eyes(SKULL, [(143, 157), (160, 156)], '#5aff9a', 3), 4, 158, 1.75, -8, (150, 153)); i = tint(s, '#4fa88c', .9, bright=1.1); body = i.copy(); body.putalpha(i.getchannel('A').point(lambda v: int(v * .62))); o['gelbone'] = over(tone(i, .6), clip(sk, i), body); i = tint(s, '#26266e', .95, bright=.95); o['starslime'] = glow(over(i, *[star(*q) for q in ((190, 290, 12), (72, 344, 8), (216, 340, 9), (120, 272, 8), (168, 355, 7), (240, 364, 6), (172, 262, 6))]), '#7a7aff', 10, .7)
    w = over(robe('#2f6a52', wsk, 1.05), face('#d8d4dc', '#d8d8c4', '#6aff9a', False), move(tint(hat, '#26362e', .95, bright=1.1), 0, -56, 1.15, 0, (146, 190))); o['webwitch'] = over(spid('#3a4a3c', '#6af09a', 1.1), torso(w, 148, 268, .86), torso(staff('#eef0f4', 88, 236, .9), 148, 268, .86))
    i = eyes(wolf('#c4843a', 1.15), [(64, 241)], '#ff3a2a', 3.8); o['chimera'] = over(move(wings('#8c3038', 178, 190, .9), 10, 10), heads(i)); i = orc('#b8382a', '#c99a3a', osk, 1.1); o['ogre'] = glow(over(move(HORNS, -16, 14, .72, -4, (146, 112)), over(paint([(54, 236), (30, 110), (48, 86), (72, 100), (78, 232)], '#5a4434', .5), *[paint([(x - 6, y), (x + d, y - 3), (x - 2, y + 9)], '#c9ced4', .2, 1.4, False) for x, y, d in ((34, 128, -16), (36, 160, -16), (72, 128, 16), (74, 160, 16), (44, 98, -12))]), eyes(i, [(120, 146), (139, 147)], '#ffd24a', 3.2)), '#ff4a2a', 8, .5)
    i = cut(drag('#4a2f7c', '#c4a8d8', None, .95), [(166, 118), (330, 118), (330, 318), (252, 300), (206, 266), (172, 262), (186, 226)], False); o['nightwing'] = over(move(wings('#8c2a58', 170, 190, 1.05), 22, 30), eyes(i, [(66, 196)], '#ff4a5a', 3.4)); i = drag('#c4baa0', '#4a4438', '#5a6a4c', 1.1); o['bonedragon'] = glow(over(torn(second('#4a5a40')), eyes(torn(i), [(66, 196)], '#6aff9a', 4.2), spikes('#d8d0b8')), '#4ad878', 9, .5)
    return o
# 1マス=1 としたときの大きさ(土台の画素数あたり)
UNIT = dict(goblin=235, slime=300, wolf=275, spider=290, skeleton=270, bat=300, orc=265, warlock=275, minotaur=268, dragon=235)
FAM = {'arachne': 'spider'}
def main():
    fam = json.loads(os.popen(f"node -e \"const D=require('{R}/../js/data.js');const o={{}};for(const f in D.KIN)for(const m of D.KIN[f].list)o[m[0]]=f;Object.assign(o,{{gobrider:'wolf',gelbone:'slime',starslime:'slime',webwitch:'spider',chimera:'wolf',ogre:'orc',nightwing:'dragon',bonedragon:'dragon'}});console.log(JSON.stringify(o))\"").read()); im = build(); assert set(im) == set(fam), set(im) ^ set(fam); out = {}; Q = .8; tot = 0
    for k, f in fam.items():
        a = im[k]; box = a.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); base = f; mid = {'goblin': 160, 'slime': 156, 'wolf': 165, 'spider': 160, 'skeleton': 160, 'bat': 155, 'orc': 165, 'warlock': 155, 'minotaur': 175, 'dragon': 165}[f] + PX; foot = {'slime': 380, 'bat': 400}.get(f, 398) + PY
        if k in ('vampire', 'vampirelord', 'trueancestor'): mid = 150 + PX
        c = a.crop(box).transpose(Image.FLIP_LEFT_RIGHT); c = c.resize((round(c.width * Q), round(c.height * Q)), Image.LANCZOS); bf = io.BytesIO(); c.save(bf, 'WEBP', quality=86, alpha_quality=90, method=6); tot += bf.tell(); u = UNIT[f]
        out[k] = [base64.b64encode(bf.getvalue()).decode(), round((mid - box[2]) / u, 3), round((box[1] - foot) / u, 3), round((box[2] - box[0]) / u, 3), round((box[3] - box[1]) / u, 3)]
    open(f'{R}/../js/sprites.js', 'w').write('// tools/sprites.py が生成。手で編集しない。[画像, 左, 上, 幅, 高さ](1=1マス、足元が原点)\nconst SPRITES = ' + json.dumps(out, separators=(',', ':')) + ';\n'); print(len(out), '体', tot // 1024, 'KB')
    if len(sys.argv) > 1:
        S = Image.new('RGB', (6 * 250, 12 * 230), (74, 62, 66)); ks = list(im)
        for n, k in enumerate(ks): a = im[k].copy(); a.thumbnail((330, 300)); S.paste(a, (n % 6 * 250 - 10, n // 6 * 230 - 60), a)
        S.save(sys.argv[1])
if __name__ == '__main__': main()
