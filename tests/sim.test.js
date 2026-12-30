// 実行: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const D = require('../js/data.js'), Sim = require('../js/sim.js'), { run, digTo } = require('./bot.js');
const { at, T, THR, INF, W } = Sim;
const go = (S, sec, f) => { for (let i = 0; i < sec * 20 && !S.over; i++) { Sim.step(S, .05); f?.(S); S.fx.length = 0; } return S; };
const quiet = S => { for (const k in S.clock) S.clock[k] = 1e9; return S; }; // 自然な来訪を止める
const mk = (s = 1, d) => quiet(Sim.create(d || 'normal', s));

test('初期状態は道と魔王の間だけで、天然ダンジョンはすべて隠れている', () => {
  for (let s = 0; s < 25; s++) { const S = Sim.create('normal', s), f = Sim.field(S, THR, 'm'), n = f.filter(v => v < INF).length; assert.ok(n < 60, 'つながった床 ' + n); assert.equal(Sim.route(S).at(-1), THR); assert.ok(S.lairs.length === 8 && S.lairs.every(l => l.state === 'hidden')); for (const l of S.lairs) assert.ok(Sim.field(S, at(l.x, l.y), 'd')[THR] < INF, s + l.k + 'へ掘って行ける'); }
});
test('インプが鉱脈を掘り、金が増える', () => { const S = mk(), g = S.gold; for (let x = 43; x < 48; x++) Sim.job(S, 'dig', at(x, 9)); go(S, 25); assert.equal(Object.keys(S.jobs).length, 0); assert.ok(S.gold > g); });
test('天然ダンジョンにつなぐと発見し、弱らせて隷属・主を従えれば支配できる', () => {
  const S = mk(2), l = S.lairs[0]; digTo(S, at(l.x, l.y)); for (let i = 0; i < 12; i++) S.imps.length < 9 && (S.gold = 999, Sim.hireImp(S)); go(S, 90); assert.equal(l.state, 'wild');
  const u = S.units.find(u => u.lair === 0 && !u.lead), b = S.units.find(u => u.lead && u.lair === 0); assert.match(Sim.tame(S, u.id), /弱らせ/);
  S.mana = 100; u.cow = b.cow = 9; assert.equal(Sim.tame(S, u.id), null); assert.equal(u.side, 'mine'); assert.equal(Sim.tame(S, b.id), null); assert.equal(l.state, 'owned'); assert.ok(!S.units.some(q => q.side === 'wild' && q.lair === 0));
});
test('魔王は野生の魔物を殺さず弱らせる', () => { const S = mk(3); S.king.lv = 20; const c = at(48, 8); S.units.push(Object.assign({ id: 9999, k: 'orc', side: 'wild', lv: 1, xp: 0, x: 48, y: 8, home: c, cd: 0, face: 1, down: 0 })); const u = S.units.at(-1); u.st = Sim.monStat(S, u); u.hp = u.max = u.st.hp; Sim.order(S, at(48, 9)); let ok = 0; go(S, 25, () => { if (u.cow) ok = 1; }); assert.ok(ok && u.hp > 0); });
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
  const kill = p => { const S = mk(8); S.policy = p; S.objs[at(46, 13)] = { k: 'prison', lv: 1, paid: 1 }; S.king.lv = 15; S.king.perks.katk = 20; Sim.send(S, '隊', ['knight', 'knight', 'knight'], 'core'); go(S, 50); return S; };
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
test('放置すればいずれ危険が迫るが、序盤は数人しか来ない', () => { let m = 0; for (let s = 0; s < 5; s++) { const r = run('normal', s, { idle: 1 }, 3); m = Math.max(m, r.maxFoes); assert.ok(!r.over); } assert.ok(m <= 4, '最大' + m); });
test('チュートリアル: 全手順を順に終えられ、途中で負けず、自然な来訪も起きない', () => {
  const S = Sim.create('easy', 7, true), id = () => D.TUT[S.tut.n]?.id, seen = []; let fin = 0;
  const act = { move: () => Sim.order(S, at(48, 8)), dig: () => { for (let x = 42; x < 48; x++) Sim.job(S, 'dig', at(x, 9)); }, trap: () => Sim.place(S, 'spike', at(48, 6)), hire: () => Sim.place(S, 'goblin', at(48, 7)),
    fire: () => { const f = S.foes[0]; if (f && f.y > 3) Sim.cast(S, 'fire', f.x, f.y); }, power: () => Sim.choosePerk(S, Sim.perkChoices(S)[0]), chest: () => Sim.place(S, 'chest', at(47, 9)), gate: () => Sim.setWidth(S, S.ents.at(-1), 1),
    lair: () => digTo(S, at(S.lairs[0].x, S.lairs[0].y)), tame: () => { const w = S.units.find(u => u.side === 'wild' && u.lair === 0); if (w) Sim.order(S, Sim.cell(w)); for (const u of S.units) if (u.cow) Sim.tame(S, u.id); }, policy: () => S.policy = 'capture' };
  for (let i = 0; i < 20 * 600 && !fin; i++) { if (i % 20 === 0) { if (!seen.includes(id())) { seen.push(id()); S.gold = 0; } act[id()]?.(); } Sim.step(S, .05); for (const e of S.fx) if (e.t === 'tutdone') fin = S.t; S.fx.length = 0; assert.ok(!S.incoming.length); }
  assert.ok(fin, '止まった手順: ' + id()); assert.deepEqual(seen, D.TUT.map(s => s.id)); assert.ok(Sim.load(Sim.save(S)).tut);
  const Q = Sim.create('easy', 7, true); Q.king.dead = 1e9; Q.tut.n = 3; Sim.send(Q, '軍', Array(6).fill('soldier'), 'core'); go(Q, 90); assert.ok(!Q.over && Q.core > 0);
});
test('全数値が有限のまま推移する(方針ごとの自動プレイ)', () => { for (const p of ['kill', 'capture', 'spare']) { const S = run('normal', 21, { policy: p, chests: 3 }, 9).S; for (const k of ['gold', 'mana', 'danger', 'fame', 'core']) assert.ok(Number.isFinite(S[k]) && S[k] >= 0, p + k + S[k]); for (const u of [...S.units, ...S.foes, S.king]) assert.ok(Number.isFinite(u.x) && Number.isFinite(u.hp), u.k); } });
