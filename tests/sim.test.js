// 実行: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const D = require('../js/data.js'), Sim = require('../js/sim.js');
const { runBot } = require('./bot.js');
const { at, T } = Sim;

test('初期マップは入口から玉座まで通じている', () => {
  for (let s = 0; s < 50; s++) { const r = Sim.route(Sim.create('normal', s)); assert.equal(r[0], Sim.ENT); assert.equal(r.at(-1), Sim.THR); }
});
test('掘る・埋める・置く・売るの規則', () => {
  const S = Sim.create('normal', 1); S.gold = 5000;
  assert.match(Sim.dig(S, 0), /岩盤/);
  assert.match(Sim.fill(S, at(7, 5)), /ふさがって/); assert.equal(S.tiles[at(7, 5)], T.FLOOR);
  assert.equal(Sim.place(S, 'spike', at(7, 5)), null);
  assert.match(Sim.place(S, 'slime', at(7, 5)), /すでに/);
  assert.match(Sim.place(S, 'dragon', at(8, 5)), /解放/);
  for (let i = 5; i < 9; i++) if (i !== 7) assert.equal(Sim.place(S, 'slime', at(i, 5)), null);
  assert.equal(Sim.place(S, 'slime', at(9, 5)), null);
  assert.match(Sim.place(S, 'slime', at(10, 5)), /魔物枠/);
  const g = S.gold; Sim.sell(S, at(7, 5)); assert.ok(S.gold > g && !S.objs[at(7, 5)]);
  S.gold = 0; assert.match(Sim.place(S, 'spike', at(10, 5)), /ゴールド/);
});
test('保存と読込で状態が一致し、壊れたデータは拒否する', () => {
  const S = Sim.create('hard', 9); Sim.place(S, 'goblin', at(5, 5)); Sim.place(S, 'door', at(8, 5));
  const L = Sim.load(Sim.save(S)); assert.equal(Sim.save(L), Sim.save(S)); assert.deepEqual(Sim.wave(L), Sim.wave(S));
  for (const x of ['', '{}', 'null', '{"v":1}', 'xx']) assert.equal(Sim.load(x), null);
});
test('何もしなければいつか核が壊れる', () => {
  const S = Sim.create('normal', 3); let n = 0;
  while (S.phase !== 'over' && S.day < 20 && n++ < 1e6) { if (S.phase === 'build') Sim.start(S); Sim.step(S, .05); }
  assert.equal(S.phase, 'over');
});
test('坑夫は岩を掘り、盗賊は宝を盗んで逃げる', () => {
  const S = Sim.create('normal', 4); S.day = 8; S.core = 1e6; S.gold = 500; Sim.place(S, 'chest', at(6, 5));
  Sim.start(S); S.run.queue = ['sapper', 'thief']; S.run.king.dead = 1e9;
  const n = S.tiles.filter(t => t === T.FLOOR).length, ev = new Set();
  for (let i = 0; i < 1500; i++) { Sim.step(S, .05); for (const e of S.fx) ev.add(e.t); S.fx.length = 0; }
  assert.ok(S.tiles.filter(t => t === T.FLOOR).length > n); assert.ok(ev.has('steal') && ev.has('stolen'));
});
test('魔法と魔王の移動', () => {
  const S = Sim.create('normal', 5); Sim.start(S);
  assert.ok(Sim.order(S, at(12, 10))); for (let i = 0; i < 100; i++) Sim.step(S, .05);
  assert.equal(Sim.cell(S.run.king), at(12, 10));
  assert.equal(Sim.cast(S, 'summon', 12, 9), null); assert.equal(S.run.mons.length, 3);
  assert.match(Sim.cast(S, 'summon', 12, 9), /まだ/);
});
test('自動プレイ: 普通に育てれば20日目を突破できる', () => {
  const res = [1, 2, 3, 4, 5, 6].map(s => runBot('normal', s));
  assert.ok(res.some(r => r.won), JSON.stringify(res)); assert.ok(res.every(r => !r.stuck));
});
test('どの難易度でも戦闘は必ず終わる(膠着しない)', () => {
  for (const d of ['easy', 'normal', 'hard']) for (let s = 10; s < 30; s++) assert.ok(!runBot(d, s).stuck, d + s);
});
