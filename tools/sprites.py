"""魔物の絵を tools/base の10体から組み立て、js/sprites.js に書き出す。
実行: python tools/sprites.py [確認用一覧画像の出力先]   (要 pillow numpy)
土台は左向き。ゲームでは右向きが基準なので、書き出すときに左右を反転する。"""
import base64, io, json, math, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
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
def cape(l, t, r, col, foot=392, w=1, fur=None): # 肩から背へ広がる外套(体の後ろに敷く)
    m = (l + r) / 2; W = (r - l) * .62 * w + 34; o = paint([(l, t + 6), (m, t - 10), (r, t + 4), (m + W * .95, (t + foot) / 2), (m + W * 1.08, foot - 8), (m + W * .7, foot - 20), (m + W * .4, foot + 2), (m, foot - 14), (m - W * .4, foot + 2), (m - W * .72, foot - 18), (m - W * 1.02, foot - 6), (m - W * .8, (t + foot) / 2)], col, .9, 2.4)
    for i in (-.62, -.28, .1, .45, .76): o = over(o, clip(soft([(m + i * W * .4, t + 20), (m + i * W + 7, foot), (m + i * W - 7, foot)], '#08060c', 4, 120), o))
    return over(o, paint([(l - 8, t + 12), (m, t - 14), (r + 8, t + 10), (r + 2, t + 26), (m, t + 10), (l - 4, t + 28)], fur, .3)) if fur else o
def clip(im, by): o = im.copy(); o.putalpha(ImageChops.multiply(im.getchannel('A'), by.getchannel('A'))); return o
def pauldron(x, y, w, col='#7d8590', spike=None):
    z = [paint([(x - w * .15 + i * w * .4, y - w * .5), (x + i * w * .55, y - w * 1.35), (x + w * .15 + i * w * .4, y - w * .5)], spike, .3) for i in (-1, 0, 1)] if spike else []
    return over(*z, *[paint([(x - w * k, y + d + w * .3), (x - w * .8 * k, y + d - w * .45), (x, y + d - w * .75), (x + w * .8 * k, y + d - w * .45), (x + w * k, y + d + w * .3), (x, y + d + w * .1)], col, .5) for k, d in ((.92, w * .55), (1, 0))])
def plate(body, pts, col, belt='#caa04a'):
    o = clip(paint(pts, col, .6), body)
    if not belt: return o
    m = sum(p[0] for p in pts) / len(pts); t = min(p[1] for p in pts); b = max(p[1] for p in pts); return over(o, clip(soft([(m - 2, t + 8), (m + 2, t + 8), (m + 2, b - 4), (m - 2, b - 4)], '#0c0a12', 1, 170), o), clip(dot(m, (t + b) / 2 - 6, 6, belt, 1), o))
# ---- 土台から取り出す部位(握り手の位置を H にそろえる) ----
gsk = cut(cut(B['goblin'], [(5, 145), (48, 145), (80, 279), (60, 287), (30, 245)], False), [(75, 311), (94, 303), (108, 340), (80, 340)], False)
osk = cut(cut(B['orc'], [(0, 100), (62, 100), (70, 212), (52, 214), (38, 206), (0, 200)], False), [(58, 246), (84, 242), (92, 310), (50, 312)], False)
STAFF = cut(B['warlock'], [(20, 80), (92, 80), (92, 165), (94, 226), (100, 250), (118, 345), (100, 345), (76, 240), (66, 170)]); SWORD = cut(B['skeleton'], [(0, 140), (32, 140), (90, 250), (102, 262), (112, 305), (92, 306), (72, 282), (56, 262)])
AXE = cut(B['minotaur'], [(0, 120), (70, 120), (80, 226), (102, 292), (82, 300), (60, 236), (46, 262), (0, 220)]); WINGL = cut(B['bat'], [(0, 100), (112, 100), (116, 180), (108, 230), (0, 235)]); WINGR = cut(B['bat'], [(180, 100), (322, 100), (322, 235), (190, 225), (176, 180)])
SKULL = cut(B['skeleton'], [(120, 115), (178, 115), (180, 160), (166, 190), (132, 190)]); DWING = cut(B['dragon'], [(150, 118), (330, 118), (330, 300), (245, 278), (206, 240), (194, 205)]); HORNS = over(cut(B['minotaur'], [(60, 40), (100, 40), (128, 100), (112, 124), (78, 100)]), cut(B['minotaur'], [(160, 40), (220, 40), (215, 95), (172, 116), (164, 98)]))
def sword(x, y, s=1, rot=0, col=None): w = move(SWORD, x - 86, y - 276, s, rot, (86, 276)); return glow(tint(w, col, .8, bright=1.2), col, 5, .7) if col else w
def axe(x, y, s=1, rot=0, col=None): w = move(AXE, x - 76, y - 240, s, rot, (76, 240)); return tint(w, col, .6, bright=1.15) if col else w
def wings(col, x, y, s=1): l = tint(WINGL, col, .85, bright=1.1); r = tint(WINGR, col, .85, bright=1.1); return over(move(l, x - 118, y - 190, s, 0, (118, 190)), move(r, x - 178, y - 190, s, 0, (178, 190)))
def face(hair='#e8e4ec', skin='#e6d2cf', eye='#e0202c', fang=True): # 頭巾の中の顔(土台: 魔術師)
    z = [dot(142, 150, 17, skin, 1.5, 255, 22), dot(152, 156, 12, '#8a6470', 5, 90, 18), paint([(118, 152), (120, 124), (142, 114), (166, 126), (166, 176), (158, 172), (156, 142), (142, 132), (132, 146), (126, 176)], hair, .3, 1.5), dot(134, 150, 5, '#3a1a28', 1.2, 200, 3.4), dot(149, 150, 5, '#3a1a28', 1.2, 200, 3.4), dot(134, 150, 2.6, eye, .5), dot(149, 150, 2.6, eye, .5), soft([(134, 165), (147, 164), (141, 168)], '#7a2030', .6)]
    if fang: z += [soft([(136, 165), (138, 165), (137, 171)], '#ffffff', .3), soft([(143, 165), (145, 165), (144, 171)], '#ffffff', .3)]
    return over(*z)
