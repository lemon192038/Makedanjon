"""地形の質感と設備の絵を作り、js/scenery.js に書き出す。
実行: python tools/scenery.py [確認用一覧画像の出力先]   (要 pillow numpy scipy)
筆致は sprites.py の部品をそのまま使い、魔物と画風をそろえる。"""
import base64, io, json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import sprites as sp
from sprites import over, paint, soft, dot, orb, clip, tint, tone, glow, rgb, R

# ---------- 質感(端がつながる画像) ----------
C = 64 # 1マスの画素
def noise(w, h, n, seed): # n: 横方向の粗さ
    m = max(2, round(n * h / w)); g = np.random.default_rng(seed).random((m, n)); g = np.pad(g, 3, mode='wrap'); s = w / n; t = h / m
    a = np.asarray(Image.fromarray(g.astype('f')).resize((round((n + 6) * s), round((m + 6) * t)), 3)); x, y = round(3 * s), round(3 * t); return a[y:y + h, x:x + w]
def fbm(w, h, n, seed, o=5): return sum(noise(w, h, min(n * 2 ** i, w // 2), seed + i) / 2 ** i for i in range(o)) / sum(1 / 2 ** i for i in range(o)) - .5
def cells(w, h, n, seed, jit=.42, warp=8): # 不ぞろいな石の割り付け。番号、縁までの距離、中心からのずれ
    r = np.random.default_rng(seed); m = round(n * h / w); s = w / n; p = np.array([((x + .5 + r.uniform(-jit, jit) + (y % 2) * .5) * s % w, (y + .5 + r.uniform(-jit, jit)) * s % h) for y in range(m) for x in range(n)])
    Y, X = np.mgrid[:h, :w].astype('f'); q = np.stack([(X + fbm(w, h, 8, seed + 50) * warp * 4) % w, (Y + fbm(w, h, 8, seed + 60) * warp * 4) % h], -1).reshape(-1, 2)
    d, i = cKDTree(p, boxsize=(w, h)).query(q, k=2); v = q - p[i[:, 0]]; v -= np.round(v / (w, h)) * (w, h); return i[:, 0].reshape(h, w), (d[:, 1] - d[:, 0]).reshape(h, w), v.reshape(h, w, 2), r, len(p)
def light(z, k=1): gy, gx = (np.roll(z, -1, a) - np.roll(z, 1, a) for a in (0, 1)); return np.clip(1 + (gx * .6 + gy * .9) * k, .25, 1.9)
def tex(rgbf, l): return np.clip(rgbf * l[..., None], 0, 255)
def out(a, w): a = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); return a.resize((w, round(a.height * w / a.width)), Image.LANCZOS)
def mixc(i, n, r, cols, var): c = np.array([rgb(x) for x in cols], 'f'); b = c[r.integers(0, len(c), n)] * r.uniform(1 - var, 1 + var, (n, 1)); return b[i]
S = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
def floor():
    n = 1024; i, e, v, r, k = cells(n, n, 15, 3, .34, 5); f = fbm(n, n, 12, 7, 6); t = r.uniform(-1, 1, (k, 2))[i]; z = S(e, 1, 16) * 7 + (t * v).sum(-1) * .035 + f * 16
    c = mixc(i, k, r, ['#6c6163', '#665e62', '#70645f', '#625b60', '#6a5f60'], .05); cr = S(np.abs(fbm(n, n, 7, 31, 5)), 0, .012); cr = np.maximum(cr, S(fbm(n, n, 4, 35, 2), -.04, .06))
    return out(tex(c, light(gaussian_filter(z, 1.4, mode='wrap'), .2) * (.64 + .36 * S(e, 0, 7)) * (.92 + f * .7) * (.62 + .38 * cr)), 8 * C)
def rock():
    n = 1024; i, e, v, r, k = cells(n, n, 12, 13, .46, 9); f = fbm(n, n, 10, 17, 6); t = r.uniform(-1, 1, (k, 2))[i]; z = S(e, 0, 30) * 12 + (t * v).sum(-1) * .24 + f * 30
    c = mixc(i, k, r, ['#302d3a', '#2c2b38', '#332e38', '#292936'], .1); return out(tex(c, light(gaussian_filter(z, 1.2, mode='wrap'), .26) * (.45 + .55 * S(e, 0, 12)) * (1 + f * .8)), 8 * C)
def brick(w, h, rows, per, cols, seed, face): # 積み石。face: 上が明るい壁面
    Y, X = np.mgrid[:h, :w].astype('f'); f = fbm(w, h, 24, seed, 5); g = fbm(w, h, 10, seed + 9, 3); y = np.clip(Y + g * 7, 0, h - .01) if face else (Y + g * 7) % h; rh = h / rows; j = (y // rh).astype(int); r = np.random.default_rng(seed); bw = w / per
    x = (X + (j % 2) * bw * .5 + f * 6) % w; q = (x // bw).astype(int); dx = np.minimum(x % bw, bw - x % bw); dy = np.minimum(y % rh, rh - y % rh); e = np.minimum(dx, dy); i = j * per + q; z = S(e, 0, 9) * 9 + f * 16
    l = light(gaussian_filter(z, 1, mode='wrap'), .3) * (.35 + .65 * S(e, 0, 5)) * (1 + f * .7); l = l * (1.28 - .72 * Y / h) if face else l; return tex(mixc(i, rows * per, r, cols, .12), l)
def water(lava):
    n = 512; i, e, v, r, k = cells(n, n, 6 if lava else 7, 23, .45, 10); f = fbm(n, n, 6, 29, 5)
    if lava: h = (1 - S(e + f * 26, 1, 17)) * .82; a = np.array(rgb('#33191c'), 'f') * light(S(e, 0, 24) * 9 + f * 24, .3)[..., None]; g = np.array(rgb('#ff6a1c'), 'f'); y = np.array(rgb('#ffe28a'), 'f'); a = a * (1 - h[..., None]) + g * h[..., None]; q = S(h, .75, 1)[..., None]; return out(a * (1 - q) + y * q, 4 * C)
    h = (1 - S(e + f * 10, 0, 13)) * .32; a = np.array(rgb('#1c4552'), 'f') * (1 + f * 1.1)[..., None]; return out(a * (1 - h[..., None]) + np.array(rgb('#86c8cf'), 'f') * h[..., None], 4 * C)
def edge(): # 岩の縁。下側がぎざぎざに欠ける帯
    w, h = 1024, 56; a = np.asarray(rock().resize((1024, 1024), 3)).astype('f')[200:200 + h] * 1.3; n = noise(w, 1024, 34, 71)[300] * 26 + noise(w, 1024, 90, 72)[300] * 12; Y = np.arange(h)[:, None]; m = S(n[None] + 16 - Y, 0, 3); rim = 1 + .5 * S(8 - np.abs(n[None] + 8 - Y), 0, 8)
    o = np.dstack([np.clip(a * rim[..., None] * (1 - .55 * S(Y - n[None] - 8, 0, 8))[..., None], 0, 255), m * S(Y, 0, 9) * 255]); return Image.fromarray(o.astype('uint8')).resize((512, 28), Image.LANCZOS)
def carpet():
    w, h = 180, 512; Y, X = np.mgrid[:h, :w].astype('f'); f = fbm(512, 512, 14, 81, 5)[:, :w]; d = np.minimum(X, w - 1 - X); a = np.zeros((h, w, 3), 'f') + rgb('#8a1826'); u = np.abs((X - w / 2)) + np.abs(Y % 128 - 64); a[(u < 40) & (u > 32)] = rgb('#c79a3c'); a[u < 14] = rgb('#c79a3c'); a[(d > 8) & (d < 20)] = rgb('#c79a3c')
    a *= (1 + f * .7 + .05 * np.sin(Y * 1.6) + .05 * np.sin(X * 1.6))[..., None]; return out(gaussian_filter(a, (.8, .8, 0)), 90)

# ---------- 設備。座標は 1=1マス、マスの中心が原点 ----------
K = 230; X0, Y0 = 165, 250
U = lambda x, y: (X0 + x * K, Y0 + y * K)
def p(pts, col, shade=.6, edge=2, curve=False, line='#15121c'): return paint([U(*q) for q in pts], col, shade, edge, curve, line=line)
def bx(x, y, w, h, col, shade=.6, b=.012): return p([(x + b, y), (x + w - b, y), (x + w, y + b), (x + w, y + h - b), (x + w - b, y + h), (x + b, y + h), (x, y + h - b), (x, y + b)], col, shade)
def el(x, y, rx, ry, col, shade=.6, rot=0): return p([(x + math.cos(a) * rx * math.cos(rot) - math.sin(a) * ry * math.sin(rot), y + math.cos(a) * rx * math.sin(rot) + math.sin(a) * ry * math.cos(rot)) for a in (i / 14 * math.tau for i in range(14))], col, shade, 2, True)
def ln(x1, y1, x2, y2, w, col, shade=.2): d = math.hypot(x2 - x1, y2 - y1); u, v = -(y2 - y1) / d * w / 2, (x2 - x1) / d * w / 2; return p([(x1 + u, y1 + v), (x2 + u, y2 + v), (x2 - u, y2 - v), (x1 - u, y1 - v)], col, shade, 1.6)
def sh(pts, col='#08060c', blur=5, a=150): return soft([U(*q) for q in pts], col, blur, a)
def dt(x, y, r, col, blur=0, a=255, ry=None): return dot(*U(x, y), r * K, col, blur, a, ry and ry * K)
def ob(x, y, r, col): return orb(*U(x, y), r * K, col)
def put(im, x, y, w, flip=False): # 切り抜きを幅 w、中心 (x,y) に置く
    c = im.crop(im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()); c = c.transpose(Image.FLIP_LEFT_RIGHT) if flip else c; W = round(w * K); c = c.resize((W, round(c.height * W / c.width)), Image.LANCZOS); o = Image.new('RGBA', (sp.CW, sp.CH)); a, b = U(x, y); o.paste(c, (round(a + sp.PX - W / 2), round(b + sp.PY - c.height / 2))); return o
def shard(x, y, w, h, rot, col, hi='#ffffff'): # 多面の結晶
    r = math.radians(rot); T = lambda a, b: (x + a * w * math.cos(r) - b * h * math.sin(r), y + a * w * math.sin(r) + b * h * math.cos(r)); q = [T(0, -1), T(.5, -.62), T(.42, 0), T(-.42, 0), T(-.5, -.62)]
    b = p(q, col, .5); return over(b, clip(sh([T(.08, -.95), T(.5, -.62), T(.42, 0), T(.12, 0)], '#0a0820', 1, 110), b), clip(sh([T(-.03, -.95), T(-.44, -.62), T(-.36, -.1), T(-.18, -.5)], hi, 1, 150), b))
def rocks(l, col='#5b5560'): return over(*[p([(x - r, y + r * .5), (x - r * .8, y - r * .3), (x - r * .2, y - r * .75), (x + r * .6, y - r * .55), (x + r, y + r * .1), (x + r * .7, y + r * .6)], col, .8) for x, y, r in l])
G, ST, DS, WD, IR, BN = '#c9983a', '#7d7884', '#4a4550', '#6e4a30', '#7b8490', '#d8ccb0'
def slab(col=DS): return over(bx(-.45, -.44, .9, .9, col, .4), *[ln(a, -.41, a, .43, .012, '#2a2630') for a in (-.15, .15)], *[ln(-.42, b, .42, b, .012, '#2a2630') for b in (-.14, .15)])
def rivets(l, col='#c3cad2'): return over(*[ob(x, y, .016, col) for x, y in l])
def props():
    o = {}; skull = sp.SKULL; sk = lambda x, y, w: put(skull, x, y, w)
    # 罠
    def spikes(h, col):
        z = [slab()]
        for y in (-.2, .07, .34):
            for x in (-.27, 0, .27): z += [dt(x, y, .085, '#0c0a10', 2, 255, .05), p([(x - .062, y), (x - .01, y - h), (x + .01, y - h), (x + .062, y), (x, y + .025)], col, .2), sh([(x + .01, y - h * .9), (x + .055, y), (x + .01, y + .015)], blur=1, a=110)]
        return over(*z)
    o['spike'] = spikes(.17, '#a7afb9'); o['spikehot'] = over(spikes(.34, '#c8ccd4'), *[dt(x, y - .27, .02, '#a81c22', 1, 220, .04) for x in (-.27, 0, .27) for y in (-.2, .07, .34)])
    d = over(bx(-.49, -.62, .98, 1.1, DS, .5), bx(-.4, -.52, .8, .98, '#121016', 0), *[bx(-.4 + i * .2, -.52, .195, .98, '#6a717c', .5) for i in range(4)]); o['door'] = over(d, *[over(bx(-.42, y, .84, .11, '#8a929e', .5), rivets([(x, y + .055) for x in (-.36, -.18, 0, .18, .36)])) for y in (-.4, .22)], sk(0, -.09, .22), el(.26, .06, .055, .055, G), el(.26, .065, .03, .03, '#2a2630', 0))
    s = p([(-.42, -.08), (-.33, -.32), (-.06, -.36), (.2, -.4), (.42, -.2), (.4, .08), (.45, .28), (.16, .42), (-.14, .36), (-.36, .4), (-.45, .16)], '#3c4a22', .3, 3, True); o['swamp'] = over(s, clip(over(sh([(-.36, -.06), (-.26, -.26), (.1, -.32), (.36, -.16), (.34, .2), (.1, .34), (-.3, .3)], '#6f9a2c', 9, 235), sh([(-.24, -.16), (0, -.24), (.18, -.2), (-.04, -.12)], '#c0e06a', 5, 170), sh([(.04, .14), (.24, .08), (.2, .2), (0, .24)], '#b4d85c', 5, 130)), s), put(tone(skull, .75), .2, -.1, .17), ln(-.3, .1, -.12, .16, .035, BN), rocks([(-.4, .3, .07), (.4, -.28, .06), (.38, .34, .05)], '#4e5140'))
    im = Image.new('RGBA', (sp.CW * 2, sp.CH * 2)); w = ImageDraw.Draw(im); cx, cy = (q * 2 for q in U(0, 0)); cx += sp.PX * 2; cy += sp.PY * 2; L = K * 2
    for r, t in ((.43, 9), (.34, 5), (.13, 5)): w.ellipse([cx - r * L, cy - r * L, cx + r * L, cy + r * L], outline=rgb('#ff8a5a') + (255,), width=t)
    v = [(cx + math.cos(i * 2 * math.tau / 5) * .34 * L, cy + math.sin(i * 2 * math.tau / 5) * .34 * L) for i in range(6)]; w.line(v, fill=rgb('#ff8a5a') + (255,), width=7)
    for i in range(12):
        a = i / 12 * math.tau; f = lambda r, da: (cx + math.cos(a + da) * r * L, cy + math.sin(a + da) * r * L); w.line([f(.36, -.05), f(.41, 0), f(.36, .06)] if i % 2 else [f(.365, 0), f(.41, .05), f(.41, -.06)], fill=rgb('#ffc89a') + (255,), width=5)
    im = im.resize((sp.CW, sp.CH), Image.LANCZOS); o['chain'] = glow(glow(im, '#ff3a1a', 3, .9), '#c41a2a', 8, .7)
    o['ward'] = over(bx(-.27, .28, .54, .15, DS), bx(-.21, .2, .42, .1, ST), p([(-.17, .22), (-.12, -.44), (0, -.6), (.12, -.44), (.17, .22)], '#5a5068', .7), sh([(.03, -.5), (.12, -.42), (.16, .21), (.06, .21)], a=120, blur=2), *[p([(0, y - .08), (.05, y), (0, y + .08), (-.05, y)], '#ff7a4a', 0) for y in (-.32, -.1, .1)], ln(-.16, .02, .16, -.04, .03, IR), ln(-.15, -.2, .14, -.16, .03, IR))
    o['flame'] = over(slab('#403a44'), el(0, .1, .37, .29, '#5a5560'), el(0, .07, .31, .22, '#8a5030'), el(0, .08, .26, .17, '#140c0e', 0), dt(0, .1, .2, '#ff5a1a', 9, 200, .12), *[p([(math.cos(a) * .3 - .045, .1 + math.sin(a) * .22), (math.cos(a) * .4, -.04 + math.sin(a) * .27), (math.cos(a) * .3 + .045, .1 + math.sin(a) * .22)], BN, .5) for a in (i / 8 * math.tau + .2 for i in range(8))])
    # 宝箱
    for n, (a, m) in enumerate([('#7a4c2a', '#8d949e'), ('#7c2630', G), ('#c08a2a', '#f0d890')], 1):
        body = over(bx(-.38, -.02, .76, .42, a), *[ln(-.37, y, .37, y, .01, '#1a1216') for y in (.1, .22, .33)], bx(-.39, .33, .78, .08, m), *[over(bx(x - .035, -.02, .07, .42, m), rivets([(x, .06), (x, .3)])) for x in (-.27, .27)])
        lid = over(p([(-.39, .02), (-.39, -.14), (-.3, -.29), (-.14, -.35), (.14, -.35), (.3, -.29), (.39, -.14), (.39, .02)], a, .5), *[p([(x - .035, .02), (x - .035, -.29 - .03), (x + .035, -.29 - .03), (x + .035, .02)], m, .4) for x in (-.27, .27)], bx(-.4, -.04, .8, .07, m), bx(-.075, -.07, .15, .17, G), dt(0, .0, .022, '#140c10'), ln(0, 0, 0, .06, .018, '#140c10'))
        o[f'chest{n}'] = over(dt(0, .4, .4, '#000000', 6, 120, .06), body, lid, *([ob(-.13, -.2, .035, '#d8304a'), ob(.13, -.2, .035, '#4ac0ff')] if n == 3 else [ob(0, -.2, .035, '#d8304a')] if n == 2 else []))
        o[f'chest{n}e'] = over(dt(0, .4, .4, '#000000', 6, 120, .06), p([(-.36, -.02), (-.41, -.4), (-.3, -.5), (.3, -.5), (.41, -.4), (.36, -.02)], a, .8), p([(-.3, -.04), (-.34, -.38), (.34, -.38), (.3, -.04)], '#1c1218', 0), bx(-.38, -.06, .76, .14, '#120c10', 0), body)
    # 施設
    nest = [p([(math.cos(a) * r, .12 + math.sin(a) * r * .68), (math.cos(a + .55) * (r + .06), .12 + math.sin(a + .55) * (r + .06) * .68), (math.cos(a + .6) * (r + .02), .15 + math.sin(a + .6) * (r + .02) * .68), (math.cos(a) * (r - .035), .14 + math.sin(a) * (r - .035) * .68)], c, .3) for r, c in ((.4, '#7a5636'), (.36, '#94704a')) for a in (i / 15 * math.tau + r * 9 for i in range(15))]
    o['nest'] = over(el(0, .13, .42, .3, '#5a3e28'), *nest, el(0, .09, .29, .18, '#1e1412', 0), *[over(e := el(x, y, .1, .14, c, .8, r), clip(over(*[dt(x + a, y + b, .018, '#3a2a28', 1, 130) for a, b in ((-.03, .05), (.04, 0), (0, -.06), (.05, .08))]), e), dt(x - .03, y - .06, .022, '#ffffff', 3, 170)) for x, y, c, r in ((-.13, .0, '#cfc4b0', -.2), (.13, .01, '#8fae78', .2), (0, .08, '#b8786a', 0))])
    pr = over(bx(-.46, -.5, .92, .96, DS, .5), bx(-.38, -.4, .76, .82, '#0e0b12', 0), put(tone(sp.B['skeleton'], .85), .03, .04, .46), sh([(-.38, -.4), (.38, -.4), (.38, -.1), (-.38, -.1)], a=170, blur=9)); o['prison'] = over(pr, *[ln(x, -.42, x, .42, .042, IR) for x in (-.3, -.15, 0, .15, .3)], *[over(bx(-.42, y, .84, .07, '#69717c'), rivets([(x, y + .035) for x in (-.3, -.15, 0, .15, .3)])) for y in (-.44, -.02, .38)], bx(.02, -.03, .14, .15, G), dt(.09, .04, .02, '#140c10'))
    o['altar'] = over(bx(-.38, .28, .76, .15, DS), p([(-.3, .3), (-.2, .1), (.2, .1), (.3, .3)], ST), el(0, .1, .22, .08, '#3a3644'), dt(0, .1, .16, '#4ac8f0', 7, 220, .05), shard(-.3, .32, .09, .2, -14, '#3a94bc'), shard(.31, .32, .08, .16, 12, '#3a94bc')); o['altar2'] = glow(over(p([(0, -.38), (.17, -.08), (0, .28), (-.17, -.08)], '#3aa4cc', .4), sh([(0, -.37), (.16, -.08), (0, .27), (.03, -.08)], '#0a2a4a', 1.5, 150), sh([(-.01, -.34), (-.03, -.08), (-.15, -.09)], '#e8fbff', 2, 210)), '#4ac8f0', 10, .8)
    o['grave'] = over(el(0, .33, .42, .13, '#43362c'), p([(-.25, .34), (-.26, -.16), (-.2, -.36), (0, -.46), (.2, -.36), (.26, -.16), (.25, .34)], '#7b7a84', .7), sk(0, -.18, .22), *[ln(-.14, y, .14, y, .016, '#33303a') for y in (.04, .11, .18)], ln(.24, -.2, .12, -.02, .012, '#2a2630'), ln(.12, -.02, .17, .1, .012, '#2a2630'), rocks([(-.32, .34, .07), (.33, .36, .06), (.1, .42, .05)], '#5a4a3c'), el(-.2, .28, .09, .035, '#4c6a38'), el(.18, .3, .07, .03, '#4c6a38'))
    o['spring'] = over(el(0, .15, .45, .31, '#6a6672'), *[p([(math.cos(a) * .34, .11 + math.sin(a) * .22), (math.cos(a) * .45, .11 + math.sin(a) * .3), (math.cos(a + .48) * .45, .11 + math.sin(a + .48) * .3), (math.cos(a + .48) * .34, .11 + math.sin(a + .48) * .22)], '#97929e', .3) for a in (i / 12 * math.tau for i in range(12))], el(0, .11, .33, .21, '#1f7f86', .2), dt(-.08, .06, .16, '#8af0e0', 9, 170, .07), dt(.12, .17, .09, '#c8fff4', 6, 140, .03), bx(-.06, -.26, .12, .36, '#97929e'), el(0, -.26, .17, .07, '#a8a3ae'), el(0, -.28, .12, .04, '#5ae0d0', 0), *[sh([(s * .1, -.27), (s * .15, -.2), (s * .17, .1), (s * .13, .1), (s * .11, -.18)], '#b8fff0', 2, 190) for s in (-1, 1)])
    o['pole'] = over(rocks([(-.3, .42, .07), (-.18, .43, .06)]), ln(-.24, .44, -.24, -.56, .05, WD), ob(-.24, -.58, .04, G), ln(-.28, -.5, .3, -.5, .032, WD))
    cl = p([(-.2, -.49), (.3, -.49), (.28, .1), (.2, .04), (.13, .2), (.05, .08), (-.04, .22), (-.11, .06), (-.19, .12)], '#96182a', .5); o['cloth'] = over(cl, clip(over(*[sh([(x, -.48), (x + .04, -.48), (x + .02, .2), (x - .02, .2)], blur=5, a=100) for x in (-.12, .06, .22)]), cl), ln(-.17, -.45, .27, -.45, .018, G, 0), sk(.05, -.22, .22), *[p([(.05 + s * .07, -.29), (.05 + s * .17, -.34), (.05 + s * .16, -.44), (.05 + s * .05, -.33)], BN, .3) for s in (-1, 1)])
    # 調度
    o['candle'] = over(bx(-.27, .3, .54, .12, DS), sk(0, .15, .36), bx(-.07, -.24, .14, .24, '#e4dac2', .3), *[ln(x, -.22, x, y, .025, '#f2ead6', 0) for x, y in ((-.05, -.08), (.03, -.02), (.06, -.12))], *[over(bx(x - .045, .1, .09, .21, '#d8ceb4', .3)) for x in (-.24, .24)])
    st = lambda i, b=1: tint(i, '#7f828e', 1, bright=b); wl = sp.move(sp.wings('#6a6c78', 160, 200, .75), 0, 0); o['gargoyle'] = over(put(wl, 0, -.12, .98), bx(-.32, .3, .64, .14, DS), bx(-.27, .22, .54, .1, ST), put(st(over(sp.gsk, sp.HORNS.point(lambda v: 0)), 1.35), 0, -.09, .56), *[ob(x, y, .016, '#ff4a2a') for x, y in ((-.135, -.27), (-.085, -.268))])
    o['ritual'] = over(p([(-.46, .42), (-.38, .06), (.38, .06), (.46, .42)], '#4a4048'), el(0, .06, .4, .15, '#6a5a64'), *[ln(math.cos(a) * .3, .06 + math.sin(a) * .1, math.cos(a + 2.513) * .3, .06 + math.sin(a + 2.513) * .1, .014, '#ff4a2a', 0) for a in (i * 1.2566 - 1.57 for i in range(5))], sh([(-.1, .14), (.14, .12), (.1, .34), (.06, .2), (0, .38), (-.05, .2)], '#8a1018', 1.5, 220), *[bx(x - .04, -.1, .08, .2, '#e0d6bc', .3) for x in (-.34, .34)]); o['ritual2'] = glow(tint(sk(0, 0, .28), '#c88ae0', .5), '#b83ae0', 9, .8)
    k = Image.open(f'{R}/base/king.png'); k = k.crop((400, 10, 720, 440)); fr = Image.new('RGBA', k.size, rgb('#4a0c18') + (255,)); k = tone(over(fr, k), 1.25)
    o['portrait'] = over(bx(-.4, -.6, .8, 1.02, G, .5, .04), bx(-.34, -.54, .68, .9, '#7a5520', .3), put(k, 0, -.09, .6), sh([(-.3, -.5), (-.05, -.5), (-.3, -.1)], '#ffffff', 5, 34), *[over(el(x, y, .06, .06, G), ob(x, y, .022, '#d8304a')) for x in (-.37, .37) for y in (-.57, .39)], el(0, -.62, .11, .07, G), ob(0, -.62, .035, '#b04af0'))
    b = el(0, -.12, .29, .29, '#4a2a8a', .8); o['abyssorb'] = glow(over(p([(-.29, .42), (-.2, .14), (.2, .14), (.29, .42)], '#3c3546'), *[p([(s * .18, .3), (s * .33, .05), (s * .27, -.16), (s * .22, .04), (s * .08, .2)], G, .4, 2, True) for s in (-1, 1)], b, clip(over(dt(.03, -.08, .17, '#b05af0', 14, 230), dt(.05, -.05, .07, '#ffe0ff', 7, 230), sh([(-.2, 0), (-.05, .1), (.2, -.02), (.02, .03)], '#5ac8ff', 5, 170)), b), dt(-.12, -.24, .05, '#ffffff', 3, 230, .03)), '#8a3af0', 10, .7)
    o['den'] = over(el(0, .12, .5, .36, '#4a424a'), rocks([(math.cos(a) * .43, .1 + math.sin(a) * .3, .13) for a in (i / 11 * math.tau for i in range(11))], '#625a64'), el(0, .1, .33, .22, '#0a070c', 0), *[p([(math.cos(a) * .42 - .05, .1 + math.sin(a) * .28), (math.cos(a) * .34, -.16 + math.sin(a) * .26), (math.cos(a) * .42 + .05, .1 + math.sin(a) * .28)], BN, .7) for a in (.3, 1.1, 2.0, 2.8, 3.7, 4.7, 5.7)], put(tone(skull, .85), -.33, .36, .2), ln(.2, .4, .42, .34, .04, BN)); o['denflag'] = over(ln(0, .22, 0, -.5, .045, WD), p([(.02, -.48), (.38, -.42), (.28, -.31), (.38, -.18), (.02, -.2)], '#96182a', .4), sk(.14, -.33, .13))
    # 玉座と門
    o['throne'] = over(dt(0, .42, .6, '#000000', 8, 150, .13), p([(-.56, .46), (-.5, .3), (.5, .3), (.56, .46)], DS), p([(-.44, .34), (-.5, -.5), (-.38, -.42), (-.32, -.74), (-.2, -.6), (0, -.94), (.2, -.6), (.32, -.74), (.38, -.42), (.5, -.5), (.44, .34)], '#3e3648', .6), *[ln(s * .41, .3, s * .42, -.4, .03, G) for s in (-1, 1)], p([(-.29, .2), (-.31, -.32), (0, -.56), (.31, -.32), (.29, .2)], '#8e1828', .6), *[ln(s * .3, -.31, 0, -.57, .03, G) for s in (-1, 1)], *[el(s * .4, -.02, .1, .05, '#544a60') for s in (-1, 1)], *[bx(s * .4 - .075, 0, .15, .34, '#4a4156') for s in (-1, 1)], bx(-.36, .14, .72, .13, '#a82032'), bx(-.38, .25, .76, .11, '#544a60'), sk(0, -.68, .24), *[sk(s * .4, .03, .13) for s in (-1, 1)], *[p([(s * .08, -.74), (s * .24, -.78), (s * .27, -.96), (s * .1, -.82)], BN, .5) for s in (-1, 1)])
    o['core'] = glow(over(p([(0, -.25), (.15, -.02), (0, .23), (-.15, -.02)], '#e03a2a', .3), sh([(0, -.24), (.14, -.02), (0, .22), (.03, -.02)], '#4a0410', 1.5, 150), sh([(0, -.22), (-.03, -.02), (-.13, -.03)], '#ffe8d0', 2, 220)), '#ff3a1a', 9, .85)
    o['pillar'] = over(bx(-.2, .3, .4, .22, DS), bx(-.16, -.78, .32, 1.1, '#6d6874'), *[ln(-.155, y, .155, y + .01, .014, '#2a2630') for y in (-.5, -.24, .04)], bx(-.2, -.86, .4, .12, ST), ln(-.05, -.7, .02, -.56, .012, '#2a2630'))
    o['bars'] = over(*[over(ln(x, -.5, x, .36, .055, IR), p([(x - .03, .34), (x + .03, .34), (x, .45)], '#aab2bc', .2)) for x in (-.4, -.2, 0, .2, .4)], *[over(ln(-.5, y, .5, y, .06, '#69717c'), rivets([(x, y) for x in (-.4, -.2, 0, .2, .4)])) for y in (-.28, .12)])
    # 鉱脈と岩盤
    for n, q in enumerate(([(.3, .3, .1), (.52, .22, .13), (.72, .36, .1), (.42, .5, .12), (.66, .58, .09)], [(.26, .44, .11), (.46, .3, .1), (.62, .46, .13), (.36, .62, .08), (.76, .26, .08)])): o[f'gold{n}'] = glow(over(*[over(rocks([(x - .5, y - .5, r)], '#d8a030'), dt(x - .53, y - .54, r * .22, '#fff4c0', 2, 230)) for x, y, r in q]), '#ffb030', 5, .4)
    for n, q in enumerate(([(-.2, .16, .13, .3, -22), (.2, .18, .13, .34, 20), (0, .22, .2, .52, 0), (.08, .28, .1, .2, 34)], [(.18, .14, .14, .4, 14), (-.16, .2, .18, .46, -10), (.04, .26, .12, .26, 4), (-.3, .26, .09, .2, -34)])): o[f'mana{n}'] = glow(over(*[shard(x, y, w, h, r, '#3a9cc8') for x, y, w, h, r in q]), '#3ab8e8', 7, .6); o[f'gem{n}'] = glow(over(*[shard(x, y, w * 1.35, h * .72, r, '#d02a62', '#ffd8e8') for x, y, w, h, r in q]), '#f03a7a', 7, .55)
    o['bed'] = rocks([(-.2, -.16, .28), (.22, -.12, .27), (0, .16, .34)], '#474350')
    # 炎と光
    f = over(sh([(-.17, 0), (-.21, -.2), (-.08, -.4), (-.09, -.6), (.05, -.76), (.05, -.5), (.18, -.34), (.2, -.14), (.13, 0), (0, .05)], '#e0401a', 4, 235), sh([(-.12, 0), (-.13, -.17), (-.03, -.34), (.02, -.55), (.07, -.34), (.13, -.16), (.09, 0), (0, .03)], '#ff9a30', 4, 240), sh([(-.07, 0), (-.06, -.13), (.02, -.32), (.07, -.13), (.05, 0), (0, .02)], '#fff0b0', 4, 245)); o['fire'] = glow(f, '#ff5a1a', 9, .55)
    o['sconce'] = over(ln(0, .24, 0, .02, .05, WD), bx(-.07, -.02, .14, .06, IR), bx(-.05, .14, .1, .04, IR)); return o
def icons(): # 道具・魔法・贈り物のアイコン。小さく表示するので形は太く単純に
    o = {}; sk = lambda x, y, w: put(sp.SKULL, x, y, w); hi = lambda b, pts, a=150, col='#ffffff', bl=2: clip(sh(pts, col, bl, a), b); T = lambda i, rot, dx=0, dy=0: sp.move(i, dx * K, dy * K, 1, rot, (X0, Y0))
    grip = lambda x1, y1, x2, y2, w=.09, c='#7a4c2c': over(ln(x1, y1, x2, y2, w, c, .3), *[ln(x1 + (x2 - x1) * t - .05, y1 + (y2 - y1) * t - .02, x1 + (x2 - x1) * t + .05, y1 + (y2 - y1) * t + .03, .025, '#3a2418', 0) for t in (.78, .86)])
    # 工事
    h = p([(-.46, -.1), (-.3, -.3), (-.08, -.4), (.08, -.4), (.3, -.3), (.46, -.1), (.26, -.2), (.08, -.26), (-.08, -.26), (-.26, -.2)], '#a2abb6', .5, 2.4); o['dig'] = T(over(grip(0, -.36, 0, .46, .1), h, hi(h, [(-.4, -.17), (-.2, -.33), (.1, -.38), (.1, -.34), (-.2, -.28)], 200), bx(-.075, -.43, .15, .2, '#5d6570')), 32)
    o['fill'] = over(*[over(b := bx(x, y, .4, .27, c, .7, .04), hi(b, [(x + .03, y + .03), (x + .34, y + .03), (x + .3, y + .08), (x + .04, y + .09)], 110)) for x, y, c in ((-.42, .1, '#7a7380'), (.02, .1, '#6c6673'), (-.2, -.19, '#88818e'))])
    b = el(-.08, -.09, .31, .31, G, .5); g = el(-.08, -.09, .235, .235, '#5ab0c4', .4); o['look'] = over(ln(.12, .12, .4, .4, .13, WD), ln(.1, .1, .18, .18, .15, G), b, g, hi(g, [(-.24, -.14), (-.14, -.28), (0, -.29), (-.16, -.12)], 210, bl=3))
    o['sell'] = over(*[over(el(x, y + .05, .31, .27, '#8a5a18', .3), c := el(x, y, .31, .27, '#e8b02e', .5), el(x, y, .235, .2, '#c8871c', .2), el(x, y - .01, .215, .18, '#f0c040', .5), hi(c, [(x - .24, y - .06), (x - .1, y - .22), (x + .08, y - .23), (x - .14, y - .06)], 210, '#fff8d8', 3)) for x, y in ((.13, .15), (-.12, -.12))], sk(-.12, -.12, .21))
    # 魔王の技
    f = lambda d, c, w: p([(.36 + d, -.44), (.2 + d + w * .4, -.1), (-.02 + d + w * .5, .2), (-.24 + d, .44), (-.1 + d - w * .5, .12), (.1 + d - w * .5, -.16)], c, .2, 1.6, True); o['slash'] = glow(over(*[over(f(d, '#f6ecff', .13), hi(f(d, '#ffffff', .13), [(.3 + d, -.36), (.18 + d, -.1), (-.16 + d, .34), (.04 + d, -.02)], 200)) for d in (-.25, -.03, .19)]), '#c070ff', 7, .8)
    fire = lambda s, c: p([(0, .42), (-.24 * s, .36), (-.33 * s, .12), (-.24 * s, -.1), (-.15 * s, .0), (-.12 * s, -.24), (.05 * s, .4 - .88 * s), (.09 * s, -.16), (.2 * s, -.06), (.24 * s, -.2), (.34 * s, .1), (.26 * s, .34)], c, .3, 2, True); o['fire'] = glow(over(fire(1, '#d83a18'), clip(over(dt(0, .3, .22, '#ff9a30', 10, 255, .3), dt(0, .34, .13, '#fff0a8', 8, 255, .2)), fire(1, '#d83a18')), sk(0, .2, .26)), '#ff6a1a', 6, .6)
    e = p([(-.46, .04), (-.24, -.19), (0, -.26), (.24, -.19), (.46, .04), (.22, .24), (0, .28), (-.22, .24)], '#e8dcc8', .4, 2.4, True); lid = p([(-.48, .05), (-.26, -.24), (0, -.33), (.26, -.24), (.48, .05), (.24, -.13), (0, -.18), (-.24, -.13)], '#5a1a2a', .4, 2, True)
    iris = lambda c, r=.19: over(q := el(0, .03, r, r + .01, c, .2), hi(q, [(-r, .12), (r, .12), (0, .24)], 130, '#ffe0a0', 4)); o['fear'] = glow(over(clip(iris('#d01c26'), e) if 0 else over(e, clip(iris('#d01c26'), e)), p([(0, -.15), (.05, .03), (0, .21), (-.05, .03)], '#0c0408', 0, 1, True), dt(-.08, -.05, .035, '#ffffff', 1), lid, *[p([(x - .05, y + .08), (x * 1.35, y - .14), (x + .05, y + .08)], '#8a1a2a', .3) for x, y in ((-.24, -.27), (0, -.36), (.24, -.27))]), '#ff2a2a', 6, .55)
    lid2 = lambda c: p([(-.48, .05), (-.26, -.24), (0, -.33), (.26, -.24), (.48, .05), (.24, -.13), (0, -.18), (-.24, -.13)], c, .4, 2, True); o['eye'] = glow(over(e, clip(iris('#1f9aa8'), e), el(0, .04, .085, .09, '#06141a', 0), dt(-.07, -.05, .04, '#ffffff', 1), lid2('#2c4a62'), ob(0, -.36, .05, '#5ae0f0')), '#3ad0e8', 6, .6)
    o['summon'] = glow(over(sk(0, -.02, .74), *[dt(x, y, .05, '#ff5a2a', 3, 240) for x, y in ((-.13, .0), (.09, .0))]), '#ff5a3a', 5, .45)
    q = p([(0, .42), (-.3, .16), (-.42, -.08), (-.36, -.29), (-.18, -.36), (0, -.2), (.18, -.36), (.36, -.29), (.42, -.08), (.3, .16)], '#b01f45', .6, 2.4, True); o['heal'] = glow(over(q, hi(q, [(-.35, -.1), (-.29, -.27), (-.15, -.29), (-.26, -.12)], 190, '#ffd8e4', 4), bx(-.055, -.16, .11, .36, '#f4ead8', .2), bx(-.18, -.035, .36, .11, '#f4ead8', .2)), '#ff4a7a', 6, .55)
    # 贈り物
    bone = lambda s=1: over(*[el(x * .32 * s, y * .075, .1, .09, '#e8dcc0', .5) for x in (-1, 1) for y in (-1, 1)], ln(-.3 * s, 0, .3 * s, 0, .13, '#e8dcc0', .4)); o['bone'] = T(bone(1.15), -40)
    m = p([(-.4, -.1), (-.3, -.32), (-.06, -.4), (.16, -.28), (.24, -.04), (.2, .18), (.06, .22), (-.18, .2), (-.36, .1)], '#a04a26', .7, 2.4, True); o['meat'] = over(T(bone(.9), 45, .17, .16), m, hi(m, [(-.3, -.12), (-.22, -.28), (-.04, -.33), (-.18, -.14)], 150, '#ffc89a', 5), *[clip(ln(x, -.3, x + .18, .14, .025, '#5a2414', 0), m) for x in (-.24, -.08, .06)])
    j = p([(-.27, -.16), (.27, -.16), (.34, 0), (.32, .3), (.22, .42), (-.22, .42), (-.32, .3), (-.34, 0)], '#e89a1c', .5, 2.4, True); o['honey'] = over(j, hi(j, [(-.27, 0), (-.2, -.08), (-.17, .28), (-.24, .28)], 180, '#fff4c8', 3), clip(sh([(-.3, .2), (.3, .16), (.3, .42), (-.3, .42)], '#8a4410', 8, 120), j), bx(-.3, -.3, .6, .15, '#d8c49a', .5), p([(-.34, -.28), (-.2, -.43), (.2, -.43), (.34, -.28)], '#c8b080', .5), ln(-.3, -.2, .3, -.2, .03, '#8a3a2a', 0), el(0, .15, .13, .12, '#f4e4b0', .2), p([(-.05, .1), (.05, .1), (.09, .16), (.05, .22), (-.05, .22), (-.09, .16)], '#c07a18', .2))
    w = p([(-.075, -.46), (.075, -.46), (.08, -.22), (.2, -.1), (.2, .42), (-.2, .42), (-.2, -.1), (-.08, -.22)], '#5a1428', .5, 2.4); o['wine'] = over(w, hi(w, [(-.16, -.06), (-.1, -.14), (-.1, .36), (-.16, .36)], 150, '#ffb8c8', 2), bx(-.09, -.48, .18, .12, G), bx(-.205, .04, .41, .23, '#e4d8b8', .3), sk(0, .155, .16))
    b = p([(-.24, -.3), (.24, -.3), (.42, -.06), (0, .42), (-.42, -.06)], '#2aa4c8', .5, 2.4); o['gem'] = glow(over(b, *[clip(sh(t, c, .8, a), b) for t, c, a in (([(-.24, -.3), (.24, -.3), (.15, -.07), (-.15, -.07)], '#ffffff', 170), ([(.24, -.3), (.42, -.06), (.15, -.07)], '#0a2a4a', 90), ([(.15, -.07), (.42, -.06), (0, .42)], '#0a2a4a', 130), ([(-.15, -.07), (-.42, -.06), (0, .42)], '#d8fbff', 70))]), '#4ad0f0', 6, .6)
    b = p([(-.32, -.38), (.28, -.42), (.33, .32), (-.27, .4)], '#43267a', .6, 2.4); o['book'] = over(p([(-.24, .4), (.33, .32), (.38, .36), (.36, .42), (-.22, .47)], '#e4d8b8', .3), b, p([(-.32, -.38), (-.22, -.387), (-.17, .387), (-.27, .4)], '#2a164e', .3), *[p(t, G, .3) for t in ([(.13, -.41), (.28, -.42), (.29, -.27)], [(.32, .18), (.33, .32), (.18, .34)])], el(.05, -.01, .17, .17, G), el(.05, -.01, .12, .12, '#d02a3a', .4), el(.05, -.01, .03, .09, '#12060a', 0))
    b = p([(-.38, -.16), (.38, -.16), (.4, .1), (.3, .32), (.18, .22), (.05, .4), (-.1, .26), (-.26, .38), (-.4, .12)], '#93a2dc', .5, 2.2, True); o['silk'] = glow(over(b, *[clip(sh([(x, -.16), (x + .07, -.16), (x + .03, .4), (x - .01, .4)], c, 4, a), b) for x, c, a in ((-.28, '#ffffff', 170), (-.08, '#2a2a6a', 130), (.08, '#ffffff', 150), (.24, '#2a2a6a', 110))], el(0, -.2, .4, .13, '#c4ceF4'.lower(), .3), el(0, -.2, .15, .05, '#5a62a0', .2)), '#a8b8ff', 6, .5)
    a = p([(.02, -.42), (.2, -.46), (.4, -.34), (.46, -.1), (.38, .1), (.22, -.04), (.02, -.08)], '#59616e', .6, 2.4); o['axe'] = T(over(grip(0, -.46, 0, .46, .095), a, p([(.4, -.34), (.46, -.1), (.38, .1), (.33, .02), (.39, -.12), (.34, -.3)], '#d4dce6', .1), p([(-.04, -.38), (-.26, -.25), (-.04, -.12)], '#59616e', .5), bx(-.075, -.42, .15, .36, '#434a55')), 24, -.06, .02)
    # 知らせ
    f = p([(-.2, -.4), (.02, -.43), (.4, -.28), (.24, -.17), (.36, .02), (.02, .0), (-.2, .06)], '#1f8088', .5, 2.4); o['trip'] = over(el(-.02, .39, .36, .08, '#4a4038'), ln(-.23, .42, -.23, -.46, .08, WD), ob(-.23, -.47, .05, G), f, clip(over(*[sh([(x, -.44), (x + .05, -.44), (x + .02, .06), (x - .03, .06)], blur=4, a=100) for x in (-.06, .16)]), f), sk(0, -.2, .2), *[over(c := el(x, y, .085, .06, '#e8b02e', .5), hi(c, [(x - .06, y - .01), (x, y - .05), (x + .02, y - .03)], 200)) for x, y in ((.14, .37), (.29, .34), (.21, .29))])
    b = bx(-.42, -.29, .84, .6, '#dfd0a8', .5, .02); o['guest'] = over(b, clip(over(ln(-.42, .3, -.06, .02, .02, '#8a744a', 0), ln(.42, .3, .06, .02, .02, '#8a744a', 0)), b), p([(-.42, -.29), (.42, -.29), (.05, .1), (-.05, .1)], '#efe2be', .5), el(0, .07, .14, .135, '#a01c2c', .6), sk(0, .07, .14)); return o
def lintel(): # 門の横木だけは幅が広いので縮尺を変えて描く
    global K; k0, K = K, 138; i = over(bx(-1.78, -.17, 3.56, .34, '#625d6a'), *[ln(x, -.16, x, .16, .02, '#2a2630') for x in (-1.2, -.62, .62, 1.2)], bx(-1.82, -.22, 3.64, .09, ST), *[p([(s * .16, -.05), (s * .5, -.12), (s * .6, -.42), (s * .32, -.24), (s * .12, -.2)], BN, .5) for s in (-1, 1)], put(sp.SKULL, 0, -.02, .5)); K = k0; return i
def main():
    T = dict(floor=floor(), rock=rock(), face=out(brick(1024, 156, 3, 14, ['#6b6470', '#625c69', '#746a70', '#5a5663'], 41, 1), 512), wall=out(brick(512, 512, 12, 8, ['#75707c', '#6b6673', '#7d7680'], 47, 0), 256), water=water(0), lava=water(1), edge=edge(), carpet=carpet())
    enc = lambda i, q: (b := io.BytesIO(), i.save(b, 'WEBP', quality=q, alpha_quality=88, method=6), base64.b64encode(b.getvalue()).decode())[2]
    O = {}; im = props() | {'i_' + k: v for k, v in icons().items()}
    for k, i, u, q in [(k, i, K, .72) for k, i in im.items()] + [('lintel', lintel(), 138, 1)]:
        a, b, c, d = i.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); s = i.crop((a, b, c, d)); s = s.resize((max(1, round(s.width * q)), max(1, round(s.height * q))), Image.LANCZOS); O[k] = [enc(s, 84), round((a - sp.PX - X0) / u, 3), round((b - sp.PY - Y0) / u, 3), round((c - a) / u, 3), round((d - b) / u, 3)]
    s = '// tools/scenery.py が生成。手で編集しない。PROPS=[画像, 左, 上, 幅, 高さ](1=1マス、マスの中心が原点)、TILES=継ぎ目のない質感(1マス64画素)\nconst PROPS = ' + json.dumps(O, separators=(',', ':')) + ';\nconst TILES = ' + json.dumps({k: enc(i, 82) for k, i in T.items()}, separators=(',', ':')) + ';\n'
    open(f'{R}/../js/scenery.js', 'w').write(s); print(len(O), '点', len(T), '質感', len(s) // 1024, 'KB')
    if len(sys.argv) > 1:
        z = Image.new('RGB', (1500, 1750), (200, 190, 170)); im['lintel'] = lintel()
        for n, (k, i) in enumerate(im.items()): c = i.crop(i.getchannel('A').getbbox()); c.thumbnail((158, 158)); z.paste(c, (n % 9 * 165 + 4, n // 9 * 165 + 4), c)
        x = 4
        for k in ('floor', 'rock', 'wall', 'water', 'lava', 'carpet'): i = T[k].convert('RGB').crop((0, 0, 256, 256)); z.paste(i, (x, 1300)); x += i.width + 6
        z.paste(T['face'], (4, 1570)); z.paste(T['edge'], (530, 1570), T['edge']); z.paste(T['floor'].resize((180, 180)), (4, 1610)); z.crop((0, 0, 1500, 1200)).save(sys.argv[1])
if __name__ == '__main__': main()
