// 実ブラウザでの通し確認。実行: node tests/e2e.js [スクリーンショット出力先]
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), url = 'file://' + path.resolve(__dirname, '../index.html'); let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  await Promise.all([['ipad', [1180, 820]], ['ipad-p', [820, 1180]], ['phone', [390, 844]]].map(async ([name, vp]) => {
    const c = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, deviceScaleFactor: 1 }), p = await c.newPage(), errs = [];
    p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https/, r => r.abort());
    const shot = n => out && p.screenshot({ path: `${out}/${name}-${n}.png` }), st = (f, a) => p.evaluate(f, a);
    const pos = (x, y) => st(([x, y]) => { const r = document.getElementById('cv').getBoundingClientRect(), c = __game.cam; return [r.left + c.x + (x + .5) * c.z, r.top + c.y + (y + .5) * c.z]; }, [x, y]);
    const tap = async (x, y) => p.touchscreen.tap(...await pos(x, y)), tab = t => p.tap(`[data-tab=${t}]`);
    try {
      await p.goto(url); await p.waitForTimeout(300); await shot('1title');
      // チュートリアル: 自由世界とは別の記録になり、終えると自由世界へ進める
      ok(await st(() => !document.querySelector('.diff') && !!document.querySelector('[data-a=tut].primary')), name + ' 難易度選択がなくチュートリアルを案内'); await p.tap('[data-a=tut]'); await p.waitForTimeout(700); ok((await p.textContent('#guide')).startsWith('1/'), name + ' 手順の表示');
      await st(() => { __game.S.king.y = 9; }); await p.waitForSelector('[data-tool=dig].mark'); await shot('t1'); ok(true, name + ' 次に押す場所が光る');
      await st(() => { __game.S.tut.n = 4; }); await p.waitForSelector('[data-spell=fire].mark'); await shot('t2');
      await p.tap('#menu'); await p.tap('[data-a=title]'); ok(await p.isVisible('[data-a=tut]') && !await p.isVisible('[data-a=cont]') && await st(() => !localStorage['maou.save.v2']), name + ' 自由世界の記録に影響しない');
      await p.tap('[data-a=tut]'); await st(() => { __game.S.tut.n = 12; __game.S.policy = 'capture'; }); await p.waitForSelector('.sheet [data-a=new]'); await shot('t3'); await p.tap('.sheet [data-a=new]'); ok(await st(() => !__game.S.tut && __game.S.diff === 'normal' && __game.S.day === 1), name + ' 自由世界へ進む');
      await p.waitForTimeout(500); await shot('2start');
      await st(() => { for (const k in __game.S.clock) __game.S.clock[k] = 9; }); // 来客を止めて操作を確かめる
      await tab('work'); await p.tap('[data-tool=dig]'); await st(() => __game.look(47, 9)); await p.mouse.move(...await pos(47, 9)); await p.mouse.down(); await p.mouse.move(...await pos(43, 9), { steps: 6 }); await p.mouse.up();
      ok(await st(() => Object.keys(__game.S.jobs).length >= 3), name + ' なぞって掘削を指示'); await p.tap('#speed'); await p.tap('#speed'); await p.waitForFunction(() => __game.S.stats.dug >= 5, null, { timeout: 12000 }); ok(await st(() => __game.S.gold > 320), name + ' インプが鉱脈を掘り金を得る');
      await st(() => __game.look(48, 9)); await tab('trap'); await p.tap('[data-tool=spike]'); await tap(48, 7); await tab('mon'); await p.tap('[data-tool=goblin]'); await tap(48, 10); await tap(48, 8); ok(await st(() => Object.values(__game.S.objs).some(o => o.k === 'spike') && __game.S.units.filter(u => u.side === 'mine').length === 2), name + ' 罠と魔物を配置'); await shot('3build');
      // 魔物の系統と進化、全種の見た目
      const art = await st(() => { const f = {}; let blank = [], cut = []; for (const k in DATA.MON) { if (k === 'fallen') continue; const v = document.createElement('canvas'); Art.icon(v, k, 64); const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data, w = v.width; let n = 0, e = 0, h = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 60) { n++; const x = i / 4 % w, y = i / 4 / w | 0; if (!x || !y || x === w - 1 || y === w - 1) e++; } h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; } if (n < w * w * .12) blank.push(k); if (e > 14) cut.push(k + e); (f[h] ||= []).push(k); } return { kinds: Object.keys(f).length, blank, cut }; }); ok(art.kinds === 60 && !art.blank.length && !art.cut.length, name + ' 60種すべてに固有の見た目 ' + JSON.stringify(art));
      await tab('mon'); ok(await p.locator('.fams button').count() === 10 && await p.locator('.cards [data-tool]').count() === 6, name + ' 系統と6段階の一覧'); await p.tap('[data-fam=wolf]'); ok(await p.isVisible('[data-tool=direwolf]'), name + ' 系統の切り替え'); await shot('m1'); await p.tap('[data-fam=goblin]');
      const gold = await st(() => { const S = __game.S, u = S.units.find(u => u.side === 'mine' && u.home === 9 * 96 + 48 + 96); u.lv = 4; const g = S.gold; S.gold = 500; return g; }); await tap(48, 10); await shot('m2'); await p.tap('[data-act=evolve]'); ok(await st(() => __game.S.units.some(u => u.k === 'highgoblin')), name + ' 進化させる'); await st(g => { __game.S.gold = g; }, gold); await p.tap('[data-act=close]');
      await p.tap('[data-tool=goblin]'); await tap(48, 10); ok(await p.isVisible('.info [data-act=follow]'), name + ' 魔物の詳細'); await p.tap('[data-act=follow]'); await p.tap('[data-act=close]');
      // 移動スティック: 上へ倒す → 進む、離す → 止まる。床のタップでは動かない
      const cdp = await c.newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      const y0 = await st(() => __game.S.king.y); await tap(48, 6); await p.waitForTimeout(300); ok(await st(y => __game.S.king.y === y && __game.S.king.dest == null, y0), name + ' 床のタップでは動かない');
      const sb = await p.locator('#stick').boundingBox(), sx = sb.x + sb.width / 2, sy = sb.y + sb.height / 2; await touch('touchStart', [sx, sy]); await touch('touchMove', [sx + 4, sy - 50]);
      await p.waitForFunction(() => __game.S.king.y < 6.2);
      await touch('touchEnd'); await p.waitForTimeout(400); const y1 = await st(() => __game.S.king.y); await p.waitForTimeout(300); ok(y1 < 7 && y1 === await st(() => __game.S.king.y), name + ' スティックで移動し、離すと止まる');
      const over = await st(() => { const R = q => document.querySelector(q).getBoundingClientRect(); const q = ['#stick', '#atk', '#spells', '#zoom', '#mini'], bad = []; for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) { const a = R(q[i]), b = R(q[j]); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push(q[i] + q[j]); } return bad; }); ok(!over.length, name + ' 操作部が互いに重ならない ' + over);
      // 攻撃ボタン: 押すまで攻撃しない。移動しながら押せる
      await st(() => { const S = __game.S, k = S.king; for (let y = 5; y < 7; y++) { const f = { hero: 1, id: 1e6 + y, k: 'villager', g: 0, role: 'loot', e: S.ents.length - 1, lv: 0, x: 48, y: k.y - 1, cd: 99, stun: 99, slow: 0, loot: 0, busy: 0, pat: 99, face: 1, hp: 5000, max: 5000, st: { ...DATA.HERO.villager }, t0: 1 }; S.foes.push(f); } S.units.forEach(u => { if (u.side === 'mine') u.rise = 1e9; }); });
      const hp = () => st(() => __game.S.foes.filter(f => f.t0).reduce((n, f) => n + f.hp, 0)), h0 = await hp(); await p.waitForTimeout(500); const h1 = await hp(); const ab = await p.locator('#atk').boundingBox(), ax = ab.x + ab.width / 2, ay = ab.y + ab.height / 2; await touch('touchStart', [sx, sy], [ax, ay]); await touch('touchMove', [sx, sy - 50], [ax, ay]); await p.waitForTimeout(150); await shot('3fight'); await p.waitForTimeout(500); const h2 = await hp(); await touch('touchEnd'); await p.waitForTimeout(300); const h3 = await hp(); await p.waitForTimeout(500);
      ok(h0 === h1 && h2 < h1 && h3 === await hp(), name + ` 攻撃は押したときだけ、移動と同時に出せる ${h0} ${h1} ${h2} ${h3}`); await st(() => { const S = __game.S; S.foes = S.foes.filter(f => !f.t0); S.units.forEach(u => { u.rise = 0; }); });
      // 建設パネルの開閉
      const w0 = await st(() => { const r = document.getElementById('cv').getBoundingClientRect(); return r.width * r.height; }); await p.tap('[data-act=shut]'); await p.waitForTimeout(200); ok(!await p.isVisible('#panel') && await st(() => { const r = document.getElementById('cv').getBoundingClientRect(); return r.width * r.height; }) > w0 * 1.2, name + ' パネルを閉じると地図が広がる'); await shot('3shut');
      await st(() => __game.look(48, 4)); await tap(48, 2); ok(await p.isVisible('.info'), name + ' 閉じていても選べば詳細が出る'); await p.tap('[data-act=close]'); ok(!await p.isVisible('#panel'), name + ' 詳細を閉じると再び隠れる'); await p.waitForTimeout(250); await p.tap('#popen'); await p.waitForTimeout(250); ok(await p.isVisible('#panel'), name + ' 建設ボタンで開く'); await st(() => { const S = __game.S; S.king.x = 48; S.king.y = 12; S.units.forEach(u => { if (u.side === 'mine') { u.follow = 0; u.x = u.home % 96; u.y = u.home / 96 | 0; } }); });
      await st(() => __game.look(48, 4)); await tap(48, 2); await p.tap('[data-act=gate]'); ok(await st(() => __game.S.ents.at(-1).closed), name + ' 入口を閉鎖'); await shot('4gate'); await p.tap('[data-act=gate]'); await p.tap('[data-act=width][data-n="1"]'); ok(await st(() => __game.S.ents.at(-1).w === 1), name + ' 入口を狭める'); await p.tap('[data-act=close]');
      await tab('info'); await p.tap('[data-k=capture]'); ok(await st(() => __game.S.policy === 'capture'), name + ' 方針の変更'); await shot('5info');
      await st(() => __game.look(50, 9)); const [mx, my] = await pos(48, 9), z0 = await st(() => __game.cam.z), Q = d => [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: Q(20) }); for (const d of [28, 36, 44]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: Q(d) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); ok(await st(() => __game.cam.z) > z0 * 1.2, name + ' ピンチ拡大');
      const mb = await p.locator('#mini').boundingBox(); await p.touchscreen.tap(mb.x + mb.width * .2, mb.y + mb.height * .7); ok(await st(() => __game.cam.x > -1800), name + ' 全体図で移動');
      await p.tap('#menu'); await p.tap('[data-a=title]'); await p.reload(); await p.tap('[data-a=cont]'); ok(await st(() => __game.S.ents.at(-1).w === 1 && __game.S.units.filter(u => u.side === 'mine').length === 2), name + ' 保存からの再開');
      // 大規模な終盤を作り、負荷と見た目を確かめる
      await st(() => { const S = __game.S, D = DATA, r = Sim.rng(4); S.seen.fill(1); for (let i = 0; i < 96 * 72; i++) S.dirty.push(i); S.gold = 9999; S.king.lv = 20; S.danger = 80; S.policy = 'kill'; for (const l of S.lairs) l.state = l.id < 3 ? 'owned' : 'wild'; Sim.setWidth(S, S.ents.at(-1), 3);
        for (let y = 8; y < 14; y++) for (let x = 41; x < 56; x++) if (S.tiles[y * 96 + x] !== 1) S.tiles[y * 96 + x] = 1; S.fields.clear(); const k = [...Object.keys(D.OBJ).filter(k => D.OBJ[k].tab !== 'wild'), ...Object.keys(D.MON).filter(k => k !== 'fallen')]; let n = 0; for (let y = 8; y < 14; y++) for (let x = 41; x < 56; x++) if (x !== 48 && (x + y) % 2) Sim.place(S, k[n++ % k.length], y * 96 + x);
        Sim.send(S, '王国軍', [...Array(12).fill('soldier'), 'slayer', 'mage', 'priest', 'knight', 'thief', 'sapper', 'archer'], 'core'); __game.look(48, 8); });
      await p.tap('#speed'); await p.waitForTimeout(6500); await shot('6late');
      const fps = await st(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 1500 ? r(Math.round(n / 1.5)) : requestAnimationFrame(f); }; f(); })); console.log(name, 'fps', fps, await st(() => __game.S.foes.length + '人/' + __game.S.units.length + '体'));
      await st(() => { __game.cam.z = 9; __game.look(48, 36); }); await p.waitForTimeout(700); await shot('7map');
      await st(() => __game.S.pend = 1); await p.tap('#power'); await p.tap('.perks button'); ok(await st(() => __game.S.pend === 0), name + ' 力の選択');
      // 朝の記録 → 敗北 → やり直し
      await st(() => { __game.S.t = Math.ceil(__game.S.t / 100) * 100 - .2; __game.S.core = 400; }); await p.waitForTimeout(700); const day = await st(() => __game.S.day); await st(() => { const S = __game.S; S.core = 1; S.king.dead = 1e9; S.units = []; S.foes.push({ hero: 1, id: 1e6, k: 'soldier', g: 0, role: 'core', e: 2, lv: 1, x: 48, y: 13, cd: 0, stun: 0, slow: 0, loot: 0, busy: 0, pat: 99, face: 1, hp: 999, max: 999, st: { ...DATA.HERO.soldier, spd: 1 } }); });
      await p.tap('[data-a=retry]'); ok(await st(d => __game.S.day === d && !__game.S.over && __game.S.core > 100, day), name + ' 敗北後、今朝からやり直し');
      ok(await st(() => document.documentElement.scrollWidth <= innerWidth), name + ' 横はみ出しなし');
    } catch (e) { ok(false, name + ' ' + e.message.split('\n').slice(0, 4).join(' ')); await shot('fail'); }
    ok(!errs.length, name + ' JSエラーなし ' + errs.join('|')); await c.close();
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