GREEN = (50, 120)
gob = lambda skin=None, cloth=None, b=None, br=1: (lambda i: tint(i, cloth, .85, (0, 50), 0, 1.3, area=mask([(100, 280), (225, 280), (225, 360), (100, 360)])) if cloth else i)(tint(b or B['goblin'], skin, .85, GREEN, .12, br) if skin else (b or B['goblin']))
def orc(skin=None, cloth=None, b=None, br=1): i = b or B['orc']; i = tint(i, skin, .9, GREEN, .12, br) if skin else i; return tint(i, cloth, .85, (0, 50), 0, 1.3, area=mask([(100, 236), (228, 236), (228, 345), (100, 345)])) if cloth else i
wolf = lambda col=None, br=1, g=1, amt=.85: tint(B['wolf'], col, amt, bright=br, gamma=g) if col else B['wolf']
def spikes(col): return over(*[paint([(x - 7, y + 4), (x + r, y - 24), (x + 8, y + 5)], col, .2, 1.6, False) for x, y, r in ((118, 175, 10), (128, 200, 12), (134, 226, 14), (225, 296, 8), (248, 306, 8), (270, 322, 10))])
ST, DK, GD, BL = '#8d96a2', '#3c3a4c', '#d9a441', '#7c1a2a'
chestG = [(118, 246), (150, 236), (208, 226), (214, 262), (206, 290), (150, 290), (132, 274)]; chestO = [(112, 196), (150, 180), (212, 168), (222, 210), (208, 246), (130, 246), (112, 222)]; chestM = [(130, 200), (170, 180), (238, 170), (246, 215), (232, 250), (150, 252), (128, 228)]
# ---- 人間(侵入者)。オークの体の筋肉と陰影を使い、頭を描き直して服と鎧を着せる ----
HB = cut(osk, [(88, 90), (188, 90), (186, 150), (168, 176), (150, 188), (118, 186), (98, 166)], False)
SHIRT = [(88, 196), (118, 172), (222, 150), (262, 186), (274, 238), (232, 248), (226, 264), (104, 264), (98, 226)]; LEGS = [(60, 256), (290, 256), (302, 376), (240, 386), (140, 374), (60, 352)]; BOOTS = ([(46, 336), (152, 336), (152, 412), (46, 412)], [(222, 332), (304, 332), (304, 418), (222, 418)])
def human(skin, shirt, pants, boots, skirt=None, sleeve=True, metal=0):
    i = tint(HB, skin, .95, GREEN, .1, 1.18); i = tint(i, pants, .95, GREEN, 0, 1.05, 1.1, mask(LEGS, 3)); i = tint(i, shirt, .95, bright=1.1, gamma=1.1, area=mask(SHIRT if sleeve else chestO, 3))
    for b in BOOTS: i = tint(i, boots, .97, bright=.95, area=mask(b, 3))
    for q, cuff in (([(102, 332), (134, 336), (137, 372), (133, 389), (98, 393), (68, 393), (66, 383), (92, 370), (106, 356)], [(98, 328), (138, 332), (138, 344), (98, 341)]), ([(230, 326), (264, 324), (266, 360), (284, 390), (285, 406), (262, 411), (243, 401), (233, 372)], [(226, 322), (268, 319), (268, 331), (227, 335)])): i = over(i, paint(q, boots, .7), paint(cuff, boots, .1, 1.5, False))
    if metal: i = over(tone(i, 1.08, 1.25))
    c = skirt or shirt; k = paint([(110, 236), (226, 230), (246, 296), (222, 312), (196, 318), (168, 316), (136, 312), (100, 294)], c, .7) # 上衣の裾
    for x in (134, 160, 190, 216): k = over(k, clip(soft([(x, 246), (x + (x - 168) * .3 + 5, 318), (x + (x - 168) * .3 - 5, 318)], '#0a0810', 2.5, 120), k))
    return over(i, k, clip(paint([(106, 234), (226, 228), (228, 243), (106, 249)], '#4a2e1e', .2, 1.5, False), over(i, k)), dot(160, 242, 6, GD, .8))
