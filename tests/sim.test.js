// 実行: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const D = require('../js/data.js'), Sim = require('../js/sim.js'), { run, digTo, fight } = require('./bot.js');
const { at, T, THR, INF, W } = Sim;
const go = (S, sec, f) => { for (let i = 0; i < sec * 20 && !S.over; i++) { Sim.step(S, .05); f?.(S); S.fx.length = 0; } return S; };
const quiet = S => { for (const k in S.clock) S.clock[k] = 1e9; return S; }; // 自然な来訪を止める
const mk = (s = 1, d) => quiet(Sim.create(d || 'normal', s));

test('初期状態は道と魔王の間だけで、天然ダンジョンはすべて隠れている', () => {
  for (let s = 0; s < 25; s++) { const S = Sim.create('normal', s), f = Sim.field(S, THR, 'm'), n = f.filter(v => v < INF).length; assert.ok(n < 60, 'つながった床 ' + n); assert.equal(Sim.route(S).at(-1), THR); assert.ok(S.lairs.length === 8 && S.lairs.every(l => l.state === 'hidden')); for (const l of S.lairs) assert.ok(Sim.field(S, at(l.x, l.y), 'd')[THR] < INF, s + l.k + 'へ掘って行ける'); }
});
test('インプが鉱脈を掘り、金が増える', () => { const S = mk(), g = S.gold; for (let x = 43; x < 48; x++) Sim.job(S, 'dig', at(x, 9)); go(S, 25); assert.equal(Object.keys(S.jobs).length, 0); assert.ok(S.gold > g); });
test('天然ダンジョンにつなぐと発見し、弱らせて隷属・主を従えれば支配できる', () => {
  const S = mk(2), l = S.lairs[0]; digTo(S, at(l.x, l.y)); for (let i = 0; i < 12; i++) S.imps.length < 9 && (S.gold = 999, Sim.hireImp(S)); S.gold = 999; go(S, 90); assert.equal(l.state, 'wild');
  const u = S.units.find(u => u.lair === 0 && !u.lead), b = S.units.find(u => u.lead && u.lair === 0); assert.match(Sim.tame(S, u.id), /弱らせ/);
  S.mana = 100; u.cow = b.cow = 9; assert.equal(Sim.tame(S, u.id), null); assert.equal(u.side, 'mine'); assert.equal(Sim.tame(S, b.id), null); assert.equal(l.state, 'owned'); assert.ok(!S.units.some(q => q.side === 'wild' && q.lair === 0));
});
test('魔王は野生の魔物を殺さず弱らせる', () => { const S = mk(3); S.king.lv = 20; const c = at(48, 8); S.units.push(Object.assign({ id: 9999, k: 'orc', side: 'wild', lv: 1, xp: 0, x: 48, y: 8, home: c, cd: 0, face: 1, down: 0 })); const u = S.units.at(-1); u.st = Sim.monStat(S, u); u.hp = u.max = u.st.hp; Sim.order(S, at(48, 9)); let ok = 0; go(S, 25, () => { fight(S); if (u.cow) ok = 1; }); assert.ok(ok && u.hp > 0); });
test('入口: 閉鎖で客は帰り、軍は門を壊して入る。幅は同時人数を絞る', () => {
  const S = mk(4), e = S.ents.at(-1); Sim.setGate(S, e, true); assert.equal(Sim.send(S, '客', ['villager'], 'loot'), false);
  S.king.dead = 1e9; assert.equal(Sim.send(S, '軍', Array(6).fill('soldier'), 'core'), true); go(S, 12); assert.ok(S.foes.length && S.foes.every(f => f.y < Sim.GATE + .1)); go(S, 60); assert.ok(e.hp <= 0 && S.foes.some(f => f.y > 3), '門が破られる');
  const n = w => { const Q = mk(5), q = Q.ents.at(-1); Q.king.dead = 1e9; Sim.setWidth(Q, q, w); Sim.send(Q, '軍', Array(20).fill('soldier'), 'core'); let m = 0; go(Q, 14, () => m = Math.max(m, Q.foes.length)); return m; }; assert.ok(n(1) <= 7 && n(1) < n(3));
});
test('道をふさいでも軍は壁を掘って来る', () => { const S = mk(6); S.tiles[at(48, 6)] = S.tiles[at(48, 7)] = T.ROCK; S.king.dead = 1e9; Sim.send(S, '軍', ['soldier', 'soldier'], 'core'); S.fields.clear(); assert.ok(Sim.field(S, THR, 'h')[at(48, 3)] >= INF); go(S, 60); assert.ok(S.core < 500, '壁を越えて玉座に届く'); });
test('弱った侵入者は逃げるか転移し、封魔柱は転移を封じる', () => {
  const trial = ward => { let tele = 0, exit = 0; for (let s = 0; s < 14; s++) { const S = mk(7), rnd = Math.random; Math.random = Sim.rng(s); if (ward) S.objs[at(48, 7)] = { k: 'ward', lv: 1, paid: 1 }; S.king.dead = 1e9; Sim.send(S, '隊', ['mage'], 'loot'); go(S, 9); for (const f of S.foes) f.hp = f.max * .2; go(S, 40, S => { for (const e of S.fx) { if (e.t === 'tele') tele++; if (e.t === 'exit') exit++; } }); Math.random = rnd; } return [tele, exit]; };
  const a = trial(false), b = trial(true); assert.ok(a[0] > 4 && a[1] > 0, a + ''); assert.ok(b[0] === 0 && b[1] > 8, b + '');
});
test('方針: 討伐は危険度を上げ、捕獲は牢獄へ入り、身代金と闇堕ちができる', () => {
  const kill = p => { const S = mk(8); S.policy = p; S.objs[at(46, 13)] = { k: 'prison', lv: 1, paid: 1 }; S.king.lv = 15; S.king.perks.katk = 20; Sim.send(S, '隊', ['knight', 'knight', 'knight'], 'core'); go(S, 50, fight); return S; };
  const k = kill('kill'), c = kill('capture'); assert.ok(k.stats.kills > 0 && k.danger > c.danger); assert.ok(c.prisoners.length > 0); const g = c.gold; c.mana = 100; assert.equal(Sim.corrupt(c, 0), null); assert.ok(c.units.some(u => u.k === 'fallen')); if (c.prisoners.length) { Sim.ransom(c, 0); assert.ok(c.gold > g); }
});
test('来訪の頻度は宝箱・危険度・所持金・平穏さで変わる', () => {
  const S = mk(9), a = Sim.rates(S); assert.ok(!a.adv && !a.army && !a.bounty && !a.thief && a.trade); S.seen[at(46, 12)] = 1; S.objs[at(46, 12)] = { k: 'chest', lv: 1, loot: 1 }; const b = Sim.rates(S).adv; S.objs[at(46, 12)].lv = 3; assert.ok(b && Sim.rates(S).adv < b); S.danger = 60; S.gold = 900; const c = Sim.rates(S); assert.ok(c.army && c.bounty && c.thief && !c.trade && !c.stray);
});
test('盗賊は宝を盗んで逃げ、商人は商いをして帰る', () => { const S = mk(10); S.king.dead = 1e9; S.objs[at(47, 13)] = { k: 'chest', lv: 1, loot: 40, paid: 1 }; const g = S.gold; Sim.send(S, '賊', ['thief'], 'loot'); go(S, 45); assert.equal(S.stats.stolen, 40); Sim.send(S, '商人', ['merchant'], 'trade'); go(S, 45); assert.ok(S.gold > g + 20); });
test('置く・売る・解放の規則', () => { const S = mk(11); S.gold = 9999; const i = at(48, 7); assert.match(Sim.place(S, 'dragon', i), /解放/); assert.equal(Sim.place(S, 'spike', i), null); assert.match(Sim.place(S, 'slime', i), /すでに/); S.t += 60; const g = S.gold; Sim.sellObj(S, i); assert.ok(S.gold === g + 24); for (let k = 0; k < 5; k++) assert.equal(Sim.place(S, 'slime', at(48, 5 + k)), null); assert.match(Sim.place(S, 'slime', at(47, 12)), /すでに|周り|魔物枠/); });
test('戦闘中でも保存・再開でき、旧版の記録は力を引き継ぐ。壊れた記録は拒否', () => {
  const S = run('normal', 3, {}, 6).S, txt = Sim.save(S), L = Sim.load(txt); assert.equal(Sim.save(L), txt); assert.ok(txt.length < 300000, 'サイズ ' + txt.length); go(L, 60);
  const o = Sim.load(JSON.stringify({ v: 1, seed: 5, diff: 'normal', day: 9, gold: 800, tiles: [], king: { lv: 7, xp: 3, perks: { khp: 2 } }, mons: [], objs: {}, pend: 1 })); assert.equal(o.v, 2); assert.equal(o.king.lv, 7); assert.equal(o.king.perks.khp, 2); go(o, 5);
  for (const x of ['', '{}', 'null', '{"v":1}', '{"v":2}', 'xx']) assert.equal(Sim.load(x), null);
});
test('放置すればいずれ危険が迫るが、序盤は数人しか来ない', () => { let m = 0; for (let s = 0; s < 5; s++) { const r = run('normal', s, { idle: 1 }, 3); m = Math.max(m, r.maxFoes); assert.ok(!r.over); } assert.ok(m <= 6, '最大' + m); /* 魔王が何もしないと客が居座るぶんを見込む */ });
test('チュートリアル: 全手順を順に終えられ、途中で負けず、自然な来訪も起きない', () => {
  const S = Sim.create('easy', 7, true), id = () => D.TUT[S.tut.n]?.id, seen = []; let fin = 0;
  const act = { move: () => Sim.order(S, at(48, 8)), dig: () => { for (let x = 42; x < 48; x++) Sim.job(S, 'dig', at(x, 9)); }, trap: () => Sim.place(S, 'spike', at(48, 6)), hire: () => Sim.place(S, 'goblin', at(48, 7)),
    fire: () => { const f = S.foes[0]; if (f && f.y > 3) Sim.cast(S, 'fire', f.x, f.y); }, power: () => Sim.choosePerk(S, Sim.perkChoices(S)[0]), chest: () => Sim.place(S, 'chest', at(47, 9)), gate: () => Sim.setWidth(S, S.ents.at(-1), 1),
    lair: () => digTo(S, at(S.lairs[0].x, S.lairs[0].y)), tame: () => { const w = S.units.find(u => u.side === 'wild' && u.lair === 0); if (w) Sim.order(S, Sim.cell(w)); for (const u of S.units) if (u.cow) Sim.tame(S, u.id); }, policy: () => S.policy = 'capture' };
  for (let i = 0; i < 20 * 600 && !fin; i++) { if (i % 20 === 0) { if (!seen.includes(id())) { seen.push(id()); S.gold = 0; } act[id()]?.(); } fight(S); Sim.step(S, .05); for (const e of S.fx) if (e.t === 'tutdone') fin = S.t; S.fx.length = 0; assert.ok(!S.incoming.length); }
  assert.ok(fin, '止まった手順: ' + id()); assert.deepEqual(seen, D.TUT.map(s => s.id)); assert.ok(Sim.load(Sim.save(S)).tut);
  const Q = Sim.create('easy', 7, true); Q.king.dead = 1e9; Q.tut.n = 3; Sim.send(Q, '軍', Array(6).fill('soldier'), 'core'); go(Q, 90); assert.ok(!Q.over && Q.core > 0);
});
test('掘るには1マスごとに金がかかり、金欠でも金鉱は掘れて行き詰まらない', () => {
  const S = mk(12), g = S.gold; Sim.job(S, 'dig', at(47, 6)); go(S, 15); assert.equal(S.tiles[at(47, 6)], T.FLOOR); assert.equal(S.gold, g - D.DIG);
  S.gold = 0; Sim.job(S, 'dig', at(47, 7)); go(S, 12); assert.notEqual(S.tiles[at(47, 7)], T.FLOOR); assert.equal(S.gold, 0);
  S.tiles[at(49, 7)] = T.GOLD; Sim.job(S, 'dig', at(49, 7)); go(S, 25); assert.equal(S.tiles[at(49, 7)], T.FLOOR); assert.equal(S.tiles[at(47, 7)], T.FLOOR, '採れた金で続きを掘る'); assert.ok(S.gold > 0);
});
test('魔物: 10系統60種があり、上位ほど強く、最後まで進化できる', () => {
  assert.equal(Object.keys(D.KIN).length, 10); assert.deepEqual(D.KIN.goblin.list.map(m => m[1]), ['ゴブリン', 'ハイゴブリン', '魔導ゴブリン', 'ゴブリンジェネラル', 'ゴブリンキング', 'ゴブリンロード']); const names = Object.values(D.MON).map(m => m.name); assert.equal(new Set(names).size, 69);
  for (const f in D.KIN) { const l = D.KIN[f].list; assert.equal(l.length, 6, f); for (let i = 1; i < 6; i++) { const a = D.MON[l[i - 1][0]], b = D.MON[l[i][0]]; assert.ok(b.cost > a.cost && b.lv > a.lv && (b.hp > a.hp || b.atk > a.atk || b.heal), l[i][0]); } const lo = D.MON[l[0][0]], hi = D.MON[l[5][0]]; assert.ok(hi.hp > lo.hp * 4 && hi.atk > lo.atk * 3, f); for (const m of l) for (const q of [D.MON[m[0]].call, D.MON[m[0]].split]) if (q) assert.ok(D.MON[q.k]); }
  for (const f in D.KIN) { const S = mk(15); S.gold = 1e6; S.king.perks.cap = 9; const l = D.KIN[f].list; S.king.lv = l[0][3]; assert.equal(Sim.place(S, l[0][0], at(48, 7)), null); const u = S.units.at(-1); assert.match(Sim.evolve(S, u.id), /Lv3/); for (let i = 1; i < 6; i++) { u.lv = 12; const g = S.gold; assert.equal(Sim.evolve(S, u.id), null); assert.equal(u.k, l[i][0]); assert.ok(S.gold < g); } assert.match(Sim.evolve(S, u.id), /これ以上/); assert.equal(Sim.load(Sim.save(S)).units.at(-1).st.name, l[5][1]); }
});
test('魔物の特性: 毒・鈍足・号令・召喚・分裂・蘇生・回復・吸血・再生が実際に働く', () => {
  const duel = (k, sec, o = {}) => { const S = mk(16); S.units = []; S.king.dead = 1e9; S.gold = 0; const u = Object.assign(S.units[0] = {}, { id: 5e5, k, side: 'mine', lv: 1, xp: 0, x: 48, y: 8, home: at(48, 8), cd: 0, face: 1, down: 0 }); u.st = Sim.monStat(S, u); u.hp = u.max = u.st.hp; const f = { hero: 1, id: 6e5, k: 'soldier', g: 0, role: 'core', e: S.ents.length - 1, lv: 0, x: 48, y: 7, cd: o.cd ?? 99, stun: o.stun ?? 0, slow: 0, loot: 0, busy: 0, pat: 99, face: 1 }; f.st = { ...D.HERO.soldier }; f.hp = f.max = 1e5; S.foes.push(f); const seen = { slow: 0, dot: 0, n: 0, heal: 0 }; o.pre?.(S, u, f); go(S, sec, () => { seen.slow ||= f.slow > .5; seen.dot ||= !!f.dot; seen.n = Math.max(seen.n, S.units.length); }); return { S, u, f, seen }; };
  assert.ok(duel('poisonslime', 3).seen.dot); assert.ok(duel('icewitch', 3).seen.slow); assert.equal(duel('goblinking', 4).seen.n, 3); assert.equal(duel('goblinlord', 4).seen.n, 4); assert.ok(duel('goblinking', 30).seen.n <= 5);
  const a = duel('goblin', 5), b = duel('goblin', 5, { pre: S => { const q = { ...a.u, id: 5e5 + 1, k: 'goblinlord', x: 48, y: 9.5, home: at(48, 9), cd: 1e9, scd: 1e9, hp: 500, max: 500 }; q.st = Sim.monStat(S, q); S.units.push(q); } }); assert.ok(1e5 - b.f.hp > (1e5 - a.f.hp) * 1.15, '号令');
  assert.equal(duel('kingslime', 2, { cd: 0, pre: (S, u) => u.hp = 1 }).S.units.filter(u => u.temp).length, 3); const r = duel('skelknight', 1, { cd: 0, pre: (S, u) => u.hp = 1 }); assert.ok(r.u.risen && r.u.hp > 0);
  assert.ok(duel('vampire', 3, { pre: (S, u) => u.hp = 50 }).u.hp > 60); assert.ok(duel('emperorslime', 3, { pre: (S, u) => u.hp = 50 }).u.hp > 90); const h = duel('orcshaman', 5, { pre: (S, u) => u.hp = 60 }); assert.ok(h.u.hp > 80);
});
test('城の魔力: 調度は違う種類を並べると映え、志願者を迎えられる', () => {
  const S = mk(21); S.gold = 9999; S.king.lv = 8; for (let y = 10; y < 14; y++) for (let x = 40; x < 48; x++) S.tiles[at(x, y)] = S.seen[at(x, y)] = 1; for (let x = 44; x < 49; x++) S.tiles[at(x, 9)] = 1; S.fields.clear(); const put = (k, x) => assert.equal(Sim.place(S, k, at(x, 11)), null);
  assert.equal(Sim.charm(S), 0); go(S, 60); assert.equal(S.guests.length, 0, '調度がなければ来ない'); put('candle', 41); assert.equal(Sim.charm(S), 6); put('candle', 42); assert.equal(Sim.charm(S), 12); put('gargoyle', 43); assert.ok(Sim.charm(S) > 24); go(S, 260); assert.ok(S.guests.length > 0);
  const n = Sim.mine(S).length, g = S.gold, fee = S.guests[0].fee; assert.equal(Sim.hire(S, 0), null); assert.equal(Sim.mine(S).length, n + 1); assert.equal(S.gold, g - fee);
});
test('贈り物と合体: 好物は2倍、1日3回まで。相性で新種、ほかは力を受け継ぐ', () => {
  const S = mk(22); S.gold = 99999; S.king.lv = 30; S.king.perks.cap = 15; const put = (k, y) => { assert.equal(Sim.place(S, k, at(48, y)), null); return S.units.at(-1); };
  const a = put('goblin', 6), b = put('direwolf', 7), hp = a.max; S.bag.axe = 1; let g = S.gold; assert.equal(Sim.gift(S, a.id, 'axe'), null); assert.equal(S.gold, g); assert.equal(a.love, 12); assert.ok(a.max > hp); Sim.gift(S, a.id, 'meat'); assert.equal(a.love, 18); Sim.gift(S, a.id, 'meat'); assert.match(Sim.gift(S, a.id, 'meat'), /満足/); S.day++; assert.equal(Sim.gift(S, a.id, 'meat'), null);
  a.lv = 4; b.lv = 3; assert.equal(Sim.fusePlan(S, a.id, b.id).hint, 'gobrider'); b.lv = 4; assert.equal(Sim.fuse(S, a.id, b.id), null); assert.equal(a.k, 'gobrider'); assert.ok(!S.units.includes(b)); assert.equal(Sim.load(Sim.save(S)).units.find(u => u.id === a.id).max, a.max);
  const c = put('orc', 7), d = put('orc', 9); const atk = c.st.atk; assert.match(Sim.fuse(S, c.id, d.id), /Lv3/); d.lv = 3; assert.equal(Sim.fuse(S, c.id, d.id), null); assert.equal(c.plus, 1); assert.ok(c.st.atk > atk); Sim.sellMon(S, c.id); Sim.sellMon(S, a.id);
  for (const [x, y, k] of D.FUSE) { assert.ok(D.KIN[x] && D.KIN[y] && D.MON[k]); const p = Object.assign(put(D.KIN[x].list[0][0], 7), { lv: 5 }), q = Object.assign(put(D.KIN[y].list[0][0], 9), { lv: 5 }); assert.equal(Sim.fusePlan(S, q.id, p.id).k, k); assert.equal(Sim.fuse(S, p.id, q.id), null); assert.equal(p.k, k); assert.ok(D.GIFT[Sim.favOf(p)]); Sim.sellMon(S, p.id); }
});
test('探検: 出ている間は枠を使い、成功すると金と品、失敗すると傷ついて戻る', () => {
  const S = mk(23); S.gold = 9999; S.king.lv = 30; S.king.perks.cap = 9; S.danger = 0; for (const y of [6, 7, 9]) assert.equal(Sim.place(S, 'goblingeneral', at(48, y)), null); const ids = S.units.filter(u => u.side === 'mine').map(u => u.id), used = Sim.capUsed(S);
  assert.match(Sim.sendTrip(S, 'hill', []), /選ぼう/); assert.equal(Sim.sendTrip(S, 'hill', ids), null); assert.equal(Sim.mine(S).length, 0); assert.equal(Sim.capUsed(S), used); assert.match(Sim.sendTrip(S, 'hill', ids), /探検中/); let Q = Sim.load(Sim.save(S)); assert.ok(Q.trips[0].team[0].st.hp > 0);
  const g = Q.gold; go(Q, 50); assert.equal(Q.trips.length, 0); assert.equal(Sim.mine(Q).length, 3); assert.ok(Q.gold > g && Object.values(Q.bag).reduce((a, b) => a + b, 0) === 1); assert.ok(Sim.mine(Q).every(u => u.xp > 0 || u.lv > 1)); go(Q, 15); assert.ok(Sim.mine(Q).every(u => Math.hypot(u.x - u.home % W, u.y - (u.home / W | 0)) < .5), '持ち場へ戻る');
  assert.equal(Sim.sendTrip(Q, 'hill', ids), null); Q.trips[0].odds = 0; go(Q, 46); assert.equal(Sim.mine(Q).length, 3); assert.ok(Sim.mine(Q).every(u => u.hp < u.max * .5));
});
test('魔物の絵: 魔物・侵入者・魔王の86点すべてに画像があり、寸法が正しい', () => {
  const P = new Function(require('fs').readFileSync(__dirname + '/../js/sprites.js', 'utf8') + ';return SPRITES')(), ks = [...Object.keys(D.MON), ...Object.keys(D.HERO), 'imp', 'king', 'kingfull']; assert.deepEqual(Object.keys(P).sort(), ks.sort()); assert.equal(new Set(Object.values(P).map(q => q[0])).size, 86);
  for (const k of ks) { const [b, l, t, w, h] = P[k]; assert.equal(Buffer.from(b, 'base64').toString('latin1', 8, 12), 'WEBP', k); assert.ok(l < 0 && l + w > 0 && t < 0 && w < 2.7 && h < 2, k); }
});
test('魔王はボタンを押したときだけ、向いている方向を攻撃する', () => {
  const mkv = () => { const S = mk(13); S.tiles[at(47, 11)] = S.tiles[at(49, 11)] = T.FLOOR; for (const x of [47, 49]) { const f = { hero: 1, id: x, k: 'villager', g: 0, role: 'loot', e: 0, lv: 0, x, y: 12, cd: 99, stun: 99, slow: 0, loot: 0, busy: 0, pat: 99, face: 1 }; f.st = Sim.monStat ? { ...D.HERO.villager } : 0; f.hp = f.max = 500; S.foes.push(f); } S.king.x = 48; S.king.y = 12; return S; };
  const a = mkv(); go(a, 3); assert.ok(a.foes.every(f => f.hp === 500), '自動では攻撃しない');
  Sim.attack(a, true, 1, 0); go(a, .2); assert.ok(a.foes[1].hp < 500 && a.foes[0].hp === 500, '向いた側だけ'); const h = a.foes[1].hp; go(a, 2); assert.ok(a.foes[1].hp < h, '押し続けると連続'); Sim.attack(a, false); go(a, 1); const e = a.foes[1].hp; go(a, 2); assert.equal(a.foes[1].hp, e);
});
test('移動: 全方向になめらかに進み、壁にめり込まず、引っかからない', () => {
  const S = mk(14); for (let y = 11; y < 18; y++) for (let x = 38; x < 46; x++) S.tiles[at(x, y)] = S.seen[at(x, y)] = T.FLOOR; S.fields.clear(); const k = S.king; k.x = 39; k.y = 12; Sim.drive(S, .7071, .7071); let px = k.x, py = k.y, jump = 0; go(S, 1.2, () => { jump = Math.max(jump, Math.hypot(k.x - px, k.y - py)); px = k.x; py = k.y; }); assert.ok(Math.abs((k.x - 39) - (k.y - 12)) < .05 && k.x > 41, `斜め ${k.x},${k.y}`); assert.ok(jump < .2);
  const inWall = u => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Sim.solid(S, Math.round(u.x + a * .24), Math.round(u.y + b * .24))); const r = Sim.rng(3); for (let i = 0; i < 60; i++) { const a = r() * 6.283; Sim.drive(S, Math.cos(a), Math.sin(a)); go(S, .5, () => assert.ok(!inWall(k), `壁 ${k.x},${k.y}`)); }
  Sim.drive(S, 0, 0); go(S, 1); const x = k.x; go(S, 1); assert.equal(k.x, x, '離すと止まる');
  k.x = 48.2; k.y = 11.5; Sim.drive(S, 0, -1); go(S, 3); assert.ok(k.y < 6, '少しずれていても通路へ入れる ' + k.y); k.dead = 1e9; Sim.drive(S, 0, 0);
  // 開けた部屋では魔物も斜めに進む。曲がりくねった道でも止まらない
  S.gold = 9999; S.units = []; assert.equal(Sim.place(S, 'goblin', at(39, 11)), null); const m = S.units.at(-1); Sim.moveMon(S, m.id, at(44, 16)); let diag = 0; go(S, 9, () => { if (m.v && Math.abs(m.v.x) > .4 && Math.abs(m.v.y) > .4) diag++; assert.ok(!inWall(m)); }); assert.ok(diag > 8, '斜め移動 ' + diag); assert.ok(Math.hypot(m.x - 44, m.y - 16) < .15);
  const L = S.lairs.find(l => l.k === 'minotaur'), f = Sim.field(S, at(L.x, L.y), 'm'); let far = -1, bd = 0; for (let i = 0; i < Sim.N; i++) if (f[i] < INF && f[i] > bd) { bd = f[i]; far = i; } Object.assign(m, Sim.pos(at(L.x, L.y))); m.home = far; S.units = [m]; go(S, bd / m.st.spd + 8); assert.equal(Sim.cell(m), far, '迷宮を抜ける');
});
test('全数値が有限のまま推移する(方針ごとの自動プレイ)', () => { for (const p of ['kill', 'capture', 'spare']) { const S = run('normal', 21, { policy: p, chests: 3 }, 9).S; for (const k of ['gold', 'mana', 'danger', 'fame', 'core']) assert.ok(Number.isFinite(S[k]) && S[k] >= 0, p + k + S[k]); for (const u of [...S.units, ...S.foes, S.king]) assert.ok(Number.isFinite(u.x) && Number.isFinite(u.hp), u.k); } });

