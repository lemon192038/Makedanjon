// 実ブラウザでの通し確認。実行: node tests/e2e.js [スクリーンショット出力先]
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), url = 'file://' + path.resolve(__dirname, '../index.html'); let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  await Promise.all([['ipad', [1180, 820]], ['ipad-p', [820, 1180]], ['phone', [390, 844]]].map(async ([name, vp]) => {
    const c = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, deviceScaleFactor: 1 }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); await p.route(/^https/, r => r.abort());
    const shot = n => out && p.screenshot({ path: `${out}/${name}-${n}.png` });
    const st = f => p.evaluate(f);
    const tapTile = async (x, y) => { const q = await p.evaluate(([x, y]) => { const r = document.getElementById('cv').getBoundingClientRect(), c = __game.cam; return [r.left + c.x + (x + .5) * c.z, r.top + c.y + (y + .5) * c.z]; }, [x, y]); await p.touchscreen.tap(...q); };
    await p.goto(url); await p.waitForTimeout(300); await shot('1title');
    await p.tap('[data-a=new]'); await p.tap('#zfit');
    await p.tap('[data-tool=spike]'); await tapTile(5, 5); await tapTile(8, 5);
    await p.tap('[data-tab=mon]'); await p.tap('[data-tool=goblin]'); await tapTile(10, 5); await tapTile(12, 9);
    ok(await st(() => Object.keys(__game.S.objs).length === 2 && __game.S.mons.length === 2), name + ' 罠2つと魔物2体を配置');
    await p.tap('[data-tab=work]'); await tapTile(4, 4);
    ok(await st(() => __game.S.tiles[4 * 24 + 4] !== 0), name + ' 掘削(床または岩盤)'); await shot('2build');
    await p.tap('#undo'); await p.tap('[data-tab=mon]'); await tapTile(10, 5); ok(await p.isVisible('.info'), name + ' 魔物の詳細を表示'); await shot('3info');
    await p.reload(); await p.tap('[data-a=cont]'); ok(await st(() => __game.S.mons.length === 2), name + ' 保存からの再開');
    await p.tap('#go'); await p.waitForTimeout(400); await tapTile(12, 7); await p.waitForTimeout(4500); await shot('4battle');
    await p.tap('[data-spell=fire]'); await tapTile(5, 5); await p.tap('#speed'); await p.tap('#speed');
    await p.waitForSelector('.sheet', { timeout: 60000 }); await shot('5report');
    for (let i = 0; i < 9 && await p.isVisible('.sheet button'); i++) await p.tap('.sheet button');
    ok(await st(() => __game.S.day === 2 && __game.S.phase === 'build'), name + ' 2日目へ進む');
    ok(await st(() => document.documentElement.scrollWidth <= innerWidth), name + ' 横はみ出しなし');
    // なぞり掘り + 1回の取り消し、ピンチ拡大
    const pos = (x, y) => p.evaluate(([x, y]) => { const r = document.getElementById('cv').getBoundingClientRect(), c = __game.cam; return [r.left + c.x + (x + .5) * c.z, r.top + c.y + (y + .5) * c.z]; }, [x, y]);
    const floors = () => st(() => __game.S.tiles.filter(t => t === 1).length);
    await p.tap('#zfit'); await p.tap('[data-tab=work]'); if (!await p.isVisible('.card.on[data-tool=dig]')) await p.tap('[data-tool=dig]');
    const f0 = await floors(); await p.mouse.move(...await pos(5, 6)); await p.mouse.down(); await p.mouse.move(...await pos(9, 6), { steps: 6 }); await p.mouse.up();
    const f1 = await floors(); await p.tap('#undo'); ok(f1 >= f0 + 3 && await floors() === f0, `${name} なぞり掘り ${f1 - f0}マスを一度で取り消し`);
    const cdp = await c.newCDPSession(p), [mx, my] = await pos(8, 8), z0 = await st(() => __game.cam.z), T = d => [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T(20) }); for (const d of [30, 45, 60]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T(d) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok(await st(() => __game.cam.z) > z0 * 1.4 && await floors() === f0, name + ' ピンチ拡大(誤掘りなし)');
    // 寸法変更の直後(次フレームの前)でも地図が消えていないこと
    ok(await st(() => new Promise(r => { const v = document.getElementById('cv'), q = document.getElementById('panel'); q.style.paddingTop = '40px'; q.style.paddingLeft = '40px';
      new ResizeObserver((_, o) => { o.disconnect(); r(v.getContext('2d').getImageData(v.width >> 1, v.height >> 1, 1, 1).data[3] === 255); }).observe(v); })), name + ' リサイズ直後も描画済み');
    // 敗北 → この日からやり直し
    await p.tap('#go'); await st(() => { const S = __game.S; S.core = 1; S.run.king.dead = 1e9; S.run.mons = []; });
    await p.waitForSelector('[data-a=retry]', { timeout: 60000 }); await p.tap('[data-a=retry]');
    ok(await st(() => __game.S.day === 2 && __game.S.phase === 'build' && __game.S.core === 500), name + ' 敗北後のやり直し');
    if (out) { // 終盤の盤面を作って見た目と負荷を確認
      await st(() => { const S = __game.S, D = DATA; S.day = 20; S.gold = 99999; S.king.perks.cap = 12;
        const r = Sim.route(S).filter(i => !Sim.spotErr(S, i)), k = [...Object.keys(D.OBJ).filter(q => q !== 'door'), ...Object.keys(D.MON)]; r.forEach((i, n) => n > 3 && Sim.place(S, k[n % k.length], i)); });
      await p.tap('[data-tab=trap]'); await shot('6late'); await p.tap('#go'); await p.waitForTimeout(9000); await shot('7late');
      console.log(name, 'fps', await st(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 1500 ? r(Math.round(n / 1.5)) : requestAnimationFrame(f); }; f(); })));
    }
    ok(!errs.length, name + ' JSエラーなし ' + errs.join('|')); await c.close();
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