def hface(skin='#e2ab84', hair='#5a3420', eye='#2a2430', beard=None, style='short', old=0): # 左を向いた人の頭
    z = [paint([(140, 160), (166, 156), (172, 190), (134, 194)], skin, .9, 1.4), paint([(108, 134), (114, 114), (136, 106), (158, 112), (164, 132), (160, 156), (146, 174), (130, 181), (117, 176), (109, 160), (104, 150)], skin, .4, 1.8), paint([(153, 138), (163, 134), (165, 148), (156, 154)], skin, .5, 1.3)]
    z += [soft([(146, 124), (160, 126), (158, 158), (142, 174), (146, 150)], '#5a2c22', 5, 90), dot(121, 142, 6, '#4a2620', 2, 110, 4), dot(140, 141, 6.5, '#4a2620', 2, 110, 4), dot(120, 143, 3.6, '#f6efe6', .5, 255, 2.4), dot(139, 142, 4, '#f6efe6', .5, 255, 2.5), dot(118.8, 143, 2, eye, .4), dot(137.6, 142, 2.1, eye, .4)]
    z += [soft([(113, 138), (127, 136), (127, 133.5), (113, 134.5)], hair, .6), soft([(132, 135.5), (149, 134), (148, 130.5), (132, 132.5)], hair, .6), soft([(128, 143), (122, 158), (130, 160)], '#8a4a38', 1.5, 130), soft([(118, 167), (134, 166), (133, 168.5), (119, 169)], '#7a3028', .6)]
    if beard: z.append(paint([(110, 160), (118, 162), (128, 161), (142, 162), (156, 142), (162, 150), (156, 176), (140, 192 + old * 36), (128, 200 + old * 44), (117, 186 + old * 20), (110, 172)], beard, .5, 1.5)); z.append(soft([(118, 169), (134, 168), (133, 171), (119, 171)], '#5a2420', .6))
    if style: z.append(paint([(106, 134), (105, 116), (118, 100), (142, 95), (163, 104), (173, 126), (168, 158 if style == 'short' else 196), (160, 154 if style == 'short' else 200), (158, 130), (148, 118), (134, 124), (124, 117), (114, 126)], hair, .5, 1.6)); z += [clip(soft([(120 + i * 11, 101), (124 + i * 11, 101), (128 + i * 9, 122), (125 + i * 9, 122)], '#ffffff', 1.5, 50), z[-1]) for i in range(4)]
    return over(*z)