test('設備と地形の絵がすべてそろっている', () => {
  const { PROPS, TILES } = new Function(require('fs').readFileSync(__dirname + '/../js/scenery.js', 'utf8') + ';return { PROPS, TILES }')();
  const parts = { spike: ['spike', 'spikehot'], chest: ['chest1', 'chest2', 'chest3', 'chest1e', 'chest2e', 'chest3e'], altar: ['altar', 'altar2'], banner: ['pole', 'cloth'], ritual: ['ritual', 'ritual2'], den: ['den', 'denflag'], cache: ['chest3'] };
  for (const k in D.OBJ) for (const q of parts[k] || [k]) { assert.ok(PROPS[q], k + ' の絵 ' + q); const [src, , , w, h] = PROPS[q]; assert.ok(src.startsWith('UklG') && w > 0 && w < 1.4 && h > 0 && h < 1.5, q); }
  for (const k of ['fire', 'sconce', 'throne', 'core', 'pillar', 'lintel', 'bars', 'bed', 'gold0', 'gold1', 'mana0', 'mana1', 'gem0', 'gem1']) assert.ok(PROPS[k], k);
  for (const k of [...Object.keys(D.SPELL), ...Object.keys(D.GIFT), 'dig', 'fill', 'look', 'sell', 'slash', 'trip', 'guest']) assert.ok(PROPS['i_' + k], 'アイコン ' + k);
  for (const k of ['floor', 'rock', 'face', 'wall', 'water', 'lava', 'edge', 'carpet']) assert.ok(TILES[k]?.startsWith('UklG'), k);
});