def pole(col='#7a5230', a=(94, 316), b=(38, 128), w=4): dx, dy = b[0] - a[0], b[1] - a[1]; n = math.hypot(dx, dy); u, v = -dy / n * w, dx / n * w; return paint([(a[0] + u, a[1] + v), (b[0] + u, b[1] + v), (b[0] - u, b[1] - v), (a[0] - u, a[1] - v)], col, .1, 1.4, False)
def pickaxe(): return over(pole(), paint([(-6, 168), (12, 136), (40, 120), (72, 116), (92, 128), (70, 128), (44, 134), (18, 148)], '#aeb8c2', .3, 1.8))
def collar(col): return paint([(108, 186), (132, 194), (168, 178), (184, 166), (190, 182), (168, 204), (134, 212), (106, 202)], col, .4)
def people():
    o = {}; G = GD; lea = '#7a4f30'
    H = lambda body, *f, back=(), front=(): over(*back, body, *front, *f)
    hood = lambda c: over(paint([(98, 150), (102, 112), (126, 88), (158, 90), (178, 116), (182, 168), (196, 196), (160, 206), (164, 160), (156, 124), (134, 114), (114, 124), (108, 156)], c, .5))
    # 闇堕ちの冒険者とインプ
    b = human('#8a7a90', '#3a3444', '#2c2836', '#1c1822', '#4a1a3c'); o['fallen'] = glow(H(b, collar('#241c30'), eyes(hface('#a894a8', '#d8d4e0'), [(119, 143), (138, 142)], '#e04aff', 2.6), hood('#2c2238'), back=[cape(124, 172, 224, '#2a1636'), sword(66, 230, 1.1, 0, '#b04af0')], front=[plate(b, chestO, DK, '#b04af0'), pauldron(214, 178, 26, DK)]), '#8a3ad0', 8, .5)
    i = gob('#c4382a', '#3a2420', gsk, 1.15); i = eyes(i, [(131, 206), (153, 207)], '#ffd24a', 3.6); tail = paint([(206, 300), (262, 316), (290, 270), (284, 232), (300, 240), (306, 214), (282, 214), (274, 236), (280, 266), (258, 300), (212, 288)], '#a32c22', .4); o['imp'] = over(move(wings('#8c2a24', 160, 200, .62), 34, 28), tail, move(pickaxe(), 10, 60, .95, 0, (66, 230)), move(HORNS, 0, 62, .62, -4, (146, 112)), i)
    return o
def king(): # 本来の比率(題字用)と、遠目にも頭と胸が見えるよう上半身を大きくした迷宮用
    a = Image.open(f'{R}/base/king.png'); w, h = a.size; W, H = 620, 620; e = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 46, 0, 1); q = np.asarray(a).copy(); t = np.where(np.arange(w) > 640, np.clip(np.arange(h)[:, None] / 60, 0, 1), 1); q[..., 3] = (q[..., 3] * e * t).astype('uint8'); a = Image.fromarray(q) # 画像の端で切れた翼をぼかす
    n = np.asarray(a).astype('f'); n[..., :3] *= n[..., 3:] / 255
    ys = np.interp(np.arange(H), [0, 330, H - 1], [0, 370, h - 1]); xs = np.interp(np.arange(W), [0, 130, 490, W - 1], [0, 330, 780, w - 1])
    from scipy.ndimage import map_coordinates, gaussian_filter
    g = np.stack([gaussian_filter(n[..., c], (.8, .9)) for c in range(4)], -1); Y, X = np.meshgrid(ys, xs, indexing='ij'); o = np.stack([map_coordinates(g[..., c], [Y, X], order=1) for c in range(4)], -1); o[..., :3] /= np.maximum(o[..., 3:], 1) / 255
    o[..., :3] = np.clip(o[..., :3] * 1.18 + 6, 0, 255); m = Image.fromarray(np.clip(o, 0, 255).astype('uint8')); p = Image.new('RGBA', (W + 40, H + 30)); p.paste(m, (20, 20)); return glow(p, '#c43a7a', 6, .55), a
# 1マス=1 としたときの大きさ(土台の画素数あたり)
# 利用者の参考画像から種ごとに切り抜いた絵(tools/base/<系統><段階>.webp)。数字は頭頂から足までの画素
REF = dict(goblin=[('goblin', 254), ('highgoblin', 345), ('goblinmage', 330), ('goblingeneral', 396), ('goblinking', 428), ('goblinlord', 440)], orc=[('orc', 340), ('highorc', 420), ('orcshaman', 425), ('orcgeneral', 440), ('orcking', 458), ('orclord', 462)],
           wolf=[('direwolf', 271), ('shadowwolf', 326), ('hellhound', 382), ('frostwolf', 354), ('cerberus', 370), ('fenrir', 372)], dragon=[('babydragon', 230), ('wyvern', 390), ('dragon', 430), ('icedragon', 380), ('blackdragon', 420), ('dragonking', 430)],
           skeleton=[('skeleton', 357), ('skelarcher', 352), ('skelknight', 398), ('lich', 405), ('deathknight', 415), ('undeadking', 412)], spider=[('spider', 330), ('venomspider', 336), ('ironspider', 400), ('arachne', 425), ('queenspider', 434), ('abyssspider', 385)],
           slime=[('slime', 199), ('poisonslime', 210), ('metalslime', 225), ('magmaslime', 234), ('kingslime', 262), ('emperorslime', 254)], bat=[('bat', 430), ('bigbat', 450), ('eyebat', 440), ('vampire', 430), ('vampirelord', 465), ('trueancestor', 460)],
           warlock=[('warlock', 410), ('pyromancer', 395), ('icewitch', 435), ('necromancer', 405), ('archmage', 420), ('magusking', 465)], minotaur=[('minotaur', 394), ('redminotaur', 433), ('armorminotaur', 435), ('minogeneral', 441), ('minoking', 455), ('gozu', 460)],
           hybrid=[('gobrider', 290), ('gelbone', 420), ('starslime', 420), ('webwitch', 325), ('chimera', 345), ('ogre', 330), ('nightwing', 300), ('bonedragon', 300)],
           human=[('villager', 235), ('warrior', 235), ('thief', 235), ('archer', 235), ('priest', 235), ('mage', 235), ('sapper', 235), ('knight', 235), ('soldier', 235), ('merchant', 235), ('captain', 235), ('sage', 215), ('slayer', 218), ('brave', 208)]) # 合体種の数値は1マスの画素数
TALL = dict(goblin=1.04, orc=1.12, wolf=.9, dragon=1.2, skeleton=1.08, spider=.86, slime=.5, bat=1.02, warlock=1.1, minotaur=1.18, hybrid=1, human=1) # REF の画素が何マス分か
def main():
    ppl = people(); fam = json.loads(os.popen(f"node -e \"const D=require('{R}/../js/data.js');const o={{}};for(const f in D.KIN)for(const m of D.KIN[f].list)o[m[0]]=f;Object.assign(o,{{gobrider:'wolf',gelbone:'slime',starslime:'slime',webwitch:'spider',chimera:'wolf',ogre:'orc',nightwing:'dragon',bonedragon:'dragon'}});console.log(JSON.stringify(o))\"").read()); im = {}; ref = {k for f, l in REF.items() if f != 'human' for k, _ in l}; assert ref == set(fam), ref ^ set(fam); out = {}; Q = .8; tot = 0
    def put(k, c, box, u, mid, foot, sx=1, q=.8):
        nonlocal tot; c = c.resize((max(1, round(c.width * q * sx)), round(c.height * q)), Image.LANCZOS); bf = io.BytesIO(); c.save(bf, 'WEBP', quality=86, alpha_quality=90, method=6); tot += bf.tell(); out[k] = [base64.b64encode(bf.getvalue()).decode(), round((mid - box[2]) * sx / u, 3), round((box[1] - foot) / u, 3), round((box[2] - box[0]) * sx / u, 3), round((box[3] - box[1]) / u, 3)]
    for f, l in REF.items():
        for n, (k, h) in enumerate(l):
            a = tone(Image.open(f'{R}/base/{f}{n}.webp').convert('RGBA'), 1.12, 1.08); u = h / TALL[f]; w = np.asarray(a.getchannel('A')).astype('f'); m = w[int(a.height * .35):].sum(0); mid = float((m * np.arange(a.width)).sum() / m.sum()); a = ImageOps.mirror(a) if k == 'vampire' else a; mid = a.width - mid if k == 'vampire' else mid; put(k, a.transpose(Image.FLIP_LEFT_RIGHT), (0, 0, *a.size), u, mid, a.height - 6 + (.36 * u if k in ('bat', 'bigbat', 'eyebat') else 0), q=min(1, 380 / a.height)) # 吸血鬼だけ右向きの絵。コウモリは浮かせる; im[k] = a
    for k, i in ppl.items():
        box = i.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); imp = k == 'imp'; put(k, i.crop(box).transpose(Image.FLIP_LEFT_RIGHT), box, 330 if imp else 290, 165 + PX, 398 + PY, 1 if imp else .88)
    kg, full = king(); put('king', kg, (0, 0, *kg.size), 400, 350, kg.height - 14, q=.62); f = full; put('kingfull', f, (0, 0, *f.size), 520, 568, f.height - 20, q=.85)
    im |= ppl | {'king': kg}
    open(f'{R}/../js/sprites.js', 'w').write('// tools/sprites.py が生成。手で編集しない。[画像, 左, 上, 幅, 高さ](1=1マス、足元が原点)\nconst SPRITES = ' + json.dumps(out, separators=(',', ':')) + ';\n'); print(len(out), '体', tot // 1024, 'KB')
    if len(sys.argv) > 1:
        S = Image.new('RGB', (6 * 250, 16 * 230), (74, 62, 66)); ks = list(im)
        for n, k in enumerate(ks): a = im[k].copy(); a.thumbnail((330, 300)); S.paste(a, (n % 6 * 250 - 10, n // 6 * 230 - 60), a)
        S.save(sys.argv[1])
if __name__ == '__main__': main()
